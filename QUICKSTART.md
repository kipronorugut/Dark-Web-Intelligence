# Quick Start Guide

Get DarkWave up and running in 5 minutes.

## Prerequisites

- Node.js 20+ installed
- Docker and Docker Compose installed
- Basic terminal knowledge

## Step 1: Clone and Install

```bash
# Install dependencies
npm install
```

## Step 2: Start Infrastructure

```bash
# Start PostgreSQL, Redis, and MinIO
docker-compose up -d postgres redis minio

# Wait for services to be healthy (about 10 seconds)
docker-compose ps
```

## Step 3: Configure Environment

```bash
# Copy example environment file
cp .env.example .env

# Edit .env if needed (defaults work for local development)
```

## Step 4: Initialize Database

```bash
# Run migrations
npm run migrate

# (Optional) Seed with sample data
npm run seed
```

## Step 5: Start the Platform

```bash
# Development mode (with hot reload)
npm run dev

# Or production mode
npm run build
npm start
```

The API server will start on `http://localhost:3000`

## Step 6: Test the API

```bash
# Health check
curl http://localhost:3000/health

# Create an organization
curl -X POST http://localhost:3000/api/v1/orgs \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Corp",
    "primary_domain": "testcorp.com",
    "domains": ["testcorp.com"],
    "sector": "Technology"
  }'

# Search indicators (after ingesting data)
curl "http://localhost:3000/api/v1/indicators/search?emails=user@example.com"
```

## Step 7: Ingest Sample Data

```bash
# Run the example ingestion script
npx tsx examples/ingest-sample.ts
```

## Step 8: Query Exposure

```bash
# Get organization exposure score
curl "http://localhost:3000/api/v1/exposure/orgs/{org-id}"

# Get top exposed organizations
curl "http://localhost:3000/api/v1/exposure/top"
```

## Using MCP Server

To use the MCP server with an AI agent:

1. Start the MCP server:
```bash
START_MCP=true npm start
```

2. Configure your MCP client to connect to the server

3. Use tools like:
   - `intel.searchIndicators`
   - `intel.riskScore`
   - `intel.generateExposureBrief`

## Common Issues

### Database Connection Failed

```bash
# Check if PostgreSQL is running
docker-compose ps postgres

# Check logs
docker-compose logs postgres
```

### Redis Connection Failed

```bash
# Check if Redis is running
docker-compose ps redis

# Test connection
docker-compose exec redis redis-cli ping
```

### MinIO Connection Failed

```bash
# Check if MinIO is running
docker-compose ps minio

# Access MinIO console: http://localhost:9001
# Login: minioadmin / minioadmin
```

## Next Steps

1. **Read the Architecture**: See `ARCHITECTURE.md` for system design
2. **Explore the API**: Check `README.md` for API documentation
3. **Customize Parsers**: Modify `src/services/parsing/service.ts`
4. **Add Sources**: Create new connectors in `src/services/ingestion/`
5. **Configure Alerts**: Set up webhook integrations

## Development Tips

- **Hot Reload**: Use `npm run dev` for automatic restarts
- **Database Migrations**: Always run migrations after schema changes
- **Logs**: Check logs with `docker-compose logs -f api`
- **Database Access**: Connect with `psql -h localhost -U postgres -d darkwave`

## Production Deployment

For production:

1. Set strong `JWT_SECRET`
2. Use managed PostgreSQL (RDS, Cloud SQL, etc.)
3. Use managed Redis (ElastiCache, Cloud Memorystore, etc.)
4. Use S3-compatible storage (AWS S3, MinIO, etc.)
5. Set up monitoring and alerting
6. Configure backup and disaster recovery
7. Enable SSL/TLS for all connections

See `README.md` for more details.

