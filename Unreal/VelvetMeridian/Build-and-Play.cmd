@echo off
setlocal EnableExtensions
title Velvet Meridian - Build and Play
cd /d "%~dp0"
set "GAME_PROJECT=%~dp0VelvetMeridian.uproject"
set "BUILDLOG=%~dp0Meridian-build.log"
set "SETUPLOG=%~dp0Meridian-setup.log"
set "ENGINE_ROOT="
if exist "%USERPROFILE%\Epic Games\UE_5.9\Engine\Build\BatchFiles\Build.bat" set "ENGINE_ROOT=%USERPROFILE%\Epic Games\UE_5.9"
if not defined ENGINE_ROOT if exist "%ProgramFiles%\Epic Games\UE_5.9\Engine\Build\BatchFiles\Build.bat" set "ENGINE_ROOT=%ProgramFiles%\Epic Games\UE_5.9"
if not defined ENGINE_ROOT set /p "ENGINE_ROOT=Unreal Engine 5.9 installation folder: "
set "ENGINE_ROOT=%ENGINE_ROOT:"=%"
if not exist "%ENGINE_ROOT%\Engine\Build\BatchFiles\Build.bat" (
    echo Unreal Engine 5.9 was not found. Check your installation folder.
    pause
    exit /b 1
)
if not exist "%GAME_PROJECT%" (
    echo Missing project. Extract the complete ZIP first.
    pause
    exit /b 2
)
echo ============================================================
echo VELVET MERIDIAN - Fictional chip casino
echo Project: "%GAME_PROJECT%"
echo Engine: "%ENGINE_ROOT%"
echo Close other Unreal Editor sessions before building.
echo ============================================================
echo Compiling VelvetMeridianEditor. Please wait...
call "%ENGINE_ROOT%\Engine\Build\BatchFiles\Build.bat" VelvetMeridianEditor Win64 Development -Project="%GAME_PROJECT%" -WaitMutex > "%BUILDLOG%" 2>&1
if errorlevel 1 (
    type "%BUILDLOG%"
    echo Build failed. Send Meridian-build.log to the developer.
    pause
    exit /b 3
)
echo Build succeeded.
if not exist "%~dp0Content\Maps\Meridian.umap" goto bootstrap
if not exist "%~dp0Content\Meridian\M_Lounge.uasset" goto bootstrap
goto launch
:bootstrap
echo Creating playable map and lounge material. First run can take a few minutes.
"%ENGINE_ROOT%\Engine\Binaries\Win64\UnrealEditor-Cmd.exe" "%GAME_PROJECT%" -run=pythonscript -script="%~dp0Content\Python\bootstrap_meridian.py" -unattended -nop4 -NoSplash > "%SETUPLOG%" 2>&1
if errorlevel 1 goto setupfailed
if not exist "%~dp0Content\Maps\Meridian.umap" goto setupfailed
if not exist "%~dp0Content\Meridian\M_Lounge.uasset" goto setupfailed
:launch
if /i "%~1"=="editor" (
    start "" "%ENGINE_ROOT%\Engine\Binaries\Win64\UnrealEditor.exe" "%GAME_PROJECT%" /Game/Maps/Meridian
) else (
    echo Launching playable game.
    start "" "%ENGINE_ROOT%\Engine\Binaries\Win64\UnrealEditor.exe" "%GAME_PROJECT%" /Game/Maps/Meridian -game -windowed -ResX=1600 -ResY=900
)
exit /b 0
:setupfailed
type "%SETUPLOG%"
echo Map setup failed. Send Meridian-setup.log to the developer.
pause
exit /b 4
