# Document Search Service

A containerized document search service implementing the **scatter-gather pattern** built with Node.js, Express, and Redis with RediSearch module. This service provides distributed full-text search capabilities across partitioned software development documentation.

## Features

- **Scatter-gather search pattern** - queries all Redis instances and combines results
- **Document partitioning** - documents distributed evenly across 3 Redis instances
- **Search result highlighting** - matching terms wrapped in `<mark>` tags
- **Parallel query execution** - simultaneous searches across all data partitions
- **Full-text search** using Redis RediSearch module with highlighting
- **Markdown document processing** with HTML conversion
- **Fault-tolerant architecture** - continues working with partial Redis failures
- **Load-balanced architecture** with multiple search service instances
- **Health monitoring** and distributed document listing endpoints
- **Automatic data population** - each instance loads its assigned document partition
- **RESTful API** for distributed search and document management

## Architecture

The service implements a **scatter-gather pattern** consisting of:
- **Express.js API server** handling HTTP requests and coordinating distributed searches
- **3 Redis instances with RediSearch** - each containing 1/3 of the documents (6 documents each)
- **Scatter-gather search coordinator** - queries all Redis instances in parallel
- **Result aggregation engine** - combines and formats results from multiple instances
- **Automatic index creation** and partitioned document population
- **Multiple service instances** for load balancing and high availability
- **Connection pooling** to all Redis instances for optimal performance

## Document Collection

The service indexes 18 software development documents covering:
- Agile Development
- API Design
- Clean Code Principles
- Cloud Computing Fundamentals
- Code Review Practices
- Containerization & Docker
- Database Design
- Design Patterns
- DevOps & CI/CD
- Error Handling & Logging
- Microservices Architecture
- Performance Optimization
- Software Architecture Patterns
- Software Security
- Software Testing Strategies
- SOLID Principles
- Test-Driven Development
- Version Control with Git

## API Endpoints

### Search Documents (Scatter-Gather)
```http
GET /search?q=<query>
```
**Parameters:**
- `q` (required): Search query string

**Response:**
```json
{
  "results": [...],
  "servedBy": "doc-search-1",
  "documentsInIndex": 18,
  "timestamp": "2025-11-27T20:29:35.056Z",
  "searchQuery": "docker",
  "highlighting": true,
  "scatterGather": {
    "totalInstances": 3,
    "instanceStats": [
      {
        "instanceId": "1",
        "instanceName": "sg-redis-1",
        "resultCount": 1,
        "documentsInIndex": 6
      },
      {
        "instanceId": "2", 
        "instanceName": "sg-redis-2",
        "resultCount": 1,
        "documentsInIndex": 6
      },
      {
        "instanceId": "3",
        "instanceName": "sg-redis-3", 
        "resultCount": 2,
        "documentsInIndex": 6
      }
    ],
    "totalResults": 4
  }
}
```

### List All Documents (Scatter-Gather)
```http
GET /documents
```
**Response:**
```json
{
  "servedBy": "doc-search-2",
  "totalDocuments": 18,
  "documents": [
    {
      "id": "doc:agile-development",
      "title": "agile development",
      "instance": "1"
    },
    {
      "id": "doc:api-design", 
      "title": "api design",
      "instance": "2"
    },
    {
      "id": "doc:cloud-computing-fundamentals",
      "title": "cloud computing fundamentals", 
      "instance": "3"
    }
  ],
  "scatterGather": {
    "totalInstances": 3,
    "instanceStats": [
      {
        "instanceId": "1",
        "instanceName": "sg-redis-1",
        "documentCount": 6,
        "success": true
      },
      {
        "instanceId": "2",
        "instanceName": "sg-redis-2", 
        "documentCount": 6,
        "success": true
      },
      {
        "instanceId": "3",
        "instanceName": "sg-redis-3",
        "documentCount": 6, 
        "success": true
      }
    ]
  }
}
```

