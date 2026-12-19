#include "TMNativeHUD.h"

#include "TMNativeSettings.h"
#include "ThornmereNativeMode.h"
#include "TMNativeCitizen.h"
#include "TMNativeBuilding.h"
#include "CanvasItem.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "HAL/PlatformTime.h"

namespace
{
    // Deep verdigris, beeswax and parchment, legible against snow or dark woodland.
    const FLinearColor Ink(.005f,.010f,.012f,.98f);
    const FLinearColor Iron(.014f,.029f,.030f,.98f);
    const FLinearColor Line(.28f,.20f,.085f,.98f);
    const FLinearColor Highlight(.095f,.055f,.018f,1.f);
    const FLinearColor Gold(1.f,.70f,.28f,1.f);
    const FLinearColor Parchment(1.f,.96f,.83f,1.f);
    const FLinearColor Muted(.70f,.78f,.72f,1.f);
    const FLinearColor Moss(.50f,.91f,.55f,1.f);
    const FLinearColor Danger(1.f,.36f,.22f,1.f);

    struct FBuildSlot
    {
        const TCHAR* Kind;
        const TCHAR* Name;
        const TCHAR* Description;
        int32 Timber;
        int32 Stone;
        int32 Icon;
    };

    // Keep the display quotes aligned with the game mode's authoritative costs.
    constexpr FBuildSlot Plans[] =
    {
        { TEXT("House"), TEXT("Cottage"), TEXT("Shelter for new households"), 8, 0, 6 },
        { TEXT("Farm"), TEXT("Farm"), TEXT("Food production"), 12, 0, 7 },
        { TEXT("Wood"), TEXT("Woodcutter"), TEXT("Gather timber"), 10, 0, 8 },
        { TEXT("Store"), TEXT("Storehouse"), TEXT("Settlement supplies"), 12, 4, 9 },
        { TEXT("Tower"), TEXT("Watchtower"), TEXT("Defensive position"), 14, 8, 10 },
        { TEXT("Hall"), TEXT("Town hall"), TEXT("Seat of expansion"), 30, 20, 11 }
    };

    constexpr int32 PlanCount = static_cast<int32>(UE_ARRAY_COUNT(Plans));

    const FBuildSlot* GetBuildSlot(const FName Kind)
    {
        for (const FBuildSlot& Slot : Plans)
        {
            if (Kind == FName(Slot.Kind))
            {
                return &Slot;
            }
        }
        return nullptr;
    }

    FString Cost(const FBuildSlot& Slot)
    {
        return Slot.Stone > 0
            ? FString::Printf(TEXT("%d timber  /  %d stone"), Slot.Timber, Slot.Stone)
            : FString::Printf(TEXT("%d timber"), Slot.Timber);
    }

    bool CanAfford(const FBuildSlot& Slot, const AThornmereNativeMode& Mode)
    {
        return Mode.Timber >= Slot.Timber && Mode.Stone >= Slot.Stone;
    }
}

void AThornmereNativeHUD::Rect(float X, float Y, float W, float H, const FLinearColor& Color)
{
    if (!Canvas || W <= 0.0f || H <= 0.0f)
    {
        return;
    }

    FCanvasTileItem Item(FVector2D(X * UIScale, Y * UIScale),
                         FVector2D(W * UIScale, H * UIScale), Color);
    Item.BlendMode = SE_BLEND_Translucent;
    Canvas->DrawItem(Item);
}

void AThornmereNativeHUD::Rule(float X1, float Y1, float X2, float Y2,
                               const FLinearColor& Color, float Thickness)
{
    FCanvasLineItem Item(FVector2D(X1 * UIScale, Y1 * UIScale),
                         FVector2D(X2 * UIScale, Y2 * UIScale));
    Item.SetColor(Color);
    Item.LineThickness = FMath::Max(1.0f, Thickness * UIScale);
    Canvas->DrawItem(Item);
}

void AThornmereNativeHUD::Panel(float X, float Y, float W, float H, bool bHighlight)
{
    Rect(X + 3.0f, Y + 4.0f, W, H, FLinearColor(0, 0, 0, 0.26f));
    Rect(X, Y, W, H, bHighlight ? Line : Ink);
    Rect(X + 1.0f, Y + 1.0f, W - 2.0f, H - 2.0f, Ink);
    Rect(X + 3.0f, Y + 3.0f, W - 6.0f, H - 6.0f, Iron);
    Rule(X, Y, X + W, Y, bHighlight ? Gold : Line);
    Rule(X, Y + H, X + W, Y + H, Line);
    Rule(X, Y, X, Y + H, Line);
    Rule(X + W, Y, X + W, Y + H, Line);
    // Minimal iron-corner detailing; no expensive UI material or textures.
    for (const float CX : { X + 4.0f, X + W - 6.0f })
    {
        for (const float CY : { Y + 4.0f, Y + H - 6.0f })
        {
            Rect(CX, CY, 2.0f, 2.0f, Gold);
        }
    }
}

void AThornmereNativeHUD::Write(const FString& Value, float X, float Y,
                                const FLinearColor& Color, float Size,
                                bool bCenter, bool bLarge, float MaxWidth)
{
    UFont* Font = GEngine ? (bLarge ? GEngine->GetMediumFont() : GEngine->GetSmallFont()) : nullptr;
    if (!Font || Value.IsEmpty())
    {
        return;
    }

    FCanvasTextItem Item(FVector2D(X * UIScale, Y * UIScale),
                         FText::FromString(Value), Font, Color);
    // Canvas fonts differ between editor, packaged and localized builds.
    // Size the rendered glyphs in logical pixels and fit the available slot.
    float TextW=0.f, TextH=0.f;
    GetTextSize(Value, TextW, TextH, Font, 1.f);
    const float TargetHeight = Size * (bLarge ? 19.f : 16.f);
    float Scale = TextH > 0.f ? TargetHeight / TextH : Size;
    if (MaxWidth > 0.f && TextW > 0.f) Scale=FMath::Min(Scale, MaxWidth / TextW);
    Item.Scale = FVector2D(Scale * UIScale, Scale * UIScale);
    Item.bCentreX = bCenter;
    Item.EnableShadow(FLinearColor(0, 0, 0, 0.70f * Color.A));
    Canvas->DrawItem(Item);
}

