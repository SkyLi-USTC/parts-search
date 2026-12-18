@echo off
setlocal
chcp 65001 >nul
where node.exe >nul 2>&1 || (echo Please install Node.js 20+ first. & pause & exit /b 1)
node.exe "%~dp0scripts\setup.cjs" install
set "rc=%errorlevel%"
if /i not "%~1"=="--quiet" pause
exit /b %rc%