### Health Check
```http
GET /health
```
**Response:**
```json
{
  "status": "healthy",
  "instanceId": "doc-search-3",
  "timestamp": "2025-11-20T20:29:35.056Z"
}
```

## Usage

### Development Mode (Single Instance)

1. **Start Redis with RediSearch:**
   ```bash
   docker run -p 6379:6379 redislabs/redisearch:latest
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create index and populate data:**
   ```bash
   node createIndex.js
   node populateData.js
   ```

4. **Start the service:**
   ```bash
   node index.js
   ```

5. **Test the API:**
   ```bash
   curl "http://localhost:3000/search?q=docker"
   ```

### Load-Balanced Mode (Multiple Instances)

Use the parent directory's docker-compose setup which creates:
- 3 Redis instances with RediSearch
- 3 identical doc-search service instances
- NGINX load balancer distributing requests
- Automatic data population on startup

```bash
# From the parent directory
cd ../
docker-compose up --build
```

Access via load balancer:
```bash
curl "http://localhost:8080/search?q=microservices"
curl "http://localhost:8080/documents"
curl "http://localhost:8080/health"
```

## Environment Variables

- `PORT`: Service port (default: 3000)
- `REDIS_HOST`: Redis server hostname (default: localhost)
- `INSTANCE_ID`: Service instance identifier for logging

## Dependencies

- **express**: Web framework for API endpoints
- **ioredis**: Redis client for Node.js
- **markdown-it**: Markdown to HTML conversion
- **redis**: Additional Redis utilities

## Failure Simulation

The service includes built-in failure simulation endpoints for testing load balancing, health checks, and recovery scenarios. These are particularly useful for demonstrating how nginx handles service failures.

### Simulation Endpoints

#### Make Service Report Unhealthy
```http
POST /simulate/unhealthy
```
Makes the service report as unhealthy in health checks (returns HTTP 500).

#### Restore Service to Healthy State
```http
POST /simulate/healthy
```
Restores the service to report as healthy in health checks.

#### Add Response Delay
```http
POST /simulate/delay/{milliseconds}
```
Adds artificial delay to all responses. Useful for testing timeout handling.

#### Simulate Service Crash
```http
POST /simulate/crash
```
Crashes the service after 2 seconds. Docker will automatically restart it due to restart policies.

#### Simulate Service Hang
```http
POST /simulate/hang
```
Makes the service stop responding (no response sent). Useful for testing timeout scenarios.

#### Check Simulation Status
```http
GET /simulate/status
```
Returns current simulation state (health status, delays, etc.).

### PowerShell Testing Commands

When using Windows PowerShell, use `Invoke-RestMethod` instead of `curl`:

```powershell
# Make a service report unhealthy
Invoke-RestMethod -Uri "http://localhost:8080/simulate/unhealthy" -Method POST

# Add 5-second delay to responses  
Invoke-RestMethod -Uri "http://localhost:8080/simulate/delay/5000" -Method POST

# Simulate service crash
Invoke-RestMethod -Uri "http://localhost:8080/simulate/crash" -Method POST

# Make service hang (stop responding)
Invoke-RestMethod -Uri "http://localhost:8080/simulate/hang" -Method POST

# Check simulation status
Invoke-RestMethod -Uri "http://localhost:8080/simulate/status" -Method GET

# Restore service to healthy state
Invoke-RestMethod -Uri "http://localhost:8080/simulate/healthy" -Method POST

# Remove response delays
Invoke-RestMethod -Uri "http://localhost:8080/simulate/delay/0" -Method POST

# Test search during failures
Invoke-RestMethod -Uri "http://localhost:8080/search?q=docker" -Method GET
```

### Demo Scenarios

**1. Health Check Failure Demo:**
```powershell
# Make one service unhealthy
Invoke-RestMethod -Uri "http://localhost:8080/simulate/unhealthy" -Method POST

# Wait 90+ seconds for health checks to detect failure
# Test load balancer (should route around failed service)
Invoke-RestMethod -Uri "http://localhost:8080/search?q=test" -Method GET

