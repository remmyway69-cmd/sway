"""Run with Python 3 for synthetic route checks or in Blender for idle validation."""
from pathlib import Path
import os
import subprocess
import sys
import tempfile
import shutil
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'Source/Thornmere/Native/TMNativeCitizen.cpp'

def routing():
    # Compile the production geometry and waypoint selection with stand-ins
    # for the engine's transforms. This does not simulate Unreal physics.
    source=SOURCE.read_text(encoding='utf-8')
    impl=source[source.index('    bool CrossesFootprint('):source.index('    void ColorPart(')]
    shim=r"""
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>
using int32=int;
struct FVector {
    double X,Y,Z;
    FVector(double x=0,double y=0,double z=0):X(x),Y(y),Z(z){}
    double operator[](int i)const{return i==0?X:Y;}
    FVector operator+(FVector v)const{return FVector(X+v.X,Y+v.Y,Z+v.Z);}
    FVector operator-(FVector v)const{return FVector(X-v.X,Y-v.Y,Z-v.Z);}
    FVector operator*(double k)const{return FVector(k*X,k*Y,k*Z);}
    static double Dist2D(FVector a,FVector b){return hypot(a.X-b.X,a.Y-b.Y);}
    static const FVector ZeroVector;
};
const FVector FVector::ZeroVector{};
struct FMath {
    static double Abs(double x){return fabs(x);}
    template<typename T> static T Min(T a,T b){return std::min(a,b);}
    template<typename T> static T Max(T a,T b){return std::max(a,b);}
    static double Clamp(double a,double b,double c){return std::clamp(a,b,c);}
};
struct FTransform {
    double y;
    FVector p;
    FVector InverseTransformPosition(FVector v)const{
        v=v-p;return FVector(v.X*cos(y)+v.Y*sin(y),-v.X*sin(y)+v.Y*cos(y),v.Z);
    }
    FVector TransformPosition(FVector v)const{
        return FVector(v.X*cos(y)-v.Y*sin(y),v.X*sin(y)+v.Y*cos(y),v.Z)+p;
    }
};
struct UBoxComponent {
    FTransform t;FVector ext;
    FVector GetUnscaledBoxExtent()const{return ext;}
    const FTransform& GetComponentTransform()const{return t;}
    FVector GetComponentLocation()const{return t.p;}
};
struct Wrap{UBoxComponent box;operator bool()const{return true;}const UBoxComponent*Get()const{return &box;}};
struct ATMNativeBuilding {
    Wrap CompletedCollision;
    ATMNativeBuilding(double x,double y,double angle,double wx,double wy) {
        CompletedCollision.box={{angle,FVector(x,y,0)},FVector(wx,wy,300)};
    }
};
bool IsValid(const ATMNativeBuilding* b){return b!=nullptr;}
struct AThornmereNativeMode {
    std::vector<ATMNativeBuilding*>bs;
    const std::vector<ATMNativeBuilding*>&GetBuildings()const{return bs;}
};
"""
    test=r"""
int main() {
    constexpr double PI=3.141592653589793;
    int n=0,failed=0;
    for(int scenario=0;scenario<4;scenario++){
        ATMNativeBuilding a(-600,-150,scenario*.37,398,248),b(600,0,1.57,440,282);
        ATMNativeBuilding c(-330,1090,1.57,365,227),d(440,-1230,0,398,248);
        AThornmereNativeMode game;
        game.bs={&a,&b,&c,&d}; if(scenario==0) game.bs={&a};
        for(int i=0;i<32;i++)for(int j=0;j<32;j++){
            FVector p(2130*cos(i*PI/16),2130*sin(i*PI/16));
            FVector goal(2120*cos(j*PI/16),2120*sin(j*PI/16));
            for(int k=0;k<100 && FVector::Dist2D(p,goal)>70;k++){
                FVector via=FindCitizenWaypoint(game,p,goal);
                double length=FVector::Dist2D(p,via);
                if(length<.001) break;
                FVector next=p+(via-p)*(std::min(93.,length)/length);
                for(auto* building:game.bs){
                    auto box=building->CompletedCollision.box;
                    double hit;
                    if(CrossesFootprint(box.t.InverseTransformPosition(p),
                       box.t.InverseTransformPosition(next),box.ext+FVector(32,32,0),hit)){
                        std::printf("collision on %d %d %d\n",scenario,i,j);
                        return 1;
                    }
                }
                p=next;
            }
            n++;
            if(FVector::Dist2D(p,goal)>70)failed++;
        }
        FVector goal(-600,-150,0);
        FindCitizenWaypoint(game,FVector(-900,0,0),goal);
        auto local=a.CompletedCollision.box.t.InverseTransformPosition(goal);
        if(std::abs(local.X)<398+32 && std::abs(local.Y)<248+32) return 2;
    }
    std::printf("Routes: %d tested, %d unfinished\n",n,failed);
    return failed!=0;
}
"""
    compiler=shutil.which('g++') or shutil.which('clang++')
    if not compiler: raise RuntimeError('A C++17 compiler is required to run this geometry test')
    with tempfile.TemporaryDirectory(dir=ROOT/'Tests') as folder:
        exe=Path(folder)/'route-test'
        subprocess.run([compiler,'-x','c++','-std=c++17','-O2','-Wall','-Wextra','-Wshadow','-Werror','-o',str(exe),'-'],
                       input=shim+impl+test,text=True,env={**os.environ,'TMPDIR':folder},check=True)
        subprocess.run([str(exe)],check=True)

