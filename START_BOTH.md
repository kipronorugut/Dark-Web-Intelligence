# Starting Both Frontend and Backend

## Quick Start

You need to run both the backend API and frontend in separate terminals:

### Terminal 1: Backend API
```bash
npm run dev
```
Backend will run on: **http://localhost:3001**

### Terminal 2: Frontend
```bash
npm run dev:frontend
```
Frontend will run on: **http://localhost:3000**

## Port Configuration

- **Backend API**: Port 3001 (configurable via `API_PORT` env var)
- **Frontend**: Port 3000 (Next.js default)
- **API URL**: Frontend is configured to call backend at `http://localhost:3001`

## Environment Variables

Create `.env.local` for frontend:
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXTAUTH_SECRET=your-secret-here
NEXTAUTH_URL=http://localhost:3000
```

Backend uses environment variables from `.env` or defaults:
- `API_PORT=3001` (default)
- `JWT_SECRET=change-me-in-production` (default)

## Troubleshooting

### Backend not starting
1. Check if port 3001 is available
2. Check for TypeScript compilation errors
3. Ensure database and other services are running

### Frontend can't connect to backend
1. Verify backend is running on port 3001
2. Check `NEXT_PUBLIC_API_URL` in `.env.local`
3. Check browser console for CORS errors

### Port conflicts
- If port 3000 is taken, change Next.js port: `npm run dev:frontend -- -p 3002`
- If port 3001 is taken, set `API_PORT=3002` and update `NEXT_PUBLIC_API_URL`

