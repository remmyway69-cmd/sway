#pragma once
#include "CoreMinimal.h"
#include "Animation/AnimInstance.h"
#include "TMNativeMotion.generated.h"

class UAnimSequenceBase;
struct FTMNativePoseProxy;

// Native two-pose animation player: animations are in-place and the movement
// controller owns translation. No animation blueprint or paid plugin needed.
UCLASS(Transient)
class THORNMERE_API UTMNativeMotionInstance : public UAnimInstance
{
    GENERATED_BODY()
public:
    void SetDesired(UAnimSequenceBase* Clip, bool bLoop = true, float PlayRate = 1.f, float FadeSeconds = .18f);
    void SetMotionPhase(float NormalizedPhase);
    // Game-thread input. Angles in actor space, in degrees. Send zeros at rest.
    void SetHitResponse(float BackBend, float RightBend, float Twist, float Flinch);
protected:
    virtual FAnimInstanceProxy* CreateAnimInstanceProxy() override;
    virtual void DestroyAnimInstanceProxy(FAnimInstanceProxy* InProxy) override;
private:
    friend struct FTMNativePoseProxy;
    UPROPERTY(Transient) TObjectPtr<UAnimSequenceBase> DesiredClip;
    // Keep clips referenced across parallel evaluation and interrupted fades.
    UPROPERTY(Transient) TArray<TObjectPtr<UAnimSequenceBase>> ResidentClips;
    bool bDesiredLoop = true;
    float DesiredRate = 1.f;
    float ExplicitPhase = -1.f;
    float TransitionSeconds = .18f;
    FVector HitAngles = FVector::ZeroVector;
    float HitFlinch = 0.f;
};