void AThornmereNativeHUD::DrawIcon(int32 Icon, float X, float Y, float Size,
                                   const FLinearColor& Color)
{
    // Original small line pictograms, expressed in normalized icon coordinates.
    // They remain crisp on normal or ultrawide displays without texture assets.
    auto Seg = [&](float AX, float AY, float BX, float BY)
    {
        Rule(X + AX * Size, Y + AY * Size, X + BX * Size, Y + BY * Size, Color, 1.65f);
    };
    auto Outline = [&](float AX, float AY, float BX, float BY)
    {
        Seg(AX, AY, BX, AY); Seg(BX, AY, BX, BY);
        Seg(BX, BY, AX, BY); Seg(AX, BY, AX, AY);
    };
    switch (Icon)
    {
    case 0: // timber
        Seg(.10f,.70f,.65f,.15f); Seg(.30f,.90f,.86f,.34f);
        Seg(.10f,.70f,.30f,.90f); Seg(.65f,.15f,.86f,.34f);
        Seg(.21f,.81f,.76f,.25f); Seg(.31f,.60f,.42f,.70f);
        break;
    case 1: // stone
        Seg(.06f,.76f,.19f,.38f); Seg(.19f,.38f,.59f,.22f);
        Seg(.59f,.22f,.88f,.60f); Seg(.88f,.60f,.78f,.84f);
        Seg(.78f,.84f,.25f,.92f); Seg(.25f,.92f,.06f,.76f);
        Seg(.19f,.38f,.47f,.64f); Seg(.47f,.64f,.88f,.60f); Seg(.47f,.64f,.37f,.89f);
        break;
    case 2: // food / wheat
        Seg(.22f,.91f,.76f,.12f);
        Seg(.40f,.61f,.17f,.45f); Seg(.40f,.61f,.46f,.35f); Seg(.40f,.61f,.64f,.66f);
        Seg(.58f,.38f,.34f,.24f); Seg(.58f,.38f,.73f,.46f); Seg(.76f,.12f,.89f,.11f);
        break;
    case 3: // coin
        for (int32 Index = 0; Index < 12; ++Index)
        {
            const float A = static_cast<float>(Index) * UE_PI / 6.0f;
            const float B = static_cast<float>(Index + 1) * UE_PI / 6.0f;
            Seg(.50f + .36f*FMath::Cos(A), .50f + .40f*FMath::Sin(A),
                .50f + .36f*FMath::Cos(B), .50f + .40f*FMath::Sin(B));
        }
        Seg(.39f,.32f,.68f,.32f); Seg(.39f,.32f,.39f,.52f); Seg(.39f,.52f,.61f,.52f);
        Seg(.61f,.52f,.61f,.72f); Seg(.61f,.72f,.32f,.72f);
        break;
    case 4: // population
        Outline(.36f,.12f,.64f,.39f); Seg(.10f,.91f,.19f,.59f);
        Seg(.19f,.59f,.50f,.47f); Seg(.50f,.47f,.81f,.59f);
        Seg(.81f,.59f,.90f,.91f); Seg(.10f,.91f,.90f,.91f);
        break;
    case 5: // shield
        Seg(.10f,.14f,.50f,.04f); Seg(.50f,.04f,.90f,.14f);
        Seg(.90f,.14f,.88f,.62f); Seg(.88f,.62f,.50f,.94f);
        Seg(.50f,.94f,.12f,.62f); Seg(.12f,.62f,.10f,.14f);
        Seg(.50f,.18f,.50f,.76f); break;
    case 6: // cottage
        Seg(.05f,.48f,.50f,.10f); Seg(.50f,.10f,.95f,.48f);
        Outline(.17f,.48f,.83f,.91f); Outline(.42f,.65f,.61f,.91f);
        break;
    case 7: // furrows
        Seg(.10f,.22f,.88f,.22f); Seg(.10f,.22f,.10f,.85f);
        Seg(.10f,.85f,.88f,.85f); Seg(.88f,.85f,.88f,.22f);
        for (int32 I = 1; I < 4; ++I)
        {
            const float T = 0.18f + 0.18f * static_cast<float>(I);
            Seg(T,.24f,T-.07f,.83f);
        }
        break;
    case 8: // chopping axe
        Seg(.17f,.88f,.68f,.14f); Seg(.58f,.11f,.91f,.24f);
        Seg(.91f,.24f,.79f,.53f); Seg(.79f,.53f,.48f,.33f); Seg(.48f,.33f,.58f,.11f);
        break;
    case 9: // chest / store
        Outline(.10f,.35f,.90f,.86f); Seg(.10f,.35f,.23f,.17f);
        Seg(.23f,.17f,.77f,.17f); Seg(.77f,.17f,.90f,.35f);
        Outline(.46f,.46f,.56f,.60f);
        break;
    case 10: // defensive watchtower
        Outline(.25f,.40f,.75f,.94f);
        Seg(.14f,.40f,.14f,.13f); Seg(.14f,.13f,.33f,.13f);
        Seg(.33f,.13f,.33f,.25f); Seg(.33f,.25f,.48f,.25f);
        Seg(.48f,.25f,.48f,.13f); Seg(.48f,.13f,.67f,.13f);
        Seg(.67f,.13f,.67f,.25f); Seg(.67f,.25f,.85f,.25f);
        Seg(.85f,.25f,.85f,.40f); Seg(.14f,.40f,.85f,.40f);
        break;
    case 11: // high hall
        Seg(.05f,.46f,.50f,.08f); Seg(.50f,.08f,.95f,.46f);
        Outline(.12f,.46f,.88f,.94f);
        Outline(.40f,.66f,.60f,.94f); Outline(.20f,.57f,.33f,.72f);
        Outline(.67f,.57f,.80f,.72f); break;
    default: break;
    }
}

void AThornmereNativeHUD::DrawResources(const AThornmereNativeMode& Mode, float Width)
{
    const bool bAlive=IsValid(Mode.Lord.Get()) && Mode.Lord->IsAliveUnit();
    const bool bDirect=bAlive && Mode.Lord->bManual;
    const bool bHover=bAlive && ModeSwitchAtCursor();
    Panel(16,16,235,76,bHover);
    DrawIcon(5,28,32,42,bHover?Parchment:Gold);
    Write(bDirect?TEXT("LORD"):TEXT("STRATEGY"),80,26,Parchment,1.19f,false,true,160);
    Write(!bAlive ? TEXT("Lord fallen") : bDirect ? TEXT("[F]   Return to map") : TEXT("[F]   Control lord"),
        80,57,bAlive?Gold:Danger,1.10f,false,false,160);
    const float X=261.f, W=Width-522.f;
    Panel(X,16,W,76);
    const TCHAR* Labels[] = { TEXT("Timber"), TEXT("Stone"), TEXT("Food"), TEXT("Crowns"), TEXT("People"), TEXT("Guards") };
    const int32 Values[] = { Mode.Timber, Mode.Stone, Mode.Food, Mode.Gold, Mode.Population, Mode.ArmyCount };
    constexpr int32 Count = static_cast<int32>(UE_ARRAY_COUNT(Values));
    const float Cell = W / Count;
    for (int32 Index=0;Index<Count;++Index)
    {
        const float CX=X+(Index+.5f)*Cell;
        if (Index) Rule(CX-Cell*.5f,28,CX-Cell*.5f,80,Line);
        DrawIcon(Index,CX-55,39,30,Gold);
        Write(FString::FromInt(Values[Index]),CX+15,23,Index==2 && !Mode.Food ? Danger:Parchment,1.36f,true,true,Cell-75);
        Write(Labels[Index],CX+15,55,Muted,1.06f,true,false,Cell-75);
    }
    const float CalendarX=Width-251.f;
    Panel(CalendarX,16,235,76);
    const int32 Minute = FMath::Clamp(FMath::FloorToInt(Mode.Clock * 1440.f),0,1439);
    Write(FString::Printf(TEXT("%s   /   Day %d"),*Mode.Season,Mode.Day),CalendarX+16,26,Parchment,1.14f,false,true,203);
    Write(FString::Printf(TEXT("%02d:%02d   /   %s"),Minute/60,Minute%60,*Mode.Weather),CalendarX+16,57,Muted,1.12f,false,false,203);
}

