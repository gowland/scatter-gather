# Scatter-Gather Document Search

A containerized distributed document search system implementing true scatter-gather pattern with document partitioning, search highlighting, and a modern web UI.

## Project Description

This project demonstrates a distributed document search architecture using the **scatter-gather pattern**. Documents are partitioned across 3 Redis instances (6 documents each), but searches seamlessly query all instances and combine results. The system includes 3 search service instances that perform scatter-gather operations, a dedicated UI container, and an NGINX load balancer for high availability.

## Architecture

```mermaid
graph TB
    Client[Client Browser]
    
    NGINX[NGINX Load Balancer<br/>:8090]
    
    SearchSvc1[Search Service 1<br/>Node.js :3000<br/>• Scatter<br/>• Gather<br/>• Aggregate]
    SearchSvc2[Search Service 2<br/>Node.js :3000<br/>• Scatter<br/>• Gather<br/>• Aggregate]
    SearchSvc3[Search Service 3<br/>Node.js :3000<br/>• Scatter<br/>• Gather<br/>• Aggregate]
    
    Redis1[Redis 1 + RediSearch<br/>:6389<br/><br/>6 docs:<br/>• agile-development<br/>• database-design<br/>• microservices-architecture<br/>• software-security<br/>• clean-code-principles<br/>• version-control-git]
    
    Redis2[Redis 2 + RediSearch<br/>:6390<br/><br/>6 docs:<br/>• api-design<br/>• design-patterns<br/>• performance-optimization<br/>• software-testing-strategies<br/>• code-review-practices<br/>• error-handling-logging]
    
    Redis3[Redis 3 + RediSearch<br/>:6391<br/><br/>6 docs:<br/>• cloud-computing-fundamentals<br/>• devops-cicd<br/>• software-architecture-patterns<br/>• solid-principles<br/>• containerization-docker<br/>• test-driven-development]
    
    UI[UI Container<br/>:3010<br/><br/>• Search Interface<br/>• Result Display<br/>• Statistics]
    
    Client -->|HTTP :8090| NGINX
    NGINX -->|Round Robin| SearchSvc1
    NGINX -->|Round Robin| SearchSvc2  
    NGINX -->|Round Robin| SearchSvc3
    
    SearchSvc1 -.->|Parallel Queries| Redis1
    SearchSvc1 -.->|Parallel Queries| Redis2
    SearchSvc1 -.->|Parallel Queries| Redis3
    
    SearchSvc2 -.->|Parallel Queries| Redis1
    SearchSvc2 -.->|Parallel Queries| Redis2
    SearchSvc2 -.->|Parallel Queries| Redis3
    
    SearchSvc3 -.->|Parallel Queries| Redis1
    SearchSvc3 -.->|Parallel Queries| Redis2
    SearchSvc3 -.->|Parallel Queries| Redis3
    
    NGINX -->|Static Content| UI
    
    classDef client fill:#e1f5fe
    classDef loadbalancer fill:#f3e5f5
    classDef service fill:#e8f5e8
    classDef redis fill:#fff3e0
    classDef ui fill:#fce4ec
    
    class Client client
    class NGINX loadbalancer
    class SearchSvc1,SearchSvc2,SearchSvc3 service
    class Redis1,Redis2,Redis3 redis
    class UI ui
```

### Component Overview

- **UI Container** - Modern web interface with scatter-gather result display (port 3010)
- **3 Redis instances** with RediSearch module (ports 6389, 6390, 6391)  
- **3 Node.js API services** - each performs scatter-gather queries across all Redis instances
- **NGINX load balancer** (port 8090) routing UI and API requests
- **Partitioned document datasets** - documents distributed evenly across Redis instances (6 each)
- **Scatter-gather search** - each search queries all instances and combines results

## Features

