"""Portable V27 checks. Read the building recipes directly. No Unreal dependency."""
from pathlib import Path
from math import hypot
import re

root = Path(__file__).resolve().parents[1] / "Source/Thornmere/Native"
cpp = (root/"TMNativeBuilding.cpp").read_text()
mode = (root/"ThornmereNativeMode.cpp").read_text()
construction = cpp.split("void ATMNativeBuilding::SetProgress(",1)[1].split("void ATMNativeBuilding::MakeFallback",1)[0]
farm = cpp.split("void ATMNativeBuilding::UpdateCrops()",1)[1]
siting = dict((key,float(size)) for key,size in re.findall(
    r'\{TEXT\("(\w+)"\),\d+,\d+,(\d+)\.f,\d+\.f\}',mode))
boxes = {key:(float(w),float(d)) for key,w,d in re.findall(
    r'Name == TEXT\("Building_(\w+)"\)\) Footprint = FVector\((\d+)\.,(\d+)\.,',cpp)}
assert boxes.keys() == siting.keys() and len(boxes)==7
assert boxes["Well"] == (100.,100.) and siting["Well"] == 220.
assert boxes["Farm"] == (440.,282.)

# Conservative outside corners of the temporary staging, including the
# decking and ladder. The collision box throughout stays on the original barn.
for key,(w,d) in boxes.items():
    x,y = w-16,d-14
    assert hypot(x+16,y+67) < siting[key], key
    assert hypot(28,y+101) < siting[key], key
assert "PrimaryActorTick.bCanEverTick = false" in cpp
assert "Detail->SetCollisionEnabled(ECollisionEnabled::NoCollision)" in cpp
assert "bComplete ? ECollisionEnabled::QueryAndPhysics : ECollisionEnabled::NoCollision" in construction
assert "if (bComplete) ClearScaffold()" in construction
assert "SetHiddenInGame(NextStage < 4, true)" in construction
assert "Progress >= .999f" in construction and "Progress >= .82f" in construction
assert sorted(float(n) for n in re.findall(r'Progress >= (\.\d+)f', construction)) == [.16,.36,.6,.82,.999]

# Read the live bed anchors and test all four rotations. Add 13 cm around
# each bed to account for the bank and the low fence posts. Bound the grain
# separately, with maximum lean, width, leaf span and GPU wind.
n = r'(\d+)\.'
x = float(re.search(r'for \(double X : \{-(\d+)\.,\d+\.\}\) Bed',farm)[1])
y,w,h,rows = map(int,re.search(r'Bed\(X,Side\*'+n+','+n+','+n+r',(\d+),false',farm).groups())
end,length,depth,edge_rows = map(int,re.search(
    r'Bed\(Side\*'+n+r',0\.,'+n+','+n+r',(\d+),true',farm).groups())
assert y-h>368 and x-w>=90 and end-depth>465
plots = [(sx*x,sy*y,w,h) for sx in (-1,1) for sy in (-1,1)]
plots += [(sx*end,0,depth,length) for sx in (-1,1)]
max_radius = 0.
for cx,cy,hw,hh in plots:
    for sx in (-1,1):
        for sy in (-1,1):
            a,b = cx+sx*(hw+13),cy+sy*(hh+13)
            for _ in range(4):
                assert hypot(a,b) < siting["Farm"]
                max_radius = max(max_radius,hypot(a,b))
                a,b = -b,a
            # Stalk centers are at least half a row in from a long edge.
            reach = hypot(abs(cx)+hw,abs(cy)+hh) + 25.
            assert reach < siting["Farm"], reach
assert "if (!bNewPlot && CropStage == Phase) return;" in farm
assert "Game->WorldSeed != YardSeed" in farm and "!Field || bNewSeed" in farm
assert "Site->UpdateCrops();" in (root/"TMNativeSave.cpp").read_text() and "Site->UpdateCrops();" in mode
assert 'Site.At(' in farm and 'Game->Ground(P.X,P.Y)' in cpp
assert all('TEXT("'+s+'")' in farm for s in ('Summer','Autumn','Winter'))
assert len(re.findall(r'\.Submit\(Field,',farm))==3
assert len(re.findall(r'\.Submit\(Scaffold,',cpp))==5
print(f'PASS: 7 staged structures, 6 crop beds, {4*rows+2*edge_rows} furrows, 4 rotations. '
      f'Bank and rail bound {max_radius:.1f} cm inside {siting["Farm"]:.0f} cm parcel.')