bool AThornmereNativeHUD::ModeSwitchAtCursor() const
{
    APlayerController* PC=GetOwningPlayerController();
    float X=0.f,Y=0.f;
    if (bHideHUD || bDrillHUD || !PC || !PC->GetMousePosition(X,Y)) return false;
    X/=UIScale; Y/=UIScale;
    return X>=16 && X<=251 && Y>=16 && Y<=92;
}

int32 AThornmereNativeHUD::BuildSlotAtCursor() const
{
    APlayerController* PC=GetOwningPlayerController();
    float X=0.f,Y=0.f;
    if(bHideHUD || bDrillHUD || !PC || !PC->GetMousePosition(X,Y)) return INDEX_NONE;
    X/=UIScale; Y/=UIScale;
    const float Left=(LogicalWidth-818.f)*.5f+7.f, Top=LogicalHeight-132.f+7.f;
    const float Cell=(818.f-14.f)/PlanCount;
    if(Y<Top || Y>Top+91.f || X<Left || X>=Left+Cell*PlanCount) return INDEX_NONE;
    if (FMath::Fmod(X-Left,Cell)>Cell-3.f) return INDEX_NONE;
    const int32 Index=FMath::FloorToInt((X-Left)/Cell);
    return FMath::Clamp(Index,0,PlanCount-1);
}
int32 AThornmereNativeHUD::LordActionAtCursor() const
{
    APlayerController* PC = GetOwningPlayerController();
    float X=0.f,Y=0.f;
    if (bHideHUD || bDrillHUD || !PC || !PC->GetMousePosition(X,Y)) return INDEX_NONE;
    X=X/UIScale-(LogicalWidth-818.f)*.5f-220.f;
    Y=Y/UIScale-LogicalHeight+132.f;
    if (X<0.f || X>=588.f || FMath::Fmod(X,147.f)>144.f || Y<7.f || Y>=98.f) return INDEX_NONE;
    return FMath::FloorToInt(X/147.f);
}

int32 AThornmereNativeHUD::SideActionAtCursor() const
{
    APlayerController* PC=GetOwningPlayerController();
    float X=0.f,Y=0.f;
    if (bHideHUD || bDrillHUD || !PC || !PC->GetMousePosition(X,Y)) return INDEX_NONE;
    X/=UIScale; Y/=UIScale;
    if (X>=30 && X<=135 && Y>=234 && Y<=276) return 0;
    if (Y<LogicalHeight-82 || Y>LogicalHeight-39) return INDEX_NONE;
    if (X>=LogicalWidth-262 && X<=LogicalWidth-153) return 1;
    if (X>=LogicalWidth-145 && X<=LogicalWidth-28) return 2;
    return INDEX_NONE;
}

int32 AThornmereNativeHUD::MenuActionAtCursor(int32 PanelIndex) const
{
    APlayerController* PC=GetOwningPlayerController();
    float X=0.f,Y=0.f;
    if (!PC || !PC->GetMousePosition(X,Y)) return INDEX_NONE;
    if (PanelIndex==7)
    {
        X=X/UIScale-LogicalWidth*.5f;
        Y=Y/UIScale-LogicalHeight*.5f-282.f;
        return FMath::Abs(X)<=253.f && Y>=0.f && Y<48.f ? 0 : INDEX_NONE;
    }
    const int32 Count=PanelIndex==5 ? 8 : PanelIndex==2 ? 5 : PanelIndex==6 ? 2 : 3;
    X=X/UIScale-LogicalWidth*.5f;
    Y=Y/UIScale-LogicalHeight*.5f-(PanelIndex==5?-174.f:PanelIndex==2?-74.f:-12.f);
    if (FMath::Abs(X)>253.f || Y<0.f || Y>=Count*56.f || FMath::Fmod(Y,56.f)>48.f) return INDEX_NONE;
    return FMath::FloorToInt(Y/56.f);
}

bool AThornmereNativeHUD::IsCursorOverHUD() const
{
    APlayerController* PC=GetOwningPlayerController();
    float X=0.f,Y=0.f;
    if (bHideHUD || !PC || !PC->GetMousePosition(X,Y)) return false;
    X/=UIScale; Y/=UIScale;
    const AThornmereNativeMode* Game=GetWorld()->GetAuthGameMode<AThornmereNativeMode>();
    const float Offset=FMath::Abs(X-LogicalWidth*.5f);
    if (bDrillHUD)
        return (Offset<=420 && ((Y>=16 && Y<=92) || (Y>=LogicalHeight-93 && Y<=LogicalHeight-16))) ||
            (bStatusVisible && Offset<=355 && Y>=104 && Y<=StatusBottom);
    const bool bBar=(Y>=LogicalHeight-132.f && Offset<=409.f) ||
        (Game && Game->bBuildMode && Offset<=188.f && Y>=LogicalHeight-225.f);
    const bool bSidebar=X>=16 && X<=296 && Y>=106 && Y<=290;
    const bool bTop=(Y>=16 && Y<=92 && X>=16 && X<=LogicalWidth-16) ||
        (bStatusVisible && Offset<=355 && Y>=104 && Y<=StatusBottom);
    const bool bRight=X>=LogicalWidth-274 && X<=LogicalWidth-16 && Y>=LogicalHeight-132 && Y<=LogicalHeight-27;
    return bBar || bSidebar || bTop || bRight;
}

