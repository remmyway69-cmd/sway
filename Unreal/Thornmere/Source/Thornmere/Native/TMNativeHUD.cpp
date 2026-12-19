#include "TMNativeHUD.h"

#include "TMNativeSettings.h"
#include "ThornmereNativeMode.h"
#include "TMNativeCitizen.h"
#include "TMNativeBuilding.h"
#include "TMFieldRules.h"
#include "CanvasItem.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "HAL/PlatformTime.h"

// Pure logical-pixel geometry. The standalone HUD test extracts this namespace.
namespace TMVellum
{
    struct FArea
    {
        float X, Y, W, H;
        int32 Cut = 0;

        // Half-open targets. Only passive ribbons have bevels.
        bool Covers(float U, float V, float PadX = 0, float PadY = 0) const
        {
            const float L=U-X+PadX, R=X+W-U+PadX;
            const float T=V-Y+PadY, B=Y+H-V+PadY;
            return L>=0 && R>0 && T>=0 && B>0 &&
                L+T>=Cut && R+T>=Cut && L+B>=Cut && R+B>=Cut;
        }
    };

    struct FLayout
    {
        float W, H;
        FArea Badge() const    { return {16,16,298,68}; }
        FArea Paper() const    { return {16,84,298,200}; }
        FArea Foot() const     { return {16,284,298,52}; }
        FArea Market() const   { return {20,286,130,48}; }
        FArea Stores() const   { return {W*.5f-366,16,732,66,22}; }
        FArea Calendar() const { return {W-314,16,298,152}; }
        FArea Pause() const    { return {W-306,117,116,48}; }
        FArea Help() const     { return {W-182,117,158,48}; }
        FArea Watch(int32 Rows) const { return {W-314,178,298,186.f+26.f*Rows}; }
        FArea Shelf() const    { return {W*.5f-426,H-120,852,107,20}; }
        // Do not move any of the six tested number-row targets.
        FArea Plan(int32 I) const
        {
            if (I==6) return {W*.5f-562,H-116,130,99};
            return {W*.5f-402+134*I,H-116,130,99};
        }
        FArea Lord(int32 I) const { return {W*.5f-186+147*I,H-116,143,99}; }
        FArea Hint() const     { return {W*.5f-388,H-157,776,32}; }
        FArea Detail(bool Raised) const { return {W*.5f-290,H-(Raised?226.f:189.f),580,64}; }
        FArea Survey(bool Raised) const { return {W*.5f-388,Detail(Raised).Y-62,776,58}; }
        FArea Notice(float Bottom) const { return {W*.5f-355,104,710,Bottom-104}; }
        FArea DrillTop() const { return {W*.5f-420,16,840,76}; }
        FArea DrillBottom() const { return {W*.5f-420,H-93,840,77}; }
    };
}
// End of standalone geometry.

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

    // Opaque surfaces keep the glyph contrast independent of the meadow.
    const FLinearColor TMEnamel(.006f,.022f,.025f,1.f);
    const FLinearColor TMHot(.023f,.064f,.078f,1.f);
    const FLinearColor TMVelvet(.18f,.016f,.014f,1.f);
    const FLinearColor TMLeaf(.82f,.70f,.49f,1.f);
    const FLinearColor TMScribe(.009f,.019f,.019f,1.f);
    const FLinearColor TMSeal(.21f,.013f,.008f,1.f);
    const FLinearColor TMBrass(.80f,.48f,.13f,1.f);

    struct FBuildSlot
    {
        const TCHAR* Kind;
        const TCHAR* Name;
        const TCHAR* Description;
        int32 Timber;
        int32 Stone;
        int32 Icon;
        const TCHAR* Section;
    };

    // Display metadata only. Preserve the 1-6 order, then Z on Fields only.
    // Prices and placement rules remain authoritative in the mode.
    constexpr FBuildSlot Plans[] =
    {
        { TEXT("House"), TEXT("Cottage"), TEXT("Adds 4 housing spaces"), 8, 0, 6, TEXT("Housing") },
        { TEXT("Farm"), TEXT("Farm"), TEXT("Two work posts. Each worker on site adds 3 food at midnight."), 12, 0, 7, TEXT("Production") },
        { TEXT("Wood"), TEXT("Woodcutter"), TEXT("Two work posts. Each worker on site adds 3 timber at midnight."), 10, 0, 8, TEXT("Production") },
        { TEXT("Store"), TEXT("Storehouse"), TEXT("Adds 75 capacity each for timber, stone and food."), 12, 4, 9, TEXT("Storage") },
        { TEXT("Tower"), TEXT("Watchtower"), TEXT("Attacks nearby raiders once built."), 14, 8, 10, TEXT("Defenses") },
        { TEXT("Hall"), TEXT("Town hall"), TEXT("Keep one standing. Four halls maximum, including sites."), 30, 20, 11, TEXT("Town center") },
        { TEXT("Well"), TEXT("Well"), TEXT("Irrigate farms within 20 m. Requires 35 groundwater."), 6, 2, 12, TEXT("Production") }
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
    if (Color!=TMScribe && Color!=TMSeal) Item.EnableShadow(FLinearColor(0, 0, 0, 0.70f * Color.A));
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
    case 7: // furrows and sprout
        Seg(.08f,.88f,.33f,.51f); Seg(.92f,.88f,.67f,.51f);
        Seg(.08f,.88f,.92f,.88f); Seg(.34f,.88f,.43f,.56f); Seg(.66f,.88f,.57f,.56f);
        Seg(.50f,.51f,.50f,.28f); Seg(.50f,.36f,.28f,.31f); Seg(.28f,.31f,.21f,.12f);
        Seg(.21f,.12f,.43f,.17f); Seg(.43f,.17f,.50f,.30f);
        Seg(.50f,.28f,.60f,.13f); Seg(.60f,.13f,.78f,.08f); Seg(.78f,.08f,.70f,.26f);
        Seg(.70f,.26f,.50f,.34f);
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
        Seg(.27f,.43f,.73f,.91f); Seg(.73f,.43f,.27f,.91f);
        Seg(.14f,.40f,.14f,.13f); Seg(.14f,.13f,.33f,.13f);
        Seg(.33f,.13f,.33f,.25f); Seg(.33f,.25f,.48f,.25f);
        Seg(.48f,.25f,.48f,.13f); Seg(.48f,.13f,.67f,.13f);
        Seg(.67f,.13f,.67f,.25f); Seg(.67f,.25f,.85f,.25f);
        Seg(.85f,.25f,.85f,.40f); Seg(.14f,.40f,.85f,.40f);
        break;
    case 11: // high hall
        Seg(.05f,.46f,.50f,.08f); Seg(.50f,.08f,.95f,.46f);
        Outline(.12f,.46f,.88f,.94f);
        Seg(.5f,.10f,.5f,.46f); Seg(.22f,.32f,.5f,.46f); Seg(.78f,.32f,.5f,.46f);
        Outline(.40f,.66f,.60f,.94f); Outline(.20f,.57f,.33f,.72f);
        Outline(.67f,.57f,.80f,.72f); break;
    case 12: // stone well, winch and rope
        Outline(.17f,.61f,.83f,.90f);
        Seg(.24f,.61f,.24f,.24f); Seg(.76f,.61f,.76f,.24f);
        Seg(.10f,.28f,.50f,.07f); Seg(.50f,.07f,.90f,.28f);
        Seg(.17f,.38f,.83f,.38f); Seg(.5f,.38f,.5f,.60f); break;
    default: break;
    }
}

