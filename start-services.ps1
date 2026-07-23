# Script Orkestrasi Layanan (Start Services)
$Root = $PSScriptRoot

Write-Host "Membangunkan AI Engine (FastAPI) di port 8000..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\backend'; if (Test-Path '.\.venv') { .\.venv\Scripts\activate } elseif (Test-Path '.\venv') { .\venv\Scripts\activate }; uvicorn main:app --host 0.0.0.0 --port 8000 --reload"

Write-Host "Membangunkan UI Service (Next.js) di port 3000..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\frontend'; npm run dev"

Write-Host "Seluruh layanan beroperasi. Buka http://localhost:3000" -ForegroundColor Green
