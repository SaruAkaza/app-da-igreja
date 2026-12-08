@echo off
cd /d "%~dp0"
call npm.cmd ci --no-audit --no-fund
if errorlevel 1 goto done
node node_modules\wrangler\bin\wrangler.js whoami --json >nul 2>nul
if errorlevel 1 node node_modules\wrangler\bin\wrangler.js login
node scripts\deploy-cloudflare.mjs
:done
pause