void AThornmereNativeHUD::DrawCharter(const AThornmereNativeMode& Mode)
{
    const int32 Stage=FMath::Clamp(Mode.CharterStage,0,4);
    const TCHAR* Titles[]={TEXT("First harvest"),TEXT("The watch"),TEXT("Watchfire"),TEXT("A lasting village"),TEXT("Free shire")};
    Panel(16,106,280,184);
    Write(Titles[Stage],31,118,Gold,1.18f,false,true,248);
    for (int32 Index=0;Index<4;++Index)
        Rect(31+Index*63,151,59,4,Index<Stage ? Moss : Index==Stage ? Gold : Line);
    Write(Mode.CharterGoal(),31,166,Parchment,1.15f,false,false,248);
    Write(FString::Printf(TEXT("Hall %d%%    /    Approval %d%%"), FMath::RoundToInt(Mode.HallIntegrity),
        FMath::RoundToInt(Mode.Approval)),31,198,Mode.HallIntegrity<45 || Mode.Approval<55 ? Danger:Muted,1.06f,false,false,248);
    Rect(30,234,105,42,SideActionAtCursor()==0 ? Highlight : Ink);
    Write(TEXT("Market  V"),82,246,Gold,1.09f,true,false,96);
    const FString Threat=Mode.bRaidActive ? FString::Printf(TEXT("%d raiders"),Mode.RaidersAlive)
        : FString::Printf(TEXT("Raid   Day %d"),Mode.UpcomingRaidDay());
    Write(Threat,210,246,Mode.bRaidActive ? Danger : Parchment,1.08f,true,false,133);
}

void AThornmereNativeHUD::DrawControlsReference()
{
    // Keep the two command contexts separate. Opening this panel suspends
    // simulation in ProcessMenu, so it is safe to read in the middle of a raid.
    const float CX=LogicalWidth*.5f, CY=LogicalHeight*.5f;
    Rect(0,0,LogicalWidth,LogicalHeight,FLinearColor(.008f,.012f,.013f,.58f));
    Panel(CX-481,CY-360,962,720,true);
    Write(TEXT("Controls"),CX,CY-337,Parchment,1.73f,true,true,520);
    Write(TEXT("Game paused"),CX,CY-294,Gold,1.07f,true);
    struct FBinding { const TCHAR* Key; const TCHAR* Use; };
    const FBinding Strategy[]={
        {TEXT("WASD / Shift"),TEXT("Pan / pan faster")},
        {TEXT("Q / E or middle drag"),TEXT("Rotate / orbit and tilt")},
        {TEXT("Wheel / H"),TEXT("Zoom / focus on lord")},
        {TEXT("Click"),TEXT("Select a resident")},
        {TEXT("Shift + click"),TEXT("Add or remove a unit")},
        {TEXT("Right click"),TEXT("Move selected units")},
        {TEXT("Right click to work"),TEXT("Assign to farm, woodcutter or store")},
    };
    const FBinding LordView[]={
        {TEXT("F or view badge"),TEXT("Switch lord and strategy")},
        {TEXT("WASD / Shift"),TEXT("Walk / sprint")},
        {TEXT("Right drag"),TEXT("Look around")},
        {TEXT("Click or X"),TEXT("Strike a nearby raider")},
        {TEXT("K"),TEXT("Gather food or cut a tree")},
        {TEXT("T"),TEXT("Toggle the army escort")},
        {TEXT("F6"),TEXT("Title or drill only. Start / reset")},
    };
    const FBinding Settlement[]={
        {TEXT("1-6 / B"),TEXT("Pick a plan / toggle build")},
        {TEXT("G / R"),TEXT("Find a plot / rotate")},
        {TEXT("Click or Enter"),TEXT("Place building")},
        {TEXT("Hold Shift"),TEXT("Keep building after placing")},
        {TEXT("Right click / Esc"),TEXT("Cancel plan")},
        {TEXT("M / Shift + M"),TEXT("Muster guard / archer")},
        {TEXT("V"),TEXT("Trade, repair or heal")},
    };
    const FBinding Session[]={
        {TEXT("P / Tab"),TEXT("Pause menu / controls")},
        {TEXT("Space / - / ="),TEXT("Pause / slower / faster")},
        {TEXT("F5 / F9"),TEXT("Save realm / load save")},
        {TEXT("F1 / F2 / F3"),TEXT("Low / Balanced / High")},
        {TEXT("F4"),TEXT("Toggle Lumen lighting")},
        {TEXT("F8"),TEXT("Toggle sound")},
        {TEXT("F10"),TEXT("Hide or show the HUD")},
    };
    auto Column=[this](float X,float Y,const TCHAR* Heading,const FBinding (&Rows)[7])
    {
        Write(Heading,X,Y,Gold,1.17f,false,true,435);
        Rule(X,Y+32,X+435,Y+32,Line);
        for (int32 I=0;I<7;++I)
        {
            const float RowY=Y+43+I*28;
            Write(Rows[I].Key,X,RowY,Parchment,1.09f,false,false,145);
            Write(Rows[I].Use,X+158,RowY,Muted,1.09f,false,false,277);
        }
    };
    Column(CX-449,CY-251,TEXT("Strategy"),Strategy);
    Column(CX+15,CY-251,TEXT("Lord and combat"),LordView);
    Column(CX-449,CY+10,TEXT("Settlement"),Settlement);
    Column(CX+15,CY+10,TEXT("Game and display"),Session);
    Rect(CX-253,CY+282,506,48,MenuActionAtCursor(7)==0 ? Highlight : Ink);
    Write(TEXT("Back      [Tab]   /   [Esc]"),CX,CY+295,Gold,1.14f,true,true,470);
}

