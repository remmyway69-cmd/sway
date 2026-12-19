@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Thornmere V27 - Native campaign
set "ROOT=%~dp0"
cd /d "%ROOT%" || goto badroot
set "PROJECT=%ROOT%Thornmere.uproject"
set "UPGRADE=%ROOT%Editor\UpgradeNative27.py"
set "READY=%ROOT%Saved\Visual27.ready"
set "PARTIAL=%ROOT%Saved\Visual27.partial"
set "CURRENT=%ROOT%Saved\Thornmere-v27.inputs"
set "IMPORTED=%ROOT%Saved\Thornmere-v27.imported"
set "VERIFIED=%ROOT%Saved\Thornmere-v27.verified"
set "REPORT=%ROOT%Saved\Thornmere-v27-smoke.txt"
set "BUILDLOG=%ROOT%Thornmere-v27-build.log"
set "ARTLOG=%ROOT%Thornmere-v27-import.log"
set "TESTLOG=%ROOT%Thornmere-v27-verify.log"
set "MAP=/Engine/Maps/Entry?game=/Script/Thornmere.ThornmereNativeMode"
set "FIND=%SystemRoot%\System32\findstr.exe"
set "COMPARE=%SystemRoot%\System32\fc.exe"
set "PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
set "ERRORLEVEL="
set "VERIFY="
set "UNCACHED="
set "WARNING="
set "UE=%~1"
if /i "%~1"=="--verify" set "VERIFY=1"
if defined VERIFY set "UE=%~2"

if not exist "%PROJECT%" goto badroot
if not exist "%UPGRADE%" goto badpatch
if not exist "%ROOT%Source\Thornmere\Native\TMNativeSmoke.cpp" goto badpatch
if not exist "%ROOT%Editor\RepairNativeForest26.py" goto needv26
if not exist "%ROOT%Content\Native\Humans\Human_Villager.uasset" goto needv26
if not exist "%ROOT%Content\Native\Buildings\Building_House.uasset" goto needv26
if not exist "%ROOT%Content\Native\ForestV25\Oak.uasset" goto needv26
if not exist "%ROOT%Content\Native\Materials\M_PlanReady.uasset" goto needv26
if not exist "%ROOT%Content\Native\Audio26\TM26_Ambience.uasset" goto needv26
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
echo [1/4] Building ThornmereEditor for Win64...
echo Build log: "%BUILDLOG%"
call "%UE%\Engine\Build\BatchFiles\Build.bat" ThornmereEditor Win64 Development -Project="%PROJECT%" -WaitMutex > "%BUILDLOG%" 2>&1
if not "%ERRORLEVEL%"=="0" goto badbuild
cd /d "%ROOT%" || goto badroot

