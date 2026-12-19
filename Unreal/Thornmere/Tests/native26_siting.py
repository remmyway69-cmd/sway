"""Check starter parcel geometry and costs using the native C++ constants.

Runs with standard Python 3, without opening Unreal or modifying any assets.
This is a bound on starter siting, not a simulation of Unreal input or collision.
"""
from math import cos, hypot, radians, sin, sqrt, tan
from pathlib import Path
import re

NATIVE = Path(__file__).resolve().parents[1] / 'Source' / 'Thornmere' / 'Native'
NUMBER = r'(-?(?:\d+\.?\d*|\.\d+))f?'


def source(filename):
    data = (NATIVE / filename).read_text(encoding='utf-8')
    return re.sub(r'\s+', '', re.sub(r'//[^\n]*', '', data))


def numbers(code, pattern):
    match = re.search(pattern, code)
    if not match:
        raise AssertionError(f'Native rule changed. Review pattern {pattern!r}')
    return tuple(map(float, match.groups()))


def value(code, name):
    return numbers(code, re.escape(name) + NUMBER)[0]


mode = source('ThornmereNativeMode.cpp')
defaults = source('ThornmereNativeMode.h')
terrain = source('TMNativeTerrain.cpp')
forest = source('TMNativeForest.cpp')
rules = {
    kind: tuple(map(float, fields))
    for kind, *fields in re.findall(r'\{TEXT\("(\w+)"\),' + ','.join([NUMBER] * 4) + r'\}', mode)
}
assert set(rules) == {'House', 'Farm', 'Wood', 'Store', 'Tower', 'Hall'}
settlement = mode.split('::SpawnInitialSettlement(){', 1)[1].split('constFNameSpeciesTypes', 1)[0]
starts = re.findall(r'SpawnBuilding\(TEXT\("(\w+)"\),FVector\(' + NUMBER + ',' + NUMBER + ',', settlement)
assert len(starts) == settlement.count('SpawnBuilding(') >= 4

# Parcel proposed by the V26 starter suggestion. All distances are in cm.
suggestion = mode.split('::SuggestSite(', 1)[1].split('::TryBuild(', 1)[0]
x, y = numbers(suggestion, r'TryPoint\(FVector\(' + NUMBER + ',' + NUMBER + ',0')
timber, stone = numbers(defaults, r'int32Timber=' + NUMBER + ',Stone=' + NUMBER)
cost, masonry, farm_radius, seconds = rules['Farm']
assert (timber, stone, cost, masonry, seconds) == (40, 12, 12, 0, 18)
assert max(abs(x), abs(y)) + farm_radius < value(mode, 'MapLimit=')
margins = [hypot(x - float(bx), y - float(by)) - rules[name][2] - farm_radius
           for name, bx, by in starts]
assert min(margins) > 0, f'Farm conflicts with starting buildings: {margins}'

# Bound the full footprint plus one triangle diagonal. Every interpolation
# corner is inside the zero-height clearing, regardless of the noise seed.
grid = value(source('TMNativeTerrain.h'), 'GridStep=')
flat_radius = value(terrain, 'CenterBlend=Smooth(')
assert 'Earth=CenterBlend*' in terrain
assert hypot(x, y) + farm_radius + sqrt(2) * grid < flat_radius
river = terrain.split('floatRiverX(', 1)[1].split('floatRiverWidth(', 1)[0]
amplitudes = re.findall(NUMBER + r'\*FMath::Sin', river)
assert len(amplitudes) == 2
westmost = value(river, 'return') - sum(abs(float(a)) for a in amplitudes)
width = terrain.split('floatRiverWidth(', 1)[1].split('FLinearColorColour(', 1)[0]
max_width = value(width, 'return') + abs(numbers(width, NUMBER + r'\*FMath::Sin')[0])
bed_limit = max_width * numbers(terrain, r'Lerp\(Bed,Earth,Smooth\(HalfWidth\*' + NUMBER + r',HalfWidth\*' + NUMBER)[1]
bank_limit = numbers(terrain, r'Lerp\(Floodplain,Earth,Smooth\(' + NUMBER + ',' + NUMBER)[1]
assert westmost - x - farm_radius - grid > max(bank_limit, bed_limit)
assert value(source('TMNativeTerrain.h'), 'WaterLevel(){return') < 0


# Bound the largest crown by combining the worst allowed scale in each axis.
def maximum_scale(prefix):
    return numbers(forest, re.escape(prefix) + NUMBER + ',' + NUMBER)[1]


clear_radius = value(source('TMNativeForest.h'), 'ClearingRadius=') + value(forest, 'Square(ClearingRadius+')
width_min, width_max = numbers(forest, r'WidthAspect=ShapeRandom.FRandRange\(' + NUMBER + ',' + NUMBER)
scale = maximum_scale('Candidate.Scale=Random.FRandRange(') * value(forest, 'Age>.86f?')
scale *= maximum_scale('Canopy=ShapeRandom.FRandRange(') * max(width_max, 1 / width_min)
crown = max(numbers(forest, r'Crown=Candidate.Species==0\?' + NUMBER + r':Candidate.Species==1\?' + NUMBER + ':' + NUMBER))
clearance = scale * crown + value(forest, 'Max(Scale.X,Scale.Y))+')
assert hypot(x, y) + farm_radius + clearance < clear_radius

# Project the parcel in the initial level strategy camera before player input.
yaw = radians(value(defaults, 'CameraYaw='))
assert 'ViewPawn->SetCamera(CameraYaw,StrategyPitch,CameraDistance,false,' in mode
pitch = radians(-value(defaults, 'StrategyPitch='))
distance = value(defaults, 'CameraDistance=')
fov = radians(value(mode, 'Camera->FieldOfView='))
forward, right = x * cos(yaw) + y * sin(yaw), y * cos(yaw) - x * sin(yaw)
for width, height in [(1280, 720), (1920, 1080), (3440, 1440)]:
    scale_px = width / (2 * tan(fov / 2) * (distance + forward * cos(pitch)))
    px, py = width / 2 + right * scale_px, height / 2 - forward * sin(pitch) * scale_px
    ui = min(width / 1920, height / 1080)
    assert 306 * ui < px < width - 296 * ui
    assert 180 * ui < py < height - 225 * ui
    print(f'{width}x{height} approximate initial farm center ({px:.0f}, {py:.0f})')
print(f'PASS: starter farm has {min(margins):.0f} cm minimum building clearance, '
      f'{timber - cost:.0f} timber remaining and {seconds:.0f} s nominal duration.')