void AThornmereNativeHUD::DrawRealmMenu(const AThornmereNativeMode& Mode)
{
    const int32 Page=Mode.Menu;
    if (Page==7) { DrawControlsReference(); return; }
    const float CX=LogicalWidth*.5f, CY=LogicalHeight*.5f;
    const bool bMarket=Page==5;
    const float HalfH=bMarket ? 375.f : 302.f;
    Rect(0,0,LogicalWidth,LogicalHeight,FLinearColor(.008f,.012f,.013f,.52f));
    Panel(CX-312.f,CY-HalfH,624.f,HalfH*2.f,true);
    const float Top=CY-HalfH;
    DrawIcon(5,CX-24.f,Top+23.f,48.f,Gold);
    Rule(CX-236.f,Top+45.f,CX-53.f,Top+45.f,Line);
    Rule(CX+53.f,Top+45.f,CX+236.f,Top+45.f,Line);
    const TCHAR* Title=Page==1?TEXT("THORNMERE"):Page==2?TEXT("Realm paused"):Page==4?TEXT("The hall has fallen"):
        Page==6?TEXT("Leave this realm?"):TEXT("Valley market");
    Write(Title,CX,Top+84.f,Parchment,1.95f,true,true);
    const FString Caption=bMarket ? FString::Printf(TEXT("%d crowns     %d timber     %d stone     %d food"),Mode.Gold,Mode.Timber,Mode.Stone,Mode.Food) :
        Page==6 && Mode.bSparring ? FString(TEXT("Leave practice? Your campaign save will stay on disk.")) :
        Page==6 ? FString(TEXT("Unsaved progress will be lost. Saved realms stay on disk.")) :
        Page==2 && Mode.bSparring ? FString(TEXT("SPARRING DRILL    /    No campaign saves")) :
        Page==1 ? FString(TEXT("THE HUNDRED SHIRES     /     ENDLESS REALM")) :
        FString::Printf(TEXT("Day %d    /    %d people    /    %d defences"),Mode.Day,Mode.Population,Mode.RaidsDefended);
    Write(Caption,CX,Top+142.f,Gold,1.18f,true,false,580);
    if (Page==1)
    {
        Write(TEXT("Lead from above or press F to control your lord."),CX,Top+197.f,Parchment,1.18f,true,false,580);
        Write(TEXT("Press 2, G, then Enter to start a farm. Prepare for day four."),CX,Top+227.f,Muted,1.11f,true,false,580);
        Write(TEXT("[F6]    Sparring drill    /    Practice without saving"),CX,Top+256.f,Gold,1.10f,true,false,580);
    }
    if (Page==4) Write(TEXT("Start a fresh valley or recover a saved settlement."),CX,Top+217.f,Muted,1.15f,true,false,580);
    if (Page==2)
    {
        Write(TEXT("F1   Low     F2   Balanced     F3   High + Lumen     F8   Sound"),
            CX,Top+173.f,Muted,1.04f,true,false,570);
        Write(FString::Printf(TEXT("[F4]   Lumen setting   %s    /    %s    /    %d x %d    /    %d FPS"),
              TMLumenRequested()?TEXT("ON"):TEXT("OFF"),TMGraphicsPresetName(TMGetGraphicsPreset()),
              FMath::RoundToInt(Canvas->ClipX),FMath::RoundToInt(Canvas->ClipY),FMath::RoundToInt(SmoothedFPS)),
              CX,Top+199.f,Gold,1.05f,true,false,570);
    }
    const TCHAR* StartRows[]={TEXT("Begin a new realm    [Enter]"),TEXT("Continue from save"),TEXT("Quit to desktop")};
    const TCHAR* PauseRows[]={TEXT("Resume"),TEXT("Load last save     [F9]"),TEXT("Save realm     [F5]"),TEXT("New realm"),TEXT("Quit to desktop")};
    const TCHAR* LossRows[]={TEXT("Start again"),TEXT("Load last save"),TEXT("Quit to desktop")};
    const TCHAR* TradeRows[]={TEXT("Buy 12 timber     /     6 crowns"),TEXT("Buy 6 stone     /     5 crowns"),
        TEXT("Buy 10 food     /     4 crowns"),TEXT("Sell 10 timber     /     3 crowns"),TEXT("Sell 10 food     /     3 crowns"),
        TEXT("Repair buildings     /     5 timber + 2 stone"),TEXT("Treat wounds     /     6 food + 3 crowns"),TEXT("Back to the valley    [V]")};
    const TCHAR* ConfirmRows[]={TEXT("Return to menu"),TEXT("Leave and start over")};
    const int32 Hover=MenuActionAtCursor(Page);
    const int32 Count=bMarket?8:Page==2?5:Page==6?2:3;
    for (int32 Index=0; Index<Count; ++Index)
    {
        const float Y=CY+(bMarket?-174.f:Page==2?-74.f:-12.f)+Index*56.f;
        const TCHAR* Label=bMarket?TradeRows[Index]:Page==2?PauseRows[Index]:Page==6?ConfirmRows[Index]:Page==4?LossRows[Index]:StartRows[Index];
        const bool bNoSave=Mode.bSparring && Page==2 && Index==2;
        const bool bUnavailable=bNoSave || (Index==1 && !bMarket && Page!=6 && !Mode.bHasSave);
        const bool bHot=Hover==Index && !bUnavailable;
        Rect(CX-253.f,Y,506.f,48.f,bHot ? Highlight : Ink);
        if (bHot || (Index==0 && !bMarket && Hover==INDEX_NONE)) Rect(CX-253.f,Y,3.f,48.f,Gold);
        Write(bNoSave ? TEXT("Saving disabled during practice") : bUnavailable ? TEXT("No saved realm") : Label,CX,Y+12.f,bUnavailable?Muted:Index==0&&!bMarket?Gold:Parchment,1.14f,true,true,480);
    }
    if (Page!=6)
        Write(Mode.Status,CX,CY+HalfH-65.f,Muted,1.06f,true,false,584);
    if (Page==2)
    {
        Write(TEXT("F10    Hide or show HUD in play"),CX,CY+HalfH-33.f,Gold,1.f,true);
        return;
    }
    Write(FString::Printf(TEXT("V27     /     Valley %d"),Mode.WorldSeed),CX,CY+HalfH-33.f,Gold,1.f,true);
}

