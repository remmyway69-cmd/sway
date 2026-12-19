#include "TMNativeRig27.h"
#include "ControlRig.h"
#include "Engine/World.h"
#include "Rigs/RigHierarchy.h"
#include "Rigs/RigHierarchyElements.h"

void UTMNativeRig27Subsystem::OnWorldBeginPlay(UWorld& InWorld)
{
    Super::OnWorldBeginPlay(InWorld);
    if (!InWorld.IsGameWorld() || InWorld.GetNetMode() == NM_DedicatedServer) return;
    // One stateless, unbound forward solver per world. Never synchronously
    // load assets during combat. No execution or tick for a resting unit.
    UClass* RigClass = LoadClass<UControlRig>(nullptr,
        TEXT("/Game/Native/Rigs/CR_ThornmereImpact27.CR_ThornmereImpact27_C"), nullptr, LOAD_NoWarn);
    if (!RigClass || RigClass->HasAnyClassFlags(CLASS_Abstract))
    {
        UE_LOG(LogTemp, Warning, TEXT("Thornmere: no CR_ThornmereImpact27. Using native torso response only."));
        return;
    }
    ImpactRig = NewObject<UControlRig>(this, RigClass, NAME_None, RF_Transient);
    ImpactRig->Initialize(true);
    ImpactRig->Evaluate_AnyThread(); // finish construction before sending control values

    // A generated class may load even when an editor VM compile failed.
    // Probe the isolated rig and verify that returning to rest removes all
    // influence. This runs before the solver touches any character's pose.
    FTMImpactPose27 Probe, RestPose;
    Solve(FVector(15., 8., 12.), .85f, Probe);
    Solve(FVector::ZeroVector, 0.f, RestPose);
    for (int32 I = 0; I < 3; ++I)
    {
        if (Probe.Joints[I].Bone.IsNone() || Probe.Joints[I].Angles.IsNearlyZero(.01)
            || RestPose.Joints[I].Bone.IsNone() || !RestPose.Joints[I].Angles.IsNearlyZero(.025))
        {
            UE_LOG(LogTemp, Warning, TEXT("Thornmere: impact rig failed its motion or reset test at joint %d. Native torso only."), I);
            ImpactRig = nullptr;
            return;
        }
    }
    UE_LOG(LogTemp, Display, TEXT("Thornmere: impact Control Rig passed motion and reset checks at all three joints."));
}

void UTMNativeRig27Subsystem::Solve(const FVector& Angles, float Flinch, FTMImpactPose27& OutPose)
{
    if (!ImpactRig) return;
    URigHierarchy* Hierarchy = ImpactRig->GetHierarchy();
    if (!Hierarchy) return;
    // No inherited pose from the preceding character. The three controls
    // are root controls and are overwritten unconditionally each solve.
    Hierarchy->ResetPoseToInitial(ERigElementType::Bone);
    static const FName Bones[] = { TEXT("clavicle_l"), TEXT("clavicle_r"), TEXT("cape_01") };
    static const FName Controls[] = { TEXT("Impact_L"), TEXT("Impact_R"), TEXT("Impact_Cape") };
    const double F = FMath::Clamp(double(Flinch), 0., 1.);
    const double Side = FMath::Clamp(Angles.Y / 28., -1., 1.);
    const double Recoil = FMath::Clamp(Angles.X / 32., -1., 1.);
    const double Yaw = FMath::Clamp(Angles.Z / 38., -1., 1.);
    // Counter-rotate the shoulder girdle and let the mantle lag behind
    // the chest. The graph supplies joint-specific compliance weights.
    const FRotator Targets[] = {
        FRotator(-Recoil, 3.1*F - Side, -1.5*F - Yaw),
        FRotator(-Recoil, -3.1*F - Side, 1.5*F - Yaw),
        FRotator(-9.*Recoil + 3.*F, -6.*Side, -9.*Yaw)
    };
    FQuat Rest[3] = { FQuat::Identity, FQuat::Identity, FQuat::Identity };
    for (int32 I = 0; I < 3; ++I)
    {
        FRigControlElement* Control = Hierarchy->Find<FRigControlElement>(FRigElementKey(Controls[I], ERigElementType::Control));
        FRigBoneElement* Bone = Hierarchy->Find<FRigBoneElement>(FRigElementKey(Bones[I], ERigElementType::Bone));
        if (!Control || !Bone) return;
        FTransform Target = Hierarchy->GetTransform(Bone, ERigTransformType::InitialGlobal);
        Rest[I] = Target.GetRotation();
        Target.SetRotation((Targets[I].Quaternion() * Rest[I]).GetNormalized());
        Hierarchy->SetTransform(Control, Target, ERigTransformType::CurrentGlobal, true, false, true, false);
    }
    ImpactRig->Evaluate_AnyThread();
    for (int32 I = 0; I < 3; ++I)
    {
        const FRigBoneElement* Bone = Hierarchy->Find<FRigBoneElement>(FRigElementKey(Bones[I], ERigElementType::Bone));
        if (!Bone) continue;
        const FQuat Result = Hierarchy->GetTransform(Bone, ERigTransformType::CurrentGlobal).GetRotation();
        if (Result.ContainsNaN() || !Result.IsNormalized()) continue;
        const FRotator Delta = (Result * Rest[I].Inverse()).GetNormalized().Rotator();
        OutPose.Joints[I].Bone = Bones[I];
        OutPose.Joints[I].Angles = FVector(Delta.Pitch, Delta.Roll, Delta.Yaw).GetClampedToMaxSize(I < 2 ? 4. : 16.);
    }
}

void TMResolveRigImpact(UWorld* World, const FVector& Angles, float Flinch, FTMImpactPose27& OutPose)
{
    OutPose = FTMImpactPose27{};
    if (!IsInGameThread() || !World || !FMath::IsFinite(Flinch) || Angles.ContainsNaN()) return;
    if (Flinch <= 0.f && Angles.IsNearlyZero()) return;
    if (UTMNativeRig27Subsystem* Solver = World->GetSubsystem<UTMNativeRig27Subsystem>())
        Solver->Solve(Angles, Flinch, OutPose);
}
