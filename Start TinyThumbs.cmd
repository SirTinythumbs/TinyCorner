@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>nul
if errorlevel 1 (
    echo TinyThumbs needs Node.js 22 or later on your PATH.
    pause
    exit /b 1
)
echo Open http://127.0.0.1:4317/ in your browser.
echo Keep this window open while using TinyThumbs.
node.exe server.js
if errorlevel 1 pause
