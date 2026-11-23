@echo off
rem Double-click: opens the Session Office window (installs the plain Pixel Agents package on the first run when
rem there is no build of this repository's Pixel Agents to use; see README.md, Build).
rem Keep this window open while you use the office; close it (or press Ctrl+C) to stop everything.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20 or newer is required: https://nodejs.org/
  pause
  exit /b 1
)
if exist "..\dist\cli.js" goto run
if exist "..\pixel-agents\dist\cli.js" goto run
if not exist "node_modules\pixel-agents\dist\cli.js" (
  echo No build of this repository's Pixel Agents found ^(see README.md, Build^).
  echo Installing the plain Pixel Agents package instead ^(first run only^)...
  call npm install
  if errorlevel 1 (
    echo npm install failed. See the messages above.
    pause
    exit /b 1
  )
)
:run
node src\main.js %*
pause