void AThornmereNativeHUD::DrawConstruction(const AThornmereNativeMode& Mode)
{
    APlayerController* PC=GetOwningPlayerController();
    if (!PC) return;
    auto Screen=[this,PC](const FVector& Spot,FVector2D& Pixel)
    {
        if (!PC->ProjectWorldLocationToScreen(Spot,Pixel,true)) return false;
        Pixel/=UIScale;
        return true;
    };
    if (Mode.bBuildMode && Mode.bHasPreview)
    {
        const FLinearColor Tint=Mode.bPreviewAllowed ? FLinearColor(.36f,.98f,.47f,1.f) : Danger;
        const float Yaw=Mode.PreviewTurns*PI*.5f;
        auto RingPoint=[&Mode,Yaw](float Angle,float Scale)
        {
            return Mode.PreviewPoint+FVector(FMath::Cos(Yaw+Angle)*Mode.PreviewRadius*Scale,
                FMath::Sin(Yaw+Angle)*Mode.PreviewRadius*Scale,14.f);
        };
        auto Edge=[this,&Screen,&Tint](const FVector& A,const FVector& B)
        {
            FVector2D P,Q;
            if (Screen(A,P) && Screen(B,Q))
            {
                Rule(P.X,P.Y,Q.X,Q.Y,Ink,4.f);
                Rule(P.X,P.Y,Q.X,Q.Y,Tint,2.f);
            }
        };
        for (int32 I=0; I<40; ++I) Edge(RingPoint(PI*I/20.f,1.f),RingPoint(PI*(I+1)/20.f,1.f));
        Edge(RingPoint(-.13f,1.f),RingPoint(0.f,1.16f));
        Edge(RingPoint(.13f,1.f),RingPoint(0.f,1.16f));
    }
    for (const ATMNativeBuilding* Site : Mode.GetBuildings())
    {
        if (!IsValid(Site) || Site->Progress>=1.f) continue;
        FVector2D Pos;
        FVector Center,Extent;
        Site->GetActorBounds(false,Center,Extent);
        if (!Screen(Center+FVector(0,0,Extent.Z+24),Pos) || Pos.X<104 || Pos.X>LogicalWidth-104 ||
            Pos.Y<0 || Pos.Y>LogicalHeight-133) continue;
        Pos.Y=FMath::Max(Pos.Y,bStatusVisible ? 216. : 147.);
        Rect(Pos.X-101,Pos.Y-44,202,42,Ink);
        const FBuildSlot* Slot=GetBuildSlot(Site->Kind);
        const FString Label=Site->bWaitingForClearance ? FString(TEXT("Clear the worksite")) :
            FString::Printf(TEXT("%s   %d%%"),Slot ? Slot->Name : TEXT("Building"),FMath::FloorToInt(Site->Progress*100.f));
        Write(Label,Pos.X,Pos.Y-39,Site->bWaitingForClearance?Danger:Parchment,1.09f,true,false,189);
        Rect(Pos.X-93,Pos.Y-13,186,5,Line);
        Rect(Pos.X-93,Pos.Y-13,186*Site->Progress,5,Gold);
    }
    // The map camera can be far above the village. Keep readable, constant
    // screen-size chevrons on the selection and mark actual order endpoints.
    if (!Mode.bBuildMode && !(IsValid(Mode.Lord.Get()) && Mode.Lord->IsAliveUnit() && Mode.Lord->bManual))
    {
        int32 MarkedOrders=0;
        for (const ATMNativeCitizen* Unit : Mode.GetSelected())
        {
            if (!IsValid(Unit) || !Unit->IsAliveUnit()) continue;
            FVector2D P;
            if (Screen(Unit->GetActorLocation()+FVector(0,0,138),P) &&
                P.X>12 && P.X<LogicalWidth-12 && P.Y>115 && P.Y<LogicalHeight-5)
            {
                Rule(P.X-9,P.Y-10,P.X,P.Y-2,Ink,6);
                Rule(P.X+9,P.Y-10,P.X,P.Y-2,Ink,6);
                Rule(P.X-9,P.Y-10,P.X,P.Y-2,Gold,3);
                Rule(P.X+9,P.Y-10,P.X,P.Y-2,Gold,3);
            }
            if (Unit->bHasOrder && MarkedOrders<12 && Screen(Unit->OrderGround,P) &&
                P.X>12 && P.X<LogicalWidth-12 && P.Y>105 && P.Y<LogicalHeight-10)
            {
                ++MarkedOrders;
                for (const float DX : {-10.f,10.f})
                    for (const float DY : {-6.f,6.f})
                    {
                        Rule(P.X+DX,P.Y,P.X,P.Y+DY,Ink,4.f);
                        Rule(P.X+DX,P.Y,P.X,P.Y+DY,Moss,2.f);
                    }
            }
        }
    }
}

void AThornmereNativeHUD::DrawHitIndicators(const AThornmereNativeMode& Mode)
{
    APlayerController* PC=GetOwningPlayerController();
    if (!PC) return;
    // Keep all damage feedback driven by the agent's simulation clock. Only
    // the newest nearby impacts receive a line-of-sight check and text layout.
    constexpr int32 HitBudget=8;
    struct FHitLabel
    {
        const ATMNativeCitizen* Unit;
        float X, Y;
    };
    FHitLabel Hits[HitBudget]{};
    int32 HitCount=0;
    FVector Eye;
    FRotator EyeRotation;
    PC->GetPlayerViewPoint(Eye,EyeRotation);
    for (const ATMNativeCitizen* Person : Mode.GetCitizens())
    {
        if (!IsValid(Person) || Person->HitIndicatorLeft<=0.f || Person->LastDamage<=0.f) continue;
        const FVector Spot=Person->GetActorLocation()+FVector(0,0,148);
        if (FVector::DistSquared(Eye,Spot)>14400.*14400.) continue;
        FVector2D Pos;
        if (!PC->ProjectWorldLocationToScreen(Spot,Pos,true)) continue;
        Pos/=UIScale;
        if (Pos.X<37 || Pos.X>LogicalWidth-37 ||
            Pos.Y<166 || Pos.Y>LogicalHeight) continue;
        int32 Slot=HitCount;
        while (Slot>0 && Hits[Slot-1].Unit->HitIndicatorLeft < Person->HitIndicatorLeft)
        {
            if (Slot<HitBudget) Hits[Slot]=Hits[Slot-1];
            --Slot;
        }
        if (Slot==HitBudget) continue;
        Hits[Slot]={Person,static_cast<float>(Pos.X),static_cast<float>(Pos.Y)};
        if (HitCount<HitBudget) ++HitCount;
    }
    int32 Drawn=0;
    for (int32 Index=0;Index<HitCount;++Index)
    {
        const ATMNativeCitizen* Person=Hits[Index].Unit;
        if (!PC->LineOfSightTo(Person,Eye)) continue;
        const float TimeLeft=Person->HitIndicatorLeft;
        const float Fade=FMath::Clamp(TimeLeft/.32f,0.f,1.f);
        const float X=Hits[Index].X;
        float Y=Hits[Index].Y-17.f-10.f*(1.f-FMath::Clamp(TimeLeft/1.4f,0.f,1.f));
        // Offset a second label in a scrum. Avoid stacking a tower of numbers
        // above a single point when several arrows land on one frame.
        auto Overlaps=[&](float Row)
        {
            for (int32 I=0;I<Drawn;++I)
                if (FMath::Abs(X-Hits[I].X)<68.f && FMath::Abs(Row-Hits[I].Y)<43.f) return true;
            return false;
        };
        if (Overlaps(Y)) Y-=45.f;
        const float DX=FMath::Abs(X-LogicalWidth*.5f);
        if (Overlaps(Y) || Y<137 || (bStatusVisible && DX<389 && Y<StatusBottom+44) ||
            (bDrillHUD && DX<454 && Y>LogicalHeight-93)) continue;
        if (!bDrillHUD && ((X<330 && Y<332) || (X>LogicalWidth-308 && Y>LogicalHeight-132) ||
            (DX<443 && Y>LogicalHeight-132) || (Mode.bBuildMode && DX<222 && Y>LogicalHeight-225))) continue;
        Hits[Drawn++]={Person,X,Y};
        FLinearColor Tint=Person->bHostile?Danger:Moss;
        Tint.A=Fade;
        Rect(X-31,Y-33,62,35,FLinearColor(.003f,.008f,.009f,.90f*Fade));
        const float Fraction=FMath::Clamp(Person->Health / FMath::Max(1.f,Person->MaxHealthForHUD()),0.f,1.f);
        Rect(X-28,Y-5,56*Fraction,5,Tint);
        Write(FString::Printf(TEXT("-%d"),FMath::Max(1,FMath::RoundToInt(Person->LastDamage))),
              X,Y-30,Tint,1.12f,true,false,56);
        if (TimeLeft>1.02f)
        {
            const float Lift=FMath::Clamp((1.4f-TimeLeft)*14.f,0.f,5.f);
            Rule(X-27,Y-32,X-11,Y-35-Lift,Tint,2.f);
            Rule(X-11,Y-35-Lift,X+11,Y-35-Lift,Tint,2.f);
            Rule(X+11,Y-35-Lift,X+27,Y-32,Tint,2.f);
        }
    }
}

