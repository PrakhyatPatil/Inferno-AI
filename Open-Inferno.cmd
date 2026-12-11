@echo off
cd /d "%~dp0"
if not exist node_modules\next\package.json (
  call npm ci
  if errorlevel 1 goto failed
)
node launch-inferno.mjs
if errorlevel 1 goto failed
exit /b 0
:failed
echo Inferno could not start. The error is shown above.
pause
exit /b 1
