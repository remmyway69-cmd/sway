@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Thornmere Native Realm - UE 5.9
set "MODE=%~1"
set "UE=%~2"
if /i not "%MODE%"=="--editor" if /i not "%MODE%"=="--game" if not "%MODE%"=="" set "UE=%MODE%"
if not defined UE if exist "%USERPROFILE%\Epic Games\UE_5.9\Engine\Build\BatchFiles\Build.bat" set "UE=%USERPROFILE%\Epic Games\UE_5.9"
if not defined UE if exist "%ProgramFiles%\Epic Games\UE_5.9\Engine\Build\BatchFiles\Build.bat" set "UE=%ProgramFiles%\Epic Games\UE_5.9"
if not defined UE set /p "UE=Unreal Engine 5.9 installation folder: "
set "UE=%UE:"=%"
if not exist "%UE%\Engine\Build\BatchFiles\Build.bat" goto missing
if not exist "%UE%\Engine\Binaries\Win64\UnrealEditor-Cmd.exe" goto missing
echo Building native Thornmere. Close all other Unreal Editor and Live Coding sessions.
call "%UE%\Engine\Build\BatchFiles\Build.bat" ThornmereEditor Win64 Development -Project="%~dp0Thornmere.uproject" -WaitMutex > "%~dp0Thornmere-build.log" 2>&1
if errorlevel 1 goto failed
if exist "%~dp0Saved\NativeAssets.ready" if exist "%~dp0Content\Native\Humans\Human_Villager.uasset" if exist "%~dp0Content\Native\Forest\Oak.uasset" if exist "%~dp0Content\Native\Fauna\Animal_Deer.uasset" goto launch
if not exist "%~dp0Art\Native\ThornmereNativeAssets.zip" if not exist "%~dp0Art\Native\Humans\Human_Villager.fbx" (
    echo No prebuilt asset ZIP found. Generating the free original assets in Blender.
    call "%~dp0Build-Native-Art.cmd"
    if errorlevel 1 goto assetfailed
)
echo Importing assets in the full Unreal Editor with rendering enabled. First launch may take several minutes.
echo The editor may open and close automatically while materials and LODs are created.
if exist "%~dp0Saved\NativeAssets.ready" del "%~dp0Saved\NativeAssets.ready"
"%UE%\Engine\Binaries\Win64\UnrealEditor-Cmd.exe" "%~dp0Thornmere.uproject" -ExecutePythonScript="%~dp0Editor\ImportNativeAssets.py" -unattended -nop4 -nosplash -log > "%~dp0Thornmere-import.log" 2>&1
if errorlevel 1 goto importfailed
if not exist "%~dp0Saved\NativeAssets.ready" goto importfailed
:launch
echo Launching native Unreal world...
if /i "%MODE%"=="--editor" (
    start "" "%UE%\Engine\Binaries\Win64\UnrealEditor.exe" "%~dp0Thornmere.uproject" -log
) else (
    start "" "%UE%\Engine\Binaries\Win64\UnrealEditor.exe" "%~dp0Thornmere.uproject" /Engine/Maps/Entry?game=/Script/Thornmere.ThornmereNativeMode -game -log
)
exit /b 0
:missing
echo Unreal Engine 5.9 installation folder not found.
goto stop
:failed
type "%~dp0Thornmere-build.log"
echo Send Thornmere-build.log for diagnosis.
goto stop
:importfailed
type "%~dp0Thornmere-import.log"
echo Asset import failed. Send Thornmere-import.log for diagnosis.
goto stop
:assetfailed
echo Could not generate art. Use the original prepared asset ZIP in Art\Native or install Blender.
:stop
pause
exit /b 1
