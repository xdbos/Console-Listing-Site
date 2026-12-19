@echo off
rem Run by the scheduled task. See README.md
cd /d "%~dp0"
node publish.js > data\publish.log 2>&1
exit /b %errorlevel%