rem Only reuse verification for the same launcher, project inputs and compiled module.
rem If file hashing is unavailable, the safe fallback is a fresh import and test.
if exist "%CURRENT%" del /q "%CURRENT%"
if exist "%CURRENT%" goto badstamp
if not exist "%PS%" goto nocache
"%PS%" -NoLogo -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $files = @(Get-ChildItem -LiteralPath 'Source','Config','Editor','Art\Native\Visual27' -Recurse -File | Where-Object { $_.Extension -notin '.pyc','.blend1' }); $files += @(Get-Item -LiteralPath 'Thornmere.uproject','Update-and-Play-V27.cmd','Binaries\Win64\UnrealEditor-Thornmere.dll'); $files | Sort-Object FullName | ForEach-Object { (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash + ' ' + $_.FullName } | Set-Content -LiteralPath $env:CURRENT -Encoding UTF8"
if not "%ERRORLEVEL%"=="0" goto nocache
if not exist "%CURRENT%" goto nocache
for %%I in ("%CURRENT%") do if %%~zI LEQ 0 goto nocache
if not exist "%READY%" goto runimport
if exist "%PARTIAL%" goto runimport
if not exist "%IMPORTED%" goto runimport
if not exist "%ROOT%Content\Native\Lighting27\HearthLantern.uasset" goto runimport
if not exist "%ROOT%Content\Native\Humans27\Human_Lord.uasset" goto runimport
"%COMPARE%" /B "%CURRENT%" "%IMPORTED%" >nul 2>&1
if not "%ERRORLEVEL%"=="0" goto runimport
echo [2/4] Reusing the completed V27 import.
if defined VERIFY goto verify
if not exist "%VERIFIED%" goto verify
if not exist "%REPORT%" goto verify
"%COMPARE%" /B "%CURRENT%" "%VERIFIED%" >nul 2>&1
if not "%ERRORLEVEL%"=="0" goto verify
call :checkreport
if errorlevel 1 goto verify
echo [3/4] Verification already passed for this build.
goto launch

:nocache
set "UNCACHED=1"
echo Rechecking this installation because a build fingerprint was unavailable.
:runimport
echo [2/4] Importing V27 art in the full Unreal Editor...
echo Keep this window open. The editor closes automatically after the import.
echo Import log: "%ARTLOG%"
for %%I in ("%READY%" "%PARTIAL%" "%IMPORTED%" "%VERIFIED%") do if exist "%%~I" del /q "%%~I"
for %%I in ("%READY%" "%PARTIAL%" "%IMPORTED%" "%VERIFIED%") do if exist "%%~I" goto badstamp
"%EDITORCMD%" "%PROJECT%" -ExecutePythonScript="%UPGRADE%" -unattended -nop4 -nosplash -stdout -FullStdOutLogOutput > "%ARTLOG%" 2>&1
set "ARTEXIT=%ERRORLEVEL%"
if not "%ARTEXIT%"=="0" goto incomplete
if exist "%PARTIAL%" goto incomplete
if not exist "%READY%" goto incomplete
if not exist "%ROOT%Content\Native\Lighting27\HearthLantern.uasset" goto incomplete
if not exist "%ROOT%Content\Native\Humans27\Human_Lord.uasset" goto incomplete
if defined UNCACHED goto verify
copy /y /b "%CURRENT%" "%IMPORTED%" >nul
if errorlevel 1 set "UNCACHED=1"
goto verify

:incomplete
set "WARNING=1"
set "UNCACHED=1"
echo The V27 art import is incomplete. Editor exit code: %ARTEXIT%
if exist "%PARTIAL%" type "%PARTIAL%"
echo.
echo See "%ARTLOG%". The next launch will retry the import.
if defined VERIFY goto verify
choice /c YN /n /m "Verify and launch using available fallback art? [Y/N] "
if not "%ERRORLEVEL%"=="1" goto stopped

:verify
echo [3/4] Running the native gameplay checks in a separate process...
echo Verification log: "%TESTLOG%"
if exist "%VERIFIED%" del /q "%VERIFIED%"
if exist "%VERIFIED%" goto badstamp
if exist "%REPORT%" del /q "%REPORT%"
if exist "%REPORT%" goto oldreport
"%EDITORCMD%" "%PROJECT%" "%MAP%" -game -unattended -ThornmereSmoke -ThornmereCheck27 -nop4 -nosplash -nosound -windowed -ResX=1280 -ResY=720 -stdout -FullStdOutLogOutput > "%TESTLOG%" 2>&1
set "TESTEXIT=%ERRORLEVEL%"
if not exist "%REPORT%" goto noreport
type "%REPORT%"
echo.
if not "%TESTEXIT%"=="0" goto testfailed
call :checkreport
if errorlevel 1 goto testfailed
echo Native gameplay checks passed.
if defined WARNING echo WARNING: The V27 art import is still incomplete.
if not defined UNCACHED copy /y /b "%CURRENT%" "%VERIFIED%" >nul
if defined VERIFY goto verifiedonly
:launch
echo [4/4] Launching the native campaign...
ver >nul
start "" "%EDITOR%" "%PROJECT%" "%MAP%" -game -log
if errorlevel 1 goto launchfailed
exit /b 0

:checkreport
rem Number every line, including blank lines. Only accept exact PASS on line 1.
"%FIND%" /N /R "^" "%REPORT%" | "%FIND%" /X /L /C:"1:PASS" >nul
if not "%ERRORLEVEL%"=="0" exit /b 1
exit /b 0

:verifiedonly
echo [4/4] Verification finished. Run Update-and-Play-V27.cmd to play.
pause
exit /b 0

:badroot
echo Extract the patch beside Thornmere.uproject in a writable project folder.
goto stopped
:badpatch
echo Missing V27 files. Extract the complete patch over the installed project.
goto stopped
:needv26
echo Required V26 files are missing. Finish Update-and-Play-V26.cmd in this project first.
goto stopped
:badengine
echo Unreal Engine 5.9 was not found. Enter its installation folder, for example "%USERPROFILE%\Epic Games\UE_5.9".
goto stopped
:badbuild
if exist "%BUILDLOG%" type "%BUILDLOG%"
echo Build failed. Send "%BUILDLOG%"
goto stopped
:badstamp
echo Cannot clear a V27 marker. Check write access to "%ROOT%Saved".
goto stopped
:launchfailed
echo Windows could not start "%EDITOR%".
goto stopped
:oldreport
echo Cannot clear the previous verification report. Close "%REPORT%" and retry.
goto stopped
:noreport
echo The game exited without writing a fresh verification report.
:testfailed
echo Verification failed. Send "%TESTLOG%" and "%REPORT%" if available.
:stopped
pause
exit /b 1
