# Frontend Setup Guide

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create environment file:**
   Create `.env.local` in the project root:
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:3000
   NEXTAUTH_SECRET=your-random-secret-key-here
   NEXTAUTH_URL=http://localhost:3001
   ```

3. **Start the backend API:**
   ```bash
   npm run dev
   ```

4. **Start the frontend:**
   ```bash
   npm run dev:frontend
   ```

5. **Access the application:**
   - Frontend: http://localhost:3001
   - Backend API: http://localhost:3000

## Authentication

### Development Mode
- Any email/password combination is accepted
- You can also use API key authentication

### Production
- Configure proper authentication in the backend
- Set a strong `NEXTAUTH_SECRET` value
- Update `NEXTAUTH_URL` to your production domain

## Features Overview

### Dashboard (`/dashboard`)
- Platform overview metrics
- System health status
- Top exposed organizations
- Quick access to key features

### Organizations (`/organizations`)
- List all organizations
- Create new organizations
- View organization details
- Search and filter organizations

### Indicators (`/indicators`)
- Search for exposed indicators
- Filter by domains, emails, IPs, or organization
- View indicator details and sightings
- Risk score visualization

### Exposure (`/exposure`)
- View organization exposure scores
- Historical exposure tracking
- Risk breakdown analysis
- Trend visualization

### Monitoring (`/monitoring`)
- Real-time system health monitoring
- Service status (Database, Data Lake)
- API endpoint information
- Platform configuration details

## Troubleshooting

### Frontend won't start
- Ensure Node.js 18+ is installed
- Check that all dependencies are installed: `npm install`
- Verify `.env.local` file exists with required variables

### Authentication not working
- Verify backend API is running on the correct port
- Check `NEXT_PUBLIC_API_URL` matches your backend URL
- Ensure `NEXTAUTH_SECRET` is set

### API requests failing
- Check backend API is running and accessible
- Verify CORS is configured correctly in backend
- Check browser console for error messages

### Styling issues
- Ensure Tailwind CSS is properly configured
- Clear `.next` cache: `rm -rf .next`
- Rebuild: `npm run build:frontend`

## Development Tips

- Use browser DevTools to inspect API requests
- Check console for helpful debug messages (in dev mode)
- API client automatically includes auth tokens
- All protected routes require authentication

## Production Deployment

1. Build the frontend:
   ```bash
   npm run build:frontend
   ```

2. Set production environment variables:
   - `NEXT_PUBLIC_API_URL`: Production API URL
   - `NEXTAUTH_SECRET`: Strong random secret
   - `NEXTAUTH_URL`: Production frontend URL

3. Start the production server:
   ```bash
   npm run start:frontend
   ```

## Architecture

- **Framework**: Next.js 14 (App Router)
- **Authentication**: NextAuth.js v4
- **Styling**: Tailwind CSS with custom design system
- **State Management**: React hooks + NextAuth session
- **API Client**: Custom fetch wrapper with auth token injection

