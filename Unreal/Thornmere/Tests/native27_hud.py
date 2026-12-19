"""Compile the actual Canvas cursor math against a tiny mouse/viewport stand-in.

Run with Python 3 and a C++17 compiler. This does not need the engine installed.
"""
from pathlib import Path
import os
import re
import subprocess
import tempfile

source = Path(__file__).resolve().parents[1] / 'Source' / 'Thornmere' / 'Native' / 'TMNativeHUD.cpp'
hud = source.read_text(encoding='utf8')
start = hud.index('bool AThornmereNativeHUD::ModeSwitchAtCursor')
end = hud.index('void AThornmereNativeHUD::DrawCharter', start)
geometry = hud[hud.index('namespace TMVellum'):hud.index('// End of standalone geometry.')]
fragment = geometry + hud[start:end]
assert hud.index('StatusBottom=SecondLine') < hud.index('DrawHitIndicators(*Mode)')
assert hud.index('StatusBottom=SecondLine') < hud.index('DrawWatchMarkers(*Mode)') < hud.index('DrawHitIndicators(*Mode)')
assert 'if (bWatchVisible) DrawFirstWatch(*Mode);' in hud
assert 'Mode.PresentAt(JobSite)' in hud and 'Mode.WorkersAt(JobSite)' in hud
assert 'HUDCovers(X,Y,18,19)' in hud and 'HUDCovers(X,Y-19,33,23)' in hud
assert 'PC->LineOfSightTo(Person,Eye)' in hud and 'Mode.WindingUp(Unit)' in hud
assert 'HoveredPlan=BuildSlotAtCursor();' in hud
assert 'const auto A=UI.Plan(I);' in hud and 'const auto A=UI.Lord(I);' in hud
# Protect the duplicated cost quotes, including the number-row order.
mode = source.with_name('ThornmereNativeMode.cpp').read_text(encoding='utf8')
quotes = re.findall(r'\{ TEXT\("([a-zA-Z]+)"\), TEXT\("[^"]+"\), TEXT\("[^"]+"\), (\d+), (\d+), \d+, TEXT\("[^"]+"\) \}', hud)
rules = re.findall(r'\{TEXT\("([a-zA-Z]+)"\),(\d+),(\d+),[\d.]+f,[\d.]+f\}', mode)
assert len(quotes) == 7 and quotes == rules and quotes[-1] == ('Well','6','2'), (quotes, rules)
assert hud.index('bFieldsHUD=Mode->bFieldClimate') < hud.index('HoveredPlan=BuildSlotAtCursor();')
assert 'I==6?FString(TEXT("Z"))' in hud and 'EKeys::Six,EKeys::Z' in mode
assert 'UIScale=FMath::Min(Canvas->ClipX/1440.f,Canvas->ClipY/850.f);' in hud
assert hud.index('DrawRealmMenu(*Mode)') < hud.index('if (bHideHUD) return;') < hud.index('DrawConstruction(*Mode)') < hud.index('DrawHitIndicators(*Mode)')
code = r"""
#include <cassert>
#include <cmath>
#include <iostream>
#include <algorithm>
#include <cstdint>
using int32=int32_t;
constexpr int32 PlanCount=7,INDEX_NONE=-1;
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
struct AThornmereNativeHUD {
    APlayerController* GetOwningPlayerController()const{return &player;}
    bool bLordHUD=false,bLordPaused=false,bCanSwitch=true,bHintVisible=false,bDetailVisible=false;
    bool bFieldsHUD=false,bSurveyVisible=false;
    bool HUDCovers(float,float,float,float)const;
    bool bHideHUD=false,bStatusVisible=false,bDrillHUD=false,bWatchVisible=false;
    float StatusBottom=144.f;
    int32 WatchRows=0;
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
        const TMVellum::FLayout ui{width,height};
        const float cx=width*.5f;
        verify(ui.Paper().X+ui.Paper().W<ui.Stores().X);
        verify(ui.Stores().X+ui.Stores().W<ui.Calendar().X);
        verify(ui.Foot().Y+ui.Foot().H<ui.Detail(true).Y);
        verify(ui.Detail(true).Y+ui.Detail(true).H<ui.Hint().Y);
        verify(ui.Hint().Y+ui.Hint().H<ui.Shelf().Y);
        verify(ui.Detail(false).Y+ui.Detail(false).H<ui.Shelf().Y);
        for (const auto& box : {ui.Badge(),ui.Paper(),ui.Foot(),ui.Stores(),ui.Calendar(),ui.Shelf(),
                                ui.Hint(),ui.Detail(true),ui.Detail(false),ui.Notice(168),ui.DrillTop(),ui.DrillBottom()})
            verify(box.X>=0 && box.Y>=0 && box.X+box.W<=width && box.Y+box.H<=height);
        auto move=[&](float x,float y){player.x=x*a.UIScale;player.y=y*a.UIScale;};
        for(int hidden:{0,1})
        {
            a.bHideHUD=hidden;
            auto expect=[&](int i){return hidden?INDEX_NONE:i;};
            move(135,52); verify(a.ModeSwitchAtCursor()==!hidden);verify(a.IsCursorOverHUD()==!hidden);
            move(width*.5f,height*.5f);verify(!a.ModeSwitchAtCursor());verify(!a.IsCursorOverHUD());
            a.bCanSwitch=false;
            move(130,47);verify(!a.ModeSwitchAtCursor());verify(a.IsCursorOverHUD()==!hidden);
            a.bCanSwitch=true;
            // The six existing centres are identical on either profile.
            a.bLordHUD=false;
            for (int fields:{0,1})
            {
                a.bFieldsHUD=fields;
                for (int i=0;i<6;++i)
                {
                    move(cx-402+134*i+65,height-66);
                    verify(a.BuildSlotAtCursor()==expect(i));
                }
                const auto z=ui.Plan(6);
                verify(z.X>=0 && z.X+z.W<ui.Shelf().X && z.Y+z.H<=height);
                verify(z.Covers(z.X,z.Y) && !z.Covers(z.X+130.01f,z.Y) && !z.Covers(z.X,z.Y+99));
                for(float dx:{1.f,65.f,129.f}) for(float dy:{1.f,50.f,98.f})
                {
                    move(z.X+dx,z.Y+dy);
                    verify(a.BuildSlotAtCursor()==(fields?expect(6):INDEX_NONE));
                    verify(a.IsCursorOverHUD()==bool(fields && !hidden));
                    verify(a.SideActionAtCursor()==INDEX_NONE && a.LordActionAtCursor()==INDEX_NONE);
                }
                a.bLordHUD=true;
                verify(a.BuildSlotAtCursor()==INDEX_NONE && !a.IsCursorOverHUD());
                a.bLordHUD=false;
                a.bDrillHUD=true;
                verify(a.BuildSlotAtCursor()==INDEX_NONE && !a.IsCursorOverHUD());
                a.bDrillHUD=false;
                move(z.X+133,z.Y+50);
                verify(a.BuildSlotAtCursor()==INDEX_NONE && !a.IsCursorOverHUD());
                for(int raised:{0,1})
                {
                    a.bSurveyVisible=fields; a.bHintVisible=raised;
                    const auto band=ui.Survey(raised);
                    verify(band.Y+band.H<ui.Detail(raised).Y && band.X>=0 && band.X+band.W<=width);
                    verify(ui.Watch(4).Y+ui.Watch(4).H<band.Y);
                    move(cx,band.Y+10);
                    verify(a.IsCursorOverHUD()==bool(fields && !hidden));
                    verify(a.HUDCovers(cx,band.Y-8,18,19)==bool(fields && !hidden));
                    verify(a.BuildSlotAtCursor()==INDEX_NONE && a.SideActionAtCursor()==INDEX_NONE);
                }
                a.bSurveyVisible=a.bHintVisible=false;
            }
            a.bFieldsHUD=false;
            for(int lord:{0,1})
            {
                a.bLordHUD=lord;
                const int count=lord?4:6;
                for(int i=0;i<count;++i)
                {
                    const float x=cx+(lord?-186.f+147*i:-402.f+134*i);
                    const float span=lord?143:130;
                    const auto box=lord?ui.Lord(i):ui.Plan(i);
                    verify(box.Covers(box.X,box.Y));
                    verify(!box.Covers(box.X+span+.01f,box.Y));
                    verify(!box.Covers(box.X,box.Y+99));
                    for(float dx:{1.f,span*.5f,span-1})
                    for(float dy:{1.f,50.f,98.f})
                    {
                        move(x+dx,height-116+dy);
                        verify(a.BuildSlotAtCursor()==(lord?INDEX_NONE:expect(i)));
                        verify(a.LordActionAtCursor()==(lord?expect(i):INDEX_NONE));
                        verify(a.IsCursorOverHUD()==!hidden);
                    }
                    move(x+span+2,height-70);
                    verify(a.BuildSlotAtCursor()==INDEX_NONE && a.LordActionAtCursor()==INDEX_NONE);
                    verify(a.IsCursorOverHUD()==!hidden);
                }
            }
            a.bLordPaused=true;
            for (int i=0;i<4;++i)
            {
                move(cx-115+147*i,height-67);
                verify(a.LordActionAtCursor()==(i<2?INDEX_NONE:expect(i)));
                verify(a.IsCursorOverHUD()==!hidden);
            }
            a.bLordPaused=false;
            a.bLordHUD=false;
            move(82,310);verify(a.SideActionAtCursor()==expect(0));verify(a.IsCursorOverHUD()==!hidden);
            move(width-226,150);verify(a.SideActionAtCursor()==expect(1));verify(a.IsCursorOverHUD()==!hidden);
            move(width-94,150);verify(a.SideActionAtCursor()==expect(2));verify(a.IsCursorOverHUD()==!hidden);
            move(width-186,150);verify(a.SideActionAtCursor()==INDEX_NONE);verify(a.IsCursorOverHUD()==!hidden);
            move(82,255);verify(a.SideActionAtCursor()==INDEX_NONE);verify(a.IsCursorOverHUD()==!hidden);
            move(width-87,height-61);verify(!a.IsCursorOverHUD());
            move(324,35);verify(!a.IsCursorOverHUD());
            move(cx-364,18);verify(!a.IsCursorOverHUD());
            move(cx,48);verify(a.IsCursorOverHUD()==!hidden);
            move(cx,height-5);verify(!a.IsCursorOverHUD());
            // Watch floats below the clock. Exercise both growth and shrinkage.
            move(width-151,195);verify(!a.IsCursorOverHUD());
            a.bWatchVisible=true;
            for (int rows:{0,1,2,3,4,3,2,1,0})
            {
                a.WatchRows=rows;
                const auto watch=ui.Watch(rows);
                verify(watch.Y==178 && watch.H==186+26*rows);
                verify(ui.Calendar().Y+ui.Calendar().H<watch.Y);
                verify(watch.Y+watch.H<ui.Detail(true).Y);
                move(width-151,173);verify(!a.IsCursorOverHUD());
                move(width-316,190);verify(!a.IsCursorOverHUD());
                move(width-151,195);verify(a.IsCursorOverHUD()==!hidden);
                move(width-313,179);verify(a.IsCursorOverHUD()==!hidden);
                move(width-17,363+26*rows);verify(a.IsCursorOverHUD()==!hidden);
                move(width-75,365+26*rows);verify(!a.IsCursorOverHUD());
                for (int line=0;line<rows;++line)
                {
                    move(width-181,377+26*line);
                    verify(a.IsCursorOverHUD()==!hidden);
                    verify(a.SideActionAtCursor()==INDEX_NONE && !a.ModeSwitchAtCursor());
                    verify(a.BuildSlotAtCursor()==INDEX_NONE && a.LordActionAtCursor()==INDEX_NONE);
                }
                // A projected marker or floating hit must clear even the last row.
                verify(a.HUDCovers(width-200,371+26*rows,18,19)==!hidden);
                verify(a.HUDCovers(width-200,379+26*rows,33,23)==!hidden);
                verify(!a.HUDCovers(width-200,390+26*rows,33,23));
            }
            a.WatchRows=4;
            a.bDrillHUD=true;
            move(width-55,185);verify(!a.IsCursorOverHUD());
            a.bDrillHUD=false;
            a.bWatchVisible=false;
            move(width-75,460);verify(!a.IsCursorOverHUD());
            a.WatchRows=0;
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
            move(cx,height-180);verify(!a.IsCursorOverHUD());
            a.bDetailVisible=true;verify(a.IsCursorOverHUD()==!hidden);
            move(cx,height-150);verify(a.IsCursorOverHUD()==!hidden);
            move(cx,height-212);verify(!a.IsCursorOverHUD());
            a.bHintVisible=true;verify(a.IsCursorOverHUD()==!hidden);
            move(cx,height-150);verify(a.IsCursorOverHUD()==!hidden);
            a.bDetailVisible=false;
            move(cx,height-212);verify(!a.IsCursorOverHUD());
            a.bHintVisible=false;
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
            move(82,310);verify(a.SideActionAtCursor()==INDEX_NONE);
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
