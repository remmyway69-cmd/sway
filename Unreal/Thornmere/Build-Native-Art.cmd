@echo off
setlocal EnableExtensions
cd /d "%~dp0"
set "BLENDER=%~1"
if not defined BLENDER for /d %%D in ("%ProgramFiles%\Blender Foundation\Blender*") do if exist "%%~fD\blender.exe" set "BLENDER=%%~fD\blender.exe"
if not defined BLENDER for /f "delims=" %%D in ('where blender.exe 2^>nul') do if not defined BLENDER set "BLENDER=%%D"
if not defined BLENDER set /p "BLENDER=Enter the path to Blender 4.3 or newer (blender.exe): "
set "BLENDER=%BLENDER:"=%"
if not exist "%BLENDER%" (
    echo Blender not found. Install free Blender 4.3+ or use the prepared native asset ZIP.
    exit /b 1
)
for %%S in (Humans\BuildHumans.py Fauna\BuildNativeFauna.py Buildings\GenerateBuildings.py Forest\BuildForest.py) do (
    echo Generating original native meshes: %%S
    "%BLENDER%" -b --factory-startup -t 4 --python-exit-code 1 --python "%~dp0Art\Native\%%S"
    if errorlevel 1 exit /b 1
)
exit /b 0