def validate_idle():
    import bpy
    assert bpy.app.background
    def load(path):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.fbx(filepath=str(path),use_anim=True)
        arm,=[o for o in bpy.context.scene.objects if o.type=='ARMATURE']
        mesh,=[o for o in bpy.context.scene.objects if o.type=='MESH']
        bpy.context.view_layer.objects.active=arm
        bpy.ops.object.mode_set(mode='EDIT')
        # Restore the unlocked pelvis of the authored FK armature.
        arm.data.edit_bones["pelvis"].use_connect=False
        bpy.ops.object.mode_set(mode='OBJECT')
        return arm,mesh
    def signature(rig):
        return {b.name:(b.parent.name if b.parent else '',
                tuple(v for row in b.matrix_local for v in row)) for b in rig.data.bones}
    base=ROOT/'Art/Native'
    original,_=load(base/'Humans/Human_Villager.fbx')
    rest=signature(original)
    rig,mesh=load(base/'Visual27/Motion/Human_ArmedIdle27.fbx')
    check=signature(rig)
    assert len(rest)==27 and set(rest)==set(check)
    for name in rest:
        assert rest[name][0]==check[name][0]
        assert max(abs(a-b) for a,b in zip(rest[name][1],check[name][1]))<.0001
    start,end=map(round,rig.animation_data.action.frame_range)
    assert end-start==120
    poses=[]; heights=[]; ground=[]
    from mathutils import Vector
    for f in range(start,end+1):
        bpy.context.scene.frame_set(f)
        ps=rig.pose.bones
        assert ps['root'].head.length<.0001
        poses.append(tuple(v for b in ps for row in b.matrix for v in row))
        blade=ps['weapon_r'].matrix@rig.data.bones['weapon_r'].matrix_local.inverted()
        heights.append((blade@Vector((.893,.455,.823))).z)
        ev=mesh.evaluated_get(bpy.context.evaluated_depsgraph_get())
        ground.append(min((ev.matrix_world@v.co).z for v in ev.data.vertices))
    assert max(abs(v-w) for v,w in zip(poses[0],poses[-1]))<.0001
    assert max(map(abs,ground))<.001
    assert min(heights)>.03 and max(heights)-min(heights)>.02
    print(f"PASS. {len(poses)} frames, 27 bones, sword clearance {min(heights):.3f} to {max(heights):.3f} m.")

if __name__=='__main__':
    if 'bpy' in sys.modules: validate_idle()
    else: routing()
