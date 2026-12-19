#pragma once

#include "CoreMinimal.h"
#include "Subsystems/WorldSubsystem.h"
#include "TMNativeRig27.generated.h"

class UControlRig;
class UWorld;

// Only these plain values are copied to the animation worker. The rig itself
// is never referenced by an animation worker or attached to a character mesh.
struct FTMImpactJoint27
{
    FName Bone = NAME_None;
    FVector Angles = FVector::ZeroVector; // component-space pitch, roll, yaw
};

struct FTMImpactPose27
{
    FTMImpactJoint27 Joints[3];
};

UCLASS(Transient)
class UTMNativeRig27Subsystem final : public UWorldSubsystem
{
    GENERATED_BODY()
public:
    virtual void OnWorldBeginPlay(UWorld& InWorld) override;
    void Solve(const FVector& Angles, float Flinch, FTMImpactPose27& OutPose);
private:
    UPROPERTY(Transient) TObjectPtr<UControlRig> ImpactRig;
};

void TMResolveRigImpact(UWorld* World, const FVector& Angles, float Flinch, FTMImpactPose27& OutPose);
