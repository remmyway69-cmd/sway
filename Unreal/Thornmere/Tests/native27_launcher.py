"""Static launcher checks plus a Windows-only dry run using simulated UE processes."""
import os
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
PLAY = "Update-and-Play-V27.cmd"
VERIFY = "Verify-V27.cmd"
REPORT = "Thornmere-v27-smoke.txt"
MESHES = ("Lighting27/HearthLantern.uasset", "Humans27/Human_Lord.uasset")
NEEDED = ("Humans/Human_Villager.uasset", "Buildings/Building_House.uasset",
          "ForestV25/Oak.uasset", "Materials/M_PlanReady.uasset", "Audio26/TM26_Ambience.uasset")


def ordered(script, *parts):
    cursor = 0
    for part in parts:
        pos = script.find(part, cursor)
        assert pos >= 0, f"Missing or out of order: {part}"
        cursor = pos + len(part)


def check_contract(play, verify):
    for filename in (PLAY, VERIFY):
        raw = (ROOT / filename).read_bytes()
        assert b"\n" not in raw.replace(b"\r\n", b""), "Windows launchers must use CRLF"
    for text in (play, verify):
        labels = set(re.findall(r"^:(\w+)$", text, re.M))
        refs = set(re.findall(r"(?:goto |call :)(\w+)", text, re.I))
        assert not refs.difference(labels), refs.difference(labels)
    assert 'call "%~dp0Update-and-Play-V27.cmd" --verify "%~1"' in verify
    assert "-nullrhi" not in play.lower()
    for filename in NEEDED:
        assert filename.replace("/", "\\") + '" goto needv26' in play
    for filename in MESHES:
        for target in ("runimport", "incomplete"):
            assert filename.replace("/", "\\") + '" goto ' + target in play
    assert 'Saved\\' + REPORT in play
    ordered(play, "ThornmereEditor Win64 Development", "Get-FileHash", '/B "%CURRENT%" "%IMPORTED%"',
            'if defined VERIFY goto verify', '/B "%CURRENT%" "%VERIFIED%"',
            'call :checkreport', 'if errorlevel 1 goto verify', 'goto launch', '\n:runimport',
            'del /q "%%~I"', "goto badstamp", "-ExecutePythonScript=", 'if exist "%PARTIAL%" goto incomplete',
            'if not exist "%READY%" goto incomplete', 'copy /y /b "%CURRENT%" "%IMPORTED%"', 'goto verify',
            '\n:incomplete', 'set "UNCACHED=1"', 'choice /c YN', '\n:verify',
            'del /q "%VERIFIED%"', 'del /q "%REPORT%"', 'if exist "%REPORT%" goto oldreport',
            '-ThornmereSmoke', 'set "TESTEXIT=%ERRORLEVEL%"', 'if not exist "%REPORT%" goto noreport',
            'if not "%TESTEXIT%"=="0" goto testfailed', 'call :checkreport', 'if errorlevel 1 goto testfailed',
            'if not defined UNCACHED copy /y /b "%CURRENT%" "%VERIFIED%"',
            'if defined VERIFY goto verifiedonly', '\n:launch', 'start "" "%EDITOR%"',
            '\n:checkreport', '/N /R "^" "%REPORT%"', '/X /L /C:"1:PASS"')
    assert 'pause' not in play.split('\n:verify\n', 1)[1].split('\n:checkreport\n', 1)[0]
    smoke = (ROOT / "Source/Thornmere/Native/TMNativeSmoke.cpp").read_text()
    for key in (REPORT, 'TEXT("ThornmereSmoke")', 'ForceUTF8WithoutBOM', 'PASS'):
        assert key in smoke, f"Smoke writer must match the launcher: {key}"
    print("PASS V27 launcher order, stale-file rejection, versioned smoke writer and partial import contracts.")


