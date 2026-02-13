@echo off
echo ===================================================
echo   Starting Nexus System
echo ===================================================

:: 1. Set Node.js Path (Addressing the 'npm not found' error)
set "PATH=C:\Program Files\nodejs;%PATH%"

:: 2. Start Python Backend (Analysis Engine)
echo [1/3] Starting Python Analysis Engine (Port 8000)...
start "Python Backend" cmd /k "cd backend && python -m uvicorn main:app --reload --port 8000"

:: 3. Start Node.js Backend (SMS Gateway)
echo [2/3] Starting SMS Gateway (Port 3005)...
start "SMS Gateway" cmd /k "cd backend && node sms-server.js"

:: 4. Start Frontend (React App)
echo [3/3] Starting Frontend Dashboard (Port 3000)...
cd frontend
cmd /k "npm start"
