#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "TMNativeHUD.generated.h"

class AThornmereNativeMode;
class UFont;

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
    int32 BuildSlotAtCursor() const;
    bool IsCursorOverHUD() const;
    int32 LordActionAtCursor() const;
    int32 MenuActionAtCursor(int32 PanelIndex) const;
    int32 SideActionAtCursor() const;

private:
    void Rect(float X, float Y, float W, float H, const FLinearColor& Color);
    void Rule(float X1, float Y1, float X2, float Y2, const FLinearColor& Color, float Thickness = 1.0f);
    void Panel(float X, float Y, float W, float H, bool bHighlight = false);
    void Write(const FString& Value, float X, float Y, const FLinearColor& Color,
               float Size = 1.0f, bool bCenter = false, bool bLarge = false);
    void DrawIcon(int32 Icon, float X, float Y, float Size, const FLinearColor& Color);
    void DrawRealmMenu(const AThornmereNativeMode& Mode);
    void DrawCharter(const AThornmereNativeMode& Mode);
    void DrawConstruction(const AThornmereNativeMode& Mode);
    void DrawResources(const AThornmereNativeMode& Mode, float Width);
    void DrawFieldReport(const AThornmereNativeMode& Mode);
    void DrawBuildBar(const AThornmereNativeMode& Mode, float Width, float Height);
    void DrawControls(const AThornmereNativeMode& Mode, float Width, float Height);
    void DrawGraphics(float Width);
    float UIScale = 1.0f;
    float LogicalWidth = 1920.f, LogicalHeight = 1080.f;
    float SmoothedFPS = 60.0f;
    double PreviousDraw = 0.0;
};