void AThornmereNativeHUD::Ribbon(const TMVellum::FArea& Area)
{
    const float X=Area.X, Y=Area.Y, R=X+Area.W, B=Y+Area.H, C=Area.Cut;
    // Fill the two end caps in pairs of logical pixels under the brass bevel.
    Rect(X+C,Y,Area.W-2*C,Area.H,TMEnamel);
    for (int32 I=0; I<Area.Cut; I+=2)
    {
        const float D=C-I-1;
        Rect(X+I,Y+D,2,Area.H-2*D,TMEnamel);
        Rect(R-I-2,Y+D,2,Area.H-2*D,TMEnamel);
    }
    Rule(X+C,Y,R-C,Y,TMBrass,1.5f);
    Rule(X+C,B,R-C,B,TMBrass,2);
    Rule(X,Y+C,X,B-C,Line); Rule(R,Y+C,R,B-C,Line);
    if (Area.Cut)
    {
        Rule(X,Y+C,X+C,Y,TMBrass,2); Rule(R-C,Y,R,Y+C,TMBrass,2);
        Rule(X,B-C,X+C,B,TMBrass,2); Rule(R-C,B,R,B-C,TMBrass,2);
    }
}

void AThornmereNativeHUD::Command(const TMVellum::FArea& Area, const FString& Label, bool bHot)
{
    if (bHot)
    {
        Rect(Area.X,Area.Y,Area.W,Area.H,TMHot);
        Rect(Area.X+8,Area.Y+Area.H-5,Area.W-16,3,Gold);
    }
    Write(Label,Area.X+Area.W*.5f,Area.Y+12,bHot?Parchment:Gold,1.26f,true,false,Area.W-10);
}

void AThornmereNativeHUD::DrawResources(const AThornmereNativeMode& Mode, float Width)
{
    const TMVellum::FLayout UI{Width,LogicalHeight};
    const auto A=UI.Badge();
    const bool bHot=ModeSwitchAtCursor();
    Rect(A.X,A.Y,A.W,A.H,bHot?TMHot:TMEnamel);
    Rule(A.X,A.Y,A.X+A.W,A.Y,TMBrass,2);
    if (bHot) Rect(A.X+88,A.Y+A.H-5,A.W-104,3,Gold);
    Write(bLordHUD?TEXT("LORD"):TEXT("STRATEGY"),A.X+92,A.Y+5,Parchment,1.39f,false,true,192);
    Write(!bCanSwitch?TEXT("Lord fallen"):bLordHUD?TEXT("[F]  Return to map"):TEXT("[F]  Control lord"),
        A.X+92,A.Y+37,bCanSwitch?Gold:Danger,1.27f,false,false,192);

    const auto S=UI.Stores();
    Ribbon(S);
    const TCHAR* Labels[]={TEXT("Timber"),TEXT("Stone"),TEXT("Food"),TEXT("Crowns"),TEXT("People"),TEXT("Army")};
    const int32 Values[]={Mode.Timber,Mode.Stone,Mode.Food,Mode.Gold,Mode.Population,Mode.ArmyCount};
    const float Pitch=(S.W-48)/6;
    for (int32 I=0; I<6; ++I)
    {
        const float L=S.X+24+I*Pitch;
        const FString Value=FString::FromInt(Values[I]);
        const bool bEmpty=I==2 && Values[I]<=0;
        // Give long exact values the full cell instead of abbreviating balances.
        const bool bWide=Value.Len()>4;
        const float CX=L+Pitch*.5f+(bWide?0.f:16.f);
        if (!bWide) DrawIcon(I,L+1,S.Y+15,34,Gold);
        Write(Value,CX,S.Y+4,bEmpty?Danger:Parchment,1.50f,true,true,Pitch-(bWide?4:38));
        Write(bEmpty?TEXT("! Food"):Labels[I],CX,S.Y+38,bEmpty?Danger:Parchment,1.22f,true,false,Pitch-(bWide?4:36));
    }
}

bool AThornmereNativeHUD::ModeSwitchAtCursor() const
{
    APlayerController* PC=GetOwningPlayerController();
    float X=0,Y=0;
    if (bHideHUD || bDrillHUD || !bCanSwitch || !PC || !PC->GetMousePosition(X,Y)) return false;
    return TMVellum::FLayout{LogicalWidth,LogicalHeight}.Badge().Covers(X/UIScale,Y/UIScale);
}

int32 AThornmereNativeHUD::BuildSlotAtCursor() const
{
    APlayerController* PC=GetOwningPlayerController();
    float X=0,Y=0;
    if (bHideHUD || bDrillHUD || bLordHUD || !PC || !PC->GetMousePosition(X,Y)) return INDEX_NONE;
    const TMVellum::FLayout UI{LogicalWidth,LogicalHeight};
    for (int32 I=0; I<(bFieldsHUD ? PlanCount : PlanCount-1); ++I)
        if (UI.Plan(I).Covers(X/UIScale,Y/UIScale)) return I;
    return INDEX_NONE;
}

int32 AThornmereNativeHUD::LordActionAtCursor() const
{
    APlayerController* PC=GetOwningPlayerController();
    float X=0,Y=0;
    if (bHideHUD || bDrillHUD || !bLordHUD || !PC || !PC->GetMousePosition(X,Y)) return INDEX_NONE;
    const TMVellum::FLayout UI{LogicalWidth,LogicalHeight};
    for (int32 I=0; I<4; ++I)
        if (UI.Lord(I).Covers(X/UIScale,Y/UIScale)) return bLordPaused && I<2 ? INDEX_NONE : I;
    return INDEX_NONE;
}

