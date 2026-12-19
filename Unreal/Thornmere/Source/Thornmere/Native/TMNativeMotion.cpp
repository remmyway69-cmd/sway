#include "TMNativeMotion.h"
#include "Animation/AnimInstanceProxy.h"
#include "Animation/AnimNodeBase.h"
#include "Animation/AnimSequenceBase.h"
#include "Animation/AnimationPoseData.h"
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
        if (Current && Motion->ExplicitPhase >= 0.f && bCurrentLoop)
            CurrentTime = double(Motion->ExplicitPhase) * Current->GetPlayLength();
        else
            CurrentTime = Advance(Current, CurrentTime, SafeDelta * CurrentRate, bCurrentLoop);
        PreviousTime = Advance(Previous, PreviousTime, SafeDelta * PreviousRate, bPreviousLoop);
        Fade = FMath::Min(1.f, Fade + SafeDelta / .18f);
        if (Fade >= 1.f) Previous = nullptr;
    }

    virtual bool Evaluate(FPoseContext& Output) override
    {
        Output.ResetToRefPose();
        if (!Current) return true;
        FAnimationPoseData Destination(Output);
        Current->GetAnimationPose(Destination, FAnimExtractContext(CurrentTime, false));
        if (!Previous || Fade >= 1.f) return true;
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
void UTMNativeMotionInstance::SetDesired(UAnimSequenceBase* Clip, bool bLoop, float PlayRate)
{
    if (Clip && !ResidentClips.Contains(Clip)) ResidentClips.Add(Clip);
    DesiredClip = Clip;
    bDesiredLoop = bLoop;
    DesiredRate = FMath::Clamp(PlayRate, .05f, 3.f);
}
void UTMNativeMotionInstance::SetMotionPhase(float NormalizedPhase)
{
    ExplicitPhase = NormalizedPhase < 0.f ? -1.f : FMath::Frac(FMath::Max(0.f, NormalizedPhase));
}
