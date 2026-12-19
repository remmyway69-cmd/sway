@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Thornmere V26 - Native campaign
set "ROOT=%~dp0"
cd /d "%ROOT%" || goto badroot
set "PROJECT=%ROOT%Thornmere.uproject"
set "UPGRADE=%ROOT%Editor\UpgradeNative26.py"
set "READY=%ROOT%Saved\Visual26.ready"
set "PARTIAL=%ROOT%Saved\Visual26.partial"
set "REPORT=%ROOT%Saved\Thornmere-smoke.txt"
set "BUILDLOG=%ROOT%Thornmere-v26-build.log"
set "ARTLOG=%ROOT%Thornmere-v26-import.log"
set "TESTLOG=%ROOT%Thornmere-v26-verify.log"
set "MAP=/Engine/Maps/Entry?game=/Script/Thornmere.ThornmereNativeMode"
set "ERRORLEVEL="
set "VERIFY="
set "WARNING="
set "UE=%~1"
if /i "%~1"=="--verify" set "VERIFY=1"
if defined VERIFY set "UE=%~2"

if not exist "%PROJECT%" goto badroot
if not exist "%UPGRADE%" goto badpatch
if not exist "%ROOT%Source\Thornmere\Native\TMNativeSmoke.cpp" goto badpatch
if not exist "%ROOT%Content\Native\Humans\Human_Villager.uasset" goto needv25
if not exist "%ROOT%Content\Native\Buildings\Building_House.uasset" goto needv25
if not exist "%ROOT%Content\Native\ForestV25\Oak.uasset" goto needv25
if not exist "%ROOT%Saved\" mkdir "%ROOT%Saved"
if not exist "%ROOT%Saved\" goto badroot

if not defined UE if exist "%USERPROFILE%\Epic Games\UE_5.9\Engine\Build\BatchFiles\Build.bat" set "UE=%USERPROFILE%\Epic Games\UE_5.9"
if not defined UE if exist "%ProgramFiles%\Epic Games\UE_5.9\Engine\Build\BatchFiles\Build.bat" set "UE=%ProgramFiles%\Epic Games\UE_5.9"
if not defined UE set /p "UE=Enter your Unreal Engine 5.9 installation folder: "
if not defined UE goto badengine
set "UE=%UE:"=%"
set "EDITOR=%UE%\Engine\Binaries\Win64\UnrealEditor.exe"
set "EDITORCMD=%UE%\Engine\Binaries\Win64\UnrealEditor-Cmd.exe"
if not exist "%UE%\Engine\Build\BatchFiles\Build.bat" goto badengine
if not exist "%EDITORCMD%" goto badengine
if not exist "%EDITOR%" goto badengine

echo Close other Unreal Editor, game and Live Coding sessions before building.
echo [1/3] Building ThornmereEditor for Win64...
echo Build log: "%BUILDLOG%"
call "%UE%\Engine\Build\BatchFiles\Build.bat" ThornmereEditor Win64 Development -Project="%PROJECT%" -WaitMutex > "%BUILDLOG%" 2>&1
if not "%ERRORLEVEL%"=="0" goto badbuild

if not exist "%READY%" goto runimport
if exist "%PARTIAL%" goto runimport
if not exist "%ROOT%Content\Native\Materials\M_PlanReady.uasset" goto runimport
if not exist "%ROOT%Content\Native\Audio26\TM26_Ambience.uasset" goto runimport
goto cached

:runimport
echo [2/3] Importing V26 materials, motion and audio in the full Unreal Editor.
echo Keep this window open. Unreal may open and close automatically.
echo Import log: "%ARTLOG%"
rem Only reset the V26 completion stamp. The importer owns its detailed partial report.
if exist "%READY%" del /q "%READY%"
if exist "%READY%" goto badstamp
"%EDITORCMD%" "%PROJECT%" -ExecutePythonScript="%UPGRADE%" -unattended -nop4 -nosplash -stdout -FullStdOutLogOutput > "%ARTLOG%" 2>&1
set "ARTEXIT=%ERRORLEVEL%"
if not "%ARTEXIT%"=="0" goto importerror
if exist "%PARTIAL%" goto partial
if not exist "%READY%" goto importerror
echo V26 import completed.
goto dispatch

