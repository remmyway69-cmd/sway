"""Compile the actual Canvas cursor math against a tiny mouse/viewport stand-in.

Run with Python 3 and a C++17 compiler. This does not need the engine installed.
"""
from pathlib import Path
import os
import subprocess
import tempfile

source = Path(__file__).resolve().parents[1] / 'Source' / 'Thornmere' / 'Native' / 'TMNativeHUD.cpp'
hud = source.read_text(encoding='utf8')
start = hud.index('bool AThornmereNativeHUD::ModeSwitchAtCursor')
end = hud.index('void AThornmereNativeHUD::DrawCharter', start)
fragment = hud[start:end]
assert 'UIScale=FMath::Min(Canvas->ClipX/1440.f,Canvas->ClipY/850.f);' in hud
assert hud.index('DrawRealmMenu(*Mode)') < hud.index('if (bHideHUD) return;') < hud.index('DrawConstruction(*Mode)') < hud.index('DrawHitIndicators(*Mode)')
code = r"""
#include <cassert>
#include <cmath>
#include <iostream>
#include <algorithm>
#include <cstdint>
using int32=int32_t;
constexpr int32 PlanCount=6,INDEX_NONE=-1;
struct APlayerController {
    bool bMouse=true;
    float x=0,y=0;
    bool GetMousePosition(float& X,float& Y){X=x;Y=y;return bMouse;}
} player;
struct FMath {
    static float Fmod(float x,float y){return std::fmod(x,y);}
    static float Abs(float x){return std::abs(x);}
    static int FloorToInt(float x){return std::floor(x);}
    static int Clamp(int x,int lo,int hi){return std::clamp(x,lo,hi);}
};
struct AThornmereNativeMode {bool bBuildMode=false;} game;
struct UWorld {template<class T> T* GetAuthGameMode(){return &game;}} world;
struct AThornmereNativeHUD {
    APlayerController* GetOwningPlayerController()const{return &player;}
    UWorld* GetWorld()const{return &world;}
    bool bHideHUD=false,bStatusVisible=false,bDrillHUD=false;
    float StatusBottom=144.f;
    float UIScale=1.f,LogicalWidth=1440,LogicalHeight=850;
    bool ModeSwitchAtCursor() const;
    bool IsCursorOverHUD() const;
    int32 BuildSlotAtCursor()const;
    int32 LordActionAtCursor()const;
    int32 SideActionAtCursor()const;
    int32 MenuActionAtCursor(int32 PanelIndex)const;
};
""" + fragment + r"""
int main()
{
    int checks=0, viewports=0;
    auto verify=[&](bool valid){assert(valid);++checks;};
    for(auto [w,h]:{std::pair{1280,720},std::pair{1920,1080},std::pair{1600,900},
                    std::pair{3440,1440},std::pair{3840,2160},std::pair{1024,768},
                    std::pair{2742,1222},std::pair{2560,1440},std::pair{800,600}})
    {
        ++viewports;
        AThornmereNativeHUD a;
        a.UIScale=std::min(w/1440.f,h/850.f);
        float width=a.LogicalWidth=w/a.UIScale,height=a.LogicalHeight=h/a.UIScale;
        verify((width-818)*.5f>296.f && height-225>530);
        auto move=[&](float x,float y){player.x=x*a.UIScale;player.y=y*a.UIScale;};
        for(int hidden:{0,1})
        {
            a.bHideHUD=hidden;
            auto expect=[&](int i){return hidden?INDEX_NONE:i;};
            move(135,52); verify(a.ModeSwitchAtCursor()==!hidden);verify(a.IsCursorOverHUD()==!hidden);
            move(width*.5f,height*.5f);verify(!a.ModeSwitchAtCursor());verify(!a.IsCursorOverHUD());
            for(int i=0;i<6;++i)
            {
                float x=(width-818)*.5f+7+i*134;
                move(x+67,height-132+52);
                verify(a.BuildSlotAtCursor()==expect(i));verify(a.IsCursorOverHUD()==!hidden);
                move(x+132,height-132+52);verify(a.BuildSlotAtCursor()==INDEX_NONE);
            }
            for(int i=0;i<4;++i)
            {
                float x=(width-818)*.5f+220+i*147;
                move(x+72,height-132+52);
                verify(a.LordActionAtCursor()==expect(i));verify(a.IsCursorOverHUD()==!hidden);
                move(x+146,height-132+52);verify(a.LordActionAtCursor()==INDEX_NONE);
            }
            move(82,255);verify(a.SideActionAtCursor()==expect(0));verify(a.IsCursorOverHUD()==!hidden);
            move(width-207,height-61);verify(a.SideActionAtCursor()==expect(1));verify(a.IsCursorOverHUD()==!hidden);
            move(width-87,height-61);verify(a.SideActionAtCursor()==expect(2));verify(a.IsCursorOverHUD()==!hidden);
            move(width-149,height-61);verify(a.SideActionAtCursor()==INDEX_NONE);
            move(112,450);verify(!a.IsCursorOverHUD());
            move(width*.5f,height*.5f+306);verify(a.MenuActionAtCursor(7)==0);
            move(width*.5f,height*.5f+281);verify(a.MenuActionAtCursor(7)==INDEX_NONE);
            move(width*.5f+260,height*.5f+306);verify(a.MenuActionAtCursor(7)==INDEX_NONE);
            for(int page:{1,2,4,5,6})
            {
                const int count=page==5?8:page==2?5:page==6?2:3;
                const int offset=page==5?-174:page==2?-74:-12;
                for(int i=0;i<count;i++)
                {
                    move(width*.5f,height*.5f+offset+56*i+24);
                    verify(a.MenuActionAtCursor(page)==i);
                    move(width*.5f,height*.5f+offset+56*i+53);
                    verify(a.MenuActionAtCursor(page)==INDEX_NONE);
                    move(width*.5f+257,height*.5f+offset+56*i+24);
                    verify(a.MenuActionAtCursor(page)==INDEX_NONE);
                }
            }
            move(width*.5f,height-177);
            game.bBuildMode=false;verify(!a.IsCursorOverHUD());
            game.bBuildMode=true;verify(a.IsCursorOverHUD()==!hidden);
            game.bBuildMode=false;
            move(width*.5f,119);
            a.bStatusVisible=true;verify(a.IsCursorOverHUD()==!hidden);
            move(width*.5f,159);
            verify(!a.IsCursorOverHUD());
            a.StatusBottom=168;
            verify(a.IsCursorOverHUD()==!hidden);
            a.StatusBottom=144;
            a.bStatusVisible=false;verify(!a.IsCursorOverHUD());
            a.bDrillHUD=true;
            move(131,45);verify(!a.ModeSwitchAtCursor());
            move(82,255);verify(a.SideActionAtCursor()==INDEX_NONE);
            move(width*.5f,height-57);
            verify(a.BuildSlotAtCursor()==INDEX_NONE);
            verify(a.LordActionAtCursor()==INDEX_NONE);
            verify(a.IsCursorOverHUD()==!hidden);
            move(width*.5f,48);verify(a.IsCursorOverHUD()==!hidden);
            move(width*.5f,height*.5f);verify(!a.IsCursorOverHUD());
            move(width*.5f,height*.5f-74+24);verify(a.MenuActionAtCursor(2)==0);
            a.bDrillHUD=false;
            player.bMouse=false;
            verify(a.MenuActionAtCursor(1)==INDEX_NONE);
            verify(a.SideActionAtCursor()==INDEX_NONE);
            verify(a.BuildSlotAtCursor()==INDEX_NONE);
            verify(a.LordActionAtCursor()==INDEX_NONE);
            verify(!a.ModeSwitchAtCursor());
            verify(!a.IsCursorOverHUD());
            player.bMouse=true;
        }
    }
    std::cout<<"PASS: "<<checks<<" HUD assertions across "<<viewports<<" viewport sizes."<<std::endl;
}
"""
with tempfile.TemporaryDirectory() as directory:
    src = Path(directory) / 'hud.cpp'
    exe = Path(directory) / ('hud.exe' if os.name == 'nt' else 'hud')
    src.write_text(code,encoding='utf8')
    subprocess.run([os.environ.get('CXX','g++'),'-std=c++17','-Wall','-Wextra','-Werror','-Wshadow',
                    str(src),'-o',str(exe)],check=True)
    subprocess.run([str(exe)],check=True)
