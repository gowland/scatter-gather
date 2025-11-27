const Redis = require('ioredis');
const fs = require('fs');
const path = require('path');
const MarkdownIt = require('markdown-it');

const md = new MarkdownIt();

async function populateInstance() {
  const instanceId = process.env.INSTANCE_ID || '1';
  const redisHost = process.env.REDIS_HOST || 'localhost';
  
  const redis = new Redis({
    host: redisHost,
    port: 6379
  });

  try {
    // Create index
    console.log(`[Instance ${instanceId}] Creating search index...`);
    await redis.call('FT.CREATE', 'idx', 'ON', 'HASH', 'PREFIX', '1', 'doc:', 'SCHEMA', 'content', 'TEXT', 'title', 'TEXT');
    
    // Get all markdown files
    const docsDir = path.join(__dirname, 'docs');
    const files = fs.readdirSync(docsDir).filter(file => file.endsWith('.md'));
    
    // Distribute documents across instances (scatter pattern)
    const totalInstances = 3;
    const instanceNumber = parseInt(instanceId);
    const documentsForInstance = files.filter((file, index) => {
      // Distribute documents using modulo to ensure even distribution
      return (index % totalInstances) === (instanceNumber - 1);
    });
    
    console.log(`[Instance ${instanceId}] Processing ${documentsForInstance.length} of ${files.length} total documents`);
    console.log(`[Instance ${instanceId}] Document list: ${documentsForInstance.join(', ')}`);
    
    // Index only the documents assigned to this instance
    for (let i = 0; i < documentsForInstance.length; i++) {
      const file = documentsForInstance[i];
      const filePath = path.join(docsDir, file);
      const content = fs.readFileSync(filePath, 'utf8');
      const html = md.render(content);
      
      const docId = `doc:${file.replace('.md', '')}`;
      await redis.hset(docId, {
        title: file.replace('.md', '').replace(/-/g, ' '),
        content: content,
        html: html,
        instance: instanceId
      });
      
      console.log(`[Instance ${instanceId}] Indexed: ${file}`);
    }
    
    console.log(`[Instance ${instanceId}] Successfully indexed ${documentsForInstance.length} documents`);
    
  } catch (err) {
    if (err.message.includes('Index already exists')) {
      console.log(`[Instance ${instanceId}] Index already exists, skipping creation`);
    } else {
      console.error(`[Instance ${instanceId}] Error:`, err.message);
    }
  } finally {
    redis.disconnect();
  }
}

populateInstance();