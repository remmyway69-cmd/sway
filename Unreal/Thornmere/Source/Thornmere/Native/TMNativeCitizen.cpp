#include "TMNativeCitizen.h"
#include "TMNativeBuilding.h"
#include "TMNativeSound.h"
#include "TMNativeMotion.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "Components/BoxComponent.h"
#include "ThornmereNativeMode.h"
#include "Animation/AnimSequenceBase.h"
#include "Animation/AnimSingleNodeInstance.h"
#include "Components/CapsuleComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/World.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "DrawDebugHelpers.h"

namespace
{
    template<class T> T* LoadCitizenAsset(const FString& Asset)
    {
        return LoadObject<T>(nullptr, *(TEXT("/Game/Native/Humans/") + Asset + TEXT(".") + Asset));
    }
    // Segment/rectangle intersection in local XY. Report the first entry
    // fraction so a far wall cannot steal priority from a closer one.
    bool CrossesFootprint(const FVector& A, const FVector& B, const FVector& HalfSize, double& Entry)
    {
        Entry = 0.;
        double Exit = 1.;
        for (int32 Axis = 0; Axis < 2; ++Axis)
        {
            const double Delta = B[Axis] - A[Axis];
            if (FMath::Abs(Delta) < .0001)
            {
                if (FMath::Abs(A[Axis]) > HalfSize[Axis]) return false;
                continue;
            }
            const double First = (-HalfSize[Axis] - A[Axis]) / Delta;
            const double Last = (HalfSize[Axis] - A[Axis]) / Delta;
            Entry = FMath::Max(Entry, FMath::Min(First, Last));
            Exit = FMath::Min(Exit, FMath::Max(First, Last));
            if (Entry > Exit) return false;
        }
        return true;
    }
    constexpr double CitizenBoundary = 23200.;
    struct FNearbyFootprint
    {
        const UBoxComponent* Box = nullptr;
        FVector HalfSize = FVector::ZeroVector;
        double Distance = 0.;
    };

