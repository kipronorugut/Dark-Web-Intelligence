# Quick Fix: Backend Not Starting

## The Problem
The backend API server is not running, causing 404 errors when the frontend tries to authenticate.

## Solution

### Step 1: Check if Backend Dependencies are Running
The backend needs:
- PostgreSQL database
- Redis (optional)
- MinIO/S3 (optional)

Start them with Docker:
```bash
docker-compose up -d postgres redis minio
```

### Step 2: Start the Backend
In a **new terminal window**, run:
```bash
npm run dev
```

You should see output like:
```
Starting DarkWave Intelligence Platform
API server started on port 3001
```

### Step 3: Verify Backend is Running
Test the health endpoint:
```bash
curl http://localhost:3001/health
```

Or in PowerShell:
```powershell
Invoke-WebRequest -Uri "http://localhost:3001/health" -UseBasicParsing
```

### Step 4: Try Authentication Again
Once the backend is running, try signing in again from the frontend.

## Troubleshooting

### Backend won't start
1. Check for TypeScript errors: `npm run build`
2. Check database connection: Ensure PostgreSQL is running
3. Check port 3001 is available: `netstat -ano | findstr :3001`

### Still getting 404
1. Verify backend is on port 3001: Check terminal output
2. Check `.env.local` has: `NEXT_PUBLIC_API_URL=http://localhost:3001`
3. Restart frontend after changing config

### Database connection errors
Run migrations first:
```bash
npm run migrate
```

