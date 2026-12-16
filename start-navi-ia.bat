@echo off
cd /d "%~dp0"
echo Demarrage de Navi-IA...
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js n'est pas installe. Installe Node.js puis relance.
  pause
  exit /b
)
if not exist node_modules (
  echo Installation des composants...
  call npm install
)
start "" http://localhost:3000
node server.js
pause