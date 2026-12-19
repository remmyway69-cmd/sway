#pragma once
#include "CoreMinimal.h"

class UWorld;

// Game-thread only. Ambience starts the loop once. ToggleAudio mutes the
// active world's bank. Missing cues are optional and do not block play.
void TMPlaySound(UWorld* World, FName Cue);