def windows_run(play, verify):
    # Test the actual Windows branches with fake project files. No game or
    # editor process is started, and the real project's Saved files stay intact.
    with TemporaryDirectory(prefix="Thornmere V27 ") as temp:
        root = Path(temp)
        def write(name, data=""):
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data.replace("\n", "\r\n").encode("ascii"))

        for name in NEEDED:
            write("Content/Native/" + name)
        for name in ("Thornmere.uproject", "Config/DefaultEngine.ini", "Editor/UpgradeNative27.py",
                     "Editor/RepairNativeForest26.py", "Source/Thornmere/Native/TMNativeSmoke.cpp",
                     "Art/Native/Visual27/Source.dat", "Binaries/Win64/UnrealEditor-Thornmere.dll",
                     "UE_5.9/Engine/Binaries/Win64/UnrealEditor-Cmd.exe",
                     "UE_5.9/Engine/Binaries/Win64/UnrealEditor.exe"):
            write(name, "mock")
        write("UE_5.9/Engine/Build/BatchFiles/Build.bat", "@exit /b 0\n")
        for name in MESHES:
            write("Content/Native/" + name)
        write("import.cmd", """@echo off
echo import>>actions
if "%CASE%"=="partial" (echo partial>"%PARTIAL%") else (echo ready>"%READY%")
exit /b 0
""")
        write("test.cmd", """@echo off
echo verify>>actions
if "%CASE%"=="missing" exit /b 0
if "%CASE%"=="late" echo FAIL>"%REPORT%"
if "%CASE%"=="empty" echo.>"%REPORT%"
if "%CASE%"=="prefix" echo PASSED>"%REPORT%"
echo PASS>>"%REPORT%"
if "%CASE%"=="nonzero" exit /b 1
exit /b 0
""")
        script = re.sub(r'^"%EDITORCMD%".*-ExecutePythonScript=.*$', 'call import.cmd', play, flags=re.M)
        script = re.sub(r'^"%EDITORCMD%".*-ThornmereSmoke.*$', 'call test.cmd', script, flags=re.M)
        script = re.sub(r'^start "" .*$', 'echo launch>>actions', script, flags=re.M)
        script = re.sub(r'^choice .*$', 'choice /c YN /D Y /T 0 /N', script, flags=re.M)
        script = re.sub(r'^pause$', 'rem dry run', script, flags=re.M)
        assert '"%EDITORCMD%" "%PROJECT%"' not in script and 'start ""' not in script
        write(PLAY, script)
        write(VERIFY, verify)
        def run(expected, case="ok", cmd=PLAY, code=0):
            write("actions")
            result = subprocess.run(["cmd.exe", "/d", "/c", cmd, "UE_5.9"], timeout=45, cwd=root,
                                    env=dict(os.environ, CASE=case), capture_output=True, text=True, errors="replace")
            assert result.returncode == code, (result.stdout, result.stderr)
            actions = (root / "actions").read_text().split()
            assert actions == expected.split(), (actions, expected, result.stdout, result.stderr)

        run("import verify launch")
        run("launch")
        run("verify", cmd=VERIFY)
        write("Source/Thornmere/Native/TMNativeSmoke.cpp", "changed")
        run("import verify launch")
        for invalid in ("missing", "late", "empty", "prefix", "nonzero"):
            run("verify", case=invalid, cmd=VERIFY, code=1)
            run("verify launch")
        write("Saved/Visual27.partial", "stale")
        run("import verify launch", case="partial")
        assert not (root / "Saved/Thornmere-v27.verified").exists()
        run("import verify launch")
        print("PASS Windows launcher dry run with simulated imports, smoke checks and cache invalidation.")


if __name__ == "__main__":
    play, verify = [(ROOT / name).read_text(encoding="ascii") for name in (PLAY, VERIFY)]
    check_contract(play, verify)
    if os.name == "nt":
        windows_run(play, verify)
    else:
        print("Skipped Windows command processor dry run on this host.")
