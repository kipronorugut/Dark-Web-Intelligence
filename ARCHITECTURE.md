# DarkWave Architecture

## System Overview

DarkWave is built as a modular, event-driven platform with clear separation of concerns.

## Component Architecture

### 1. Ingestion Layer

**Service**: `services/ingestion/orchestrator.ts`

**Responsibilities:**
- Manages ingestion jobs via BullMQ
- Coordinates connectors (stealer logs, Telegram, feeds)
- Stores raw artefacts in data lake
- Emits parsing events

**Key Components:**
- `ingestionQueue` - Job queue for ingestion tasks
- `ingestionWorker` - Processes ingestion jobs
- Connectors: `ingestFile()`, `ingestMessage()`, `ingestFeed()`

**Data Flow:**
```
External Source → Ingestion Job → Data Lake → Parsing Queue
```

### 2. Parsing Layer

**Service**: `services/parsing/service.ts`

**Responsibilities:**
- Extracts structured indicators from raw artefacts
- Parses emails, domains, IPs, credentials
- Creates indicator records
- Links indicators to sightings

**Key Components:**
- `parsingQueue` - Job queue for parsing tasks
- `parsingWorker` - Processes parsing jobs
- Parsers: `parseFile()`, `parseMessage()`, `parseFeed()`

**Data Flow:**
```
Artefact → Parser → Indicators + Sightings → Database
```

### 3. Enrichment Layer

**Service**: `services/enrichment/service.ts`

**Responsibilities:**
- Entity resolution (deduplication)
- Organization mapping (domain → org)
- Risk score calculation per indicator
- Metadata enrichment

**Key Components:**
- `enrichmentQueue` - Job queue for enrichment tasks
- `enrichmentWorker` - Processes enrichment jobs
- Functions: `enrichIndicator()`, `mapDomainToOrganization()`

**Data Flow:**
```
Indicators → Enrichment → Organization Mapping → Risk Scoring
```

### 4. Risk Scoring Layer

**Service**: `services/risk-scoring/service.ts`

**Responsibilities:**
- Calculates exposure scores per organization
- Tracks score trends (delta vs previous period)
- Generates score breakdowns
- Stores scores in `org_exposure_scores` table

**Scoring Formula:**
```
Score = Credential Exposure (0-40) +
        High Severity Sightings (0-30) +
        Unique Indicators (0-15) +
        Recency Factor (0-10) +
        Actor Reputation (0-5)
```

**Data Flow:**
```
Organization + Sightings → Score Calculation → org_exposure_scores
```

### 5. Data Storage

#### Data Lake (Bronze)
- **Technology**: MinIO/S3-compatible
- **Purpose**: Raw artefact storage
- **Structure**: `raw/{sourceId}/{year}/{month}/{day}/{filename}`
- **Use Cases**: Forensic replay, compliance, new parser development

#### Data Warehouse (Silver/Gold)
- **Technology**: PostgreSQL
- **Purpose**: Structured analytics and queries
- **Tables**: organizations, indicators, sightings, scores
- **Use Cases**: API queries, reporting, dashboards

#### Graph Database (Future)
- **Technology**: Neo4j (planned)
- **Purpose**: Relationship mapping
- **Use Cases**: Campaign clustering, actor linking, lateral pivots

#### Vector Store (Future)
- **Technology**: Pinecone/Weaviate (planned)
- **Purpose**: Semantic search
- **Use Cases**: LLM-powered threat hunting, chatter analysis

### 6. API Layer

**Service**: `api/server.ts`

**Technology**: Fastify

**Endpoints:**
- `/api/v1/orgs` - Organization management
- `/api/v1/indicators` - Indicator search and details
- `/api/v1/exposure` - Exposure scores and history

**Features:**
- JWT authentication
- Rate limiting
- CORS support
- Structured error handling

### 7. MCP Layer

**Service**: `mcp/server.ts`

**Technology**: Model Context Protocol SDK

**Tools:**
- `intel.searchIndicators` - Search for exposed indicators
- `intel.riskScore` - Get organization risk score
- `intel.graphNeighbors` - Get related graph nodes
- `intel.generateExposureBrief` - Generate exposure reports

**Use Cases:**
- AI agent integration
- Automated SOC workflows
- LLM-powered analysis

## Data Models

### Core Entities

```
Organization
├── id (UUID)
├── name
├── domains[]
└── sector

Indicator
├── id (UUID)
├── indicator_type (EMAIL, DOMAIN, IP, etc.)
├── value
├── global_risk_score
└── timestamps

Sighting
├── id (UUID)
├── indicator_id → Indicator
├── artefact_id → Artefact
├── org_id → Organization (optional)
├── severity
└── confidence

Artefact
├── id (UUID)
├── source_id → Source
├── storage_uri (S3 path)
└── metadata

Source
├── id (UUID)
├── name
├── source_type
└── reliability
```

## Event Flow

### Ingestion Flow

```
1. External data arrives
2. Ingestion job created
3. Data stored in lake
4. Artefact record created
5. Parsing job queued
6. Parsers extract indicators
7. Indicators + sightings created
8. Enrichment job queued
9. Organization mapping
10. Risk scores updated
```

### Query Flow

```
1. API/MCP request
2. Query database (warehouse)
3. Join indicators + sightings + orgs
4. Apply filters
5. Return results
```

## Scalability Considerations

### Horizontal Scaling

- **Workers**: Multiple ingestion/parsing/enrichment workers
- **API**: Stateless API servers behind load balancer
- **Database**: Read replicas for queries

### Performance Optimization

- **Indexes**: Strategic indexes on frequently queried columns
- **Partitioning**: Time-based partitioning for sightings
- **Caching**: Redis for frequently accessed data
- **Batch Processing**: Bulk operations for large datasets

### Monitoring

- **Metrics**: Prometheus metrics for throughput, latency
- **Logging**: Structured logs with correlation IDs
- **Tracing**: OpenTelemetry for request tracing
- **Alerts**: Alert on processing failures, high latency

## Security Architecture

### Access Control

- **RBAC**: Role-based access control (admin, analyst, viewer)
- **Tenant Isolation**: All queries scoped by organization
- **API Keys**: Per-client API keys with rate limits

### Data Protection

- **Encryption**: At-rest encryption for data lake
- **PII Masking**: Credentials masked in logs
- **Audit Logs**: All access logged with user context

### Compliance

- **Data Retention**: Configurable retention policies
- **Right to Deletion**: Support for data deletion requests
- **Access Logs**: Complete audit trail

## Deployment Architecture

### Development

```
Local Machine
├── PostgreSQL (Docker)
├── Redis (Docker)
├── MinIO (Docker)
└── Node.js (Local)
```

### Production

```
Kubernetes Cluster
├── API Pods (Stateless)
├── Worker Pods (Ingestion, Parsing, Enrichment)
├── PostgreSQL (Managed)
├── Redis Cluster
├── MinIO/S3 (Managed)
└── Load Balancer
```

## Future Enhancements

1. **Graph Database Integration**
   - Neo4j for relationship queries
   - Campaign clustering
   - Actor profiling

2. **Vector Search**
   - Semantic search over chatter
   - LLM-powered threat hunting
   - Similarity matching

3. **Real-time Streaming**
   - Kafka for real-time ingestion
   - WebSocket API for live updates
   - Event-driven alerting

4. **Advanced ML**
   - Anomaly detection
   - Predictive scoring
   - Automated classification