int32 AThornmereNativeHUD::SideActionAtCursor() const
{
    APlayerController* PC=GetOwningPlayerController();
    float X=0,Y=0;
    if (bHideHUD || bDrillHUD || !PC || !PC->GetMousePosition(X,Y)) return INDEX_NONE;
    X/=UIScale; Y/=UIScale;
    const TMVellum::FLayout UI{LogicalWidth,LogicalHeight};
    if (UI.Market().Covers(X,Y)) return 0;
    if (UI.Pause().Covers(X,Y)) return 1;
    if (UI.Help().Covers(X,Y)) return 2;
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

bool AThornmereNativeHUD::HUDCovers(float X, float Y, float PadX, float PadY) const
{
    if (bHideHUD) return false;
    const TMVellum::FLayout UI{LogicalWidth,LogicalHeight};
    auto Over=[&](const TMVellum::FArea& Area){return Area.Covers(X,Y,PadX,PadY);};
    if (bStatusVisible && Over(UI.Notice(StatusBottom))) return true;
    if (bDrillHUD) return Over(UI.DrillTop()) || Over(UI.DrillBottom());
    return Over(UI.Badge()) || Over(UI.Paper()) || Over(UI.Foot()) ||
        Over(UI.Stores()) || Over(UI.Calendar()) || Over(UI.Shelf()) ||
        (bFieldsHUD && !bLordHUD && Over(UI.Plan(6))) ||
        (bSurveyVisible && Over(UI.Survey(bHintVisible))) ||
        (bWatchVisible && Over(UI.Watch(WatchRows))) ||
        (bHintVisible && Over(UI.Hint())) || (bDetailVisible && Over(UI.Detail(bHintVisible)));
}

bool AThornmereNativeHUD::IsCursorOverHUD() const
{
    APlayerController* PC=GetOwningPlayerController();
    float X=0,Y=0;
    return PC && PC->GetMousePosition(X,Y) && HUDCovers(X/UIScale,Y/UIScale,0,0);
}

void AThornmereNativeHUD::DrawCharter(const AThornmereNativeMode& Mode)
{
    const TMVellum::FLayout UI{LogicalWidth,LogicalHeight};
    const auto A=UI.Badge(), P=UI.Paper(), F=UI.Foot();
    const float L=P.X+18, R=P.X+P.W-18;
    Rect(P.X,P.Y,P.W,P.H,TMLeaf);
    Rect(P.X,P.Y,P.W,4,FLinearColor(.52f,.37f,.18f,1.f));

    // A forked standard ties the switch and the charter into one silhouette.
    const float Flag=A.X+22;
    Rect(Flag,A.Y,56,A.H,TMVelvet);
    for (int32 I=0; I<14; ++I)
    {
        Rect(Flag+2*I,P.Y,2,14-I,TMVelvet);
        Rect(Flag+54-2*I,P.Y,2,14-I,TMVelvet);
    }
    Rule(Flag,A.Y,Flag,P.Y+13,TMBrass);
    Rule(Flag+56,A.Y,Flag+56,P.Y+13,TMBrass);
    DrawIcon(5,Flag+8,A.Y+16,40,Gold);
    if (!bCanSwitch) Rule(Flag+6,A.Y+56,Flag+50,A.Y+12,Parchment,3);

    const int32 Stage=FMath::Clamp(Mode.CharterStage,0,4);
    const TCHAR* Titles[]={TEXT("First harvest"),TEXT("The watch"),TEXT("Watchfire"),TEXT("A lasting village"),TEXT("Free shire")};
    const FString Chapter=Stage==4 ? FString(TEXT("CHARTER   /   SECURED"))
        : FString::Printf(TEXT("CHARTER      %d / 4"),Stage+1);
    Write(Chapter,L,P.Y+16,TMSeal,1.14f,false,false,260);
    Write(Titles[Stage],L,P.Y+38,TMScribe,1.43f,false,true,260);

    // Use the mode's display strings. Only separate its double-spaced columns.
    // A tick marks a satisfied numeric row, never a reward or a victory.
    const FString Goal=Mode.CharterGoal().Replace(TEXT("   /   "),TEXT("  "));
    TArray<FString> Rows;
    Goal.ParseIntoArray(Rows,TEXT("  "),true);
    if (Rows.Num()>3) { Rows.Reset(); Rows.Add(Goal); }
    for (int32 I=0; I<Rows.Num(); ++I)
    {
        const FString Row=Rows[I].TrimStartAndEnd();
        const float Y=P.Y+70+I*27;
        FString NamePart,Amount,Have,Need;
        const bool bPair=Row.Split(TEXT(" "),&NamePart,&Amount) &&
            Amount.Split(TEXT("/"),&Have,&Need) && Have.IsNumeric() && Need.IsNumeric();
        const bool bMet=bPair && FCString::Atoi(*Have)>=FCString::Atoi(*Need);
        if (bMet)
        {
            Rule(L,Y+11,L+5,Y+16,TMScribe,2.5f);
            Rule(L+5,Y+16,L+14,Y+5,TMScribe,2.5f);
        }
        else
        {
            Rule(L,Y+10,L+6,Y+4,TMSeal,2); Rule(L+6,Y+4,L+12,Y+10,TMSeal,2);
            Rule(L+12,Y+10,L+6,Y+16,TMSeal,2); Rule(L+6,Y+16,L,Y+10,TMSeal,2);
        }
        Write(bPair?NamePart:Row,L+23,Y,TMScribe,1.30f,false,false,bPair?110.f:238.f);
        if (bPair) Write(Amount,R-63,Y,TMScribe,1.30f,true,false,124);
    }
    if (Stage<3)
    {
        const TCHAR* Tips[]={TEXT("[2] Farm   [G] Find plot"),TEXT("[1] Cottage   [M] Guard"),TEXT("[5] Watchtower")};
        Write(Tips[Stage],L,P.Y+125,TMSeal,1.18f,false,false,261);
    }
    Rule(L,P.Y+152,R,P.Y+152,Line);
    const bool bHallLow=Mode.HallIntegrity<45, bUnhappy=Mode.Approval<55;
    Write(FString::Printf(TEXT("%sHall %d%%"),bHallLow?TEXT("! "):TEXT(""),FMath::RoundToInt(Mode.HallIntegrity)),
        L,P.Y+162,bHallLow?TMSeal:TMScribe,1.22f,false,false,111);
    Write(FString::Printf(TEXT("%sApproval %d%%"),bUnhappy?TEXT("! "):TEXT(""),FMath::RoundToInt(Mode.Approval)),
        L+116,P.Y+162,bUnhappy?TMSeal:TMScribe,1.22f,false,false,146);

    Rect(F.X,F.Y,F.W,F.H,TMEnamel);
    Rule(F.X,F.Y+F.H,F.X+F.W,F.Y+F.H,TMBrass,2);
    Command(UI.Market(),TEXT("[V] Market"),SideActionAtCursor()==0);
    Rule(F.X+139,F.Y+10,F.X+139,F.Y+42,TMBrass);
    const FString Threat=Mode.bRaidActive ? FString::Printf(TEXT("! %d raiders"),Mode.RaidersAlive)
        : FString::Printf(TEXT("Raid   Day %d"),Mode.UpcomingRaidDay());
    Write(Threat,F.X+218,F.Y+14,Mode.bRaidActive?Danger:Parchment,1.27f,true,false,149);
}

void AThornmereNativeHUD::DrawFirstWatch(const AThornmereNativeMode& Mode)
{
    using EPhase = TMFirstWatch::EPhase;
    const EPhase Phase = Mode.WatchPhase();
    const bool bAlarm = Phase == EPhase::Warning || Phase == EPhase::Battle;
    const FLinearColor& Accent = bAlarm ? Danger : Phase == EPhase::Held ? Moss : Gold;
    const TMVellum::FLayout UI{LogicalWidth,LogicalHeight};
    const auto A=UI.Watch(WatchRows);
    const float X=A.X, Y=A.Y;
    Rect(X,Y,A.W,A.H,TMEnamel);
    Rect(X,Y,A.W,42,bAlarm?TMVelvet:TMHot);
    Rect(X,Y,4,A.H,Accent);
    const TCHAR* Heading = Phase == EPhase::Battle ? TEXT("Defend the hall") :
        Phase == EPhase::Warning ? TEXT("Raid imminent") :
        Phase == EPhase::Held ? TEXT("First Watch held") : TEXT("First Watch");
    Write(Heading,X+16,Y+8,Parchment,1.27f,false,true,224);
    Rule(X+4,Y+42,X+A.W,Y+42,TMBrass);
    auto Row = [&](int32 Index, const FString& Label, const FLinearColor& Tint)
    {
        Write(Label,X+15,Y+49+Index*26,Tint,1.19f,false,false,A.W-27);
    };

    if (Phase == EPhase::Battle)
    {
        // Horizontal bearing from the map pivot (the lord in direct view).
        // Rotate with the actual camera, including while a target is offscreen.
        APlayerController* PC = GetOwningPlayerController();
        const APawn* Pivot = PC ? PC->GetPawn() : nullptr;
        const ATMNativeCitizen* Nearest = nullptr;
        double Distance = 1.e9;
        if (IsValid(Pivot))
        {
            for (const ATMNativeCitizen* Person : Mode.GetCitizens())
            {
                if (!IsValid(Person) || !Person->bHostile || !Person->IsAliveUnit()) continue;
                const double Range = FVector::Dist2D(Person->GetActorLocation(),Pivot->GetActorLocation());
                if (Range < Distance) { Distance = Range; Nearest = Person; }
            }
        }
        Row(0,FString::Printf(TEXT("%d raiders   /   %d defenders"),Mode.RaidersAlive,Mode.ArmyCount),Parchment);
        if (Nearest)
        {
            FVector Eye;
            FRotator View;
            PC->GetPlayerViewPoint(Eye,View);
            const FVector Local = FRotator(0,View.Yaw,0).UnrotateVector(
                Nearest->GetActorLocation()-Pivot->GetActorLocation()).GetSafeNormal2D();
            const float U = static_cast<float>(Local.Y), V = static_cast<float>(-Local.X);
            const float CX = X+A.W-30, CY = Y+21;
            if (Distance > 1.)
            {
                Rule(CX-12*U,CY-12*V,CX+13*U,CY+13*V,Accent,3);
                for (float Sign : {-1.f,1.f})
                    Rule(CX+13*U,CY+13*V,CX+2*U+Sign*8*V,CY+2*V-Sign*8*U,Accent,3);
            }
            Row(1,FString::Printf(TEXT("Nearest enemy   %d m"),FMath::RoundToInt(static_cast<float>(Distance*.01))),Danger);
        }
        else Row(1,TEXT("Checking the field..."),Muted);
        Row(2,TEXT("Triangle   enemy    /    Shield   ally"),Parchment);
        Row(3,TEXT("Gold edge   /   attack winding up"),Gold);
        const bool bDirect = IsValid(Mode.Lord.Get()) && Mode.Lord->bManual;
        Row(4,bDirect ? TEXT("X   Strike    /    F   Command") :
            Mode.ArmyCount == 0 ? TEXT("M   Guard    /    Shift+M   Archer") :
            TEXT("Select guards, right click to move"),Moss);
    }
    else if (Phase == EPhase::Held)
    {
        const TMFirstWatch::FReport& R = Mode.WatchReport;
        DrawIcon(5,X+A.W-45,Y+6,30,Moss);
        Row(0,FString::Printf(TEXT("Bounty   +%d crowns   +%.0f approval"),R.Bounty,R.ApprovalGained),Moss);
        Row(1,R.bSinceLoad ? TEXT("Losses and kills since load") : TEXT("Losses and kills this raid"),Muted);
        Row(2,FString::Printf(TEXT("Fallen   %d    /    Buildings lost   %d"),R.Fallen,R.LostBuildings),Parchment);
        Row(3,FString::Printf(TEXT("Lord %d    Troops %d    Tower %d"),R.LordKills,R.SoldierKills,R.TowerKills),Gold);
        Row(4,TEXT("V   Repair or heal. Continue charter."),Parchment);
    }
    else
    {
        DrawIcon(10,X+A.W-45,Y+6,30,Accent);
        const int32 Left = FMath::CeilToInt(TMFirstWatch::SecondsToRaid(Mode.Day, Mode.Clock));
        Row(0,FString::Printf(TEXT("Day %d   /   %d:%02d left at 1x"),Mode.UpcomingRaidDay(),Left/60,Left%60),Accent);
        Row(1,TEXT("Keep at least one hall standing."),Parchment);
        if (Phase == EPhase::Warning)
        {
            Row(2,TEXT("Rally by your tower or hall."),Parchment);
            Row(3,TEXT("M   Guard    /    Shift+M   Archer"),Gold);
            Row(4,TEXT("T   Escort lord    /    F   Take control"),Muted);
        }
        else
        {
            const int32 Farms = Mode.BuiltCount(TEXT("Farm"));
            Row(2,!Farms ? TEXT("2   G   Enter   /   Start a farm") :
                Mode.BuiltCount(TEXT("House")) < 3 ? TEXT("1   G   Enter   /   Third cottage") :
                Mode.ArmyCount < 2 ? TEXT("M   Guard    /    Shift+M   Archer") :
                Mode.BuiltCount(TEXT("Tower")) < 1 ? TEXT("5   Build a tower near the hall") :
                TEXT("Ready. Post defenders by the hall."),Gold);
            if (Farms && Mode.ArmyCount >= 2 && Mode.BuiltCount(TEXT("Tower")) > 0)
            {
                Row(3,TEXT("T   Escort the lord    /    F   Fight"),Parchment);
                Row(4,TEXT("=   Faster    /    -   Slower"),Muted);
            }
            else
            {
                Row(3,Farms ? TEXT("Select a villager, right click a farm.") : TEXT("Keep the building site clear."),Muted);
                Row(4,Farms ? TEXT("+3 food per worker on site at midnight") : TEXT("Tab   Controls    /    Space   Pause"),Muted);
            }
        }
    }
    // A report can outlive combat with some of the last impacts still visible.
    for (int32 I=0; I<WatchRows; ++I)
    {
        const auto& Event=Mode.WatchEvents[I];
        const float Top=Y+UI.Watch(I).H;
        Rect(X+4,Top,A.W-4,25,Ink);
        Write(Event.Line,X+15,Top+3,Event.bEnemyHit?Moss:Danger,1.16f,false,false,A.W-26);
    }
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
        {TEXT("Click"),bFieldsHUD ? TEXT("Select resident / inspect plot") : TEXT("Select a resident")},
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
        {TEXT("J"),TEXT("Title or drill only. Start / reset")},
    };
    const FBinding Settlement[]={
        {bFieldsHUD ? TEXT("1-6 / B / Z") : TEXT("1-6 / B"),
            bFieldsHUD ? TEXT("Plans / build / well") : TEXT("Pick a plan / toggle build")},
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
        {TEXT("Pause: S / L"),TEXT("Save realm / load save")},
        {TEXT("7 / 8 / 9"),TEXT("Low / Balanced / High")},
        {TEXT("I"),TEXT("Toggle Lumen lighting")},
        {TEXT("N"),TEXT("Toggle sound")},
        {TEXT("Y"),TEXT("Hide or show the HUD")},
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
        Page==1 ? FString(TEXT("FIRST WATCH    /    Keep a hall standing through the first raid")) :
        FString::Printf(TEXT("Day %d    /    %d people    /    %d defences"),Mode.Day,Mode.Population,Mode.RaidsDefended);
    Write(Caption,CX,Top+142.f,Gold,1.18f,true,false,580);
    if (Page==1)
    {
        Write(TEXT("Lead from above or press F to control your lord."),CX,Top+197.f,Parchment,1.18f,true,false,580);
        Write(TEXT("2, G, Enter starts a farm. Raiders arrive at the start of day 4."),CX,Top+227.f,Muted,1.11f,true,false,580);
        Write(TEXT("[J]    Sparring drill    /    Practice without saving"),CX,Top+256.f,Gold,1.10f,true,false,580);
    }
    if (Page==4) Write(TEXT("Your last hall fell. Start again or press L to load a saved realm."),CX,Top+217.f,Muted,1.15f,true,false,580);
    if (Page==2)
    {
        Write(TEXT("7   Low     8   Balanced     9   High + Lumen     N   Sound"),
            CX,Top+173.f,Muted,1.04f,true,false,570);
        Write(FString::Printf(TEXT("[I]   Lumen setting   %s    /    %s    /    %d x %d    /    %d FPS"),
              TMLumenRequested()?TEXT("ON"):TEXT("OFF"),TMGraphicsPresetName(TMGetGraphicsPreset()),
              FMath::RoundToInt(Canvas->ClipX),FMath::RoundToInt(Canvas->ClipY),FMath::RoundToInt(SmoothedFPS)),
              CX,Top+199.f,Gold,1.05f,true,false,570);
    }
    const TCHAR* StartRows[]={TEXT("Begin a new Fields realm    [Enter]"),TEXT("Continue from save    [L]"),TEXT("Quit to desktop")};
    const TCHAR* PauseRows[]={TEXT("Resume"),TEXT("Load last save     [L]"),TEXT("Save realm     [S]"),TEXT("New realm"),TEXT("Quit to desktop")};
    const TCHAR* LossRows[]={TEXT("Start again"),TEXT("Load last save    [L]"),TEXT("Quit to desktop")};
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
        Write(TEXT("Y    Hide or show HUD in play"),CX,CY+HalfH-33.f,Gold,1.f,true);
        return;
    }
    if (Page==1)
        Write(TEXT("Shift + L   Classic save      Shift + click Continue   Original V27/V28"),CX,CY+HalfH-33.f,Gold,1.f,true,false,584);
    else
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
        if (Mode.BuildKind == TEXT("Well") && Mode.bPreviewAllowed && Mode.PreviewRadius > 0.f)
        {
            const float Radius = float(TMFields::ReachCm) / Mode.PreviewRadius;
            for (int32 I=0; I<40; I+=2)
                Edge(RingPoint(PI*I/20.f,Radius),RingPoint(PI*(I+1)/20.f,Radius));
        }
    }
    for (const ATMNativeBuilding* Site : Mode.GetBuildings())
    {
        if (!IsValid(Site) || Site->Progress>=1.f) continue;
        FVector2D Pos;
        FVector Center,Extent;
        Site->GetActorBounds(false,Center,Extent);
        if (!Screen(Center+FVector(0,0,Extent.Z+24),Pos) || Pos.X<104 || Pos.X>LogicalWidth-104 ||
            Pos.Y<0 || Pos.Y>LogicalHeight-2) continue;
        // Keep popups adjacent to the site. Do not paint a detached progress bar
        // over the charter or a command. World-space labels remain click-through.
        Pos.Y=FMath::Max(Pos.Y,141.);
        if (bStatusVisible && TMVellum::FLayout{LogicalWidth,LogicalHeight}.Notice(StatusBottom).Covers(Pos.X,Pos.Y-23,102,22))
            Pos.Y=FMath::Max(Pos.Y,static_cast<double>(StatusBottom+48));
        if (HUDCovers(Pos.X,Pos.Y-23,102,22)) continue;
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

void AThornmereNativeHUD::DrawWatchMarkers(const AThornmereNativeMode& Mode)
{
    APlayerController* PC = GetOwningPlayerController();
    if (!PC) return;
    // Tactical marks remain readable over mist and roofs. Actual floating
    // damage numbers keep their existing line-of-sight check.
    TArray<FVector2D, TInlineAllocator<24>> Used;
    for (const bool bEnemy : {true, false})
    {
        for (const ATMNativeCitizen* Unit : Mode.GetCitizens())
        {
            if (Used.Num() >= 24) return;
            if (!IsValid(Unit) || Unit->bHostile != bEnemy || !Unit->IsAliveUnit() ||
                (!Unit->IsSoldier() && Unit != Mode.Lord.Get()) || Unit->bManual) continue;
            FVector2D Point;
            if (!PC->ProjectWorldLocationToScreen(Unit->GetActorLocation()+FVector(0,0,115),Point,true)) continue;
            Point /= UIScale;
            const float X = static_cast<float>(Point.X);
            float Y = static_cast<float>(Point.Y) - (Unit->HitIndicatorLeft > 0.f ? 79.f : 20.f);
            if (X<20 || X>LogicalWidth-20 || Y>LogicalHeight-18) continue;
            auto Crowded = [&]()
            {
                for (const FVector2D& Mark : Used)
                    if (FMath::Abs(Mark.X-X)<37. && FMath::Abs(Mark.Y-Y)<35.) return true;
                return false;
            };
            if (Crowded()) Y-=36.f;
            if (Crowded() || Y<19 || HUDCovers(X,Y,18,19)) continue;
            Used.Emplace(X,Y);
            const FLinearColor& Tint = bEnemy ? Danger : Unit == Mode.Lord.Get() ? Gold : Moss;
            Rect(X-16,Y-14,32,30,Ink);
            if (bEnemy)
            {
                Rule(X-9,Y-8,X+9,Y-8,Tint,3);
                for (float Sign : {-1.f,1.f}) Rule(X+9*Sign,Y-8,X,Y+6,Tint,3);
            }
            else
            {
                Rect(X-7,Y-8,14,10,Tint);
                for (float Sign : {-1.f,1.f}) Rule(X+6*Sign,Y+1,X,Y+6,Tint,3);
            }
            if (Mode.WindingUp(Unit))
            {
                Rect(X-16,Y-17,32,4,Gold);
                Rect(X-16,Y-13,3,12,Gold);
                Rect(X+13,Y-13,3,12,Gold);
            }
            Rect(X-13,Y+10,26*FMath::Clamp(Unit->Health/Unit->MaxHealthForHUD(),0.f,1.f),4,Tint);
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
        if (Overlaps(Y) || Y<42 || HUDCovers(X,Y-19,33,23)) continue;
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
    const TMVellum::FLayout UI{Width,Height};
    const auto Bar=UI.Shelf();
    Ribbon(Bar);
    const float Mid=Width*.5f;
    if (bLordHUD)
    {
        const float MaxHP=FMath::Max(1.f,Mode.Lord->MaxHealthForHUD());
        const float HP=FMath::Clamp(Mode.Lord->Health/MaxHP,0.f,1.f);
        const float X=Bar.X+30, Y=Bar.Y;
        Write(TEXT("THE LORD"),X,Y+13,Gold,1.25f,false,true,193);
        Write(FString::Printf(TEXT("%d / %d health"),FMath::RoundToInt(Mode.Lord->Health),FMath::RoundToInt(MaxHP)),
            X,Y+48,Parchment,1.24f,false,false,193);
        Rect(X,Y+84,190,7,Line); Rect(X,Y+84,190*HP,7,HP<.35f?Danger:Moss);
        const TCHAR* Keys[]={TEXT("LMB / X"),TEXT("K"),bFieldsHUD?TEXT("B / 1-6 / Z"):TEXT("B / 1-6"),TEXT("F")};
        const TCHAR* Actions[]={TEXT("Strike"),TEXT("Gather"),TEXT("Build"),TEXT("Strategy")};
        const int32 Hot=LordActionAtCursor();
        for (int32 I=0; I<4; ++I)
        {
            const auto A=UI.Lord(I);
            if (I==Hot)
            {
                Rect(A.X,A.Y,A.W,A.H,TMHot);
                Rect(A.X+10,A.Y+A.H-6,A.W-20,3,Gold);
            }
            const bool bWait=bLordPaused && I<2;
            Write(Keys[I],A.X+A.W*.5f,A.Y+(bWait?6:17),bWait?Muted:Gold,1.13f,true,true,A.W-8);
            Write(Actions[I],A.X+A.W*.5f,A.Y+(bWait?36:55),Parchment,1.29f,true,false,A.W-8);
            if (bWait) Write(TEXT("Paused"),A.X+A.W*.5f,A.Y+66,Danger,1.2f,true,false,A.W-8);
        }
        return;
    }

    const FBuildSlot* Selected=Mode.bBuildMode?GetBuildSlot(Mode.BuildKind):nullptr;
    const ATMNativeBuilding* Focus=bFieldsHUD && !Mode.bBuildMode && HoveredPlan==INDEX_NONE ?
        Mode.InspectedPlot.Get() : nullptr;
    const FBuildSlot* Tool=Focus ? GetBuildSlot(Focus->Kind) :
        HoveredPlan!=INDEX_NONE ? &Plans[HoveredPlan] : Selected;
    if (bFieldsHUD) Ribbon(UI.Plan(6));
    for (int32 I=0; I<(bFieldsHUD ? PlanCount : PlanCount-1); ++I)
    {
        const auto A=UI.Plan(I);
        const FBuildSlot& Slot=Plans[I];
        const bool bActive=Selected==&Slot, bHot=HoveredPlan==I, bShort=!CanAfford(Slot,Mode);
        const float CX=A.X+A.W*.5f;
        if (bActive || bHot) Rect(A.X,A.Y,A.W,A.H,bActive?TMVelvet:TMHot);
        if (bHot) Rect(A.X+9,A.Y+A.H-3,A.W-18,3,Gold);
        if (bActive)
        {
            Rect(A.X,A.Y,A.W,3,Gold);
            Rule(CX-8,A.Y+2,CX,A.Y+9,Gold,3);
            Rule(CX,A.Y+9,CX+8,A.Y+2,Gold,3);
        }
        Write(I==6?FString(TEXT("Z")):FString::FromInt(I+1),A.X+8,A.Y+6,Parchment,1.22f);
        DrawIcon(Slot.Icon,CX-19,A.Y+8,38,bHot?Parchment:Gold);
        if (bShort) Write(TEXT("!"),A.X+A.W-23,A.Y+7,Parchment,1.42f,false,true,18);
        Write(Slot.Name,CX,A.Y+48,Parchment,1.31f,true,false,A.W-6);
        const FString Price=Slot.Stone>0 ? FString::Printf(TEXT("%d T / %d S"),Slot.Timber,Slot.Stone)
            : FString::Printf(TEXT("%d T"),Slot.Timber);
        Write(Price,CX,A.Y+73,bShort?Danger:Muted,1.19f,true,false,A.W-8);
    }

    // A shortfall blocks placement, not browsing. Keep both input paths equivalent.
    if (Tool && bDetailVisible)
    {
        const auto D=UI.Detail(bHintVisible);
        const bool bChosen=Tool==Selected;
        const bool bPoint=bChosen && Mode.bHasPreview;
        const bool bShort=!Focus && !CanAfford(*Tool,Mode);
        const bool bBlocked=bShort || (bPoint && !Mode.bPreviewAllowed);
        FString Detail=Tool->Description;
        if (Focus) Detail=TEXT("Current coverage   /   Click open ground to close");
        else if (bShort)
        {
            const int32 WoodGap=FMath::Max(0,Tool->Timber-Mode.Timber);
            const int32 StoneGap=FMath::Max(0,Tool->Stone-Mode.Stone);
            Detail=TEXT("Blocked   /   Need ");
            if (WoodGap) Detail+=FString::Printf(TEXT("%d more timber"),WoodGap);
            if (WoodGap && StoneGap) Detail+=TEXT(" and ");
            if (StoneGap) Detail+=FString::Printf(TEXT("%d more stone"),StoneGap);
        }
        else if (bPoint)
        {
            Detail=Mode.bPreviewAllowed?TEXT("Ready   /   "):TEXT("Blocked   /   ");
            Detail+=Mode.PlacementHint;
        }
        else if (bChosen) Detail=TEXT("Move onto open ground or press G to find a plot.");
        Rect(D.X,D.Y,D.W,D.H,TMEnamel);
        Rect(D.X,D.Y,4,D.H,bBlocked?Danger:TMBrass);
        Write(FString::Printf(TEXT("%s%s   /   %s"),bChosen?TEXT("Selected   "):TEXT(""),Tool->Section,Tool->Name),
            D.X+15,D.Y+6,Parchment,1.12f,false,true,309);
        Write(Focus ? FString(TEXT("Built")) : Cost(*Tool),D.X+D.W-126,D.Y+7,Gold,1.21f,true,false,232);
        Write(Detail,Mid,D.Y+35,bBlocked?Danger:Gold,1.25f,true,false,D.W-24);
    }

    // Keep cost and denial text intact. This read-only strip never competes
    // with the warning, combat event queue or independent wave recap.
    if (bSurveyVisible)
    {
        const auto Band=UI.Survey(bHintVisible);
        const FName Kind=Focus ? Focus->Kind : Mode.BuildKind;
        const FString Report=Focus ? Mode.FieldReport(Kind,Focus->GetActorLocation(),Focus) :
            Mode.bHasPreview ? Mode.FieldReport(Kind,Mode.PreviewPoint) :
            FString(TEXT("Point at a plot or press G to see conditions."));
        Rect(Band.X,Band.Y,Band.W,Band.H,TMEnamel);
        Rect(Band.X,Band.Y,4,Band.H,TMBrass);
        Write(Report,Mid,Band.Y+5,Parchment,1.14f,true,false,Band.W-24);
        Write(Kind==TEXT("Farm") ?
            TEXT("At midnight if ready. 2 civilians per plot in build order. Winter floor 2. Each worker here adds 3.") :
            TEXT("35-64 adds up to 1, 65+ up to 2. Only the best completed well counts. Eight wells maximum."),
            Mid,Band.Y+32,Muted,1.05f,true,false,Band.W-24);
    }

    if (bHintVisible)
    {
        FString Hint=Mode.bBuildMode
            ? FString(TEXT("G  Find plot     R  Rotate     Enter  Place     Shift  Repeat     Esc  Cancel"))
            : FString::Printf(TEXT("%d selected     /     Right click to move     /     Shift + click to add or remove"),Mode.SelectedCount);
        if (!Mode.bBuildMode && Mode.SelectedCount==1)
        {
            for (const ATMNativeCitizen* Person : Mode.GetSelected())
            {
                if (!IsValid(Person) || !Person->IsAliveUnit() || Person->UnitType!=TEXT("Villager")) continue;
                const ATMNativeBuilding* JobSite=Person->AssignedSite.Get();
                const FBuildSlot* Assignment=IsValid(JobSite) ? GetBuildSlot(JobSite->Kind) : nullptr;
                if (Assignment)
                    Hint=FString::Printf(TEXT("%s   /   %d assigned, %d at work   /   Right click another site to reassign"),
                        Assignment->Name,Mode.WorkersAt(JobSite),Mode.PresentAt(JobSite));
                else Hint=TEXT("Villager selected    /    Right click a farm, woodcutter or storehouse to assign work");
                break;
            }
        }
        const auto A=UI.Hint();
        Rect(A.X,A.Y,A.W,A.H,TMEnamel);
        Write(Hint,Mid,A.Y+6,Parchment,1.23f,true,false,A.W-16);
    }
}

void AThornmereNativeHUD::DrawControls(const AThornmereNativeMode& Mode, float Width, float Height)
{
    const TMVellum::FLayout UI{Width,Height};
    const auto A=UI.Calendar();
    const float X=A.X, Y=A.Y;
    Ribbon(A);
    // A clock face follows simulation time, including when Space stops it.
    const int32 Minute=FMath::Clamp(FMath::FloorToInt(Mode.Clock*1440.f),0,1439);
    const float HourAngle=Minute*UE_PI/360.f, MinAngle=(Minute%60)*UE_PI/30.f;
    auto Hand=[&](float Angle,float Start,float End,float Weight)
    {
        const float DX=FMath::Sin(Angle), DY=-FMath::Cos(Angle);
        Rule(X+36+DX*Start,Y+32+DY*Start,X+36+DX*End,Y+32+DY*End,Gold,Weight);
    };
    for (int32 I=0; I<12; ++I) Hand(I*UE_PI/6.f,I%3?19.f:17.f,23,2);
    Hand(HourAngle,0,10,3); Hand(MinAngle,0,16,2);
    Rule(X+70,Y+10,X+70,Y+54,TMBrass);
    if (bFieldsHUD)
    {
        Write(FString::Printf(TEXT("%s   Day %d"),*Mode.Season,Mode.Day),X+81,Y+1,Parchment,1.04f,false,true,210);
        Write(FString::Printf(TEXT("%02d:%02d   %s"),Minute/60,Minute%60,*Mode.Weather),X+81,Y+22,Parchment,1.08f,false,false,210);
        Write(FString::Printf(TEXT("Next  %s / %s"),TMFields::Season(Mode.Day+1),
            TMFields::Name(TMFields::Sky(Mode.WorldSeed,Mode.Day+1))),X+81,Y+41,Gold,1.05f,false,false,210);
    }
    else
    {
        Write(FString::Printf(TEXT("%s   Day %d"),*Mode.Season,Mode.Day),X+84,Y+5,Parchment,1.23f,false,true,204);
        Write(FString::Printf(TEXT("%02d:%02d    %s"),Minute/60,Minute%60,*Mode.Weather),
            X+84,Y+33,Parchment,1.26f,false,false,204);
    }
    const bool bStopped=Mode.Speed<=0.f;
    Rect(X,Y+62,A.W,36,bStopped?TMVelvet:TMHot);
    const FString Time=bStopped?FString(TEXT("PAUSED   Space to resume")):
        FString::Printf(TEXT("%gx    Space to pause"),static_cast<double>(Mode.Speed));
    Write(Time,X+A.W*.5f,Y+68,Parchment,1.26f,true,false,A.W-16);
    const int32 Hover=SideActionAtCursor();
    Command(UI.Pause(),TEXT("[P] Menu"),Hover==1);
    Command(UI.Help(),TEXT("[Tab] Controls"),Hover==2);
    Rule(X+128,Y+109,X+128,Y+141,TMBrass);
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
    Write(TEXT("[J]    Reset duel"),CX,57,Muted,1.09f,true,false,240);
    const float Y=LogicalHeight-93;
    Panel(CX-420,Y,840,77);
    Write(TEXT("WASD   Move      Shift   Sprint      Hold right mouse to look      X or click   Strike"),
          CX,Y+13,Parchment,1.17f,true,false,810);
    Write(TEXT("Tab   Controls      P   New realm to exit      P then L   Load save      Practice never saves."),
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
    bFieldsHUD=Mode->bFieldClimate && !bDrillHUD;
    bWatchVisible = Mode->WatchPhase() != TMFirstWatch::EPhase::Hidden;
    WatchRows = Mode->WatchEvents.Num();
    if (Mode->Menu!=0) { DrawRealmMenu(*Mode); return; }
    if (bHideHUD) return;
    if (Mode->Status != PreviousStatus)
    {
        PreviousStatus=Mode->Status;
        StatusUntil=Now+5.5;
    }
    bStatusVisible=!PreviousStatus.IsEmpty() && Now<StatusUntil;
    bCanSwitch=!bDrillHUD && IsValid(Mode->Lord.Get()) && Mode->Lord->IsAliveUnit();
    bLordHUD=bCanSwitch && Mode->Lord->bManual;
    bLordPaused=bLordHUD && Mode->Speed<=0.f;
    HoveredPlan=BuildSlotAtCursor();
    bHintVisible=!bDrillHUD && !bLordHUD && (Mode->bBuildMode || Mode->SelectedCount>0);
    const bool bInspect=bFieldsHUD && !bLordHUD && !Mode->bBuildMode && Mode->InspectedPlot.IsValid();
    bDetailVisible=HoveredPlan!=INDEX_NONE || bInspect || (!bDrillHUD && !bLordHUD &&
        Mode->bBuildMode && GetBuildSlot(Mode->BuildKind)!=nullptr);
    bSurveyVisible=bFieldsHUD && !bLordHUD && HoveredPlan==INDEX_NONE &&
        (bInspect || (Mode->bBuildMode && (Mode->BuildKind==TEXT("Farm") || Mode->BuildKind==TEXT("Well"))));

    // Reserve this frame's exact notice before projecting damage and work labels.
    FString FirstLine, SecondLine;
    if (bStatusVisible)
    {
        FirstLine=PreviousStatus;
        if (FirstLine.Len()>60)
        {
            int32 Cut=60;
            while (Cut>36 && FirstLine[Cut]!=TEXT(' ')) --Cut;
            if (Cut==36) Cut=60;
            SecondLine=FirstLine.Mid(Cut).TrimStartAndEnd();
            FirstLine=FirstLine.Left(Cut).TrimStartAndEnd();
        }
        StatusBottom=SecondLine.IsEmpty()?144.f:168.f;
    }
    if (!bDrillHUD) DrawConstruction(*Mode);
    if (Mode->WatchPhase() == TMFirstWatch::EPhase::Battle) DrawWatchMarkers(*Mode);
    DrawHitIndicators(*Mode);
    if (bDrillHUD) DrawSparring(*Mode);
    else
    {
        DrawResources(*Mode, Width);
        DrawCharter(*Mode);
        if (bWatchVisible) DrawFirstWatch(*Mode);
        DrawBuildBar(*Mode, Width, Height);
        DrawControls(*Mode, Width, Height);
    }

    if (bStatusVisible)
    {
        const auto Notice=TMVellum::FLayout{Width,Height}.Notice(StatusBottom);
        Rect(Notice.X,Notice.Y,Notice.W,Notice.H,TMEnamel);
        Rect(Notice.X,Notice.Y,4,Notice.H,TMBrass);
        Write(FirstLine,Width*.5f,113,Parchment,1.21f,true,false,682);
        if (!SecondLine.IsEmpty()) Write(SecondLine,Width*.5f,138,Parchment,1.20f,true,false,682);
    }
}