# Restore service
Invoke-RestMethod -Uri "http://localhost:8080/simulate/healthy" -Method POST
```

**2. Performance Degradation Demo:**
```powershell
# Add delay to simulate slow service
Invoke-RestMethod -Uri "http://localhost:8080/simulate/delay/3000" -Method POST

# Some requests will be slow, others normal (random load balancing)
Invoke-RestMethod -Uri "http://localhost:8080/search?q=test" -Method GET

# Remove delay
Invoke-RestMethod -Uri "http://localhost:8080/simulate/delay/0" -Method POST
```

**3. Cache Behavior Demo:**
```powershell
# Make requests to see cache behavior (10-second cache)
Invoke-RestMethod -Uri "http://localhost:8080/search?q=docker" -Method GET  # MISS
Invoke-RestMethod -Uri "http://localhost:8080/search?q=docker" -Method GET  # HIT

# Wait 11+ seconds and try again
Start-Sleep -Seconds 11
Invoke-RestMethod -Uri "http://localhost:8080/search?q=docker" -Method GET  # MISS (expired)
```

### Container-Level Failure Testing

You can also test container failures directly:

```powershell
# Stop a specific service container
docker-compose stop doc-search-1

# Pause (freeze) a container
docker-compose pause doc-search-2

# View service status
docker-compose ps

# Restart services
docker-compose start doc-search-1
docker-compose unpause doc-search-2
```

### Monitoring During Tests

Watch the behavior during failure simulation:

```powershell
# Monitor container health
docker-compose ps

# View logs from specific services
docker-compose logs -f doc-search-1
docker-compose logs -f load-balancer

# Check cache headers in responses
Invoke-WebRequest -Uri "http://localhost:8080/search?q=test" -Method GET | Select-Object Headers
```

## Scatter-Gather Implementation

### Document Partitioning
- Documents are distributed using modulo arithmetic: `(documentIndex % 3) === (instanceId - 1)`
- Each Redis instance gets exactly 6 out of 18 total documents
- Instance 1: Documents 0, 3, 6, 9, 12, 15
- Instance 2: Documents 1, 4, 7, 10, 13, 16  
- Instance 3: Documents 2, 5, 8, 11, 14, 17

### Search Process
1. **Request Received**: Search service receives query from load balancer
2. **Scatter Phase**: Service simultaneously queries all 3 Redis instances using `Promise.all`
3. **Parallel Execution**: Each Redis instance searches its 6-document partition
4. **Gather Phase**: Results are collected and aggregated
5. **Result Combination**: Search results are merged maintaining RediSearch format
6. **Response**: Combined results returned with scatter-gather metadata

### Fault Tolerance
- Individual Redis instance failures don't break the system
- Partial results returned when some instances are unavailable
- Error handling preserves successful results from available instances
- Instance statistics show which partitions contributed to results

### Performance Characteristics
- **Parallel Processing**: All partitions searched simultaneously
- **Network Efficiency**: Connection pooling to all Redis instances
- **Scalability**: Linear scaling by adding more Redis partitions
- **Load Distribution**: Requests balanced across search service instances
- **Cache Optimization**: Short cache times (5s) for fresh distributed results

## Service Behavior

- **Startup**: Waits for all Redis instances, creates search indexes, populates partitioned documents
- **Search**: Uses scatter-gather pattern with Redis FT.SEARCH across all partitions
- **Highlighting**: Preserves `<mark>` tags from RediSearch across distributed results
- **Logging**: Includes instance ID and scatter-gather statistics in all log messages
- **Error Handling**: Graceful degradation with partial results when instances fail
- **Health**: Monitors health of all Redis connections and reports aggregate status
- **Caching**: Nginx caches responses for 5 seconds (reduced for distributed freshness)
- **Load Balancing**: Nginx distributes requests across healthy search service instances  
- **Auto-Recovery**: Docker automatically restarts failed containers