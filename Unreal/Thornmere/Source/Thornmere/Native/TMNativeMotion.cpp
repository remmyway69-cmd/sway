#include "TMNativeMotion.h"
#include "TMNativeRig27.h"
#include "Animation/AnimInstanceProxy.h"
#include "Animation/AnimNodeBase.h"
#include "Animation/AnimSequenceBase.h"
#include "Animation/AnimationPoseData.h"
#include "BoneContainer.h"
#include "BonePose.h"

// All UObject state is copied on the game thread. Worker evaluation reads only
// loaded animation data and the proxy snapshot. Curves/attributes follow the
// destination clip (the original rigs have no animated material attributes).
struct FTMNativePoseProxy final : FAnimInstanceProxy
{
    explicit FTMNativePoseProxy(UAnimInstance* Instance) : FAnimInstanceProxy(Instance) {}
    UAnimSequenceBase* Current = nullptr;
    UAnimSequenceBase* Previous = nullptr;
    double CurrentTime = 0., PreviousTime = 0.;
    float Fade = 1.f, CurrentRate = 1.f, PreviousRate = 1.f;
    bool bCurrentLoop = true, bPreviousLoop = true;
    FVector ImpactAngles = FVector::ZeroVector;
    float ImpactFlinch = 0.f;
    FTMImpactPose27 RigPose;
    float FreeArmWeight = 1.f;

    static float FreeArms(const UAnimSequenceBase* Take)
    {
        if (!Take) return 1.f;
        static const FName GripTakes[] = { TEXT("Human_Bow"), TEXT("Human_Bow26"),
            TEXT("Human_Work"), TEXT("Human_Work26"), TEXT("Human_Harvest"), TEXT("Human_Harvest26") };
        const FName TakeName = Take->GetFName();
        for (const FName& GripTake : GripTakes)
            if (TakeName == GripTake) return 0.f;
        return 1.f;
    }

    static double Advance(UAnimSequenceBase* Clip, double Position, double Delta, bool bLoop)
    {
        if (!Clip) return 0.;
        const double Length = FMath::Max(0.0001, double(Clip->GetPlayLength()));
        const double Next = Position + Delta;
        return bLoop ? FMath::Fmod(FMath::Max(0., Next), Length) : FMath::Clamp(Next, 0., Length);
    }

    virtual void PreUpdate(UAnimInstance* Instance, float DeltaSeconds) override
    {
        FAnimInstanceProxy::PreUpdate(Instance, DeltaSeconds);
        const UTMNativeMotionInstance* Motion = Cast<UTMNativeMotionInstance>(Instance);
        if (!Motion) return;
        ImpactAngles = Motion->HitAngles;
        ImpactFlinch = Motion->HitFlinch;
        const float SafeDelta = FMath::Clamp(DeltaSeconds, 0.f, .25f);
        if (Current != Motion->DesiredClip.Get())
        {
            // Save the outgoing phase. Both clips advance through the fade.
            Previous = Current;
            PreviousTime = CurrentTime;
            PreviousRate = CurrentRate;
            bPreviousLoop = bCurrentLoop;
            Current = Motion->DesiredClip.Get();
            CurrentTime = 0.;
            Fade = Previous ? 0.f : 1.f;
        }
        CurrentRate = Motion->DesiredRate;
        bCurrentLoop = Motion->bDesiredLoop;
        if (Current && Motion->ExplicitPhase >= 0.f)
            CurrentTime = double(Motion->ExplicitPhase) * Current->GetPlayLength();
        else
            CurrentTime = Advance(Current, CurrentTime, SafeDelta * CurrentRate, bCurrentLoop);
        PreviousTime = Advance(Previous, PreviousTime, SafeDelta * PreviousRate, bPreviousLoop);
        Fade = FMath::Min(1.f, Fade + SafeDelta / Motion->TransitionSeconds);
        if (Fade >= 1.f) Previous = nullptr;
        if (ImpactFlinch > 0.f || !ImpactAngles.IsNearlyZero())
        {
            // RigVM runs only on the game thread for active hits. The pose
            // snapshot contains only names and angles for worker evaluation.
            TMResolveRigImpact(Instance->GetWorld(), ImpactAngles, ImpactFlinch, RigPose);
            const float Weight = Fade * Fade * (3.f - 2.f * Fade);
            FreeArmWeight = FMath::Lerp(FreeArms(Previous), FreeArms(Current), Weight);
        }
    }

    // Convert a component-space rotation into the animated parent frame.
    // This handles the imported joint rolls and any existing turn in a take.
    // The mesh has no rotation relative to the capsule. Rotating +Z around
    // -Y leans backwards, and rotating around -X leans to the actor's right.
    static void BendJoint(FCompactPose& Pose, FName Joint, double Back, double Right, double Yaw)
    {
        const FBoneContainer& Bones = Pose.GetBoneContainer();
        const int32 MeshIndex = Bones.GetPoseBoneIndexForBoneName(Joint);
        if (MeshIndex == INDEX_NONE) return;
        const FCompactPoseBoneIndex Index = Bones.MakeCompactPoseIndex(FMeshPoseBoneIndex(MeshIndex));
        if (Index.GetInt() == INDEX_NONE) return; // Joint removed by this LOD.
        FQuat ParentFrame = FQuat::Identity;
        for (FCompactPoseBoneIndex Parent = Bones.GetParentBoneIndex(Index);
            Parent.GetInt() != INDEX_NONE; Parent = Bones.GetParentBoneIndex(Parent))
        {
            ParentFrame = Pose[Parent].GetRotation() * ParentFrame;
        }
        ParentFrame.Normalize();
        const FQuat Offset = FQuat(FVector::UpVector, FMath::DegreesToRadians(Yaw))
            * FQuat(FVector::RightVector, FMath::DegreesToRadians(-Back))
            * FQuat(FVector::ForwardVector, FMath::DegreesToRadians(-Right));
        const FQuat LocalRotation = ParentFrame.Inverse() * Offset * ParentFrame * Pose[Index].GetRotation();
        Pose[Index].SetRotation(LocalRotation.GetNormalized());
    }

