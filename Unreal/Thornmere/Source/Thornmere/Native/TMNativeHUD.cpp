#include "TMNativeHUD.h"

#include "TMNativeSettings.h"
#include "ThornmereNativeMode.h"
#include "TMNativeCitizen.h"
#include "CanvasItem.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "HAL/PlatformTime.h"

namespace
{
    const FLinearColor Ink(0.029f, 0.041f, 0.034f, 0.96f);
    const FLinearColor Iron(0.062f, 0.074f, 0.059f, 0.96f);
    const FLinearColor Line(0.39f, 0.30f, 0.15f, 0.94f);
    const FLinearColor Gold(0.85f, 0.68f, 0.36f, 1.0f);
    const FLinearColor Parchment(0.92f, 0.86f, 0.72f, 1.0f);
    const FLinearColor Muted(0.65f, 0.67f, 0.57f, 1.0f);
    const FLinearColor Moss(0.54f, 0.72f, 0.42f, 1.0f);
    const FLinearColor Danger(0.89f, 0.38f, 0.24f, 1.0f);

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
                                bool bCenter, bool bLarge)
{
    UFont* Font = GEngine ? (bLarge ? GEngine->GetMediumFont() : GEngine->GetSmallFont()) : nullptr;
    if (!Font || Value.IsEmpty())
    {
        return;
    }

    FCanvasTextItem Item(FVector2D(X * UIScale, Y * UIScale),
                         FText::FromString(Value), Font, Color);
    Item.Scale = FVector2D(Size * UIScale, Size * UIScale);
    Item.bCentreX = bCenter;
    Item.EnableShadow(FLinearColor(0, 0, 0, 0.70f));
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
    const float Margin = 22.0f;
    const float Height = 78.0f;
    const float TitleW = 278.0f;
    const float CalendarW = 274.0f;
    Panel(Margin, Margin, TitleW, Height);
    DrawIcon(5, Margin + 12.0f, Margin + 16.0f, 44.0f, Gold);
    Write(TEXT("THORNMERE"), Margin + 68.0f, Margin + 9.0f, Parchment, 1.25f, false, true);
    Write(TEXT("THE HUNDRED SHIRES"), Margin + 69.0f, Margin + 46.0f, Gold, 1.10f);

    const float X = Margin + TitleW + 12.0f;
    const float W = Width - X - CalendarW - Margin - 12.0f;
    Panel(X, Margin, W, Height);
    const TCHAR* Labels[] = { TEXT("TIMBER"), TEXT("STONE"), TEXT("FOOD"), TEXT("CROWNS"), TEXT("PEOPLE"), TEXT("GUARDS") };
    const int32 Values[] = { Mode.Timber, Mode.Stone, Mode.Food, Mode.Gold, Mode.Population, Mode.ArmyCount };
    constexpr int32 Count = static_cast<int32>(UE_ARRAY_COUNT(Values));
    const float Cell = W / Count;
    for (int32 Index = 0; Index < Count; ++Index)
    {
        const float CellX = X + Index * Cell;
        if (Index > 0) Rule(CellX, Margin + 10, CellX, Margin + Height - 10, Line);
        DrawIcon(Index, CellX + 12.0f, Margin + 12.0f, 24.0f, Gold);
        Write(FString::FromInt(Values[Index]), CellX + Cell * 0.57f, Margin + 9.0f, Parchment, 1.24f, true, true);
        Write(Labels[Index], CellX + Cell * 0.50f, Margin + 46.0f, Muted, 1.02f, true);
    }

    const float CalendarX = Width - CalendarW - Margin;
    Panel(CalendarX, Margin, CalendarW, Height);
    const int32 Minute = FMath::Clamp(FMath::FloorToInt(Mode.Clock * 1440.0f), 0, 1439);
    const FString Date = FString::Printf(TEXT("%s  /  Day %d"), *Mode.Season, Mode.Day);
    Write(Date, CalendarX + 14.0f, Margin + 10.0f, Parchment, 1.05f, false, true);
    const FString Time = FString::Printf(TEXT("%02d:%02d  /  %s"), Minute / 60, Minute % 60, *Mode.Weather);
    Write(Time, CalendarX + 14.0f, Margin + 47.0f, Muted, 1.12f);
}

