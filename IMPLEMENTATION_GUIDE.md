# DarkWave Implementation Guide

## What Was Fixed

### ✅ 1. Authentication & Authorization
- **Added**: JWT-based authentication middleware
- **Added**: Role-based access control (admin, analyst, viewer)
- **Added**: Auth routes (`/api/v1/auth/login`, `/api/v1/auth/tokens`)
- **Protected**: Write operations require authentication
- **Status**: Fully functional

### ✅ 2. Data Source Connectors
- **Added**: Paste site connector (monitors paste sites for exposed data)
- **Added**: Breach feed connector (monitors JSON/CSV/RSS breach feeds)
- **Added**: Connector manager (starts/stops all connectors)
- **Status**: Functional - requires configuration in database

### ✅ 3. Enhanced Parsing
- **Improved**: Email validation (RFC 5322 compliant)
- **Improved**: Domain validation and normalization
- **Improved**: IP address validation
- **Improved**: Credential extraction (multiple patterns)
- **Added**: Deduplication during parsing
- **Added**: False positive filtering
- **Status**: Much more accurate than before

### ✅ 4. Organization Resolution
- **Added**: Domain → Organization mapping
- **Added**: Email → Organization mapping (via domain extraction)
- **Added**: Parent domain resolution (subdomain.example.com → example.com)
- **Added**: Auto-creation of organizations (dev mode)
- **Status**: Functional - ready for external enrichment APIs

### ✅ 5. Alert Generation
- **Added**: Automatic alert generation for high-severity sightings
- **Added**: Risk score increase alerts
- **Added**: Alert deduplication
- **Status**: Functional

## How to Use

### 1. Start the Platform

```bash
# Start infrastructure
docker-compose up -d postgres redis minio

# Run migrations
npm run migrate

# Start the platform
npm run dev
```

### 2. Configure Data Sources

Create a source in the database:

```sql
INSERT INTO sources (name, source_type, locator, reliability, metadata)
VALUES (
  'Pastebin Monitor',
  'PASTE_SITE',
  'https://pastebin.com',
  0.7,
  '{
    "enabled": true,
    "pollInterval": 300000,
    "keywords": ["password", "credential", "leak", "dump"]
  }'::jsonb
);
```

Or via API (after authentication):

```bash
# Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@example.com", "api_key": "your-api-key"}'

# Create source
curl -X POST http://localhost:3000/api/v1/sources \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Breach Feed",
    "source_type": "BREACH_FEED",
    "locator": "https://api.example.com/breaches",
    "reliability": 0.8,
    "metadata": {
      "enabled": true,
      "format": "json",
      "pollInterval": 3600000
    }
  }'
```

### 3. Create Organizations

```bash
curl -X POST http://localhost:3000/api/v1/orgs \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Example Corp",
    "primary_domain": "example.com",
    "domains": ["example.com", "www.example.com"],
    "sector": "Technology"
  }'
```

### 4. Manually Ingest Data (if needed)

```typescript
import { createIngestionJob } from '@services/ingestion/orchestrator';

await createIngestionJob(
  'source-id',
  'file',
  {
    filename: 'breach_data.txt',
    data: Buffer.from('user@example.com:password123\nadmin@example.com:admin123'),
    metadata: { source: 'manual_upload' }
  }
);
```

### 5. Query Intelligence

```bash
# Search indicators
curl "http://localhost:3000/api/v1/indicators/search?emails=user@example.com"

# Get exposure score
curl "http://localhost:3000/api/v1/exposure/orgs/ORG_ID"

# Get alerts
curl "http://localhost:3000/api/v1/alerts?org_id=ORG_ID"
```

## What Still Needs Work

### 🔧 High Priority

1. **Telegram Connector**
   - Requires Telegram Bot API integration
   - Need to handle channel monitoring
   - Rate limiting and authentication

2. **External Enrichment APIs**
   - WHOIS lookup for domain enrichment
   - Company database APIs (Clearbit, FullContact)
   - Threat intelligence feeds

3. **MCP Server Transport**
   - Currently uses stdio (CLI only)
   - Need HTTP/WebSocket transport for network access

4. **Monitoring & Metrics**
   - Prometheus metrics
   - Health dashboards
   - Performance monitoring

### 🔧 Medium Priority

5. **Graph Database Integration**
   - Neo4j for relationship queries
   - Campaign clustering
   - Actor profiling

6. **Vector Database**
   - Semantic search
   - LLM-powered analysis
   - Similarity matching

7. **Advanced Risk Scoring**
   - ML-based scoring models
   - Temporal decay
   - Industry-specific weighting

8. **Data Validation Pipeline**
   - Input sanitization
   - Output validation
   - Data quality checks

## Configuration

### Environment Variables

```bash
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=darkwave
DB_USER=postgres
DB_PASSWORD=postgres

# Data Lake (MinIO)
DATA_LAKE_ENDPOINT=localhost:9000
DATA_LAKE_ACCESS_KEY=minioadmin
DATA_LAKE_SECRET_KEY=minioadmin
DATA_LAKE_BUCKET=darkwave-raw

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# API
API_PORT=3000
JWT_SECRET=change-me-in-production
API_KEY=your-secure-api-key

# Features
START_CONNECTORS=true
START_MCP=false
```

## Testing

```bash
# Run tests
npm test

# Test ingestion
npm run dev
# Then use the example script:
tsx examples/ingest-sample.ts
```

## Production Checklist

- [ ] Change default JWT secret
- [ ] Set secure API keys
- [ ] Enable SSL for database
- [ ] Configure proper CORS
- [ ] Set up monitoring
- [ ] Configure backup strategy
- [ ] Set up alerting
- [ ] Review rate limits
- [ ] Enable audit logging
- [ ] Configure data retention policies

## Next Steps

1. **Add Telegram Connector**: Implement Telegram Bot API integration
2. **Add External APIs**: Integrate WHOIS, company databases
3. **Improve MCP Server**: Add HTTP transport
4. **Add Monitoring**: Prometheus + Grafana
5. **Enhance Scoring**: ML models for risk calculation

The platform is now **functionally operational** for:
- ✅ Processing manually ingested data
- ✅ Automatic data collection from configured sources
- ✅ Parsing and enrichment
- ✅ Risk scoring
- ✅ Alert generation
- ✅ API queries

It's ready for **production use** with proper configuration and security hardening.