    void ApplyHitResponse(FCompactPose& Pose) const
    {
        if (ImpactFlinch <= 0.f && ImpactAngles.IsNearlyZero()) return;
        static const FName LowerSpine(TEXT("spine_01")), Chest(TEXT("spine_02"));
        static const FName Neck(TEXT("neck_01")), Skull(TEXT("head"));
        const double B = ImpactAngles.X, R = ImpactAngles.Y, T = ImpactAngles.Z;
        // The chest carries both weapon grips together. Neck and head tuck
        // during compression, resisting some chest twist to keep the gaze.
        BendJoint(Pose, LowerSpine, .42*B, .42*R, .32*T);
        BendJoint(Pose, Chest, .58*B - 2.*ImpactFlinch, .58*R, .68*T);
        BendJoint(Pose, Neck, .08*B - 8.*ImpactFlinch, .08*R, -.18*T);
        BendJoint(Pose, Skull, -5.*ImpactFlinch, -.12*R, -.10*T);
        // Optional Control Rig detail. Never let an accessory channel move
        // the pelvis, legs or hands directly. Preserve two-handed grips.
        static const FName Cape(TEXT("cape_01")), Left(TEXT("clavicle_l")), Right(TEXT("clavicle_r"));
        for (const FTMImpactJoint27& Joint : RigPose.Joints)
        {
            if (Joint.Bone != Cape && Joint.Bone != Left && Joint.Bone != Right) continue;
            const float Scale = Joint.Bone == Cape ? 1.f : FreeArmWeight;
            if (Scale > 0.f)
                BendJoint(Pose, Joint.Bone, Scale*Joint.Angles.X, Scale*Joint.Angles.Y, Scale*Joint.Angles.Z);
        }
    }

    virtual bool Evaluate(FPoseContext& Output) override
    {
        Output.ResetToRefPose();
        if (!Current) return true;
        FAnimationPoseData Destination(Output);
        Current->GetAnimationPose(Destination, FAnimExtractContext(CurrentTime, false));
        if (!Previous || Fade >= 1.f)
        {
            ApplyHitResponse(Output.Pose);
            return true;
        }
        FPoseContext Outgoing(Output, false);
        Outgoing.ResetToRefPose();
        FAnimationPoseData Source(Outgoing);
        Previous->GetAnimationPose(Source, FAnimExtractContext(PreviousTime, false));
        const float Weight = Fade * Fade * (3.f - 2.f * Fade);
        for (const FCompactPoseBoneIndex BoneIndex : Output.Pose.ForEachBoneIndex())
        {
            const FTransform Incoming = Output.Pose[BoneIndex];
            Output.Pose[BoneIndex].Blend(Outgoing.Pose[BoneIndex], Incoming, Weight);
        }
        Output.Pose.NormalizeRotations();
        ApplyHitResponse(Output.Pose);
        return true;
    }
};

FAnimInstanceProxy* UTMNativeMotionInstance::CreateAnimInstanceProxy()
{
    return new FTMNativePoseProxy(this);
}
void UTMNativeMotionInstance::DestroyAnimInstanceProxy(FAnimInstanceProxy* InProxy)
{
    delete static_cast<FTMNativePoseProxy*>(InProxy);
}
void UTMNativeMotionInstance::SetDesired(UAnimSequenceBase* Clip, bool bLoop, float PlayRate, float FadeSeconds)
{
    if (Clip && !ResidentClips.Contains(Clip)) ResidentClips.Add(Clip);
    DesiredClip = Clip;
    bDesiredLoop = bLoop;
    DesiredRate = FMath::Clamp(PlayRate, 0.f, 4.f);
    TransitionSeconds = FMath::Clamp(FadeSeconds, .025f, .28f);
}
void UTMNativeMotionInstance::SetMotionPhase(float NormalizedPhase)
{
    ExplicitPhase = NormalizedPhase < 0.f ? -1.f : FMath::Clamp(NormalizedPhase,0.f,1.f);
}
void UTMNativeMotionInstance::SetHitResponse(float BackBend, float RightBend, float Twist, float Flinch)
{
    auto Sanitize = [](float Value, float Low, float High)
    {
        return FMath::IsFinite(Value) ? FMath::Clamp(Value, Low, High) : 0.f;
    };
    HitAngles = FVector(Sanitize(BackBend,-32.f,32.f), Sanitize(RightBend,-28.f,28.f), Sanitize(Twist,-38.f,38.f));
    HitFlinch = Sanitize(Flinch,0.f,1.f);
}
