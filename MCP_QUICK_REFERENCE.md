# Docker MCP Toolkit - Quick Reference

## Build & Run Commands

```bash
# Build MCP server image
npm run docker:build:mcp

# Run MCP server locally (dev)
npm run dev:mcp

# Run MCP server (production build)
npm run build:mcp && npm run start:mcp

# Run via Docker Compose
docker-compose up mcp

# Run standalone Docker container
npm run docker:run:mcp
```

## Docker Compose Services

```bash
# Start all infrastructure
docker-compose up -d postgres redis minio

# Start MCP server
docker-compose up mcp

# View MCP logs
docker-compose logs -f mcp

# Stop all services
docker-compose down
```

## Environment Variables

Required for MCP server:
- `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`
- `REDIS_HOST`, `REDIS_PORT`
- `DATA_LAKE_ENDPOINT`, `DATA_LAKE_ACCESS_KEY`, `DATA_LAKE_SECRET_KEY`

## MCP Tools Available

1. `intel.searchIndicators` - Search exposed indicators
2. `intel.riskScore` - Get organization risk score
3. `intel.graphNeighbors` - Get graph relationships
4. `intel.generateExposureBrief` - Generate exposure reports

## Files Created

- `Dockerfile.mcp` - MCP server Docker image
- `src/mcp/index.ts` - MCP server entry point
- `mcp-manifest.json` - Docker MCP Toolkit manifest
- `docker-compose.yml` - Updated with MCP service
- `DOCKER_MCP_SETUP.md` - Complete setup guide

## Next Steps

1. Enable Docker MCP Toolkit in Docker Desktop
2. Build the image: `npm run docker:build:mcp`
3. Start services: `docker-compose up -d postgres redis minio`
4. Run migrations: `npm run migrate`
5. Start MCP: `docker-compose up mcp`
6. Connect to your AI client (Cursor/Claude)

See [DOCKER_MCP_SETUP.md](./DOCKER_MCP_SETUP.md) for detailed instructions.