void AThornmereNativeHUD::DrawFieldReport(const AThornmereNativeMode& Mode)
{
    const float X = 22.0f, Y = 145.0f, W = 276.0f, H = 250.0f;
    Panel(X, Y, W, H);
    Write(TEXT("SETTLEMENT"), X + 15.0f, Y + 12.0f, Gold, 1.15f);
    Rule(X + 14.0f, Y + 34.0f, X + W - 14.0f, Y + 34.0f, Line);
    Write(TEXT("Approval"), X + 15.0f, Y + 49.0f, Parchment, 1.20f);
    const float Approval = FMath::Clamp(Mode.Approval, 0.0f, 100.0f);
    Write(FString::Printf(TEXT("%d%%"), FMath::RoundToInt(Approval)), X + W - 57.0f, Y + 49.0f,
          Approval < 35 ? Danger : Moss, 1.12f);
    Rect(X + 15.0f, Y + 70.0f, W - 30.0f, 6.0f, Ink);
    Rect(X + 15.0f, Y + 70.0f, (W - 30.0f) * Approval / 100.0f, 6.0f, Approval < 35 ? Danger : Moss);
    Write(FString::Printf(TEXT("%d townsfolk"), Mode.Population), X + 15.0f, Y + 91.0f, Muted, 1.15f);
    Write(FString::Printf(TEXT("%d guards   /   %d raiders"), Mode.ArmyCount, Mode.RaidersAlive),
          X + 15.0f, Y + 118.0f, Mode.RaidersAlive > 0 ? Danger : Parchment, 1.13f);
    Rule(X + 14.0f, Y + 147.0f, X + W - 14.0f, Y + 147.0f, Line);
    Write(Mode.SelectedCount > 0
              ? FString::Printf(TEXT("%d units selected"), Mode.SelectedCount)
              : TEXT("No units selected"),
          X + 15.0f, Y + 163.0f, Parchment, 1.12f);
    Write(TEXT("M guard   /   Shift+M archer"), X + 15.0f, Y + 190.0f, Gold, 1.10f);
    Write(TEXT("T toggle army escort"), X + 15.0f, Y + 218.0f, Muted, 1.10f);
}

int32 AThornmereNativeHUD::BuildSlotAtCursor() const
{
    APlayerController* PC=GetOwningPlayerController();
    float X=0.f,Y=0.f;
    if(!PC || !PC->GetMousePosition(X,Y)) return INDEX_NONE;
    X/=UIScale; Y/=UIScale;
    const float Left=(LogicalWidth-818.f)*.5f+7.f, Top=LogicalHeight-132.f+7.f;
    const float Cell=(818.f-14.f)/PlanCount;
    if(Y<Top || Y>Top+91.f || X<Left || X>=Left+Cell*PlanCount) return INDEX_NONE;
    const int32 Index=FMath::FloorToInt((X-Left)/Cell);
    return FMath::Clamp(Index,0,PlanCount-1);
}
bool AThornmereNativeHUD::IsCursorOverHUD() const
{
    APlayerController* PC=GetOwningPlayerController();
    float X=0.f,Y=0.f;
    if(!PC || !PC->GetMousePosition(X,Y))return false;
    X/=UIScale; Y/=UIScale;
    const bool bBar=Y>=LogicalHeight-225.f && X>=(LogicalWidth-818.f)*.5f && X<=(LogicalWidth+818.f)*.5f;
    const bool bSidebar=X<306.f && Y<470.f;
    const bool bTop=Y<108.f;
    const bool bRight=X>LogicalWidth-296.f && (Y<178.f || Y>LogicalHeight-181.f);
    return bBar || bSidebar || bTop || bRight;
}

