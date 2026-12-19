#include "TMNativeCitizen.h"
#include "TMNativeBuilding.h"
#include "TMNativeSound.h"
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
    FVector FindCitizenWaypoint(const AThornmereNativeMode& Game, const FVector& Start, const FVector& Goal)
    {
        const ATMNativeBuilding* Obstacle = nullptr;
        double Nearest = 2.;
        for (const ATMNativeBuilding* Building : Game.GetBuildings())
        {
            if (!IsValid(Building) || Building->Progress < .999f || !Building->CompletedCollision) continue;
            const UBoxComponent* Box = Building->CompletedCollision.Get();
            const FTransform& Frame = Box->GetComponentTransform();
            const FVector From = Frame.InverseTransformPosition(Start);
            const FVector To = Frame.InverseTransformPosition(Goal);
            const FVector Padding = Box->GetUnscaledBoxExtent() + FVector(36.,36.,0.);
            double Hit = 0.;
            if (CrossesFootprint(From,To,Padding,Hit) && Hit < Nearest)
            {
                Nearest = Hit;
                Obstacle = Building;
            }
        }
        if (!Obstacle) return Goal;
        if (Obstacle->ContainsPawn(Start)) return Obstacle->NearestExit(Start);
        if (Obstacle->ContainsPawn(Goal)) return Obstacle->NearestExit(Goal);
        const UBoxComponent* Box = Obstacle->CompletedCollision.Get();
        const FTransform& Frame = Box->GetComponentTransform();
        const FVector From = Frame.InverseTransformPosition(Start);
        const FVector To = Frame.InverseTransformPosition(Goal);
        const FVector Wall = Box->GetUnscaledBoxExtent() + FVector(36.,36.,0.);
        const double X = Wall.X + 62., Y = Wall.Y + 62.;
        const FVector Corners[] = {FVector(X,Y,0),FVector(X,-Y,0),FVector(-X,Y,0),FVector(-X,-Y,0)};
        double Best = 1.e20;
        FVector Waypoint = Goal;
        for (const FVector& A : Corners)
        {
            double Hit = 0.;
            const double Leg = FVector::Dist2D(From,A);
            if (Leg < 26. || CrossesFootprint(From,A,Wall,Hit)) continue;
            for (const FVector& B : Corners)
            {
                if (CrossesFootprint(A,B,Wall,Hit) || CrossesFootprint(B,To,Wall,Hit)) continue;
                const double Route = Leg + FVector::Dist2D(A,B) + FVector::Dist2D(B,To);
                if (Route < Best)
                {
                    Best = Route;
                    Waypoint = Frame.TransformPosition(A);
                }
            }
        }
        return Waypoint;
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
    Health = UnitType == TEXT("Lord") ? 180.f : IsSoldier() ? 125.f : 80.f;
    const FString Variant = UnitType == TEXT("Guard") ? TEXT("Guard") :
        UnitType == TEXT("Archer") ? TEXT("Archer") : UnitType == TEXT("Lord") ? TEXT("Lord") : TEXT("Villager");
    USkeletalMesh* HumanMesh = nullptr;
    if (bHostile || InSeed % 2 == 0) HumanMesh = LoadCitizenAsset<USkeletalMesh>(TEXT("Human_") + Variant + TEXT("_B"));
    if (!HumanMesh) HumanMesh = LoadCitizenAsset<USkeletalMesh>(TEXT("Human_") + Variant);
    if (HumanMesh)
    {
        GetMesh()->SetSkeletalMeshAsset(HumanMesh);
        // Native engine single-node playback is a reliable first-pass
        // baseline for the imported FBX skeletons. Correct gross unit-scale
        // discrepancies without changing physics or the actor capsule.
        const FBoxSphereBounds ArtBounds=HumanMesh->GetImportedBounds();
        const float Height=2.f*ArtBounds.BoxExtent.Z;
        const float ArtScale=Height>0.001f && (Height<120.f || Height>240.f)?FMath::Clamp(180.f/Height,.001f,1000.f):1.f;
        GetMesh()->SetRelativeScale3D(FVector(ArtScale));
        // All original rigs have the sole at local Z=0. Collision keeps a
        // small gap between the walkable floor and the capsule bottom.
        GetMesh()->SetRelativeLocation(FVector(0,0,-GetCapsuleComponent()->GetUnscaledCapsuleHalfHeight()-2.f));
        GetMesh()->bEnableUpdateRateOptimizations = UnitType != TEXT("Lord");
        GetMesh()->SetVisibility(true,true);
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
void ATMNativeCitizen::DamageUnit(float Amount)
{
    if (!IsAliveUnit()) return;
    if (Amount > 0.f && bManual) TMPlaySound(GetWorld(),TEXT("Hurt"));
    Health = FMath::Max(0.f, Health - FMath::Max(0.f, Amount));
    if (Health == 0.f)
    {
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
    if (PlayingClip!=ClipName)
    {
        // Enter on the nearest passing pose. Preserve phase when switching
        // between walking and running, including during deceleration.
        if (bLocomotion && PlayingClip!=TEXT("Walk") && PlayingClip!=TEXT("Run"))
            DistancePhase = DistancePhase < .5f ? .25f : .75f;
        GetMesh()->PlayAnimation(ClipAsset,bLoop);
        PlayingClip=ClipName;
    }
    if (UAnimSingleNodeInstance* Instance=GetMesh()->GetSingleNodeInstance())
    {
        if(bLocomotion)
        {
            const float PreviousPhase = DistancePhase;
            DistancePhase=FMath::Frac(DistancePhase+FMath::Max(0.f,SpeedAmount*DeltaSeconds)/Stride);
            // Each support interval starts at phase zero or half a stride.
            if (bManual && (DistancePhase < PreviousPhase || (PreviousPhase < .5f && DistancePhase >= .5f))
                && (GetCharacterMovement()->IsMovingOnGround() || bTerrainRecovery))
                TMPlaySound(GetWorld(), bRunGait ? TEXT("StepRun") : TEXT("StepGrass"));
            Instance->SetPosition(DistancePhase*ClipAsset->GetPlayLength(),false);
            Instance->SetPlayRate(0.f);
        }
        else if (ClipName == ActionName && ActionDuration > 0.f && ActionLeft > 0.f
                 && (ClipName == TEXT("Attack") || ClipName == TEXT("Harvest")
                     || ClipName == TEXT("Work") || ClipName == TEXT("Bow")))
        {
            // Simulation time drives both the action and the authored pose.
            // Work repeats twice in the existing 2.8 second assignment.
            const float ActionPhase = FMath::Clamp(1.f - ActionLeft / ActionDuration, 0.f, 1.f);
            const float ClipPhase = ClipName == TEXT("Work") ? FMath::Frac(ActionPhase * 2.f) : ActionPhase;
            Instance->SetPosition(ClipPhase * ClipAsset->GetPlayLength(), false);
            Instance->SetPlayRate(0.f);
        }
        else Instance->SetPlayRate(1.f);
    }
}
void ATMNativeCitizen::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    const AThornmereNativeMode* Game = GetWorld() ? GetWorld()->GetAuthGameMode<AThornmereNativeMode>() : nullptr;
    const float SimSpeed = Game ? Game->Speed : 1.f;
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
        const FVector Location=GetActorLocation();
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
    if (bManual) Direction = ManualDirection;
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
            if (SteeringTimer <= 0.f || FVector::Dist2D(SteeringPoint, GetActorLocation()) < 26.)
            {
                SteeringPoint = Game ? FindCitizenWaypoint(*Game, GetActorLocation(), OrderGround) : OrderGround;
                SteeringTimer = .24f + .015f * (GetUniqueID() % 5);
            }
            Direction = (SteeringPoint - GetActorLocation()).GetSafeNormal2D();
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
    GetCharacterMovement()->MaxWalkSpeed = (bSprint ? 320.f : 148.f) * FMath::Min(SimSpeed, 1.6f);
    GetCharacterMovement()->MaxFlySpeed=GetCharacterMovement()->MaxWalkSpeed;
    if (ActionLeft <= 0.f)
        GetCharacterMovement()->AddInputVector(Direction, true);
    // Match the pose to actual horizontal displacement, including contact
    // with obstacles. Ignore teleport distances and zero-duration updates.
    const float MovementSpeed = DeltaSeconds > UE_SMALL_NUMBER ?
        FMath::Min(StepDistance / DeltaSeconds, 600.f) : 0.f;
    // Hysteresis prevents walk/idle and walk/run popping around thresholds.
    bGaitActive = MovementSpeed > (bGaitActive ? 7.f : 20.f);
    const float GaitSpeed = MovementSpeed / FMath::Max(.1f,FMath::Min(SimSpeed,1.6f));
    bRunGait = bGaitActive && GaitSpeed > (bRunGait ? 177.f : 211.f);
    FName Desired = bGaitActive ? (bRunGait ? TEXT("Run") : TEXT("Walk")) : TEXT("Idle");
    if (ActionLeft > 0.f && ((ActionName == TEXT("Attack") || ActionName == TEXT("Bow")) || MovementSpeed < 12.f))
        Desired = ActionName;
    UpdateAnimation(Desired, MovementSpeed, DeltaSeconds);
}
