@echo off
echo Starting Agent Builder...
echo.
echo Backend: http://localhost:8000
echo Frontend: http://localhost:5173
echo.

start "Agent Builder Backend" cmd /c "cd /d %~dp0 && uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000"
start "Agent Builder Frontend" cmd /c "cd /d %~dp0\frontend && npm run dev"

echo Both servers starting. Open http://localhost:5173 in your browser.
pause
