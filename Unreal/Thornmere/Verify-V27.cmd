@echo off
setlocal EnableExtensions DisableDelayedExpansion
if not exist "%~dp0Update-and-Play-V27.cmd" goto missing
call "%~dp0Update-and-Play-V27.cmd" --verify "%~1"
exit /b %ERRORLEVEL%
:missing
echo Extract all V27 files together beside Thornmere.uproject.
pause
exit /b 1
