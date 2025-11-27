const express = require('express');
const Redis = require('ioredis');

const app = express();

// Create connections to all Redis instances for scatter-gather search
const redis = new Redis({
  host: process.env.REDIS_HOST || 'redisearch',
  port: 6379
});

// Additional connections to other Redis instances for scatter-gather
const allRedisInstances = [
  { 
    name: 'sg-redis-1', 
    client: new Redis({ host: 'sg-redis-1', port: 6379 }),
    instanceId: '1'
  },
  { 
    name: 'sg-redis-2', 
    client: new Redis({ host: 'sg-redis-2', port: 6379 }),
    instanceId: '2'
  },
  { 
    name: 'sg-redis-3', 
    client: new Redis({ host: 'sg-redis-3', port: 6379 }),
    instanceId: '3'
  }
];

// Generate a unique instance ID for this service
const instanceNumber = process.env.INSTANCE_ID || Math.floor(Math.random() * 1000);
const instanceId = `doc-search-${instanceNumber}`;

// Simulation state
let isHealthy = true;
let shouldCrash = false;
let responseDelay = 0;

// Health check endpoint
app.get('/health', (req, res) => {
  if (!isHealthy) {
    return res.status(500).json({ 
      status: 'unhealthy', 
      instanceId: instanceId,
      timestamp: new Date().toISOString() 
    });
  }
  
  res.json({ 
    status: 'healthy', 
    instanceId: instanceId,
    timestamp: new Date().toISOString() 
  });
});

// Failure simulation endpoints
app.post('/simulate/unhealthy', (req, res) => {
  isHealthy = false;
  console.log(`[${instanceId}] Simulating unhealthy state`);
  res.json({ message: `${instanceId} is now unhealthy`, instanceId });
});

app.post('/simulate/healthy', (req, res) => {
  isHealthy = true;
  console.log(`[${instanceId}] Returning to healthy state`);
  res.json({ message: `${instanceId} is now healthy`, instanceId });
});

app.post('/simulate/crash', (req, res) => {
  console.log(`[${instanceId}] Simulating crash in 2 seconds...`);
  res.json({ message: `${instanceId} will crash in 2 seconds`, instanceId });
  setTimeout(() => {
    process.exit(1);
  }, 2000);
});

app.post('/simulate/delay/:ms', (req, res) => {
  responseDelay = parseInt(req.params.ms) || 0;
  console.log(`[${instanceId}] Setting response delay to ${responseDelay}ms`);
  res.json({ message: `${instanceId} now has ${responseDelay}ms delay`, instanceId });
});

app.post('/simulate/hang', (req, res) => {
  console.log(`[${instanceId}] Simulating hang - not responding`);
  // Don't send a response - simulates hanging
});

app.get('/simulate/status', (req, res) => {
  res.json({
    instanceId,
    isHealthy,
    responseDelay,
    timestamp: new Date().toISOString()
  });
});

