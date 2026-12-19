#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "TMNativeHUD.generated.h"

class AThornmereNativeMode;
class UFont;
namespace TMVellum { struct FArea; }

/**
 * A lightweight native Canvas interface. Draw calls use logical pixel
 * coordinates; world simulation and input remain in the native mode/controller.
 */
UCLASS()
class THORNMERE_API AThornmereNativeHUD : public AHUD
{
    GENERATED_BODY()

public:
    virtual void DrawHUD() override;
    // The same screen-space geometry is used by drawing and controller input.
    bool bHideHUD = false;
    bool ModeSwitchAtCursor() const;
    int32 BuildSlotAtCursor() const;
    bool IsCursorOverHUD() const;
    int32 LordActionAtCursor() const;
    int32 MenuActionAtCursor(int32 PanelIndex) const;
    int32 SideActionAtCursor() const;

private:
    void Ribbon(const TMVellum::FArea& Area);
    void Command(const TMVellum::FArea& Area, const FString& Label, bool bHot);
    bool HUDCovers(float X, float Y, float PadX, float PadY) const;
    void Rect(float X, float Y, float W, float H, const FLinearColor& Color);
    void Rule(float X1, float Y1, float X2, float Y2, const FLinearColor& Color, float Thickness = 1.0f);
    void Panel(float X, float Y, float W, float H, bool bHighlight = false);
    void Write(const FString& Value, float X, float Y, const FLinearColor& Color,
               float Size = 1.0f, bool bCenter = false, bool bLarge = false, float MaxWidth = 0.f);
    void DrawIcon(int32 Icon, float X, float Y, float Size, const FLinearColor& Color);
    void DrawSparring(const AThornmereNativeMode& Mode);
    void DrawRealmMenu(const AThornmereNativeMode& Mode);
    void DrawCharter(const AThornmereNativeMode& Mode);
    void DrawFirstWatch(const AThornmereNativeMode& Mode);
    void DrawWatchMarkers(const AThornmereNativeMode& Mode);
    void DrawHitIndicators(const AThornmereNativeMode& Mode);
    void DrawConstruction(const AThornmereNativeMode& Mode);
    void DrawResources(const AThornmereNativeMode& Mode, float Width);
    void DrawControlsReference();
    void DrawBuildBar(const AThornmereNativeMode& Mode, float Width, float Height);
    void DrawControls(const AThornmereNativeMode& Mode, float Width, float Height);
    FString PreviousStatus;
    double StatusUntil = 0.0;
    // Mirror the last painted surfaces for the controller's next input pass.
    bool bLordHUD = false;
    bool bLordPaused = false;
    bool bCanSwitch = false;
    bool bHintVisible = false;
    bool bDetailVisible = false;
    bool bFieldsHUD = false;
    bool bSurveyVisible = false;
    int32 HoveredPlan = INDEX_NONE;
    bool bDrillHUD = false;
    bool bWatchVisible = false;
    int32 WatchRows = 0;
    bool bStatusVisible = false;
    float StatusBottom = 144.f;
    float UIScale = 1.0f;
    float LogicalWidth = 1440.f, LogicalHeight = 850.f;
    float SmoothedFPS = 60.0f;
    double PreviousDraw = 0.0;
};
