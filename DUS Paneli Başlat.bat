@echo off
chcp 65001 >nul
title DUS Paneli sunucusu
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js bulunamadi. https://nodejs.org adresinden kurup tekrar dene. & pause & exit /b 1)
rem tarayıcıyı sunucu açıldıktan iki saniye sonra aç
start "" /b cmd /c "timeout /t 2 >nul & start http://localhost:8790"
node sunucu\sunucu.js
pause
