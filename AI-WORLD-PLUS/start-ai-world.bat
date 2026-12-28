
@echo off
title AI WORLD Launcher

echo ================================
echo       AI WORLD STARTING
echo ================================

echo Starting AI WORLD Backend...

start "AI WORLD Backend" cmd /k "cd /d ""%USERPROFILE%\Downloads\AI-WORLD-PLUS\backend"" && node server.js"

timeout /t 5 /nobreak >nul

echo Opening AI WORLD Website...

start "" "C:\Users\kumar\Downloads\AI-WORLD-PLUS\AI-WORLD-PLUS\index.html"

echo.
echo AI WORLD LAUNCHED SUCCESSFULLY!
timeout /t 3 >nul
exit
