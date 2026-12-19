#pragma once

#include "CoreMinimal.h"

/** PC scalability profiles; neither profile changes the user's display dimensions. */
THORNMERE_API void TMApplyGraphicsPreset(int32 Preset);
THORNMERE_API int32 TMGetGraphicsPreset();
THORNMERE_API const TCHAR* TMGraphicsPresetName(int32 Preset);

// Lighting can be compared without changing resolution or other display settings.
THORNMERE_API bool TMLumenRequested();
THORNMERE_API void TMConfigureLighting(bool bUseLumen, bool bRemember);
