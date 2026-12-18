@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Thornmere - The Charter of the Ford
set "UE=%~1"
if not defined UE if exist "%USERPROFILE%\Epic Games\UE_5.9\Engine\Build\BatchFiles\Build.bat" set "UE=%USERPROFILE%\Epic Games\UE_5.9"
if not defined UE if exist "%ProgramFiles%\Epic Games\UE_5.9\Engine\Build\BatchFiles\Build.bat" set "UE=%ProgramFiles%\Epic Games\UE_5.9"
if not defined UE set /p "UE=Unreal Engine 5.9 installation folder: "
if not defined UE goto missing
set "UE=%UE:"=%"
if not exist "%UE%\Engine\Build\BatchFiles\Build.bat" goto missing
if not exist "%UE%\Engine\Binaries\Win64\UnrealEditor.exe" goto missing
if not exist "%~dp0Source\Thornmere\ThornmereMode.cpp" goto missing
if not exist "%~dp0Content\Valley\valley.webp" goto missing
echo Building Thornmere for Unreal Engine 5.9. Close any active Live Coding sessions.
call "%UE%\Engine\Build\BatchFiles\Build.bat" ThornmereEditor Win64 Development -Project="%~dp0Thornmere.uproject" -WaitMutex > "%~dp0Thornmere-build.log" 2>&1
if errorlevel 1 goto failed
start "" "%UE%\Engine\Binaries\Win64\UnrealEditor.exe" "%~dp0Thornmere.uproject" /Engine/Maps/Entry?game=/Script/Thornmere.ThornmereMode -game -windowed -ResX=1600 -ResY=900 -log
exit /b 0
:missing
echo Check the engine folder and make sure you extracted the entire project.
goto fallback
:failed
type "%~dp0Thornmere-build.log"
echo See Thornmere-build.log for the compiler message.
:fallback
echo To play directly, open Content\Valley\index.html in a desktop browser.
pause
exit /b 1
