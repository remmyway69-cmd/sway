"""Static gameplay wiring and visual source manifest checks; not an UE runtime test."""
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
native=root/'Source/Thornmere/Native'
mode=(native/'ThornmereNativeMode.cpp').read_text()
hud=(native/'TMNativeHUD.cpp').read_text()
for token in ('BuildSlotAtCursor()', 'CursorGround(bValidPoint)', 'TryBuild(Point, RotationQuarter)', 'bOverHUD', 'Insufficient building materials.', 'Timber-=Rule->Timber'):
    assert token in mode,token
for token in ('GetMousePosition(X,Y)', 'PlanCount', 'X/=UIScale', 'IsCursorOverHUD()'):
    assert token in hud,token
visual=root/'Art/Native/Visual25'
forest=visual/'Forest'
manifest=json.loads((forest/'manifest.json').read_text())
for asset in manifest['assets']:
    file=forest/asset['source']
    assert file.exists() and file.stat().st_size>100, file
for species in ('Oak','Beech','Pine'):
    for suffix in ('','_LOD1','_LOD2'):
        assert (forest/(species+suffix+'.fbx')).read_bytes().startswith(b'Kaydara FBX Binary')
for ground in ('TM_GrassGround','TM_EarthGround'):
    assert (visual/'Terrain'/(ground+'.png')).read_bytes().startswith(b'\x89PNG\r\n\x1a\n')
assert '-NullRHI' not in (root/'Update-and-Play-V25.cmd').read_text()
print('PASS: build menu wiring, resource charging, placement, visual source files and rendered import launcher (static checks).')
