$ErrorActionPreference = "Stop"

Set-Location $PSScriptRoot

if (-not (Test-Path "backend\.venv\Scripts\python.exe")) {
    Write-Host "Creating backend virtual environment..."
    python -m venv backend\.venv
}

Write-Host "Installing backend dependencies..."
& backend\.venv\Scripts\python.exe -m pip install --quiet --upgrade pip
& backend\.venv\Scripts\python.exe -m pip install --quiet -r backend\requirements.txt

if (-not (Test-Path "frontend\node_modules")) {
    Write-Host "Installing frontend dependencies..."
    npm.cmd install --prefix frontend
}

if (-not (Test-Path "node_modules\concurrently")) {
    Write-Host "Installing root dependencies..."
    npm.cmd install
}

Write-Host "Starting backend and frontend..."
Write-Host "Frontend: http://localhost:5173"
Write-Host "API docs: http://localhost:8000/docs"
npm.cmd run dev:win
