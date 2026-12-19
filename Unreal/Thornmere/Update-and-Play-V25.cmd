@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Thornmere V25 Gameplay and Art Repair
set "UE=%USERPROFILE%\Epic Games\UE_5.9"
if not exist "%UE%\Engine\Build\BatchFiles\Build.bat" set "UE=%ProgramFiles%\Epic Games\UE_5.9"
if not exist "%UE%\Engine\Build\BatchFiles\Build.bat" set /p "UE=Enter Unreal Engine 5.9 installation folder: "
set "UE=%UE:"=%"
if not exist "%UE%\Engine\Build\BatchFiles\Build.bat" goto failed
if not exist "%~dp0Thornmere.uproject" goto failed
if not exist "%~dp0Art\Native\Visual25\Forest\Oak.fbx" (
    echo Visual25 source assets missing. Extract the complete V25 patch into the Thornmere project folder.
    goto failed
)
echo Close Unreal Editor and Live Coding before continuing.
echo Compiling updated gameplay...
call "%UE%\Engine\Build\BatchFiles\Build.bat" ThornmereEditor Win64 Development -Project="%~dp0Thornmere.uproject" -WaitMutex > "%~dp0Thornmere-build.log" 2>&1
if errorlevel 1 (
    type "%~dp0Thornmere-build.log"
    goto failed
)
if not exist "%~dp0Saved\NativeAssets.ready" (
    echo Completing previous V24 import with rendering enabled...
    "%UE%\Engine\Binaries\Win64\UnrealEditor-Cmd.exe" "%~dp0Thornmere.uproject" -ExecutePythonScript="%~dp0Editor\ImportNativeAssets.py" -unattended -nop4 -nosplash -log > "%~dp0Thornmere-import.log" 2>&1
    if errorlevel 1 goto importfailed
    if not exist "%~dp0Saved\NativeAssets.ready" goto importfailed
)
if exist "%~dp0Saved\Visual25.ready" if exist "%~dp0Content\Native\ForestV25\Oak.uasset" goto launch
echo Creating V25 masked woodland materials and textured terrain.
echo The full editor will open and may close automatically; please wait.
if exist "%~dp0Saved\Visual25.ready" del "%~dp0Saved\Visual25.ready"
"%UE%\Engine\Binaries\Win64\UnrealEditor-Cmd.exe" "%~dp0Thornmere.uproject" -ExecutePythonScript="%~dp0Editor\UpgradeNativeVisuals.py" -unattended -nop4 -nosplash -log > "%~dp0Thornmere-v25-import.log" 2>&1
if errorlevel 1 goto visualfailed
if not exist "%~dp0Saved\Visual25.ready" goto visualfailed
:launch
echo Starting V25 native game...
start "" "%UE%\Engine\Binaries\Win64\UnrealEditor.exe" "%~dp0Thornmere.uproject" /Engine/Maps/Entry?game=/Script/Thornmere.ThornmereNativeMode -game -log
exit /b 0
:importfailed
type "%~dp0Thornmere-import.log"
echo Original asset import failed. Send Thornmere-import.log.
goto failed
:visualfailed
type "%~dp0Thornmere-v25-import.log"
echo Visual upgrade failed. Send Thornmere-v25-import.log.
:failed
echo Repair stopped. Send the log shown above.
pause
exit /b 1
