@echo off
chcp 65001 >nul
title DUS Paneli sunucusu (ev ağına açık)
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js bulunamadi. https://nodejs.org adresinden kurup tekrar dene. & pause & exit /b 1)
echo Ayni Wi-Fi'deki telefon ve tabletler asagida yazan adresten girebilir.
echo Baglanti sifrelenmez: yalnizca guvendigin ev aginda kullan, kafe veya okul aginda kullanma.
echo Windows guvenlik duvari izin sorarsa yalnizca "Ozel aglar" kutusunu isaretle.
echo.
start "" /b cmd /c "timeout /t 2 >nul & start http://localhost:8790"
node sunucu\sunucu.js --ag
pause
