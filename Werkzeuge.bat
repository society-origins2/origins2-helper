@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Origins2 Helper - Werkzeuge
set "ps=powershell -NoProfile -ExecutionPolicy Bypass -File"
set "wz=%~dp0wiki-daten\werkzeuge"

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
echo    5  Ausgelesene Pakete abschliessen (verschieben + Helfer-Plaetze frei)
echo.
echo    0  Beenden
echo.
set "wahl="
set /p "wahl=  Deine Wahl (0-5): "
if "%wahl%"=="1" set "skript=screenshots-holen.ps1" & goto skript
if "%wahl%"=="2" set "skript=daten-veroeffentlichen.ps1" & goto skript
if "%wahl%"=="3" call "%~dp0Hochladen.bat"
if "%wahl%"=="4" set "skript=icon-namen.ps1" & goto skript
if "%wahl%"=="5" set "skript=erledigte-verschieben.ps1" & goto skript
if "%wahl%"=="0" exit /b 0
cd /d "%~dp0"
goto menu

:skript
echo.
%ps% "%wz%\%skript%"
echo.
pause
goto menu