void AThornmereNativeHUD::DrawBuildBar(const AThornmereNativeMode& Mode, float Width, float Height)
{
    const float BarW = 818.0f;
    const float X = (Width - BarW) * 0.5f;
    const float Y = Height - 132.0f;
    // The controller disables building and world selection when directly
    // controlling the lord. Show only commands available in that mode.
    if (IsValid(Mode.Lord.Get()) && Mode.Lord->bManual)
    {
        Panel(X, Y, BarW, 105.0f, true);
        const float Health = FMath::Clamp(Mode.Lord->Health / 180.0f, 0.0f, 1.0f);
        Write(TEXT("THE LORD"), X + 17.0f, Y + 12.0f, Gold, 1.12f, false, true);
        Write(FString::Printf(TEXT("%d / 180 health"), FMath::RoundToInt(Mode.Lord->Health)), X + 18.0f, Y + 55.0f, Parchment, 1.08f);
        Rect(X + 18.0f, Y + 82.0f, 190.0f, 6.0f, Ink);
        Rect(X + 18.0f, Y + 82.0f, 190.0f * Health, 6.0f, Health < .35f ? Danger : Moss);
        Rule(X + 229.0f, Y + 9.0f, X + 229.0f, Y + 95.0f, Line);
        Write(TEXT("LMB / X"), X + 312.0f, Y + 15.0f, Gold, 1.15f, true, true);
        Write(TEXT("Strike"), X + 312.0f, Y + 63.0f, Parchment, 1.14f, true);
        Write(TEXT("K"), X + 470.0f, Y + 15.0f, Gold, 1.15f, true, true);
        Write(TEXT("Gather resources"), X + 470.0f, Y + 63.0f, Parchment, 1.14f, true);
        Write(TEXT("F"), X + 685.0f, Y + 15.0f, Gold, 1.15f, true, true);
        Write(TEXT("Return to strategy"), X + 685.0f, Y + 63.0f, Parchment, 1.14f, true);
        Write(TEXT("WASD walk   /   Shift sprint   /   Q E rotate"), Width * 0.5f, Height - 22.0f, Gold, 1.11f, true);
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
        Rect(SX, Y + 7.0f, Cell - 3.0f, 91.0f, bActive ? FLinearColor(.22f,.17f,.07f,1.0f) : Ink);
        const FLinearColor Tint = bActive || bHovered ? Gold : (bAffordable ? Parchment : Muted);
        Rule(SX, Y + 7.0f, SX + Cell - 3.0f, Y + 7.0f, bActive ? Gold : Line);
        Write(FString::FromInt(Index + 1), SX + 8.0f, Y + 12.0f, Gold, 1.08f);
        DrawIcon(Slot.Icon, SX + (Cell - 35.0f) * 0.5f, Y + 13.0f, 35.0f, Tint);
        Write(Slot.Name, SX + Cell * 0.50f, Y + 56.0f, Tint, 1.15f, true);
        const FString SmallCost = Slot.Stone > 0
            ? FString::Printf(TEXT("%d T / %d S"), Slot.Timber, Slot.Stone)
            : FString::Printf(TEXT("%d T"), Slot.Timber);
        Write(SmallCost, SX + Cell * 0.50f, Y + 77.0f, bAffordable ? Muted : Danger, 1.04f, true);
        if (bActive) Rect(SX + 2.0f, Y + 96.0f, Cell - 7.0f, 2.0f, Gold);
        if (bHovered) Hover = &Slot;
    }

    const FBuildSlot* Selected = GetBuildSlot(Mode.BuildKind);
    if (const FBuildSlot* Tool = Hover ? Hover : (Mode.bBuildMode ? Selected : nullptr))
    {
        const float TooltipW = 332.0f;
        const float TX = (Width - TooltipW) * 0.5f;
        const float TY = Y - 93.0f;
        Panel(TX, TY, TooltipW, 82.0f, true);
        Write(Tool->Name, TX + 13.0f, TY + 8.0f, Parchment, 1.10f, false, true);
        Write(Cost(*Tool), TX + 14.0f, TY + 38.0f, CanAfford(*Tool, Mode) ? Moss : Danger, 1.12f);
        Write(Mode.bBuildMode && !Mode.PlacementHint.IsEmpty() ? Mode.PlacementHint : FString(Tool->Description), TX + 14.0f, TY + 59.0f, Muted, 1.0f);
    }

    const FString ModeLabel = Mode.bBuildMode
        ? TEXT("BUILD  /  click green footprint  ·  R rotate  /  RMB cancel")
        : TEXT("Click a building or press 1-6  /  LMB select  /  Shift+LMB add  /  RMB order");
    Write(ModeLabel, Width * 0.5f, Height - 22.0f, Gold, 1.11f, true);
}

