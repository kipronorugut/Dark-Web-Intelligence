# Start Backend API Server
# This script starts the backend with proper error handling

Write-Host "Starting DarkWave Backend API..." -ForegroundColor Cyan

# Check if port 3001 is available
$portInUse = Get-NetTCPConnection -LocalPort 3001 -ErrorAction SilentlyContinue
if ($portInUse) {
    Write-Host "⚠ Port 3001 is already in use!" -ForegroundColor Yellow
    Write-Host "Stopping existing processes..." -ForegroundColor Yellow
    Get-Process -Id $portInUse.OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force
    Start-Sleep -Seconds 2
}

# Set environment variables
$env:API_PORT = "3001"
$env:NODE_ENV = "development"

Write-Host "Backend will run on: http://localhost:3001" -ForegroundColor Green
Write-Host "Press Ctrl+C to stop the server" -ForegroundColor Gray
Write-Host ""

# Start the backend
npm run dev

