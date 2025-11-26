# Scatter-Gather Document Search

A containerized distributed document search system with load balancing and a modern web UI.

## Project Description

This project demonstrates a distributed document search architecture with separate UI and API services. It includes 3 independent document search instances, each with its own Redis database, plus a dedicated UI container. An NGINX reverse proxy handles routing between the UI and load-balanced API services.

## Architecture

- **UI Container** - Modern web interface (port 3010)
- **3 Redis instances** with RediSearch module (ports 6389, 6390, 6391)  
- **3 Node.js API services** (each connected to its dedicated Redis instance)
- **NGINX load balancer** (port 8090) routing UI and API requests
- **Identical document datasets** - each instance contains all documents for true redundancy

## Features

- **Round-robin load balancing** via NGINX
- **Replicated data stores** - each instance has identical complete dataset
- **Instance identification** - responses show which service handled the request
- **Automatic data population** - each instance loads its document subset on startup
- **Health monitoring** and document listing endpoints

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
- **Search**: `GET /api/search?q=<query>` - Search across documents
- **Documents**: `GET /api/documents` - List documents in the responding instance  
- **Health**: `GET /api/health` - Service health and instance information

## Testing Load Balancing

### Using the Web UI
Open `http://localhost:8090` and use the search interface to see different instances responding.

### Using API calls
```bash
# Multiple searches will hit different instances
curl "http://localhost:8090/api/search?q=test"
curl "http://localhost:8090/api/documents" 
curl "http://localhost:8090/api/health"
```

Each response includes:
- `servedBy`: Which instance handled the request
- `documentsInIndex`: Number of documents in that instance
- Different document subsets per instance

## Document Distribution

The system replicates all documents to each instance:
- **All Instances**: Complete set of 18 documents (agile-development, api-design, clean-code-principles, cloud-computing-fundamentals, code-review-practices, containerization-docker, database-design, design-patterns, devops-cicd, error-handling-logging, microservices-architecture, performance-optimization, software-architecture-patterns, software-security, software-testing-strategies, solid-principles, test-driven-development, version-control-git)

This simulates a realistic load-balanced system where each node maintains an identical complete dataset for redundancy and high availability.