void AThornmereNativeHUD::DrawControls(const AThornmereNativeMode& Mode, float Width, float Height)
{
    const float X = Width - 293.0f, Y = Height - 181.0f;
    Panel(X, Y, 271.0f, 154.0f);
    const FString SpeedLabel = Mode.Speed <= 0.01f
        ? TEXT("PAUSED")
        : FString::Printf(TEXT("TIME  %gx"), static_cast<double>(Mode.Speed));
    Write(SpeedLabel, X + 13.0f, Y + 10.0f, Gold, 1.24f, false, true);
    Write(TEXT("Space pause   /   = - speed"), X + 14.0f, Y + 40.0f, Muted, 1.10f);
    Rule(X + 13.0f, Y + 64.0f, X + 258.0f, Y + 64.0f, Line);
    const bool bLordView = IsValid(Mode.Lord.Get()) && Mode.Lord->bManual;
    Write(TEXT("WASD move  /  Q E rotate"), X + 14.0f, Y + 75.0f, Parchment, 1.10f);
    Write(TEXT("Middle mouse: orbit"), X + 14.0f, Y + 100.0f, Muted, 1.02f);
    Write(bLordView ? TEXT("Shift sprint  /  F strategy")
                    : TEXT("Wheel zoom / F lord / H focus"), X + 14.0f, Y + 125.0f, Muted, 1.02f);
}

void AThornmereNativeHUD::DrawGraphics(float Width)
{
    const float X = Width - 296.0f, Y = 112.0f, W = 274.0f;
    Panel(X, Y, W, 63.0f);
    const int32 Preset = TMGetGraphicsPreset();
    const FIntPoint Resolution(FMath::RoundToInt(Canvas->ClipX), FMath::RoundToInt(Canvas->ClipY));
    Write(FString::Printf(TEXT("%s  /  %d FPS"), TMGraphicsPresetName(Preset),
                          FMath::RoundToInt(SmoothedFPS)), X + 12.0f, Y + 8.0f, Gold, 1.15f);
    Write(FString::Printf(TEXT("%dx%d  /  F1 low  F2 bal  F3 high"), Resolution.X, Resolution.Y),
          X + 12.0f, Y + 34.0f, Muted, 1.0f);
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

    // Maintain layout at a minimum virtual canvas of 1920 x 1080; on smaller
    // displays the HUD scales down uniformly instead of hiding game systems.
    UIScale = FMath::Max(0.25f, FMath::Min(Canvas->ClipX / 1920.0f, Canvas->ClipY / 1080.0f));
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

    DrawResources(*Mode, Width);
    DrawFieldReport(*Mode);
    DrawGraphics(Width);
    DrawBuildBar(*Mode, Width, Height);
    DrawControls(*Mode, Width, Height);

    if (!Mode->Status.IsEmpty())
    {
        // Leave the center of the valley unobstructed. Current actionable
        // status appears at the top, rather than as a blocking modal.
        const float StatusWidth = 680.0f;
        FString FirstLine = Mode->Status;
        FString SecondLine;
        if (FirstLine.Len() > 72)
        {
            int32 Cut = 72;
            while (Cut > 50 && FirstLine[Cut] != TEXT(' ')) --Cut;
            SecondLine = FirstLine.Mid(Cut).TrimStartAndEnd().Left(72);
            FirstLine = FirstLine.Left(Cut).TrimStartAndEnd();
        }
        Panel((Width - StatusWidth) * 0.5f, 112.0f, StatusWidth, SecondLine.IsEmpty() ? 39.0f : 60.0f);
        Write(FirstLine, Width * 0.5f, 123.0f, Parchment, 1.11f, true);
        if (!SecondLine.IsEmpty()) Write(SecondLine, Width * 0.5f, 144.0f, Muted, 1.05f, true);
    }
}
