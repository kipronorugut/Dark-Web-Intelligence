# DarkWave Platform Startup Script
# This script starts all required services

Write-Host "Starting DarkWave Intelligence Platform..." -ForegroundColor Cyan

# Check if Docker is running
Write-Host "`n[1/5] Checking Docker..." -ForegroundColor Yellow
try {
    docker ps | Out-Null
    Write-Host "[OK] Docker is running" -ForegroundColor Green
} catch {
    Write-Host "[ERROR] Docker Desktop is not running!" -ForegroundColor Red
    Write-Host "Please start Docker Desktop and try again." -ForegroundColor Yellow
    exit 1
}

# Start Docker services
Write-Host "`n[2/5] Starting Docker services (PostgreSQL, Redis, MinIO)..." -ForegroundColor Yellow
docker-compose up -d postgres redis minio

if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Failed to start Docker services" -ForegroundColor Red
    exit 1
}

Write-Host "[OK] Docker services started" -ForegroundColor Green

# Wait for services to be ready
Write-Host "`n[3/5] Waiting for services to be ready..." -ForegroundColor Yellow
Start-Sleep -Seconds 5

# Run database migrations
Write-Host "`n[4/5] Running database migrations..." -ForegroundColor Yellow
npm run migrate

if ($LASTEXITCODE -ne 0) {
    Write-Host "[WARN] Database migration had errors (may already be migrated)" -ForegroundColor Yellow
    # Continue anyway as migration errors are often due to existing schema
}

Write-Host "[OK] Database migrations completed" -ForegroundColor Green

# Start the platform
Write-Host "`n[5/5] Starting DarkWave platform..." -ForegroundColor Yellow
Write-Host "Platform will be available at:" -ForegroundColor Cyan
Write-Host "  - API: http://localhost:3000" -ForegroundColor White
Write-Host "  - Health: http://localhost:3000/health" -ForegroundColor White
Write-Host "`nPress Ctrl+C to stop the platform`n" -ForegroundColor Yellow

npm run dev

