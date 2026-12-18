@echo off
setlocal EnableExtensions
title SWAY Afterlight - Build and Open
cd /d "%~dp0"
set "PROJECT=%~dp0SwayAfterlight.uproject"
set "BUILDLOG=%~dp0Afterlight-build.log"
echo ==================================================
echo SWAY Afterlight - Unreal Engine
echo ==================================================
echo Project: "%PROJECT%"
echo.
rem Check that this is the complete extracted project, not a lone .uproject.
for %%F in ("SwayAfterlight.uproject" "Source\SwayAfterlight.Target.cs" "Source\SwayAfterlightEditor.Target.cs" "Source\SwayAfterlight\SwayAfterlight.Build.cs" "Source\SwayAfterlight\SwayAfterlight.cpp" "Source\SwayAfterlight\Afterlight.h" "Source\SwayAfterlight\Afterlight.cpp" "Source\SwayAfterlight\AfterlightRegion.cpp" "Content\Python\setup_afterlight.py" "Art\FBX\SM_Survivor.fbx") do (
    if not exist "%%~F" (
        echo MISSING FILE: %%~F
        echo Download the full repository ZIP and choose Extract All first.
        echo Run this script inside sway-main\Unreal\SwayAfterlight.
        echo Do not move the .uproject separately from its Source folder.
        pause
        exit /b 2
    )
)
echo Source module and starter assets found.
set "UE_ROOT=%~1"
if not defined UE_ROOT if exist "%USERPROFILE%\Epic Games\UE_5.9\Engine\Build\BatchFiles\Build.bat" set "UE_ROOT=%USERPROFILE%\Epic Games\UE_5.9"
if not defined UE_ROOT if exist "%ProgramFiles%\Epic Games\UE_5.9\Engine\Build\BatchFiles\Build.bat" set "UE_ROOT=%ProgramFiles%\Epic Games\UE_5.9"
if not defined UE_ROOT set "UE_ROOT=%ProgramFiles%\Epic Games\UE_5.4"
if not exist "%UE_ROOT%\Engine\Build\BatchFiles\Build.bat" (
    echo Unreal Engine not found in the usual folders.
    echo Enter your Unreal Engine installation folder, not the project folder.
    set "UE_ROOT="
    set /p "UE_ROOT=Unreal Engine folder: "
)
set "UE_ROOT=%UE_ROOT:"=%"
if not exist "%UE_ROOT%\Engine\Build\BatchFiles\Build.bat" (
    echo Could not locate UnrealBuildTool's Build.bat in "%UE_ROOT%".
    echo Install Unreal Engine through Epic Games Launcher or supply its installation path.
    pause
    exit /b 3
)
echo.
echo Engine: "%UE_ROOT%"
echo Compiling SwayAfterlightEditor. Visual Studio 2022 C++ and a compatible Windows SDK are required.
echo This may take several minutes. Keep this window open.
echo Build output: "%BUILDLOG%"
call "%UE_ROOT%\Engine\Build\BatchFiles\Build.bat" SwayAfterlightEditor Win64 Development -Project="%PROJECT%" -WaitMutex > "%BUILDLOG%" 2>&1
if errorlevel 1 (
    echo.
    echo Build failed. Full log follows:
    type "%BUILDLOG%"
    echo.
    echo Send Afterlight-build.log to the developer for diagnosis.
    pause
    exit /b 4
)
echo.
echo Build succeeded.
if not exist "%UE_ROOT%\Engine\Binaries\Win64\UnrealEditor.exe" (
    echo UnrealEditor.exe was not found.
    pause
    exit /b 5
)
if not exist "%~dp0Content\Maps\Afterlight.umap" (
    echo FIRST RUN: once the Editor opens, use Tools ^> Execute Python Script.
    echo Choose "%~dp0Content\Python\setup_afterlight.py"
    echo Open the new Afterlight level and press Play.
    echo.
)
start "" "%UE_ROOT%\Engine\Binaries\Win64\UnrealEditor.exe" "%PROJECT%"
exit /b 0
