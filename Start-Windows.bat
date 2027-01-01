@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Please install Node.js 22 or newer first. & pause & exit /b 1)
start "" "http://127.0.0.1:3000"
set PORT=3000
node api/index.js
pause
