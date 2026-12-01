@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Origins2 Helper - Werkzeuge

:menu
cls
echo.
echo  ==============================================
echo     ORIGINS2 HELPER  -  Werkzeuge
echo  ==============================================
echo.
echo    1  Screenshots aus Discord holen
echo    2  Erfasste Daten fuer Helfer veroeffentlichen
echo    3  Webseite hochladen (GitHub)
echo    4  Icon-Namen aus Discord holen und uebernehmen
echo.
echo    0  Beenden
echo.
set "wahl="
set /p "wahl=  Deine Wahl (0-4): "
if "%wahl%"=="1" call "%~dp0wiki-daten\Screenshots-holen.bat"
if "%wahl%"=="2" call "%~dp0wiki-daten\Daten-veroeffentlichen.bat"
if "%wahl%"=="3" call "%~dp0Hochladen.bat"
if "%wahl%"=="4" call "%~dp0wiki-daten\Icon-namen.bat"
if "%wahl%"=="0" exit /b 0
cd /d "%~dp0"
goto menu
