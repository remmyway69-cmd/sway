#include "TMNativeCitizen.h"
#include "TMNativeMotion.h"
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
    GetMesh()->SetRelativeLocation(FVector(0, 0, -93));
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
        GetMesh()->SetRelativeLocation(FVector(0,0,-93.f-(ArtBounds.Origin.Z-ArtBounds.BoxExtent.Z)*ArtScale));
        GetMesh()->SetVisibility(true,true);
        GetMesh()->SetAnimationMode(EAnimationMode::AnimationSingleNode);
        UE_LOG(LogTemp,Display,TEXT("Thornmere citizen %s: imported height %.2f cm, correction %.3f"),*HumanMesh->GetName(),Height,ArtScale);
        static const FName MotionNames[] = { TEXT("Idle"),TEXT("Walk"),TEXT("Run"),TEXT("Attack"),TEXT("Work"),TEXT("GuardPose"),TEXT("Fall"),TEXT("Bow"),TEXT("Harvest"),TEXT("Parry") };
        for (FName MotionName : MotionNames)
            if (UAnimSequenceBase* Asset = LoadCitizenAsset<UAnimSequenceBase>(TEXT("Human_") + MotionName.ToString()))
                Clips.Add(MotionName, Asset);
        UpdateAnimation(TEXT("Idle"), 0.f, 0.f);
    }
    else BuildFallback();
    DistancePhase = FRandomStream(InSeed).FRand();
    if (UStaticMesh* MarkerMesh = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cylinder.Cylinder")))
    {
        SelectionDisc->SetStaticMesh(MarkerMesh);
        SelectionDisc->SetRelativeScale3D(FVector(.95f, .95f, .018f));
        SelectionDisc->SetRelativeLocation(FVector(0, 0, -91));
        ColorPart(SelectionDisc, bHostile?FLinearColor(.54f,.05f,.04f):UnitType==TEXT("Lord")?FLinearColor(.7f,.42f,.07f):FLinearColor(.12f,.24f,.15f));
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
    OrderGround = GroundDestination;
    bHasOrder = true;
    ActionLeft = 0.f;
}
bool ATMNativeCitizen::IsAtOrder() const { return !bHasOrder || FVector::Dist2D(GetActorLocation(), OrderGround) < 90.f; }
void ATMNativeCitizen::SetManualInput(FVector InputDirection, bool bSprint)
{
    ManualDirection = InputDirection.GetClampedToMaxSize(1.f);
    bManualSprint = bSprint;
    bManual = true;
}
void ATMNativeCitizen::SetSelected(bool bNewSelected)
{
    if (SelectionDisc)
    {
        SelectionDisc->SetVisibility(IsAliveUnit());
        SelectionDisc->SetRelativeScale3D(FVector(bNewSelected?1.05f:.32f,bNewSelected?1.05f:.32f,.018f));
    }
}
void ATMNativeCitizen::BeginAction(FName Clip, float Seconds)
{
    if (!IsAliveUnit()) return;
    ActionName = Clip;
    ActionLeft = FMath::Max(.08f, Seconds);
}
void ATMNativeCitizen::DamageUnit(float Amount)
{
    if (!IsAliveUnit()) return;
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
    const float Stride = ClipName == TEXT("Run") ? 210.f : 155.f;
    if (PlayingClip!=ClipName)
    {
        GetMesh()->PlayAnimation(ClipAsset,bLoop);
        PlayingClip=ClipName;
    }
    if (UAnimSingleNodeInstance* Instance=GetMesh()->GetSingleNodeInstance())
    {
        if(bLocomotion)
        {
            DistancePhase=FMath::Frac(DistancePhase+FMath::Max(0.f,SpeedAmount*DeltaSeconds)/Stride);
            Instance->SetPosition(DistancePhase*ClipAsset->GetPlayLength(),false);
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
    if (SimSpeed <= 0.f)
    {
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
        else Direction = Direction.GetSafeNormal2D();
    }
    if (!bManual && !Direction.IsNearlyZero())
    {
        if (FVector::Dist2D(LastPosition, GetActorLocation()) < .5f)
            StuckTime += DeltaSeconds;
        else StuckTime = FMath::Max(0.f, StuckTime - DeltaSeconds * 2.f);
        if (StuckTime > .25f)
        {
            Direction = Direction.RotateAngleAxis(65.f * AvoidDirection, FVector::UpVector);
            if (StuckTime > 2.f) { AvoidDirection *= -1.f; StuckTime = .2f; }
        }
    }
    LastPosition = GetActorLocation();
    const bool bSprint = bManual ? bManualSprint : (bHostile || IsSoldier()) && FVector::Dist2D(OrderGround, GetActorLocation()) > 900.f;
    GetCharacterMovement()->MaxWalkSpeed = (bSprint ? 320.f : 148.f) * FMath::Min(SimSpeed, 1.6f);
    GetCharacterMovement()->MaxFlySpeed=GetCharacterMovement()->MaxWalkSpeed;
    if (ActionLeft <= 0.f || bManual)
        GetCharacterMovement()->AddInputVector(Direction, true);
    const float MovementSpeed = GetVelocity().Size2D();
    // Hysteresis prevents walk/idle and walk/run popping around thresholds.
    bGaitActive = MovementSpeed > (bGaitActive ? 7.f : 20.f);
    bRunGait = bGaitActive && MovementSpeed > (bRunGait ? 177.f : 211.f);
    FName Desired = bGaitActive ? (bRunGait ? TEXT("Run") : TEXT("Walk")) : TEXT("Idle");
    if (ActionLeft > 0.f && ((ActionName == TEXT("Attack") || ActionName == TEXT("Bow")) || MovementSpeed < 12.f))
        Desired = ActionName;
    UpdateAnimation(Desired, MovementSpeed, DeltaSeconds);
}