void AThornmereNativeHUD::DrawBuildBar(const AThornmereNativeMode& Mode, float Width, float Height)
{
    const float BarW = 818.0f;
    const float X = (Width - BarW) * 0.5f;
    const float Y = Height - 132.0f;

    // Direct controls also route to the strategy tools without spending supplies.
    if (IsValid(Mode.Lord.Get()) && Mode.Lord->IsAliveUnit() && Mode.Lord->bManual)
    {
        Panel(X, Y, BarW, 105.0f, true);
        const float Health = FMath::Clamp(Mode.Lord->Health / 180.0f, 0.0f, 1.0f);
        Write(TEXT("THE LORD"), X + 17.0f, Y + 12.0f, Gold, 1.12f, false, true);
        Write(FString::Printf(TEXT("%d / 180 health"), FMath::RoundToInt(Mode.Lord->Health)), X + 18.0f, Y + 55.0f, Parchment, 1.08f,false,false,190);
        Rect(X + 18.0f, Y + 82.0f, 190.0f, 6.0f, Ink);
        Rect(X + 18.0f, Y + 82.0f, 190.0f * Health, 6.0f, Health < .35f ? Danger : Moss);
        const TCHAR* Hotkeys[]={TEXT("LMB / X"), TEXT("K"), TEXT("B / 1-6"), TEXT("F")};
        const TCHAR* Actions[]={TEXT("Strike"), TEXT("Gather"), TEXT("Build"), TEXT("Strategy")};
        const int32 ActiveIndex=LordActionAtCursor();
        for (int32 Index=0;Index<4;++Index)
        {
            const float Left = X + 220.f + Index*147.f;
            Rect(Left,Y+7.f,144.f,91.f,ActiveIndex==Index?Highlight:Ink);
            Write(Hotkeys[Index],Left+72.f,Y+22.f,Gold,1.12f,true,true);
            Write(Actions[Index],Left+72.f,Y+59.f,Parchment,1.13f,true);
        }
        return;
    }
    Panel(X, Y, BarW, 105.0f, Mode.bBuildMode);
    const float Cell = (BarW - 14.0f) / PlanCount;
    float MouseX = -1.0f, MouseY = -1.0f;
    APlayerController* PC = GetOwningPlayerController();
    if (PC && PC->GetMousePosition(MouseX, MouseY))
    {
        MouseX /= UIScale; MouseY /= UIScale;
    }
    const FBuildSlot* Hover = nullptr;
    for (int32 Index = 0; Index < PlanCount; ++Index)
    {
        const FBuildSlot& Slot = Plans[Index];
        const float SX = X + 7.0f + Index * Cell;
        const bool bActive = Mode.bBuildMode && Mode.BuildKind == FName(Slot.Kind);
        const bool bAffordable = CanAfford(Slot, Mode);
        const bool bHovered = MouseX >= SX && MouseX <= SX + Cell - 3.0f &&
                              MouseY >= Y + 7.0f && MouseY <= Y + 98.0f;
        Rect(SX, Y + 7.0f, Cell - 3.0f, 91.0f, bActive ? Highlight : Ink);
        const FLinearColor Tint = bActive || bHovered ? Gold : (bAffordable ? Parchment : Muted);
        Rule(SX, Y + 7.0f, SX + Cell - 3.0f, Y + 7.0f, bActive ? Gold : Line);
        Write(FString::FromInt(Index + 1), SX + 8.0f, Y + 12.0f, Gold, 1.08f);
        DrawIcon(Slot.Icon, SX + (Cell - 35.0f) * 0.5f, Y + 13.0f, 35.0f, Tint);
        Write(Slot.Name, SX + Cell * 0.50f, Y + 51.0f, Tint, 1.15f, true,false,Cell-10);
        const FString SmallCost = Slot.Stone > 0
            ? FString::Printf(TEXT("%d T / %d S"), Slot.Timber, Slot.Stone)
            : FString::Printf(TEXT("%d T"), Slot.Timber);
        Write(SmallCost, SX + Cell * 0.50f, Y + 77.0f, bAffordable ? Muted : Danger, 1.04f, true,false,Cell-10);
        if (bActive) Rect(SX + 2.0f, Y + 96.0f, Cell - 7.0f, 2.0f, Gold);
        if (bHovered) Hover = &Slot;
    }

    const FBuildSlot* Selected = GetBuildSlot(Mode.BuildKind);
    if (const FBuildSlot* Tool = Hover ? Hover : (Mode.bBuildMode ? Selected : nullptr))
    {
        const float TooltipW = 376.0f;
        const float TX = (Width - TooltipW) * 0.5f;
        const float TY = Y - 93.0f;
        Panel(TX, TY, TooltipW, 82.0f, true);
        Write(Tool->Name, TX + 13.0f, TY + 8.0f, Parchment, 1.10f, false, true);
        Write(Cost(*Tool), TX + 14.0f, TY + 38.0f, CanAfford(*Tool, Mode) ? Moss : Danger, 1.12f);
        Write(Tool==Selected && Mode.bBuildMode && !Mode.PlacementHint.IsEmpty() ? Mode.PlacementHint : FString(Tool->Description), TX + 14.0f, TY + 59.0f, Mode.bHasPreview && !Mode.bPreviewAllowed ? Danger : Muted, 1.0f,false,false,348);
    }

    if (Mode.bBuildMode || Mode.SelectedCount>0)
    {
        FString Hint = Mode.bBuildMode
            ? FString(TEXT("G   Find plot       R   Rotate       Enter   Place       Esc   Cancel"))
            : FString::Printf(TEXT("%d selected      /      Right click to move      /      Shift + click to add or remove"), Mode.SelectedCount);
        if (!Mode.bBuildMode && Mode.SelectedCount==1)
        {
            for (const ATMNativeCitizen* Person : Mode.GetSelected())
            {
                if (!IsValid(Person) || !Person->IsAliveUnit() || Person->UnitType!=TEXT("Villager")) continue;
                const ATMNativeBuilding* JobSite=Person->AssignedSite.Get();
                const FBuildSlot* Assignment=IsValid(JobSite) ? GetBuildSlot(JobSite->Kind) : nullptr;
                if (Assignment)
                {
                    const int32 Staff=Mode.WorkersAt(JobSite);
                    Hint=FString::Printf(TEXT("%s   /   %d %s      Right click another workplace to reassign"),
                        Assignment->Name,Staff,Staff==1?TEXT("worker"):TEXT("workers"));
                }
                else Hint=TEXT("Villager selected    /    Right click a farm, woodcutter or storehouse to assign work");
                break;
            }
        }
        Rect(X,Y+105,BarW,27,Ink);
        Write(Hint,Width*.5f,Height-22,Gold,1.06f,true,false,806);
    }
}

