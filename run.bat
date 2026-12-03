@echo off
title MediScan AI - Running Full Application
echo ===================================================
echo        Starting MediScan AI Healthcare Platform
echo ===================================================
echo.
echo [1/3] Starting FastAPI Backend on port 8000...
start "MediScan Backend (FastAPI)" cmd /k ".\backend\venv\Scripts\uvicorn.exe backend.app.main:app --host 127.0.0.1 --port 8000 --reload"

echo [2/3] Waiting for backend to initialize...
timeout /t 3 /nobreak > nul

echo [3/3] Starting Next.js Frontend on port 3000...
start "MediScan Frontend (Next.js)" cmd /k "npm run dev"

timeout /t 3 /nobreak > nul
echo.
echo Opening browser to http://localhost:3000...
start http://localhost:3000

echo ===================================================
echo MediScan AI is now running!
echo - Frontend: http://localhost:3000
echo - Backend:  http://127.0.0.1:8000
echo - API Docs: http://127.0.0.1:8000/docs
echo ===================================================
pause