- **Scatter-gather search pattern** - distributed search across partitioned data
- **Document partitioning** - 18 documents evenly distributed across 3 Redis instances
- **Parallel query execution** - searches all instances simultaneously for complete results
- **Search result highlighting** - `<mark>` tags highlight matching terms across distributed results
- **Round-robin load balancing** via NGINX across search services
- **Instance statistics** - responses show contribution from each Redis instance
- **Fault tolerance** - system continues working even if individual Redis instances fail
- **Automatic data population** - each instance loads its assigned document partition on startup
- **Health monitoring** and distributed document listing endpoints

## Quick Start

1. **Navigate to the doc-search directory:**
   ```bash
   cd doc-search
   ```

2. **Start the load-balanced services:**
   ```bash
   docker-compose up --build
   ```

3. **Access the system:**
   - **Web UI**: `http://localhost:8090` (complete search interface)
   - **API Search**: `http://localhost:8090/api/search?q=docker`
   - **API Documents**: `http://localhost:8090/api/documents`
   - **API Health**: `http://localhost:8090/api/health`

## Services & Ports

### External Access Points
- **UI**: `http://localhost:3010` (direct UI access)
- **Load Balancer**: `http://localhost:8090` (main entry point)
- **Redis Instances**: `localhost:6389`, `localhost:6390`, `localhost:6391`

### API Endpoints
- **Search**: `GET /api/search?q=<query>` - Scatter-gather search across all Redis instances
- **Documents**: `GET /api/documents` - List all documents from all instances (scatter-gather)
- **Health**: `GET /api/health` - Service health and instance information

## Testing Load Balancing

### Using the Web UI
Open `http://localhost:8090` and use the search interface to see different instances responding.

### Using API calls
```bash
# Scatter-gather searches combine results from all Redis instances
curl "http://localhost:8090/api/search?q=test"
curl "http://localhost:8090/api/search?q=docker"
curl "http://localhost:8090/api/documents" 
curl "http://localhost:8090/api/health"
```

Each response includes:
- `servedBy`: Which search service handled the request
- `documentsInIndex`: Total documents across all Redis instances (18)
- `scatterGather.instanceStats`: Breakdown of results from each Redis instance
- `highlighting`: Search terms highlighted with `<mark>` tags across distributed results

## Document Distribution

The system partitions documents across Redis instances using a scatter-gather pattern:

- **Redis Instance 1** (6 documents): agile-development, database-design, microservices-architecture, software-security, clean-code-principles, version-control-git
- **Redis Instance 2** (6 documents): api-design, design-patterns, performance-optimization, software-testing-strategies, code-review-practices  
- **Redis Instance 3** (6 documents): cloud-computing-fundamentals, devops-cicd, software-architecture-patterns, solid-principles, containerization-docker, error-handling-logging

**Total**: 18 documents evenly distributed (6 per instance)

### Scatter-Gather Search Process

1. **Scatter**: Each search service queries all 3 Redis instances in parallel
2. **Gather**: Results are combined and returned as a unified response
3. **Complete Coverage**: Every search covers all 18 documents regardless of which search service handles the request
4. **Fault Tolerance**: System continues working even if individual Redis instances are unavailable

This architecture provides **horizontal scalability** while maintaining **complete search coverage** and **high availability**.

## Scatter-Gather Data Flow

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                         DETAILED SCATTER-GATHER FLOW                           │
└─────────────────────────────────────────────────────────────────────────────────┘

Step 1: Request Distribution
┌─────────┐    HTTP Request     ┌─────────┐    Load Balance    ┌─────────────┐
│ Client  │ ─── GET /search ──→ │ NGINX   │ ──── (1 of 3) ──→ │ Search Svc  │
│ Browser │     q=docker        │  :8090  │                    │    :3000    │
└─────────┘                     └─────────┘                    └─────────────┘

