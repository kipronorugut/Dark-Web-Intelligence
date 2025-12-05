# Docker MCP Toolkit Setup Guide

This guide explains how to use the DarkWave Intelligence MCP server with Docker MCP Toolkit.

## Overview

The Docker MCP Toolkit is integrated into Docker Desktop and provides a management interface for discovering, configuring, and running MCP servers. This makes it easy to connect DarkWave Intelligence to AI agents like Claude, Cursor, and others.

## Prerequisites

1. **Docker Desktop** (latest version) - [Download here](https://www.docker.com/products/docker-desktop)
2. **Node.js 20+** (for local development)
3. **Docker Compose** (included with Docker Desktop)

## Step 1: Enable Docker MCP Toolkit

1. Open **Docker Desktop**
2. Go to **Settings** (gear icon)
3. Navigate to **Beta features** (or **Features in development**)
4. Enable **"MCP Toolkit"**
5. Click **Apply & Restart**

## Step 2: Build the MCP Server Image

### Option A: Using npm script

```bash
npm run docker:build:mcp
```

### Option B: Using Docker directly

```bash
docker build -f Dockerfile.mcp -t darkwave-intelligence-mcp:latest .
```

### Option C: Using Docker Compose

```bash
docker-compose build mcp
```

## Step 3: Start Required Services

The MCP server requires PostgreSQL, Redis, and MinIO to be running:

```bash
# Start infrastructure services
docker-compose up -d postgres redis minio

# Wait for services to be healthy (about 10-15 seconds)
docker-compose ps
```

## Step 4: Run Database Migrations

Before using the MCP server, initialize the database:

```bash
npm run migrate
```

## Step 5: Configure MCP Server in Docker Desktop

### Method 1: Using Docker Compose (Recommended)

The `docker-compose.yml` includes a pre-configured MCP service:

```bash
# Start MCP server via Docker Compose
docker-compose up mcp
```

### Method 2: Manual Docker Run

```bash
docker run -it --rm \
  --name darkwave-mcp \
  --network darkweb_default \
  -e DB_HOST=postgres \
  -e DB_PORT=5432 \
  -e DB_NAME=darkwave \
  -e DB_USER=postgres \
  -e DB_PASSWORD=postgres \
  -e REDIS_HOST=redis \
  -e REDIS_PORT=6379 \
  -e DATA_LAKE_ENDPOINT=minio:9000 \
  -e DATA_LAKE_ACCESS_KEY=minioadmin \
  -e DATA_LAKE_SECRET_KEY=minioadmin \
  darkwave-intelligence-mcp:latest
```

### Method 3: Using Docker MCP Toolkit UI

1. Open **Docker Desktop**
2. Navigate to **MCP Catalog** (in the left sidebar)
3. Click **"Add Custom Server"** or **"Import from Dockerfile"**
4. Select `Dockerfile.mcp` from your project directory
5. Configure environment variables (see Configuration section below)
6. Click **"Start Server"**

## Step 6: Connect to AI Clients

### Cursor IDE

1. Open Cursor Settings
2. Navigate to **Features** → **MCP**
3. Add new MCP server:
   - **Name**: `darkwave-intelligence`
   - **Command**: `docker run -i --rm darkwave-intelligence-mcp:latest`
   - **Environment Variables**: (see Configuration section)

### Claude Desktop

1. Edit `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or `%APPDATA%\Claude\claude_desktop_config.json` (Windows)
2. Add server configuration:

```json
{
  "mcpServers": {
    "darkwave-intelligence": {
      "command": "docker",
      "args": [
        "run",
        "-i",
        "--rm",
        "--network", "darkweb_default",
        "-e", "DB_HOST=postgres",
        "-e", "DB_NAME=darkwave",
        "-e", "DB_USER=postgres",
        "-e", "DB_PASSWORD=postgres",
        "-e", "REDIS_HOST=redis",
        "-e", "DATA_LAKE_ENDPOINT=minio:9000",
        "-e", "DATA_LAKE_ACCESS_KEY=minioadmin",
        "-e", "DATA_LAKE_SECRET_KEY=minioadmin",
        "darkwave-intelligence-mcp:latest"
      ]
    }
  }
}
```

## Configuration

### Required Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `DB_HOST` | PostgreSQL host | `postgres` | Yes |
| `DB_PORT` | PostgreSQL port | `5432` | No |
| `DB_NAME` | Database name | `darkwave` | Yes |
| `DB_USER` | Database user | `postgres` | Yes |
| `DB_PASSWORD` | Database password | - | Yes |
| `REDIS_HOST` | Redis host | `redis` | Yes |
| `REDIS_PORT` | Redis port | `6379` | No |
| `DATA_LAKE_ENDPOINT` | S3 endpoint | `minio:9000` | Yes |
| `DATA_LAKE_ACCESS_KEY` | S3 access key | - | Yes |
| `DATA_LAKE_SECRET_KEY` | S3 secret key | - | Yes |

### Optional Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `LOG_LEVEL` | Logging level | `info` |
| `LOG_PRETTY` | Pretty print logs | `false` |

## Available MCP Tools

Once connected, the following tools are available:

### `intel.searchIndicators`
Search for exposed indicators (emails, domains, IPs) across dark web sources.

**Parameters:**
- `domains` (array): List of domains to search
- `emails` (array): List of email addresses to search
- `ips` (array): List of IP addresses to search
- `orgName` (string): Filter by organization name
- `timeRange` (object): Filter by date range

### `intel.riskScore`
Get exposure risk score for an organization.

**Parameters:**
- `orgName` (string): Organization name (required)
- `orgId` (string): Organization UUID (alternative to orgName)

### `intel.graphNeighbors`
Get related nodes in the intelligence graph.

**Parameters:**
- `nodeType` (string): Type of node (`organization`, `indicator`, `actor`, `campaign`)
- `nodeId` (string): Node identifier (required)
- `depth` (number): Graph traversal depth (1-3, default: 1)

### `intel.generateExposureBrief`
Generate a comprehensive exposure report.

**Parameters:**
- `orgId` (string): Organization UUID (required)
- `timeRange` (object): Optional date range filter
- `format` (string): Output format (`json`, `html`, `markdown`, default: `json`)

## Development Workflow

### Local Development (without Docker)

```bash
# Start infrastructure
docker-compose up -d postgres redis minio

# Run migrations
npm run migrate

# Start MCP server in development mode
npm run dev:mcp
```

### Testing MCP Server

```bash
# Build and test locally
npm run build:mcp
npm run start:mcp

# Or test with Docker
npm run docker:build:mcp
npm run docker:run:mcp
```

## Troubleshooting

### MCP Server Not Starting

1. **Check Docker is running:**
   ```bash
   docker ps
   ```

2. **Verify infrastructure services:**
   ```bash
   docker-compose ps
   ```

3. **Check MCP server logs:**
   ```bash
   docker-compose logs mcp
   ```

### Database Connection Issues

- Ensure PostgreSQL is healthy: `docker-compose ps postgres`
- Verify connection string matches docker-compose network
- Check database credentials in environment variables

### Network Issues

If running MCP server in a separate container, ensure it's on the same Docker network:

```bash
# Create network if needed
docker network create darkweb_default

# Connect container to network
docker run --network darkweb_default ...
```

### Permission Issues

The MCP server runs as non-root user (`nodejs:1001`). If you encounter permission issues:

1. Check file ownership in the container
2. Verify volume mounts have correct permissions
3. Review Dockerfile user configuration

## Publishing to Docker MCP Catalog

To publish your MCP server to the Docker MCP Catalog:

1. **Tag and push to Docker Hub:**
   ```bash
   docker tag darkwave-intelligence-mcp:latest yourusername/darkwave-intelligence-mcp:latest
   docker push yourusername/darkwave-intelligence-mcp:latest
   ```

2. **Submit to Docker MCP Catalog:**
   - Follow Docker's submission process
   - Include `mcp-manifest.json` in your repository
   - Provide documentation and examples

## Security Considerations

- **Never commit secrets** to version control
- Use Docker secrets or environment variable management
- Run containers as non-root user (already configured)
- Limit container resource usage
- Use Docker network isolation
- Regularly update base images

## Next Steps

1. **Ingest sample data:**
   ```bash
   npx tsx examples/ingest-sample.ts
   ```

2. **Test MCP tools** through your AI client

3. **Create organizations** and start monitoring:
   ```bash
   curl -X POST http://localhost:3000/api/v1/orgs \
     -H "Content-Type: application/json" \
     -d '{"name": "Example Corp", "primary_domain": "example.com"}'
   ```

4. **Query exposure data** using MCP tools

## Additional Resources

- [Docker MCP Toolkit Documentation](https://docs.docker.com/ai/mcp-catalog-and-toolkit/)
- [Model Context Protocol Specification](https://modelcontextprotocol.io/)
- [DarkWave Architecture Guide](./ARCHITECTURE.md)
- [API Documentation](./README.md)

