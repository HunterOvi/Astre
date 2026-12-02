@echo off
cd /d "%~dp0"
where npm >nul 2>nul || (echo Install Node.js 24 LTS, then reopen this file. & pause & exit /b 1)
if not exist node_modules\@electric-sql\pglite (
  call npm ci --include=dev
  if errorlevel 1 (pause & exit /b 1)
)
call npm start
pause