Step 2: Scatter Phase (Parallel Queries)
┌─────────────┐                                              ┌─────────────────┐
│ Search Svc  │                                              │ Promise.all([   │
│    :3000    │ ─────────────────────────────────────────── →│   query1,       │
└─────────────┘                                              │   query2,       │
       │                                                     │   query3        │
       ├── FT.SEARCH idx "docker" HIGHLIGHT... ──┐          │ ])              │
       ├── FT.SEARCH idx "docker" HIGHLIGHT... ──┼─────────→ └─────────────────┘
       └── FT.SEARCH idx "docker" HIGHLIGHT... ──┘
       │                    │                    │
   ┌───▼───┐            ┌───▼───┐            ┌───▼───┐
   │Redis 1│            │Redis 2│            │Redis 3│
   │ 6docs │            │ 6docs │            │ 6docs │
   │   ↓   │            │   ↓   │            │   ↓   │
   │1 match│            │1 match│            │2 match│
   └───────┘            └───────┘            └───────┘

Step 3: Gather Phase (Result Aggregation)
┌─────────────────────────────────────────────────────────────────────────────────┐
│ Results Collection & Combination:                                               │
│                                                                                 │
│ Redis 1: [1, "doc:devops-cicd", [...fields with <mark>docker</mark>...]]      │
│ Redis 2: [1, "doc:cloud-computing", [...fields with <mark>docker</mark>...]]  │
│ Redis 3: [2, "doc:containerization-docker", [...], "doc:microservices", [...]]│
│                                                                                 │
│ Combined: [4, "doc:devops-cicd", [...], "doc:cloud-computing", [...],         │
│              "doc:containerization-docker", [...], "doc:microservices", [...]] │
└─────────────────────────────────────────────────────────────────────────────────┘
                                        │
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│ Final Response with Metadata:                                                   │
│ {                                                                               │
│   "results": [...],                                                            │
│   "servedBy": "doc-search-2",                                                  │
│   "documentsInIndex": 18,                                                      │
│   "highlighting": true,                                                        │
│   "scatterGather": {                                                           │
│     "totalInstances": 3,                                                       │
│     "instanceStats": [                                                         │
│       {"instanceId": "1", "resultCount": 1, "documentsInIndex": 6},          │
│       {"instanceId": "2", "resultCount": 1, "documentsInIndex": 6},          │
│       {"instanceId": "3", "resultCount": 2, "documentsInIndex": 6}           │
│     ]                                                                          │
│   }                                                                            │
│ }                                                                              │
└─────────────────────────────────────────────────────────────────────────────────┘
```

## Testing Scatter-Gather Functionality

### Verify Document Distribution
```bash
# Check documents in each Redis instance
curl "http://localhost:8090/api/documents" | jq '.scatterGather.instanceStats'
```

Expected output:
```json
[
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
```

### Test Search Aggregation
```bash  
# Search for "docker" - should find results across multiple instances
curl "http://localhost:8090/api/search?q=docker" | jq '.scatterGather.instanceStats'

# Search for "testing" - should aggregate results from all instances
curl "http://localhost:8090/api/search?q=testing" | jq '.results[0], .scatterGather.totalResults'
```

### Verify Search Highlighting
```bash
# Check that highlighting works across distributed results
curl "http://localhost:8090/api/search?q=microservices" | grep -o "<mark>.*</mark>"
```

### PowerShell Testing Commands
```powershell
# Check document distribution
$response = Invoke-WebRequest "http://localhost:8090/api/documents"
($response.Content | ConvertFrom-Json).scatterGather.instanceStats

# Test search aggregation  
$response = Invoke-WebRequest "http://localhost:8090/api/search?q=docker"
$json = $response.Content | ConvertFrom-Json
Write-Output "Total Results: $($json.results[0])"
$json.scatterGather.instanceStats

# Verify highlighting across distributed results
$response = Invoke-WebRequest "http://localhost:8090/api/search?q=testing"
if($response.Content -match "<mark>") { 
    Write-Output "✓ Highlighting works in distributed results!" 
}
```
