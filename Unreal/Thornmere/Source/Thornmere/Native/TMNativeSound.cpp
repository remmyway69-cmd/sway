#include "TMNativeSound.h"

#include "Components/AudioComponent.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundWave.h"

namespace ThornmereSound
{
    struct FCueSpec
    {
        FName Key;
        float Volume;
        float Gap;
        bool bVaryPitch;
    };
    const FCueSpec Bank[] = {
        {TEXT("Build"),    .53f, .32f, true},
        {TEXT("Complete"), .39f, .78f, false},
        {TEXT("Gather"),   .52f, .42f, true},
        {TEXT("Sword"),    .40f, .17f, true},
        {TEXT("Bow"),      .40f, .21f, true},
        {TEXT("Raid"),     .34f, 2.5f, false},
        {TEXT("Win"),      .38f, 4.0f, false},
        {TEXT("Loss"),     .38f, 4.0f, false},
        {TEXT("Muster"),   .37f, .42f, true},
        {TEXT("Order"),    .24f, .15f, true},
        {TEXT("Day"),      .24f, 1.5f, false},
        {TEXT("StepGrass"),.19f, .15f, true},
        {TEXT("StepRun"),  .23f, .13f, true},
        {TEXT("Trade"),    .42f, .36f, true},
        {TEXT("Hurt"),     .45f, .28f, true},
        {TEXT("Ambience"), .10f, .01f, false},
    };

    struct FVoice
    {
        TWeakObjectPtr<USoundWave> Wave;
        double NextTime = -1.;
        bool bMissing = false;
    };

    struct FSession
    {
        TWeakObjectPtr<UWorld> Context;
        FVoice Voices[UE_ARRAY_COUNT(Bank)];
        TArray<TWeakObjectPtr<UAudioComponent>> Playing;
        TWeakObjectPtr<UAudioComponent> Breeze;
        FRandomStream Variations{68743};
        bool bMuted = false;
    };

    FSession& ForWorld(UWorld* World)
    {
        // Weak ownership keeps multiple PIE sessions independent. A map change
        // releases its audio components and playback cannot leak into a new map.
        static TArray<FSession> Sessions;
        Sessions.RemoveAll([](const FSession& Item) { return !Item.Context.IsValid(); });
        for (FSession& Item : Sessions)
            if (Item.Context.Get() == World) return Item;
        FSession& Fresh = Sessions.AddDefaulted_GetRef();
        Fresh.Context = World;
        return Fresh;
    }
}

void TMPlaySound(UWorld* World, FName Cue)
{
    using namespace ThornmereSound;
    if (!IsValid(World) || World->GetNetMode() == NM_DedicatedServer) return;
    FSession& Session = ForWorld(World);
    if (Cue == TEXT("ToggleAudio"))
    {
        Session.bMuted = !Session.bMuted;
        if (Session.bMuted)
        {
            for (const TWeakObjectPtr<UAudioComponent>& Sound : Session.Playing)
                if (Sound.IsValid()) Sound->FadeOut(.09f, 0.f);
            Session.Playing.Reset();
            Session.Breeze.Reset();
            return;
        }
        Cue = TEXT("Ambience");
    }
    if (Session.bMuted) return;
    const bool bLoop = Cue == TEXT("Ambience");
    if (bLoop && Session.Breeze.IsValid()) return;

    int32 Index = INDEX_NONE;
    for (int32 I = 0; I < static_cast<int32>(UE_ARRAY_COUNT(Bank)); ++I)
    {
        if (Bank[I].Key == Cue) { Index = I; break; }
    }
    if (Index == INDEX_NONE) return;
    const FCueSpec& Spec = Bank[Index];
    FVoice& Voice = Session.Voices[Index];
    const double Now = World->GetRealTimeSeconds();
    if (Voice.bMissing || (!bLoop && Now < Voice.NextTime)) return;
    Voice.NextTime = Now + Spec.Gap;
    if (!Voice.Wave.IsValid())
    {
        const FString Stem = TEXT("TM26_") + Spec.Key.ToString();
        const FString Path = FString::Printf(TEXT("/Game/Native/Audio26/%s.%s"), *Stem, *Stem);
        Voice.Wave = LoadObject<USoundWave>(nullptr, *Path, nullptr, LOAD_NoWarn);
        if (!Voice.Wave.IsValid())
        {
            Voice.bMissing = true;
            return;
        }
    }
    Session.Playing.RemoveAll([](const TWeakObjectPtr<UAudioComponent>& Source)
    {
        return !Source.IsValid();
    });
    const bool bFootfall = Cue == TEXT("StepGrass") || Cue == TEXT("StepRun");
    const float Spread = bFootfall ? .115f : .06f;
    const float Pitch = Spec.bVaryPitch ? Session.Variations.FRandRange(1.f - Spread, 1.f + Spread) : 1.f;
    const float Gain = bFootfall ? Spec.Volume * Session.Variations.FRandRange(.72f, 1.f) : Spec.Volume;
    UAudioComponent* Output = UGameplayStatics::SpawnSound2D(World, Voice.Wave.Get(),
        Gain, Pitch, 0.f, nullptr, false, true);
    if (Output)
    {
        Session.Playing.Emplace(Output);
        if (bLoop) Session.Breeze = Output;
    }
}