void AThornmereNativeHUD::DrawControls(const AThornmereNativeMode& Mode, float Width, float Height)
{
    const float X=Width-274, Y=Height-132;
    Panel(X,Y,258,105);
    const FString SpeedLabel=Mode.Speed<=.01f ? FString(TEXT("Paused    /    Space to resume")) :
        FString::Printf(TEXT("Time   %gx"),static_cast<double>(Mode.Speed));
    Write(SpeedLabel,X+129,Y+14,Gold,1.04f,true,true,236);
    const int32 Hover=SideActionAtCursor();
    Rect(X+12,Y+50,109,43,Hover==1?Highlight:Ink);
    Rect(X+129,Y+50,117,43,Hover==2?Highlight:Ink);
    Write(TEXT("P   Pause"),X+66,Y+62,Parchment,1.10f,true,false,99);
    Write(TEXT("Tab   Controls"),X+187,Y+62,Parchment,1.10f,true,false,107);
}

void AThornmereNativeHUD::DrawSparring(const AThornmereNativeMode& Mode)
{
    const float CX=LogicalWidth*.5f;
    const ATMNativeCitizen* Opponent=nullptr;
    for (const ATMNativeCitizen* Person : Mode.GetCitizens())
        if (IsValid(Person) && Person->bHostile) { Opponent=Person; break; }
    const bool bLordUp=IsValid(Mode.Lord.Get()) && Mode.Lord->IsAliveUnit();
    const bool bGuardUp=Opponent && Opponent->IsAliveUnit();
    Panel(CX-420,16,840,76,true);
    auto Meter=[this](float X,const ATMNativeCitizen* Fighter, const TCHAR* Label, const FLinearColor& Tint)
    {
        const float HP=IsValid(Fighter)?Fighter->Health:0.f;
        const float Capacity=IsValid(Fighter)?FMath::Max(1.f,Fighter->MaxHealthForHUD()):1.f;
        Write(Label,X,28,Parchment,1.08f,false,true,175);
        Write(FString::Printf(TEXT("%d HP"),FMath::CeilToInt(HP)),X+189,31,Tint,1.05f,false,false,80);
        Rect(X,61,264,10,Ink);
        Rect(X,61,264*FMath::Clamp(HP/Capacity,0.f,1.f),10,Tint);
    };
    Meter(CX-402,Mode.Lord.Get(),TEXT("Your lord"),Moss);
    Meter(CX+138,Opponent,TEXT("Practice guard"),Danger);
    Write(!bLordUp ? TEXT("Defeat") : !bGuardUp ? TEXT("Victory") :
          Mode.Speed<=0.f ? TEXT("Paused") : TEXT("Sparring drill"),CX,26,Gold,1.17f,true,true,243);
    Write(TEXT("[F6]    Reset duel"),CX,57,Muted,1.09f,true,false,240);
    const float Y=LogicalHeight-93;
    Panel(CX-420,Y,840,77);
    Write(TEXT("WASD   Move      Shift   Sprint      Hold right mouse to look      X or click   Strike"),
          CX,Y+13,Parchment,1.17f,true,false,810);
    Write(TEXT("Tab   Controls      P   New realm to exit      F9   Load save      Practice never saves."),
          CX,Y+46,Gold,1.08f,true,false,810);
}

void AThornmereNativeHUD::DrawHUD()
{
    Super::DrawHUD();
    if (!Canvas || !GetWorld())
    {
        return;
    }

    const AThornmereNativeMode* Mode = GetWorld()->GetAuthGameMode<AThornmereNativeMode>();
    if (!Mode)
    {
        return;
    }

    // A 1440-wide reference makes the camera and action shortcuts readable
    // in small windows. Use the same scale for projection, drawing and input.
    if (Canvas->ClipX<=0 || Canvas->ClipY<=0) return;
    UIScale=FMath::Min(Canvas->ClipX/1440.f,Canvas->ClipY/850.f);
    const float Width = Canvas->ClipX / UIScale;
    const float Height = Canvas->ClipY / UIScale;
    LogicalWidth=Width; LogicalHeight=Height;

    const double Now = FPlatformTime::Seconds();
    const double Delta = Now - PreviousDraw;
    if (PreviousDraw > 0.0 && Delta > 0.001 && Delta < 1.0)
    {
        SmoothedFPS = FMath::Lerp(SmoothedFPS, static_cast<float>(1.0 / Delta), 0.09f);
    }
    PreviousDraw = Now;

    bDrillHUD=Mode->bSparring;
    if (Mode->Menu!=0) { DrawRealmMenu(*Mode); return; }
    if (bHideHUD) return;
    if (Mode->Status != PreviousStatus)
    {
        PreviousStatus=Mode->Status;
        StatusUntil=Now+5.5;
    }
    bStatusVisible=!PreviousStatus.IsEmpty() && Now<StatusUntil;
    if (!bDrillHUD) DrawConstruction(*Mode);
    DrawHitIndicators(*Mode);
    if (bDrillHUD) DrawSparring(*Mode);
    else
    {
        DrawResources(*Mode, Width);
        DrawCharter(*Mode);
        DrawBuildBar(*Mode, Width, Height);
        DrawControls(*Mode, Width, Height);
    }

    if (bStatusVisible)
    {
        FString FirstLine=PreviousStatus, SecondLine;
        if (FirstLine.Len()>60)
        {
            int32 Cut=60;
            while (Cut>36 && FirstLine[Cut]!=TEXT(' ')) --Cut;
            if (Cut==36) Cut=60;
            SecondLine=FirstLine.Mid(Cut).TrimStartAndEnd();
            FirstLine=FirstLine.Left(Cut).TrimStartAndEnd();
        }
        StatusBottom=SecondLine.IsEmpty()?144.f:168.f;
        Panel(Width*.5f-355,104,710,StatusBottom-104);
        Write(FirstLine,Width*.5f,114,Parchment,1.11f,true,false,682);
        if (!SecondLine.IsEmpty()) Write(SecondLine,Width*.5f,138,Muted,1.07f,true,false,682);
    }
}