:cached
echo [2/3] Using the previously completed V26 import.
goto dispatch

:partial
echo WARNING: Some V26 assets did not finish importing.
echo Partial report: "%PARTIAL%"
type "%PARTIAL%"
echo.
goto incomplete

:importerror
echo WARNING: The V26 editor import did not complete. Editor exit code: %ARTEXIT%
if exist "%READY%" del /q "%READY%"
if exist "%READY%" goto badstamp
if exist "%PARTIAL%" type "%PARTIAL%"
echo.
:incomplete
set "WARNING=1"
echo Import log: "%ARTLOG%"
echo Some visuals or sounds may be missing. The next launch will retry the import.
if defined VERIFY goto dispatch
choice /c YN /n /m "Launch with the available assets anyway? [Y/N] "
if not "%ERRORLEVEL%"=="1" goto stopped

:dispatch
if defined VERIFY goto verify
echo [3/3] Launching the native campaign...
ver >nul
start "" "%EDITOR%" "%PROJECT%" "%MAP%" -game -log
if errorlevel 1 goto launchfailed
exit /b 0

:verify
echo [3/3] Testing settlement construction in a separate game process.
echo Verification log: "%TESTLOG%"
if exist "%REPORT%" del /q "%REPORT%"
if exist "%REPORT%" goto oldreport
"%EDITORCMD%" "%PROJECT%" "%MAP%" -game -unattended -ThornmereSmoke -nop4 -nosplash -nosound -windowed -ResX=1280 -ResY=720 -stdout -FullStdOutLogOutput > "%TESTLOG%" 2>&1
set "TESTEXIT=%ERRORLEVEL%"
echo Game process exit code: %TESTEXIT%
if not exist "%REPORT%" goto noreport
echo Report: "%REPORT%"
type "%REPORT%"
echo.
if not "%TESTEXIT%"=="0" goto testfailed
rem Reject a later PASS line, an empty report or a partial match.
set "FIRST="
set /p "FIRST=" < "%REPORT%"
if not "%FIRST%"=="PASS" goto testfailed
"%SystemRoot%\System32\findstr.exe" /X /C:"PASS" "%REPORT%" >nul
if not "%ERRORLEVEL%"=="0" goto testfailed
echo Native construction checks passed.
if defined WARNING echo The V26 asset import is still incomplete. The checks only cover gameplay.
pause
exit /b 0

:badroot
echo Could not access the Thornmere project or its Saved folder.
echo Extract the patch beside Thornmere.uproject in a writable folder.
goto stopped
:badpatch
echo Some V26 files are missing. Extract the complete patch over the installed project.
goto stopped
:needv25
echo V25 imported assets are missing in this folder.
echo Use the existing project that ran V25, or finish Update-and-Play-V25.cmd first.
goto stopped
:badengine
echo Unreal Engine 5.9 was not found at the specified location.
echo Supply its installation folder, for example "%USERPROFILE%\Epic Games\UE_5.9".
goto stopped
:badbuild
if exist "%BUILDLOG%" type "%BUILDLOG%"
echo Build failed. Send "%BUILDLOG%"
goto stopped
:badstamp
echo Cannot reset the V26 import stamp. Check write access to "%READY%"
goto stopped
:launchfailed
echo Windows could not start "%EDITOR%". Check the Unreal installation.
goto stopped
:oldreport
echo The prior report could not be cleared. Close "%REPORT%" and retry.
goto stopped
:noreport
echo The game exited without writing a fresh verification report.
:testfailed
echo Verification failed. Send "%TESTLOG%" and the report if available.
:stopped
pause
exit /b 1
