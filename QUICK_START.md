# Quick Start Guide

## Prerequisites

1. **Docker Desktop** must be installed and running
2. **Node.js 20+** installed
3. **npm** installed

## Starting the Platform

### Option 1: Using PowerShell Script (Windows)

```powershell
.\start-platform.ps1
```

### Option 2: Manual Steps

1. **Start Docker Desktop** (if not already running)

2. **Start Docker services:**
```bash
docker-compose up -d postgres redis minio
```

3. **Wait for services to be ready** (about 10-15 seconds)

4. **Run database migrations:**
```bash
npm run migrate
```

5. **Start the platform:**
```bash
npm run dev
```

## Verify It's Working

Once started, you should see:
```
API server started
DarkWave Intelligence Platform started successfully
```

Test the health endpoint:
```bash
curl http://localhost:3000/health
```

Or visit in browser: http://localhost:3000/health

## Troubleshooting

### Docker Desktop Not Running
- **Error**: `unable to connect to Docker daemon`
- **Solution**: Start Docker Desktop application

### Port Already in Use
- **Error**: `EADDRINUSE: address already in use :::3000`
- **Solution**: 
  - Stop any process using port 3000
  - Or change `API_PORT` in `.env` file

### Database Connection Failed
- **Error**: `Connection refused` or `ECONNREFUSED`
- **Solution**: 
  - Ensure Docker services are running: `docker-compose ps`
  - Wait a bit longer for PostgreSQL to fully start
  - Check database credentials in `.env`

### Migration Errors
- **Error**: `relation already exists`
- **Solution**: Database already migrated, this is OK - continue

## Next Steps

1. **Create an API token:**
```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@example.com", "api_key": "your-api-key"}'
```

2. **Create an organization:**
```bash
curl -X POST http://localhost:3000/api/v1/orgs \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Example Corp",
    "primary_domain": "example.com"
  }'
```

3. **Configure data sources** (see IMPLEMENTATION_GUIDE.md)

## Stopping the Platform

Press `Ctrl+C` in the terminal running `npm run dev`

To stop Docker services:
```bash
docker-compose down
```

