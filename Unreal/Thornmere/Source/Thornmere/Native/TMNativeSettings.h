#pragma once

#include "CoreMinimal.h"

/** PC scalability profiles; neither profile changes the user's display dimensions. */
THORNMERE_API void TMApplyGraphicsPreset(int32 Preset);
THORNMERE_API int32 TMGetGraphicsPreset();
THORNMERE_API const TCHAR* TMGraphicsPresetName(int32 Preset);
