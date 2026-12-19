#include "TMNativeSettings.h"

#include "Engine/Engine.h"
#include "GameFramework/GameUserSettings.h"

namespace
{
    UGameUserSettings* TMUserSettings()
    {
        return GEngine ? GEngine->GetGameUserSettings() : nullptr;
    }
}

void TMApplyGraphicsPreset(int32 Preset)
{
    UGameUserSettings* Settings = TMUserSettings();
    if (!Settings)
    {
        return;
    }

    // Leave screen resolution, aspect, fullscreen and VSync choices intact.
    // The same profiles support 1920x1080, 2560x1440, 3440x1440 and 4K.
    const int32 Profile = FMath::Clamp(Preset, 1, 3);
    Settings->SetOverallScalabilityLevel(Profile);
    Settings->SetShadowQuality(Profile);
    Settings->SetViewDistanceQuality(Profile == 1 ? 1 : (Profile == 2 ? 2 : 3));
    Settings->SetFoliageQuality(Profile == 1 ? 0 : (Profile == 2 ? 1 : 3));
    Settings->SetTextureQuality(Profile == 1 ? 1 : (Profile == 2 ? 2 : 3));
    Settings->SetAntiAliasingQuality(Profile == 1 ? 1 : (Profile == 2 ? 2 : 3));
    Settings->SetVisualEffectQuality(Profile == 1 ? 0 : (Profile == 2 ? 2 : 3));
    Settings->SetPostProcessingQuality(Profile == 1 ? 1 : (Profile == 2 ? 2 : 3));
    Settings->SetShadingQuality(Profile);
    Settings->SetResolutionScaleValueEx(Profile == 1 ? 70.0f : (Profile == 2 ? 88.0f : 100.0f));
    Settings->SetFrameRateLimit(Profile < 3 ? 60.0f : 120.0f);

    // In PIE and standalone this applies render quality without touching the
    // process window resolution. Engine saves the requested scale and quality
    // groups in per-user GameUserSettings.ini.
    Settings->ApplyNonResolutionSettings();
    Settings->SaveSettings();
}

int32 TMGetGraphicsPreset()
{
    const UGameUserSettings* Settings = TMUserSettings();
    return Settings ? FMath::Clamp(Settings->GetShadowQuality(), 1, 3) : 2;
}

const TCHAR* TMGraphicsPresetName(int32 Preset)
{
    switch (Preset)
    {
    case 1: return TEXT("Performance");
    case 3: return TEXT("High");
    default: return TEXT("Balanced");
    }
}
