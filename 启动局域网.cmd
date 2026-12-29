@echo off
chcp 65001 >nul
cd /d "%~dp0game"
call npm run lan
if errorlevel 1 pause