    FVector FindCitizenWaypoint(const AThornmereNativeMode& Game, const FVector& Start, FVector& Goal)
    {
        // The dynamic settlement has no baked navigation. Build a small
        // visibility graph only when the straight route is obstructed.
        // Replan further along a long order as the neighbourhood changes.
        constexpr int32 MaxObstacles = 10;
        constexpr int32 MaxNodes = 2 + MaxObstacles * 4;
        FNearbyFootprint Nearby[MaxObstacles];
        int32 Count = 0;
        for (const ATMNativeBuilding* Building : Game.GetBuildings())
        {
            if (!IsValid(Building) || !Building->CompletedCollision) continue;
            const UBoxComponent* Box = Building->CompletedCollision.Get();
            const double Dist = FVector::Dist2D(Start, Box->GetComponentLocation());
            if (Dist > 3900. || (Count == MaxObstacles && Dist >= Nearby[Count - 1].Distance)) continue;
            int32 At = FMath::Min(Count, MaxObstacles - 1);
            while (At > 0 && Nearby[At-1].Distance > Dist)
            {
                Nearby[At] = Nearby[At-1];
                --At;
            }
            // Leave breathing room beyond the 32 cm capsule. Skip walking
            // through incomplete sites as well, so workers can finish them.
            Nearby[At] = { Box, Box->GetUnscaledBoxExtent() + FVector(60.,60.,0.), Dist };
            if (Count < MaxObstacles) ++Count;
        }
        if (!Count) return Goal;

        auto ProjectOut = [&Nearby,Count](FVector& Point)
        {
            bool bAdjusted = false;
            for (int32 I = 0; I < Count; ++I)
            {
                const FTransform& Frame = Nearby[I].Box->GetComponentTransform();
                FVector P = Frame.InverseTransformPosition(Point);
                const FVector E = Nearby[I].HalfSize;
                const double Dx = E.X - FMath::Abs(P.X), Dy = E.Y - FMath::Abs(P.Y);
                if (Dx < 0. || Dy < 0.) continue;
                if (Dx < Dy) P.X = (P.X < 0. ? -1. : 1.) * (E.X + 52.);
                else P.Y = (P.Y < 0. ? -1. : 1.) * (E.Y + 52.);
                Point = Frame.TransformPosition(P);
                bAdjusted = true;
            }
            Point.X = FMath::Clamp(Point.X,-CitizenBoundary,CitizenBoundary);
            Point.Y = FMath::Clamp(Point.Y,-CitizenBoundary,CitizenBoundary);
            return bAdjusted;
        };
        // Replacing a blocked order is essential. Otherwise an agent that
        // reaches its detour would repeatedly try to return inside the wall.
        ProjectOut(Goal);
        FVector ExitPoint = Start;
        if (ProjectOut(ExitPoint)) return ExitPoint;

        auto Clear = [&Nearby,Count](const FVector& A, const FVector& B)
        {
            for (int32 I=0; I<Count; ++I)
            {
                const FTransform& Frame = Nearby[I].Box->GetComponentTransform();
                double Hit = 0.;
                if (CrossesFootprint(Frame.InverseTransformPosition(A),
                        Frame.InverseTransformPosition(B),Nearby[I].HalfSize,Hit)) return false;
            }
            return true;
        };
        if (Clear(Start,Goal)) return Goal;

        // A* over visible corners. Every edge is checked against every
        // nearby box, including adjacent rotated buildings and work sites.
        FVector Nodes[MaxNodes];
        double Cost[MaxNodes] = {}, Estimate[MaxNodes] = {};
        int32 FirstHop[MaxNodes] = {};
        bool Visited[MaxNodes] = {};
        int32 NumNodes = 2;
        Nodes[0] = Start;
        Nodes[1] = Goal;
        for (int32 I=0; I<Count; ++I)
        {
            const FTransform& Frame = Nearby[I].Box->GetComponentTransform();
            const FVector E = Nearby[I].HalfSize + FVector(42.,42.,0.);
            for (int32 Corner=0; Corner<4; ++Corner)
            {
                const FVector P = Frame.TransformPosition(FVector(
                    (Corner & 1) ? E.X : -E.X, (Corner & 2) ? E.Y : -E.Y, 0.));
                if (FMath::Abs(P.X)>CitizenBoundary || FMath::Abs(P.Y)>CitizenBoundary) continue;
                Nodes[NumNodes++] = P;
            }
        }
        for (int32 I=0; I<NumNodes; ++I)
        {
            Cost[I] = 1.e20;
            Estimate[I] = FVector::Dist2D(Nodes[I],Goal);
        }
        Cost[0] = 0.;
        for (int32 Step=0; Step<NumNodes; ++Step)
        {
            int32 Current = -1;
            double Best = 1.e20;
            for (int32 I=0; I<NumNodes; ++I)
            {
                if (!Visited[I] && Cost[I]+Estimate[I]<Best)
                {
                    Best = Cost[I]+Estimate[I];
                    Current = I;
                }
            }
            if (Current < 0) break;
            if (Current == 1) return Nodes[FirstHop[1]];
            Visited[Current] = true;
            for (int32 Next=1; Next<NumNodes; ++Next)
            {
                if (Visited[Next]) continue;
                const double NewCost = Cost[Current] + FVector::Dist2D(Nodes[Current],Nodes[Next]);
                if (NewCost >= Cost[Next] || !Clear(Nodes[Current],Nodes[Next])) continue;
                Cost[Next] = NewCost;
                FirstHop[Next] = Current == 0 ? Next : FirstHop[Current];
            }
        }
        // Leave an unreachable order idle for a retry instead of pushing
        // into a wall while the surrounding construction changes.
        return Start;
    }
    void ColorPart(UStaticMeshComponent* Part, const FLinearColor& Tint)
    {
        if (UMaterialInterface* BaseMaterial = LoadObject<UMaterialInterface>(nullptr, TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial")))
        {
            if (UMaterialInstanceDynamic* Dynamic = UMaterialInstanceDynamic::Create(BaseMaterial, Part))
            {
                Dynamic->SetVectorParameterValue(TEXT("Color"), Tint);
                Part->SetMaterial(0, Dynamic);
            }
        }
    }
}
ATMNativeCitizen::ATMNativeCitizen()
{
    PrimaryActorTick.bCanEverTick = true;
    GetCapsuleComponent()->InitCapsuleSize(32.f, 93.f);
    GetCapsuleComponent()->SetCollisionResponseToChannel(ECC_Visibility, ECR_Block);
    GetCapsuleComponent()->SetCollisionResponseToChannel(ECC_Pawn, ECR_Ignore);
    GetCapsuleComponent()->SetCollisionResponseToChannel(ECC_Camera, ECR_Ignore);
    AutoPossessAI = EAutoPossessAI::Disabled;
    bUseControllerRotationYaw = false;
    UCharacterMovementComponent* Move = GetCharacterMovement();
    Move->bRunPhysicsWithNoController = true;
    Move->MaxWalkSpeed = 145.f;
    Move->MaxAcceleration = 720.f;
    Move->BrakingDecelerationWalking = 900.f;
    Move->bOrientRotationToMovement = true;
    Move->RotationRate = FRotator(0.f, 450.f, 0.f);
    Move->SetWalkableFloorAngle(47.f);
    Move->MaxStepHeight = 42.f;
    GetMesh()->SetRelativeLocation(FVector(0, 0, -95));
    GetMesh()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    GetMesh()->VisibilityBasedAnimTickOption = EVisibilityBasedAnimTickOption::AlwaysTickPose;
    GetMesh()->bComponentUseFixedSkelBounds=true;
    GetMesh()->bEnableUpdateRateOptimizations = true;
    SelectionDisc = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("SelectionMarker"));
    SelectionDisc->SetupAttachment(GetCapsuleComponent());
    SelectionDisc->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    SelectionDisc->SetCastShadow(false);
    SelectionDisc->SetVisibility(false);
}
void ATMNativeCitizen::BeginPlay()
{
    Super::BeginPlay();
    LastPosition = GetActorLocation();
    AvoidDirection = (GetUniqueID() % 2) ? 1.f : -1.f;
}
void ATMNativeCitizen::Initialize(FName UnitKind, bool bInHostile, FName JobName, int32 InSeed)
{
    UnitType = UnitKind;
    AppearanceSeed = InSeed;
    Job = JobName;
    bHostile = bInHostile;
    Health = MaxHealthForHUD();
    const FString Variant = UnitType == TEXT("Guard") ? TEXT("Guard") :
        UnitType == TEXT("Archer") ? TEXT("Archer") : UnitType == TEXT("Lord") ? TEXT("Lord") : TEXT("Villager");
    const bool bAlternate = bHostile || InSeed % 2 == 0;
    const FString BaseName = TEXT("Human_") + Variant;
    const FString ModelName = bAlternate ? BaseName + TEXT("_B") : BaseName;
    const FString ModelPath = TEXT("/Game/Native/Humans27/") + ModelName + TEXT(".") + ModelName;
    USkeletalMesh* HumanMesh = LoadObject<USkeletalMesh>(nullptr, *ModelPath, nullptr, LOAD_NoWarn);
    if (!HumanMesh) HumanMesh = LoadCitizenAsset<USkeletalMesh>(ModelName);
    if (!HumanMesh && bAlternate) HumanMesh = LoadCitizenAsset<USkeletalMesh>(BaseName);
    if (HumanMesh)
    {
        GetMesh()->SetSkeletalMeshAsset(HumanMesh);
        // The old and new character meshes share the animation skeleton.
        // Keep the physical capsule independent of imported visual bounds.
        const FBoxSphereBounds ArtBounds=HumanMesh->GetImportedBounds();
        const float Height=2.f*ArtBounds.BoxExtent.Z;
        const float ArtScale=Height>0.001f && (Height<120.f || Height>240.f)?FMath::Clamp(180.f/Height,.001f,1000.f):1.f;
        GetMesh()->SetRelativeScale3D(FVector(ArtScale));
        // All original rigs have the sole at local Z=0. Collision keeps a
        // small gap between the walkable floor and the capsule bottom.
        GetMesh()->SetRelativeLocation(FVector(0,0,-GetCapsuleComponent()->GetUnscaledCapsuleHalfHeight()-2.f));
        GetMesh()->bEnableUpdateRateOptimizations = UnitType != TEXT("Lord");
        GetMesh()->SetVisibility(true,true);
        // Keep direct sequence playback available on machines where the
        // custom animation class cannot be initialized.
        if (!FParse::Param(FCommandLine::Get(),TEXT("ThornmereSingleNode")))
            GetMesh()->SetAnimInstanceClass(UTMNativeMotionInstance::StaticClass());
        if (!Cast<UTMNativeMotionInstance>(GetMesh()->GetAnimInstance()))
            GetMesh()->SetAnimationMode(EAnimationMode::AnimationSingleNode);
        UE_LOG(LogTemp,Display,TEXT("Thornmere citizen %s: imported height %.2f cm, correction %.3f"),*HumanMesh->GetName(),Height,ArtScale);
        static const FName MotionNames[] = { TEXT("Idle"),TEXT("Walk"),TEXT("Run"),TEXT("Attack"),TEXT("Work"),TEXT("GuardPose"),TEXT("Fall"),TEXT("Bow"),TEXT("Harvest"),TEXT("Parry") };
        for (FName MotionName : MotionNames)
            if (UAnimSequenceBase* Asset = LoadCitizenAsset<UAnimSequenceBase>(TEXT("Human_") + MotionName.ToString()))
                Clips.Add(MotionName, Asset);
        // New clips have shorter, measured contact strides. Preserve the
        // original timing independently for each missing optional clip.
        if (UAnimSequenceBase* Walk26 = LoadObject<UAnimSequenceBase>(nullptr,
            TEXT("/Game/Native/Humans/Human_Walk26.Human_Walk26"), nullptr, LOAD_NoWarn))
        {
            Clips.Add(TEXT("Walk"), Walk26);
            WalkCycleCm = 128.f;
        }
        if (UAnimSequenceBase* Run26 = LoadObject<UAnimSequenceBase>(nullptr,
            TEXT("/Game/Native/Humans/Human_Run26.Human_Run26"), nullptr, LOAD_NoWarn))
        {
            Clips.Add(TEXT("Run"), Run26);
            RunCycleCm = 198.f;
        }
        static const FName ActionClips[] = { TEXT("Attack"), TEXT("Work"), TEXT("Harvest"), TEXT("Bow") };
        for (const FName ClipKey : ActionClips)
        {
            const FString Take = TEXT("Human_") + ClipKey.ToString() + TEXT("26");
            const FString ClipPath = TEXT("/Game/Native/Humans/") + Take + TEXT(".") + Take;
            if (UAnimSequenceBase* ActionAsset = LoadObject<UAnimSequenceBase>(nullptr, *ClipPath, nullptr, LOAD_NoWarn))
                Clips.Add(ClipKey, ActionAsset);
        }
        if (UnitType == TEXT("Lord") || UnitType == TEXT("Guard"))
        {
            if (UAnimSequenceBase* ArmedIdle = LoadObject<UAnimSequenceBase>(nullptr,
                TEXT("/Game/Native/Humans/Human_ArmedIdle27.Human_ArmedIdle27"), nullptr, LOAD_NoWarn))
                Clips.Add(TEXT("Idle"), ArmedIdle);
        }
        IdlePhase = FRandomStream(InSeed ^ 0x230CC7).FRand();
        UpdateAnimation(TEXT("Idle"), 0.f, 0.f);
    }
    else BuildFallback();
    DistancePhase = FRandomStream(InSeed).FRand();
    if (UStaticMesh* MarkerMesh = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cylinder.Cylinder")))
    {
        SelectionDisc->SetStaticMesh(MarkerMesh);
        SelectionDisc->SetRelativeScale3D(FVector(.77f, .77f, .007f));
        SelectionDisc->SetRelativeLocation(FVector(0, 0, -93.5f));
        ColorPart(SelectionDisc, bHostile?FLinearColor(.54f,.05f,.04f):UnitType==TEXT("Lord")?FLinearColor(.23f,.12f,.035f):FLinearColor(.060f,.17f,.12f));
        SetSelected(false);
    }
}
void ATMNativeCitizen::BuildFallback()
{
    bFallbackBody = true;
    UStaticMesh* Sphere = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    UStaticMesh* Cylinder = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    if (!Sphere || !Cylinder) return;
    // Visible safe fallback for source-only projects; the real rigged asset is
    // used automatically after native asset import. This is not final art.
    const FLinearColor Tunic = bHostile ? FLinearColor(.25f,.047f,.032f) :
        IsSoldier() ? FLinearColor(.095f,.14f,.19f) : FLinearColor(.25f,.21f,.13f);
    auto AddPart = [&](UStaticMesh* Shape, const FVector& Position, const FVector& Scale, const FLinearColor& Color)
    {
        UStaticMeshComponent* Part = NewObject<UStaticMeshComponent>(this);
        Part->SetupAttachment(GetCapsuleComponent());
        Part->SetStaticMesh(Shape);
        Part->SetRelativeLocation(Position);
        Part->SetRelativeScale3D(Scale);
        Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Part->RegisterComponent();
        FallbackParts.Add(Part);
        ColorPart(Part, Color);
    };
    AddPart(Sphere, FVector(0,0,13), FVector(.42,.55,.71), Tunic);
    AddPart(Sphere, FVector(0,0,62), FVector(.23,.23,.28), FLinearColor(.57,.33,.20));
    for (float Sign : {-1.f, 1.f})
    {
        AddPart(Cylinder, FVector(0,Sign*14,-51), FVector(.14,.14,.72), FLinearColor(.12,.09,.065));
        AddPart(Cylinder, FVector(0,Sign*32,7), FVector(.12,.12,.57), Tunic);
    }
}
void ATMNativeCitizen::SetOrder(const FVector& GroundDestination)
{
    if (!bHasOrder || FVector::Dist2D(OrderGround, GroundDestination) > 150.) SteeringTimer = 0.f;
    OrderGround = GroundDestination;
    OrderGround.X = FMath::Clamp(OrderGround.X,-CitizenBoundary,CitizenBoundary);
    OrderGround.Y = FMath::Clamp(OrderGround.Y,-CitizenBoundary,CitizenBoundary);
    bHasOrder = true;
    ActionLeft = 0.f;
}
bool ATMNativeCitizen::IsAtOrder() const { return !bHasOrder || FVector::Dist2D(GetActorLocation(), OrderGround) < 90.f; }
void ATMNativeCitizen::SetManualInput(FVector InputDirection, bool bSprint)
{
    ManualDirection = InputDirection.GetClampedToMaxSize(1.f);
    if (!ManualDirection.IsNearlyZero()) bHasOrder = false;
    bManualSprint = bSprint;
    bManual = true;
}
void ATMNativeCitizen::SetSelected(bool bNewSelected)
{
    bMarkerSelected = bNewSelected;
    if (SelectionDisc) SelectionDisc->SetVisibility(bMarkerSelected && IsAliveUnit() && !bManual);
}
void ATMNativeCitizen::BeginAction(FName Clip, float Seconds)
{
    if (!IsAliveUnit()) return;
    ActionName = Clip;
    ActionLeft = FMath::Max(.08f, Seconds);
    ActionDuration = ActionLeft;
}
void ATMNativeCitizen::DamageUnit(float Amount, const FVector& SourceLocation, bool bRanged)
{
    if (!IsAliveUnit() || !(Amount > 0.f) || !FMath::IsFinite(Amount)) return;
    if (bManual) TMPlaySound(GetWorld(),TEXT("Hurt"));
    LastDamage = FMath::Min(Health, Amount);
    HitIndicatorLeft = 1.4f;
    Health = FMath::Max(0.f, Health - LastDamage);
    if (Health > 0.f)
    {
        FVector From = (SourceLocation - GetActorLocation()).GetSafeNormal2D();
        if (From.ContainsNaN() || From.IsNearlyZero()) From = GetActorForwardVector();
        const float Front = static_cast<float>(FVector::DotProduct(GetActorForwardVector(),From));
        const float Right = static_cast<float>(FVector::DotProduct(GetActorRightVector(),From));
        const float Swing = ((HitCount++ ^ AppearanceSeed) & 1) ? -1.f : 1.f;
        Recoil.Kick(Front,Right,Amount,bRanged,UnitType==TEXT("Guard") || UnitType==TEXT("Lord"),Swing);
        BeginPhysicalHit(-From, FMath::Clamp(Amount * (bRanged ? 2.6f : 3.f), 20.f, 92.f));
    }
    else
    {
        Recoil = TMImpact::FResponse{};
        EndPhysicalHit();
        if (UTMNativeMotionInstance* PoseDriver = Cast<UTMNativeMotionInstance>(GetMesh()->GetAnimInstance()))
            PoseDriver->SetHitResponse(0.f,0.f,0.f,0.f);
        ActionName = TEXT("Fall");
        ActionLeft = DeathLeft;
        GetCharacterMovement()->StopMovementImmediately();
        GetCharacterMovement()->DisableMovement();
        GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        GetMesh()->bEnableUpdateRateOptimizations = false;
        UpdateAnimation(TEXT("Fall"), 0.f, 0.f);
        SetSelected(false);
    }
}
void ATMNativeCitizen::UpdateAnimation(FName ClipName, float SpeedAmount, float DeltaSeconds)
{
    if (bFallbackBody)
    {
        if (FallbackParts.Num() >= 6)
        {
            DistancePhase = FMath::Frac(DistancePhase + SpeedAmount * DeltaSeconds / 155.f);
            const float Wave = FMath::Sin(DistancePhase * 2.f * PI) * FMath::Min(28.f, SpeedAmount * .18f);
            FallbackParts[2]->SetRelativeRotation(FRotator(Wave,0,0));
            FallbackParts[4]->SetRelativeRotation(FRotator(-Wave,0,0));
            FallbackParts[3]->SetRelativeRotation(FRotator(-Wave*.7f,0,0));
            FallbackParts[5]->SetRelativeRotation(FRotator(Wave*.7f,0,0));
        }
        return;
    }
    UAnimSequenceBase* ClipAsset = Clips.FindRef(ClipName);
    if (!ClipAsset) { ClipName=TEXT("Idle"); ClipAsset = Clips.FindRef(ClipName); }
    if (!ClipAsset) return;
    const bool bLocomotion = ClipName == TEXT("Walk") || ClipName == TEXT("Run");
    const bool bLoop = ClipName == TEXT("Idle") || ClipName == TEXT("Walk") || ClipName == TEXT("Run") || ClipName == TEXT("Work") || ClipName == TEXT("GuardPose");
    const float Stride = ClipName == TEXT("Run") ? RunCycleCm : WalkCycleCm;
    const bool bChanged = PlayingClip != ClipName;
    const bool bTimedAction = ClipName == ActionName && ActionDuration > 0.f && ActionLeft > 0.f
        && (ClipName == TEXT("Attack") || ClipName == TEXT("Harvest")
            || ClipName == TEXT("Work") || ClipName == TEXT("Bow"));
    const float ClipSeconds = FMath::Max(.001f,static_cast<float>(ClipAsset->GetPlayLength()));
    float Phase = -1.f;
    float Rate = 1.f;
    if (bLocomotion)
    {
        if (bChanged && PlayingClip!=TEXT("Walk") && PlayingClip!=TEXT("Run"))
            DistancePhase = DistancePhase < .5f ? .25f : .75f;
        const float PreviousPhase = DistancePhase;
        DistancePhase = FMath::Frac(DistancePhase+FMath::Max(0.f,SpeedAmount*DeltaSeconds)/Stride);
        if (bManual && (DistancePhase < PreviousPhase || (PreviousPhase < .5f && DistancePhase >= .5f))
            && (GetCharacterMovement()->IsMovingOnGround() || bTerrainRecovery))
            TMPlaySound(GetWorld(), bRunGait ? TEXT("StepRun") : TEXT("StepGrass"));
        Phase = DistancePhase;
        Rate = SpeedAmount*ClipSeconds/Stride;
    }
    else if (bTimedAction)
    {
        const float ActionPhase = FMath::Clamp(1.f - ActionLeft / ActionDuration, 0.f, 1.f);
        Phase = ClipName == TEXT("Work") ? FMath::Frac(ActionPhase * 2.f) : ActionPhase;
        Rate = 0.f;
    }
    else if (ClipName == TEXT("Idle"))
    {
        // Preserve independent breathing cycles across interrupted orders.
        IdlePhase = FMath::Frac(IdlePhase + DeltaSeconds / ClipSeconds);
        Phase = IdlePhase;
    }
    if (UTMNativeMotionInstance* PoseDriver = Cast<UTMNativeMotionInstance>(GetMesh()->GetAnimInstance()))
    {
        // A compact two-pose transition keeps the grip and cape attached
        // during pivots. The attack clock remains controlled by the simulation.
        const float FadeTime = bTimedAction || ClipName == TEXT("Fall") ? .075f :
            (bLocomotion ? .13f : .18f);
        PoseDriver->SetDesired(ClipAsset,bLoop,Rate,FadeTime);
        PoseDriver->SetMotionPhase(Phase);
    }
    else
    {
        if (bChanged) GetMesh()->PlayAnimation(ClipAsset,bLoop);
        if (UAnimSingleNodeInstance* Instance=GetMesh()->GetSingleNodeInstance())
        {
            if (Phase>=0.f) Instance->SetPosition(Phase*ClipSeconds,false);
            Instance->SetPlayRate(Phase>=0.f ? 0.f : 1.f);
        }
    }
    PlayingClip = ClipName;
}
void ATMNativeCitizen::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    const AThornmereNativeMode* Game = GetWorld() ? GetWorld()->GetAuthGameMode<AThornmereNativeMode>() : nullptr;
    const float SimSpeed = Game ? Game->Speed : 1.f;
    if (HitIndicatorLeft > 0.f)
        HitIndicatorLeft = FMath::Max(0.f, HitIndicatorLeft - DeltaSeconds * SimSpeed);
    if (Recoil.Active) UpdateImpact(DeltaSeconds * FMath::Min(SimSpeed, 2.f));
    if (!IsAliveUnit())
    {
        GetMesh()->bPauseAnims = SimSpeed <= 0.f;
        DeathLeft -= DeltaSeconds * SimSpeed;
        if (DeathLeft <= 0.f) Destroy();
        return;
    }
    if (SelectionDisc && SelectionDisc->IsVisible() != (bMarkerSelected && !bManual))
        SelectionDisc->SetVisibility(bMarkerSelected && !bManual);
    if (SimSpeed <= 0.f)
    {
        LastPosition = GetActorLocation();
        GetCharacterMovement()->StopMovementImmediately();
        GetMesh()->bPauseAnims = true;
        return;
    }
    GetMesh()->bPauseAnims = false;
    if(Game)
    {
        FVector Location=GetActorLocation();
        if (FMath::Abs(Location.X)>CitizenBoundary || FMath::Abs(Location.Y)>CitizenBoundary)
        {
            Location.X=FMath::Clamp(Location.X,-CitizenBoundary,CitizenBoundary);
            Location.Y=FMath::Clamp(Location.Y,-CitizenBoundary,CitizenBoundary);
            SetActorLocation(Location,false,nullptr,ETeleportType::TeleportPhysics);
        }
        const float Floor=Game->Ground(Location.X,Location.Y)+GetCapsuleComponent()->GetScaledCapsuleHalfHeight()+2.f;
        if (Location.Z<Floor-36.f && !bTerrainRecovery)
        {
            bTerrainRecovery=true;
            GetCharacterMovement()->StopMovementImmediately();
            GetCharacterMovement()->SetMovementMode(MOVE_Flying);
            UE_LOG(LogTemp,Warning,TEXT("Thornmere terrain collision recovery for %s"),*GetName());
        }
        if(bTerrainRecovery)
        {
            FVector Safe=Location; Safe.Z=Floor;
            SetActorLocation(Safe,false,nullptr,ETeleportType::TeleportPhysics);
        }
    }
    ActionLeft = FMath::Max(0.f, ActionLeft - DeltaSeconds * SimSpeed);
    FVector Direction = FVector::ZeroVector;
    if (bManual)
    {
        Direction = ManualDirection;
        const FVector At = GetActorLocation();
        if ((At.X>=CitizenBoundary && Direction.X>0.) || (At.X<=-CitizenBoundary && Direction.X<0.)) Direction.X=0.;
        if ((At.Y>=CitizenBoundary && Direction.Y>0.) || (At.Y<=-CitizenBoundary && Direction.Y<0.)) Direction.Y=0.;
    }
    else if (bHasOrder && ActionLeft <= 0.f)
    {
        Direction = OrderGround - GetActorLocation();
        Direction.Z = 0.f;
        if (Direction.SizeSquared2D() < 70.f*70.f) { bHasOrder = false; Direction = FVector::ZeroVector; }
        else
        {
            // Cache a short detour and recheck the next obstruction on approach.
            // Only the simulation's physical movement changes the actor position.
            SteeringTimer -= DeltaSeconds;
            if (SteeringTimer <= 0.f || (!bWaitingForPath && FVector::Dist2D(SteeringPoint,GetActorLocation()) < 16.))
            {
                SteeringPoint = Game ? FindCitizenWaypoint(*Game, GetActorLocation(), OrderGround) : OrderGround;
                bWaitingForPath = FVector::Dist2D(SteeringPoint,GetActorLocation()) < .1;
                SteeringTimer = .33f + .019f * (GetUniqueID() % 5);
            }
            Direction = bWaitingForPath ? FVector::ZeroVector : (SteeringPoint - GetActorLocation()).GetSafeNormal2D();
        }
    }
    const float StepDistance = FVector::Dist2D(LastPosition, GetActorLocation());
    if (!bManual && !Direction.IsNearlyZero())
    {
        // Compare cm/s, not cm/frame. A healthy 74 cm/s villager moves
        // only .34 cm each frame at 220 FPS.
        if (StepDistance < 10.f * DeltaSeconds)
            StuckTime += DeltaSeconds;
        else StuckTime = FMath::Max(0.f, StuckTime - DeltaSeconds * 2.f);
        if (StuckTime > .25f)
        {
            Direction = Direction.RotateAngleAxis(65.f * AvoidDirection, FVector::UpVector);
            if (StuckTime > 2.f) { AvoidDirection *= -1.f; StuckTime = .2f; }
        }
    }
    else StuckTime = 0.f;
    LastPosition = GetActorLocation();
    const bool bSprint = bManual ? bManualSprint : (bHostile || IsSoldier()) && FVector::Dist2D(OrderGround, GetActorLocation()) > 900.f;
    float TravelSpeed = (bSprint ? 320.f : 148.f) * FMath::Min(SimSpeed, 1.6f);
    if (!bManual && bHasOrder)
    {
        // Slow down before a corner, not after the capsule has overshot it.
        const bool bDetour = FVector::Dist2D(SteeringPoint,OrderGround)>1.;
        const float Remaining = static_cast<float>(FVector::Dist2D(GetActorLocation(),SteeringPoint));
        const float BrakeRoom = FMath::Max(0.f, Remaining - (bDetour ? 12.f : 64.f));
        const float BrakeLimit = FMath::Sqrt(2.f * 700.f * BrakeRoom);
        TravelSpeed = FMath::Min(TravelSpeed, FMath::Max(bDetour ? 90.f : 36.f, BrakeLimit));
    }
    GetCharacterMovement()->MaxWalkSpeed = TravelSpeed;
    GetCharacterMovement()->MaxFlySpeed=GetCharacterMovement()->MaxWalkSpeed;
    if (ActionLeft <= 0.f)
        GetCharacterMovement()->AddInputVector(Direction, true);
    // Match the pose to actual horizontal displacement, including contact
    // with obstacles. Ignore teleport distances and zero-duration updates.
    const float MovementSpeed = DeltaSeconds > UE_SMALL_NUMBER ?
        FMath::Min(StepDistance / DeltaSeconds, 600.f) : 0.f;
    // Smooth only the clip decision. Stride phase uses real displacement.
    FilteredSpeed = FMath::FInterpTo(FilteredSpeed,MovementSpeed,DeltaSeconds,21.f);
    // Hysteresis prevents walk/idle and walk/run popping around thresholds.
    bGaitActive = FilteredSpeed > (bGaitActive ? 13.f : 20.f);
    const float GaitSpeed = FilteredSpeed / FMath::Max(.1f,FMath::Min(SimSpeed,1.6f));
    bRunGait = bGaitActive && GaitSpeed > (bRunGait ? 177.f : 211.f);
    FName Desired = bGaitActive ? (bRunGait ? TEXT("Run") : TEXT("Walk")) : TEXT("Idle");
    if (ActionLeft > 0.f && ((ActionName == TEXT("Attack") || ActionName == TEXT("Bow")) || MovementSpeed < 12.f))
        Desired = ActionName;
    UpdateAnimation(Desired, MovementSpeed, DeltaSeconds);
}