app.get('/search', async (req, res) => {
  const query = req.query.q;
  if (!query) return res.status(400).json({ error: 'Missing query parameter' });

  // Apply response delay if set
  if (responseDelay > 0) {
    await new Promise(resolve => setTimeout(resolve, responseDelay));
  }

  console.log(`[${instanceId}] Processing scatter-gather search query: ${query}`);

  try {
    // Scatter: Query all Redis instances in parallel
    const searchPromises = allRedisInstances.map(async (instance) => {
      try {
        const results = await instance.client.call('FT.SEARCH', 'idx', query, 
          'HIGHLIGHT', 'FIELDS', '2', 'title', 'content',
          'TAGS', '<mark>', '</mark>');
        
        const docCount = await instance.client.call('FT.INFO', 'idx');
        const numDocs = docCount[docCount.indexOf('num_docs') + 1];
        
        return {
          instanceId: instance.instanceId,
          instanceName: instance.name,
          results: results,
          documentsInIndex: numDocs,
          success: true
        };
      } catch (err) {
        console.error(`[${instanceId}] Search error on ${instance.name}:`, err.message);
        return {
          instanceId: instance.instanceId,
          instanceName: instance.name,
          results: [0], // Empty result set
          documentsInIndex: 0,
          error: err.message,
          success: false
        };
      }
    });

    const instanceResults = await Promise.all(searchPromises);

    // Gather: Combine results from all instances
    let totalResults = 0;
    const combinedResults = [0]; // Start with count placeholder
    let totalDocsInAllInstances = 0;
    const instanceStats = [];

    instanceResults.forEach(instanceResult => {
      if (instanceResult.success && instanceResult.results.length > 1) {
        const instanceCount = instanceResult.results[0];
        totalResults += instanceCount;
        totalDocsInAllInstances += parseInt(instanceResult.documentsInIndex);
        
        // Add all results except the count (skip index 0)
        for (let i = 1; i < instanceResult.results.length; i++) {
          combinedResults.push(instanceResult.results[i]);
        }

        instanceStats.push({
          instanceId: instanceResult.instanceId,
          instanceName: instanceResult.instanceName,
          resultCount: instanceCount,
          documentsInIndex: instanceResult.documentsInIndex
        });
      } else {
        instanceStats.push({
          instanceId: instanceResult.instanceId,
          instanceName: instanceResult.instanceName,
          resultCount: 0,
          documentsInIndex: instanceResult.documentsInIndex,
          error: instanceResult.error
        });
      }
    });

    // Update the total count at the beginning
    combinedResults[0] = totalResults;
    
    console.log(`[${instanceId}] Scatter-gather complete: ${totalResults} results from ${instanceStats.length} instances`);
    
    res.json({ 
      results: combinedResults,
      servedBy: instanceId,
      documentsInIndex: totalDocsInAllInstances,
      timestamp: new Date().toISOString(),
      searchQuery: query,
      highlighting: true,
      scatterGather: {
        totalInstances: allRedisInstances.length,
        instanceStats: instanceStats,
        totalResults: totalResults
      }
    });
  } catch (err) {
    console.error(`[${instanceId}] Scatter-gather search error:`, err.message);
    res.status(500).json({ error: err.message });
  }
});

// Add an endpoint to list all documents across all instances (scatter-gather)
app.get('/documents', async (req, res) => {
  try {
    console.log(`[${instanceId}] Gathering documents from all instances`);

    const documentPromises = allRedisInstances.map(async (instance) => {
      try {
        const keys = await instance.client.keys('doc:*');
        const documents = [];
        
        for (const key of keys) {
          const doc = await instance.client.hgetall(key);
          documents.push({
            id: key,
            title: doc.title,
            instance: doc.instance || instance.instanceId
          });
        }
        
        return {
          instanceId: instance.instanceId,
          instanceName: instance.name,
          documents: documents,
          success: true
        };
      } catch (err) {
        console.error(`[${instanceId}] Error listing documents from ${instance.name}:`, err.message);
        return {
          instanceId: instance.instanceId,
          instanceName: instance.name,
          documents: [],
          error: err.message,
          success: false
        };
      }
    });

    const instanceResults = await Promise.all(documentPromises);

    // Combine all documents from all instances
    const allDocuments = [];
    const instanceStats = [];

    instanceResults.forEach(instanceResult => {
      allDocuments.push(...instanceResult.documents);
      instanceStats.push({
        instanceId: instanceResult.instanceId,
        instanceName: instanceResult.instanceName,
        documentCount: instanceResult.documents.length,
        success: instanceResult.success,
        error: instanceResult.error
      });
    });

    res.json({
      servedBy: instanceId,
      totalDocuments: allDocuments.length,
      documents: allDocuments,
      scatterGather: {
        totalInstances: allRedisInstances.length,
        instanceStats: instanceStats
      }
    });
  } catch (err) {
    console.error(`[${instanceId}] Error in scatter-gather document listing:`, err.message);
    res.status(500).json({ error: err.message });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`[${instanceId}] Search service running on http://localhost:${port}`));
