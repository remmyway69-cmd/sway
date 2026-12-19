#include "ThornmereNativeMode.h"
#include "TMNativeTerrain.h"
#include "TMNativeForest.h"
#include "TMNativeBuilding.h"
#include "TMNativeCitizen.h"
#include "TMNativeFauna.h"
#include "TMNativeHUD.h"
#include "TMNativeSettings.h"
#include "TMNativeMeadow.h"
#include "TMCharterRules.h"
#include "TMDaylight.h"
#include "TMFieldRules.h"
#include "TMNativeSound.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "Components/SceneComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Engine/World.h"
#include "Engine/EngineTypes.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInterface.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "InputCoreTypes.h"
#include "GameFramework/GameUserSettings.h"
#include "HAL/IConsoleManager.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"

namespace
{
    constexpr float MapLimit = 23200.f;
    constexpr float DayDuration = TMFirstWatch::DaySeconds;
    struct FBuildingRule { FName Kind; int32 Timber, Stone; float Radius, BuildSeconds; };
    const FBuildingRule Rules[] = {
        {TEXT("House"),8,0,550.f,12.f},
        {TEXT("Farm"),12,0,650.f,18.f},
        {TEXT("Wood"),10,0,550.f,14.f},
        {TEXT("Store"),12,4,650.f,20.f},
        {TEXT("Tower"),14,8,320.f,23.f},
        {TEXT("Hall"),30,20,850.f,35.f},
        {TEXT("Well"),6,2,220.f,10.f}
    };
    const FBuildingRule* FindRule(FName KindName)
    {
        for (const FBuildingRule& Rule : Rules) if (Rule.Kind == KindName) return &Rule;
        return nullptr;
    }
    FVector ToGround(AThornmereNativeMode* Game, FVector P)
    {
        P.X = FMath::Clamp(P.X, -MapLimit, MapLimit);
        P.Y = FMath::Clamp(P.Y, -MapLimit, MapLimit);
        P.Z = Game->Ground(P.X,P.Y);
        return P;
    }
}
AThornmereNativeCamera::AThornmereNativeCamera()
{
    PrimaryActorTick.bCanEverTick = false;
    SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("CameraPivot")));
    Boom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
    Boom->SetupAttachment(RootComponent);
    Boom->bDoCollisionTest = false;
    Boom->bEnableCameraLag = true;
    Boom->CameraLagSpeed = 11.f;
    Boom->bEnableCameraRotationLag = false; // SetCamera already interpolates rotation.
    Boom->bUseCameraLagSubstepping = true;
    Boom->CameraLagMaxTimeStep = 1.f / 60.f;
    Boom->CameraLagMaxDistance = 225.f;
    Boom->ProbeSize = 14.f;
    Boom->CameraRotationLagSpeed = 12.f;
    Boom->TargetArmLength = 3800.f;
    Boom->SetRelativeRotation(FRotator(-52,-38,0));
    Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("NativeCamera"));
    Camera->SetupAttachment(Boom, USpringArmComponent::SocketName);
    Camera->FieldOfView = 58.f;
    // Leave exposure adaptive for dusk while preserving detail in bright grass.
    Camera->PostProcessSettings.bOverride_AutoExposureBias = true;
    Camera->PostProcessSettings.AutoExposureBias = -.55f;
    Camera->PostProcessSettings.bOverride_MotionBlurAmount = true;
    Camera->PostProcessSettings.MotionBlurAmount = 0.f;
    Camera->PostProcessSettings.bOverride_BloomIntensity = true;
    Camera->PostProcessSettings.BloomIntensity = .13f;

    PlanMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("PlacementPreview"));
    PlanMesh->SetupAttachment(RootComponent);
    PlanMesh->SetAbsolute(true,true,true);
    PlanMesh->SetMobility(EComponentMobility::Movable);
    PlanMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    PlanMesh->SetGenerateOverlapEvents(false);
    PlanMesh->SetCanEverAffectNavigation(false);
    PlanMesh->SetCastShadow(false);
    PlanMesh->SetVisibility(false);
}

void AThornmereNativeCamera::RefreshLightingMethod()
{
    const bool bUseLumen = TMLumenRequested();
    FPostProcessSettings& Effects = Camera->PostProcessSettings;
    Effects.bOverride_DynamicGlobalIlluminationMethod = true;
    Effects.DynamicGlobalIlluminationMethod = bUseLumen ?
        EDynamicGlobalIlluminationMethod::Lumen : EDynamicGlobalIlluminationMethod::None;
    Effects.bOverride_ReflectionMethod = true;
    Effects.ReflectionMethod = bUseLumen ? EReflectionMethod::Lumen : EReflectionMethod::ScreenSpace;
}

void AThornmereNativeCamera::HidePlan()
{
    if (PlanMesh->IsVisible()) PlanMesh->SetVisibility(false);
}

void AThornmereNativeCamera::ShowPlan(FName Kind, const FVector& Point, int32 Turns, bool bAllowed)
{
    // The well is procedural. DrawConstruction supplies its parcel and reach.
    if (Kind == TEXT("Well")) { HidePlan(); return; }
    if (!bPlanMaterialsLoaded)
    {
        PlanYes = LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Native/Materials/M_PlanReady.M_PlanReady"),nullptr,LOAD_NoWarn);
        PlanNo = LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Native/Materials/M_PlanBlocked.M_PlanBlocked"),nullptr,LOAD_NoWarn);
        bPlanMaterialsLoaded = true;
    }
    const bool bChanged = ShownKind != Kind;
    if (bChanged)
    {
        const FString Asset = ATMNativeBuilding::ResolveAssetName(Kind);
        const FString Path = FString::Printf(TEXT("/Game/Native/Buildings/%s.%s"),*Asset,*Asset);
        PlanMesh->SetStaticMesh(LoadObject<UStaticMesh>(nullptr,*Path,nullptr,LOAD_NoWarn));
        ShownKind = Kind;
    }
    UMaterialInterface* PlanMaterial = bAllowed ? PlanYes.Get() : PlanNo.Get();
    if (!PlanMesh->GetStaticMesh() || !PlanMaterial)
    {
        HidePlan(); // The projected footprint is always available.
        return;
    }
    if (bChanged || bLastAllowed != bAllowed)
    {
        for (int32 SlotIndex=0; SlotIndex<PlanMesh->GetNumMaterials(); ++SlotIndex)
            PlanMesh->SetMaterial(SlotIndex,PlanMaterial);
        bLastAllowed = bAllowed;
    }
    PlanMesh->SetWorldLocationAndRotation(Point,FRotator(0,90.f*Turns,0));
    if (!PlanMesh->IsVisible()) PlanMesh->SetVisibility(true);
}
void AThornmereNativeCamera::SetCamera(float InYaw, float InPitch, float InDistance, bool bThirdPerson, float DeltaSeconds)
{
    Boom->bDoCollisionTest = bThirdPerson;
    // Exponential zoom/rotation feel the same when the render budget changes.
    const float Ease = 1.f - FMath::Exp(-10.f * DeltaSeconds);
    Boom->TargetArmLength = FMath::Lerp(Boom->TargetArmLength, InDistance, Ease);
    const FRotator Current = Boom->GetComponentRotation();
    const FRotator ShortArc = (FRotator(InPitch, InYaw, 0) - Current).GetNormalized();
    Boom->SetWorldRotation((Current + ShortArc * Ease).GetNormalized());
    Camera->SetFieldOfView(FMath::Lerp(Camera->FieldOfView,bThirdPerson ? 75.f : 58.f,Ease));
}
AThornmereNativeController::AThornmereNativeController()
{
    PrimaryActorTick.bCanEverTick = true;
    bShowMouseCursor = true;
    bEnableClickEvents = true;
}
void AThornmereNativeController::BeginPlay()
{
    Super::BeginPlay();
    FInputModeGameAndUI ModeInput;
    ModeInput.SetHideCursorDuringCapture(false);
    ModeInput.SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
    SetInputMode(ModeInput);
}
void AThornmereNativeController::ToggleThirdPerson()
{
    AThornmereNativeMode* Game = GetWorld()->GetAuthGameMode<AThornmereNativeMode>();
    if (!Game || !IsValid(Game->Lord) || !Game->Lord->IsAliveUnit()) return;
    bThirdPerson = !bThirdPerson;
    ObstructionHold = 0.f;
    Game->bBuildMode = false;
    Game->bPinnedSite = false;
    Game->InspectedPlot.Reset();
    Game->Lord->bManual = bThirdPerson;
    if (bThirdPerson)
    {
        Game->Lord->bHasOrder = false;
        Game->Lord->SetManualInput(FVector::ZeroVector, false);
    }
    if (!bThirdPerson) CameraPivot = Game->Lord->GetActorLocation();
}
// Test the *requested* view, never the retracted spring arm. The latter
// would oscillate in and out of cover. Keep yaw, movement and zoom intact.
float AThornmereNativeController::ClearLordPitch(const AThornmereNativeMode& Game, float DeltaSeconds)
{
    if (Game.bSparring) return LordPitch;
    const FVector Desired = CameraPivot - FRotator(LordPitch, CameraYaw, 0.).Vector() * LordDistance;
    ObstructionHold = FMath::Max(0.f, ObstructionHold - DeltaSeconds);
    for (const ATMNativeBuilding* Site : Game.GetBuildings())
    {
        if (!IsValid(Site) || Site->Progress < .16f) continue;
        if (FVector::DistSquared2D(Site->GetActorLocation(), CameraPivot) > FMath::Square(LordDistance + 900.f))
            continue;
        const bool bFarm = Site->Kind == TEXT("Farm");
        if (!bFarm && Site->Kind != TEXT("Tower")) continue;
        const FTransform Frame = Site->GetActorTransform();
        const FVector Start = Frame.InverseTransformPosition(CameraPivot);
        const FVector End = Frame.InverseTransformPosition(Desired);
        // Allow for roof overhangs, the scaffold and camera probe. The low
        // field rails are visual meshes outside the barn collision box.
        auto Crosses = [&](FVector Centre, FVector HalfSize) -> bool
        {
            const FBox Bounds(Centre-HalfSize, Centre+HalfSize);
            if (Bounds.IsInsideOrOn(Start))
            {
                // At the edge of a padded box, allow looking back at the
                // building with the camera on the open side of the lord.
                return FVector::DotProduct((Start-Centre).GetSafeNormal2D(), End-Start) < 0.;
            }
            return FMath::LineBoxIntersection(Bounds, Start, End, End-Start);
        };
        bool bBlocked = bFarm ? Crosses(FVector(0,0,310),FVector(500,370,350))
                              : Crosses(FVector(0,0,550),FVector(248,248,600));
        if (bFarm && !bBlocked)
        {
            for (const double Side : {-1., 1.})
            {
                bBlocked |= Crosses(FVector(Side*583.,0,50), FVector(23,218,110));
                for (const double X : {-228., 228.})
                    bBlocked |= Crosses(FVector(X,Side*517.,50), FVector(158,23,110));
            }
        }
        if (bBlocked) { ObstructionHold = .22f; break; }
    }
    return ObstructionHold > 0.f ? FMath::Min(LordPitch, -64.f) : LordPitch;
}

FVector AThornmereNativeController::CursorGround(bool& bValid) const
{
    bValid=false;
    const AThornmereNativeMode* Game=GetWorld()?GetWorld()->GetAuthGameMode<AThornmereNativeMode>():nullptr;
    FVector RayStart,RayDirection;
    if(!Game || !DeprojectMousePositionToWorld(RayStart,RayDirection) || RayDirection.Z>-.005f) return FVector::ZeroVector;
    // Cast against the exact terrain height field rather than unintentionally
    // picking rooftops, tree canopies, or the invisible building footprint.
    float PrevT=0.f;
    bool bPreviousAbove=false;
    for(float T=0.f; T<=64000.f; T+=220.f)
    {
        const FVector P=RayStart+RayDirection*T;
        if(FMath::Abs(P.X)>MapLimit || FMath::Abs(P.Y)>MapLimit)
        {bPreviousAbove=false;continue;}
        const bool bAbove=P.Z>=Game->Ground(P.X,P.Y);
        if(!bAbove && bPreviousAbove)
        {
            float A=PrevT,B=T;
            for(int32 I=0;I<10;++I)
            {
                const float M=(A+B)*.5f;
                const FVector Mid=RayStart+RayDirection*M;
                if(Mid.Z>=Game->Ground(Mid.X,Mid.Y))A=M;
                else B=M;
            }
            FVector Result=RayStart+RayDirection*((A+B)*.5f);
            Result.Z=Game->Ground(Result.X,Result.Y);
            bValid=true;
            return Result;
        }
        PrevT=T; bPreviousAbove=bAbove;
    }
    return FVector::ZeroVector;
}
void AThornmereNativeController::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    AThornmereNativeMode* Game = GetWorld() ? GetWorld()->GetAuthGameMode<AThornmereNativeMode>() : nullptr;
    AThornmereNativeCamera* ViewPawn = Cast<AThornmereNativeCamera>(GetPawn());
    if (!Game || !ViewPawn || !IsLocalController()) return;
    if (Game->IsWatchTest()) return;
    const float Dt = FMath::Min(.05f, DeltaSeconds);
    auto Down = [this](const FKey& Key) { return IsInputKeyDown(Key); };
    // Leave editor/OS chords to Unreal. Shift remains available for orders and sprint.
    const bool bGameKeys = !Down(EKeys::LeftControl) && !Down(EKeys::RightControl) &&
                           !Down(EKeys::LeftAlt) && !Down(EKeys::RightAlt) &&
                           !Down(EKeys::LeftCommand) && !Down(EKeys::RightCommand);
    auto Press = [this,bGameKeys](const FKey& Key) { return bGameKeys && WasInputKeyJustPressed(Key); };
    Game->bHasPreview=false;
    const int32 Preset = Press(EKeys::Seven) ? 1 : Press(EKeys::Eight) ? 2 : Press(EKeys::Nine) ? 3 : 0;
    const bool bLightingKey = Press(EKeys::I);
    if (Preset || bLightingKey)
    {
        if (Preset) TMApplyGraphicsPreset(Preset);
        else TMConfigureLighting(!TMLumenRequested(), true);
        ViewPawn->RefreshLightingMethod();
        Game->Status = TMLumenRequested() ? TEXT("Lumen lighting and reflections on  /  I to compare")
                                         : TEXT("Standard lighting  /  I for Lumen");
    }
    if (ProcessMenu(Game, bGameKeys))
    {
        if (bThirdPerson && IsValid(Game->Lord.Get()))
            Game->Lord->SetManualInput(FVector::ZeroVector, false);
        ViewPawn->HidePlan();
        return;
    }
    AThornmereNativeHUD* Interface = Cast<AThornmereNativeHUD>(GetHUD());
    if (Interface && Press(EKeys::Y))
    {
        Interface->bHideHUD = !Interface->bHideHUD;
        if (Interface->bHideHUD)
        {
            Game->bBuildMode = Game->bPinnedSite = false;
            ViewPawn->HidePlan();
        }
    }
    const bool bOverHUD = Interface && Interface->IsCursorOverHUD();
    const bool bLeftPressed = Press(EKeys::LeftMouseButton);
    const bool bRightPressed = Press(EKeys::RightMouseButton);
    const int32 LordButton = bThirdPerson && bLeftPressed && Interface ? Interface->LordActionAtCursor() : INDEX_NONE;
    const FKey KeyList[] = {EKeys::One,EKeys::Two,EKeys::Three,EKeys::Four,EKeys::Five,EKeys::Six,EKeys::Z};
    static_assert(UE_ARRAY_COUNT(KeyList) == UE_ARRAY_COUNT(Rules), "Each plan needs a key");
    const int32 PlanTotal = static_cast<int32>(UE_ARRAY_COUNT(KeyList));
    int32 PlanIndex = !bThirdPerson && bLeftPressed && Interface ? Interface->BuildSlotAtCursor() : INDEX_NONE;
    for (int32 Index=0; Index<PlanTotal; ++Index) if (Press(KeyList[Index])) PlanIndex=Index;
    if (!Game->bSparring && PlanIndex == PlanTotal-1 && !Game->bFieldClimate)
    {
        Game->Status = TEXT("Wells are available in new realms. This save uses classic farming.");
        PlanIndex = INDEX_NONE;
    }
    const bool bRequestPlan = !Game->bSparring && PlanIndex >= 0 && PlanIndex < PlanTotal;
    const bool bBuildKey = !Game->bSparring && (Press(EKeys::B) || LordButton == 2);
    if (Interface && (bRequestPlan || bBuildKey)) Interface->bHideHUD = false;
    if (bThirdPerson && (bBuildKey || bRequestPlan)) ToggleThirdPerson();
    else if (!Game->bSparring && (Press(EKeys::F) || LordButton == 3 ||
        (bLeftPressed && Interface && Interface->ModeSwitchAtCursor()))) ToggleThirdPerson();
    if (!IsValid(Game->Lord) || !Game->Lord->IsAliveUnit()) bThirdPerson=false;
    if (!bThirdPerson && (bRequestPlan || bBuildKey))
    {
        Game->InspectedPlot.Reset();
        if (bRequestPlan) Game->BuildKind = Rules[PlanIndex].Kind;
        Game->bBuildMode = bRequestPlan || !Game->bBuildMode;
        Game->bPinnedSite=false;
        Game->Status = Game->bBuildMode ? TEXT("Choose open ground, or press G for a suggested plot.") : TEXT("Plan cancelled.");
    }
    const float Wheel = GetInputAnalogKeyState(EKeys::MouseWheelAxis);
    CameraYaw += ((Down(EKeys::E) ? 1.f : 0.f) - (Down(EKeys::Q) ? 1.f : 0.f)) * 92.f * Dt;
    if (Down(EKeys::MiddleMouseButton) || (bThirdPerson && Down(EKeys::RightMouseButton)))
    {
        float DX=0.f,DY=0.f;
        GetInputMouseDelta(DX,DY);
        CameraYaw += DX * .22f;
        if (bThirdPerson) LordPitch=FMath::Clamp(LordPitch + DY * .17f,-54.f,10.f);
        else StrategyPitch=FMath::Clamp(StrategyPitch + DY * .16f,-79.f,-33.f);
    }
    CameraYaw = FRotator::NormalizeAxis(CameraYaw);
    const FVector Forward = FRotationMatrix(FRotator(0,CameraYaw,0)).GetUnitAxis(EAxis::X);
    const FVector Right = FRotationMatrix(FRotator(0,CameraYaw,0)).GetUnitAxis(EAxis::Y);
    const FVector Move = Forward * ((Down(EKeys::W)?1.f:0.f)-(Down(EKeys::S)?1.f:0.f)) +
                         Right * ((Down(EKeys::D)?1.f:0.f)-(Down(EKeys::A)?1.f:0.f));
    const bool bFast = Down(EKeys::LeftShift) || Down(EKeys::RightShift);
    if (Press(EKeys::H))
    {
        CameraPivot = IsValid(Game->Lord) ? Game->Lord->GetActorLocation() : FVector::ZeroVector;
        StrategyPitch=-52.f;
        LordPitch=-13.f;
        Game->bPinnedSite=false;
    }
    if (bThirdPerson)
    {
        Game->Lord->SetManualInput(Move,bFast);
        LordDistance=FMath::Clamp(LordDistance-Wheel*45.f,310.f,840.f);
        CameraPivot=Game->Lord->GetActorLocation()+FVector(0,0,32);
        ViewPawn->SetCamera(CameraYaw,ClearLordPitch(*Game,Dt),LordDistance,true,Dt);
        if ((bLeftPressed && !bOverHUD) || LordButton == 0 || Press(EKeys::X)) Game->PlayerAttack();
        if (!Game->bSparring && (LordButton == 1 || Press(EKeys::K))) Game->PlayerHarvest();
    }
    else
    {
        if (IsValid(Game->Lord)) Game->Lord->bManual=false;
        if (!Move.IsNearlyZero()) Game->bPinnedSite=false;
        CameraPivot += Move.GetClampedToMaxSize(1.f)*(bFast?2800.f:1350.f)*Dt*FMath::Clamp(CameraDistance/3800.f,.5f,2.f);
        CameraDistance=FMath::Clamp(CameraDistance*FMath::Pow(.87f,Wheel),1050.f,9400.f);
        if (Game->bBuildMode && Press(EKeys::R)) RotationQuarter=(RotationQuarter+1)%4;
        const bool bCancel = Game->bBuildMode && (Press(EKeys::Escape) || bRightPressed);
        if (bCancel)
        {
            Game->bBuildMode=Game->bPinnedSite=false;
            Game->Status=TEXT("Plan cancelled.");
        }
        if (Game->bBuildMode && Press(EKeys::G))
        {
            Game->bPinnedSite=Game->SuggestSite(CameraPivot,PinnedSite);
            if (Game->bPinnedSite)
            {
                CameraPivot=PinnedSite;
                CameraDistance=FMath::Max(CameraDistance,3300.f);
                Game->Status=TEXT("Suggested plot locked. Enter to build, WASD to adjust.");
            }
            else Game->Status=Game->BuildKind==TEXT("Well") ?
                TEXT("No well site. Check costs, the 8-well limit and groundwater (35+).") :
                TEXT("No affordable clear site nearby. Check supplies or move the camera.");
        }
        CameraPivot=ToGround(Game,CameraPivot);
        ViewPawn->SetCamera(CameraYaw,StrategyPitch,CameraDistance,false,Dt);
        bool bValidPoint=false;
        FVector Point=FVector::ZeroVector;
        const bool bLocked = Game->bBuildMode && Game->bPinnedSite;
        if (bLocked) { Point=PinnedSite; bValidPoint=true; }
        else if (!bOverHUD && (Game->bBuildMode || bRightPressed)) Point=CursorGround(bValidPoint);
        Game->PlacementHint.Reset();
        if (Game->bBuildMode && bValidPoint)
        {
            const FBuildingRule* Rule=FindRule(Game->BuildKind);
            if (Rule)
            {
                FString Why;
                const bool bOkay = Game->CanBuildAt(Game->BuildKind,Point,&Why);
                Game->PlacementHint=bOkay ? (bLocked ? TEXT("Enter to confirm  /  WASD to unlock") : TEXT("Click to place")) : Why;
                Game->bPreviewAllowed=bOkay;
                Game->bHasPreview=true;
                Game->PreviewPoint=Point;
                Game->PreviewRadius=Rule->Radius;
                Game->PreviewTurns=RotationQuarter;
                ViewPawn->ShowPlan(Game->BuildKind, Point, RotationQuarter, bOkay);
            }
        }
        if (Game->bBuildMode)
        {
            if ((bLeftPressed && !bOverHUD) || Press(EKeys::Enter))
            {
                if (!bValidPoint) Game->Status=TEXT("Move the cursor onto the valley or press G.");
                else if (Game->TryBuild(Point, RotationQuarter))
                {
                    Game->bBuildMode=bFast;
                    Game->bHasPreview=Game->bPinnedSite=false;
                }
            }
        }
        else if (!Game->bSparring && bLeftPressed && !bOverHUD)
        {
            FHitResult Hit;
            GetHitResultUnderCursorByChannel(UEngineTypes::ConvertToTraceType(ECC_Visibility),false,Hit);
            ATMNativeBuilding* Plot = Cast<ATMNativeBuilding>(Hit.GetActor());
            if (Game->bFieldClimate && IsValid(Plot) && (Plot->Kind == TEXT("Farm") || Plot->Kind == TEXT("Well")))
                Game->InspectedPlot = Plot;
            else
            {
                Game->InspectedPlot.Reset();
                Game->SelectCitizen(Cast<ATMNativeCitizen>(Hit.GetActor()),bFast);
            }
        }
        if (!Game->bSparring && bRightPressed && !bCancel && bValidPoint && !bOverHUD)
        {
            FHitResult Hit;
            GetHitResultUnderCursorByChannel(UEngineTypes::ConvertToTraceType(ECC_Visibility),false,Hit);
            ATMNativeBuilding* Work = Cast<ATMNativeBuilding>(Hit.GetActor());
            if (!Work || !Game->AssignSelectedWorkers(Work))
                Game->OrderSelected(Point,Cast<ATMNativeCitizen>(Hit.GetActor()));
        }
    }
    if (!Game->bHasPreview) ViewPawn->HidePlan();
    ViewPawn->SetActorLocation(CameraPivot);
    if (!Game->bSparring && Press(EKeys::M)) Game->MusterGuard(bFast);
    if (!Game->bSparring && Press(EKeys::T)) Game->ToggleEscort();
    if (Press(EKeys::SpaceBar))
    {
        if (Game->Speed > 0.f) { Game->ReturnSpeed = Game->Speed; Game->SetSimulationSpeed(0.f); }
        else Game->SetSimulationSpeed(Game->bFieldClimate ? Game->LastRunningSpeed :
            (Game->ReturnSpeed > 0.f ? Game->ReturnSpeed : 1.f));
    }
    if (Press(EKeys::Equals)) Game->SetSimulationSpeed(Game->Speed<1.f?1.f:FMath::Min(4.f,Game->Speed*2.f));
    if (Press(EKeys::Hyphen)) Game->SetSimulationSpeed(FMath::Max(.5f,Game->Speed*.5f));
}
AThornmereNativeMode::AThornmereNativeMode()
{
    PrimaryActorTick.bCanEverTick = true;
    DefaultPawnClass = AThornmereNativeCamera::StaticClass();
    PlayerControllerClass = AThornmereNativeController::StaticClass();
    HUDClass = AThornmereNativeHUD::StaticClass();
}
void AThornmereNativeMode::StartPlay()
{
    Super::StartPlay();
    if (GetNetMode()!=NM_Standalone)
        UE_LOG(LogTemp, Warning,TEXT("Thornmere native alpha currently supports local play only."));
    int32 ArgSeed=WorldSeed;
    if (FParse::Value(FCommandLine::Get(),TEXT("ThornmereSeed="),ArgSeed)) WorldSeed=ArgSeed;
    else WorldSeed=FMath::RandRange(1,INT32_MAX-2);
    Random.Initialize(WorldSeed);
    Terrain=GetWorld()->SpawnActor<ATMNativeTerrain>();
    if (Terrain) Terrain->Generate(WorldSeed);
    SpawnLighting();
    Forest=GetWorld()->SpawnActor<ATMNativeForest>();
    if (Forest) Forest->Generate(WorldSeed);
    Meadow = GetWorld()->SpawnActor<ATMNativeMeadow>();
    if (Meadow) Meadow->Generate(WorldSeed);
    SpawnInitialSettlement();
    if (APlayerController* PC = GetWorld()->GetFirstPlayerController())
    {
        if (!PC->GetPawn())
        {
            if (AThornmereNativeCamera* View = GetWorld()->SpawnActor<AThornmereNativeCamera>()) PC->Possess(View);
        }
    }
    TMConfigureLighting(TMLumenRequested(), false);
    if (APlayerController* Controller = GetWorld()->GetFirstPlayerController())
        if (AThornmereNativeCamera* View = Cast<AThornmereNativeCamera>(Controller->GetPawn()))
            View->RefreshLightingMethod();
    UpdateLighting();
#if WITH_DEV_AUTOMATION_TESTS
    if (GetWorld()->WorldType == EWorldType::Game && GetNetMode() == NM_Standalone &&
        (FParse::Param(FCommandLine::Get(), TEXT("ThornmereFirstWatchTest")) ||
         FParse::Param(FCommandLine::Get(), TEXT("ThornmereFieldsWatchTest"))))
    {
        BeginWatchTest();
        return;
    }
#endif
    if (FParse::Param(FCommandLine::Get(),TEXT("ThornmereSmoke")) && GetWorld()->WorldType == EWorldType::Game)
    {
        RunSmokeTest();
        return;
    }
    Status=FString::Printf(TEXT("Seed %d   /   Press 2, G, then Enter to start a farm."),WorldSeed);
    TMPlaySound(GetWorld(),TEXT("Ambience"));
    OpenRealmMenu(1);
}
void AThornmereNativeMode::StartSparring()
{
    if (Menu != 1 && !(bSparring && Menu == 0)) return;
    // Always enter from an unopened realm, never discard an active campaign.
    // J during a drill replaces just the two combatants.
    Strikes.Reset();
    Selected.Reset();
    for (ATMNativeCitizen* Unit : Citizens) if (IsValid(Unit)) Unit->Destroy();
    Citizens.Reset();
    bSparring = true;
    Speed = ReturnSpeed = 1.f;
    Menu = 0;
    SimTime = DecisionAccumulator = CombatSoundCooldown = 0.f;
    bBuildMode = bHasPreview = bPinnedSite = false;
    Clock = .60f;
    UpdateLighting();
    Lord = SpawnCitizen(TEXT("Lord"), FVector(-320.,2220.,0.), false, TEXT("Lord"));
    ATMNativeCitizen* Rival = SpawnCitizen(TEXT("Guard"), FVector(285.,2120.,0.), true, TEXT("Drill"));
    if (IsValid(Rival) && IsValid(Lord.Get()))
    {
        Rival->SetActorRotation(FRotator(0,170,0));
        Rival->NextAttack = 2.3f;
        Rival->SetOrder(Lord->GetActorLocation());
        Status = TEXT("Close the distance. Click or press X to strike.");
    }
    else
    {
        Status = TEXT("Could not prepare the duel. Press J to retry.");
    }
    Recount();
}

void AThornmereNativeMode::RefreshMeadow()
{
    if (!Meadow) return;
    Meadow->Generate(WorldSeed);
    for (const ATMNativeBuilding* Site : Buildings)
        if (IsValid(Site))
            if (const FBuildingRule* Rule = FindRule(Site->Kind))
                Meadow->ReserveBuildingFootprint(Site->GetActorLocation(),Rule->Radius);
}
float AThornmereNativeMode::Ground(float X,float Y) const { return Terrain ? Terrain->GroundZ(X,Y) : ATMNativeTerrain::HeightAt(X,Y,WorldSeed); }
void AThornmereNativeMode::SpawnLighting()
{
    AActor* Lighting = GetWorld()->SpawnActor<AActor>();
    if (!Lighting) return;
    USceneComponent* Anchor=NewObject<USceneComponent>(Lighting,TEXT("DaylightRoot"));
    Lighting->SetRootComponent(Anchor); Anchor->RegisterComponent();
    Sun=NewObject<UDirectionalLightComponent>(Lighting,TEXT("Sun"));
    Sun->SetupAttachment(Anchor); Sun->SetMobility(EComponentMobility::Movable);
    Sun->SetAtmosphereSunLight(true); Sun->SetAtmosphereSunLightIndex(0); Sun->SetIntensity(8.f); Sun->SetWorldRotation(FRotator(-43,-29,0)); Sun->RegisterComponent();
    // Ambient moonlight is shadowless. Only the sun renders shadow maps.
    Moon = NewObject<UDirectionalLightComponent>(Lighting, TEXT("Moon"));
    Moon->SetupAttachment(Anchor);
    Moon->SetMobility(EComponentMobility::Movable);
    Moon->SetCastShadows(false);
    Moon->SetAtmosphereSunLight(false);
    Moon->SetLightColor(FLinearColor(.51f, .69f, 1.f));
    Moon->SetWorldRotation(FRotator(-45.f, 131.f, 0.f));
    Moon->SetIntensity(0.f);
    Moon->RegisterComponent();
    LanternMesh = LoadObject<UStaticMesh>(nullptr, TEXT("/Game/Native/Lighting27/HearthLantern.HearthLantern"), nullptr, LOAD_NoWarn);
    if (LanternMesh && LanternMesh->GetMaterial(0))
        LanternDye = UMaterialInstanceDynamic::Create(LanternMesh->GetMaterial(0), this);
    USkyAtmosphereComponent* Atmosphere=NewObject<USkyAtmosphereComponent>(Lighting,TEXT("SkyAtmosphere"));
    Atmosphere->SetupAttachment(Anchor); Atmosphere->RegisterComponent();
    SkyFill=NewObject<USkyLightComponent>(Lighting,TEXT("SkyFill"));
    SkyFill->SetupAttachment(Anchor); SkyFill->SetMobility(EComponentMobility::Movable);
    SkyFill->SetIntensity(1.05f); SkyFill->RegisterComponent();
    HeightFog=NewObject<UExponentialHeightFogComponent>(Lighting,TEXT("ValleyMist"));
    HeightFog->SetupAttachment(Anchor); HeightFog->SetFogDensity(.009f); HeightFog->RegisterComponent();
}
void AThornmereNativeMode::UpdateLighting()
{
    float Warmth = 0.f;
    if (bFieldClimate)
    {
        // Reconstruct the transition at the saved clock, including a paused reload.
        const int32 Yesterday = FMath::Max(1, Day - 1);
        const auto Before = TMFields::Sky(WorldSeed, Yesterday);
        const auto Now = TMFields::Sky(WorldSeed, Day);
        const float T = TMDaylight::Ramp(0.f, .04f, Clock);
        const auto Blend = [Before, Now, T](TMFields::ESky Type)
        {
            return FMath::Lerp(Before == Type ? 1.f : 0.f, Now == Type ? 1.f : 0.f, T);
        };
        RainBlend = Blend(TMFields::ESky::Rain);
        MistBlend = .55f * Blend(TMFields::ESky::Mist) + .18f * Blend(TMFields::ESky::Frost);
        constexpr float Tone[] = {0.f, .04f, .09f, -.08f};
        Warmth = FMath::Lerp(Tone[TMFields::Phase(Yesterday)], Tone[TMFields::Phase(Day)], T)
            + .05f * Blend(TMFields::ESky::Dry) - .06f * Blend(TMFields::ESky::Frost);
    }
    const TMDaylight::FPalette Light = TMDaylight::At(Clock, RainBlend);
    if (Sun)
    {
        const float Elevation = 61.f*FMath::Sin((Clock-.25f)*2.f*PI) + 7.7f;
        Sun->SetWorldRotation(FRotator(-Elevation, Clock*360.f-120.f, 0));
        Sun->SetIntensity(Light.Sun);
        Sun->SetLightColor(FLinearColor(1.f+FMath::Min(0.f,Warmth), .965f-.30f*Light.Gold, .90f-.56f*Light.Gold-Warmth));
    }
    if (Moon) Moon->SetIntensity(Light.Moon);
    if (SkyFill) SkyFill->SetIntensity(Light.Sky);
    if (HeightFog)
    {
        HeightFog->SetFogDensity(.009f+.019f*RainBlend+.036f*MistBlend+.003f*Light.Gold);
        HeightFog->SetFogInscatteringColor(FLinearColor(.085f+.28f*Light.Day+.25f*Light.Gold,
            .13f+.34f*Light.Day+.08f*Light.Gold, .22f+.37f*Light.Day-.08f*Light.Gold));
    }
    UpdateLanterns(Light.Lamps);
}
ATMNativeBuilding* AThornmereNativeMode::SpawnBuilding(FName KindName, FVector Position,int32 QuarterTurn,float Progress)
{
    Position=ToGround(this,Position);
    FActorSpawnParameters Params; Params.SpawnCollisionHandlingOverride=ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
    ATMNativeBuilding* Building=GetWorld()->SpawnActor<ATMNativeBuilding>(ATMNativeBuilding::StaticClass(),Position,FRotator(0,90.f*QuarterTurn,0),Params);
    if (Building)
    {
        Building->Initialize(KindName,1,Progress);
        Buildings.Add(Building);
        if (Meadow)
            if (const FBuildingRule* Rule = FindRule(KindName))
                Meadow->ReserveBuildingFootprint(Position,Rule->Radius);
        Progresses.Add(Building,Progress);
        BuildingHealth.Add(Building,KindName==TEXT("Hall")?475.f:175.f);
    }
    return Building;
}
ATMNativeCitizen* AThornmereNativeMode::SpawnCitizen(FName KindName,FVector Position,bool bEnemy,FName JobName)
{
    Position=ToGround(this,Position)+FVector(0,0,112);
    FActorSpawnParameters Params; Params.SpawnCollisionHandlingOverride=ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;
    ATMNativeCitizen* Citizen=GetWorld()->SpawnActor<ATMNativeCitizen>(ATMNativeCitizen::StaticClass(),Position,FRotator::ZeroRotator,Params);
    if (Citizen)
    {
        Citizen->Initialize(KindName,bEnemy,JobName,Random.RandRange(1,1000000));
        Citizen->JobHome=ToGround(this,FVector(0,0,0));
        Citizens.Add(Citizen);
    }
    return Citizen;
}
void AThornmereNativeMode::SpawnInitialSettlement()
{
    SpawnBuilding(TEXT("Hall"),FVector(0,-750,0),0,1);
    SpawnBuilding(TEXT("House"),FVector(-1500,-300,0),0,1);
    SpawnBuilding(TEXT("House"),FVector(1500,-300,0),1,1);
    SpawnBuilding(TEXT("Wood"),FVector(-1150,1400,0),0,1);
    Lord=SpawnCitizen(TEXT("Lord"),FVector(0,500,0),false,TEXT("Lord"));
    for(int32 I=0;I<8;++I)
    {
        ATMNativeCitizen* Villager=SpawnCitizen(TEXT("Villager"),FVector(-600+I*175,750+(I%2)*130,0),false,I<3?TEXT("Wood"):TEXT("House"));
        if(Villager) AssignJob(Villager);
    }
    const FName SpeciesTypes[]={TEXT("Deer"),TEXT("Boar"),TEXT("Wolf"),TEXT("Hare"),TEXT("Cow"),TEXT("Sheep"),TEXT("Pig"),TEXT("Goat"),TEXT("Horse")};
    // Small active fauna population, spread around the starting clearing.
    // The fauna actor manages its own motion LOD and deterministic routines.
    for(int32 I=0;I<UE_ARRAY_COUNT(SpeciesTypes);++I)
    {
        const float Angle=(float(I)/UE_ARRAY_COUNT(SpeciesTypes))*2.f*PI;
        FVector Point=ToGround(this,FVector(FMath::Cos(Angle)*5400,FMath::Sin(Angle)*5400,0));
        if(ATMNativeTerrain::IsWater(Point.X,Point.Y,WorldSeed)) continue;
        ATMNativeFauna* Animal=GetWorld()->SpawnActor<ATMNativeFauna>();
        if(Animal){Animal->Initialize(SpeciesTypes[I],WorldSeed,Point);Animals.Add(Animal);}
    }
    Recount();
}
int32 AThornmereNativeMode::CountBuilding(FName KindName,bool bComplete) const
{
    int32 Count=0;
    for(const ATMNativeBuilding* Building:Buildings)
        if(IsValid(Building)&&Building->Kind==KindName&&(!bComplete||Building->Progress>=.999f)) ++Count;
    return Count;
}
int32 AThornmereNativeMode::Housing() const { return 4*CountBuilding(TEXT("House"))+4*CountBuilding(TEXT("Hall")); }
bool AThornmereNativeMode::CanBuildAt(FName KindName,FVector Position,FString* Why) const
{
    auto Fail=[Why](const TCHAR* Message){if(Why)*Why=Message;return false;};
    if(bDefeated)return Fail(TEXT("The fief has fallen."));
    if(Position.ContainsNaN()) return Fail(TEXT("Choose a point on the ground."));
    // A paused settlement accepts plans. Work resumes with the simulation.
    const FBuildingRule* Rule=FindRule(KindName);
    if(!Rule)return Fail(TEXT("Choose a structure."));
    if (KindName==TEXT("Well") && !bFieldClimate) return Fail(TEXT("Wells require a new realm."));
    if(Timber<Rule->Timber||Stone<Rule->Stone)return Fail(TEXT("Insufficient building materials."));
    if(FMath::Abs(Position.X)>MapLimit-Rule->Radius||FMath::Abs(Position.Y)>MapLimit-Rule->Radius)return Fail(TEXT("Outside the shire."));
    if(Forest&&Forest->HasLivingTreeNear(Position,Rule->Radius))return Fail(TEXT("Clear nearby trees first."));
    if(KindName==TEXT("Hall")&&CountBuilding(TEXT("Hall"),false)>=4)return Fail(TEXT("Four town centres maximum."));
    const float CenterHeight=Ground(Position.X,Position.Y);
    for(int32 I=0;I<8;++I)
    {
        FVector Sample=Position+FVector(FMath::Cos(I*PI*.25f),FMath::Sin(I*PI*.25f),0)*Rule->Radius*.90f;
        if(ATMNativeTerrain::IsWater(Sample.X,Sample.Y,WorldSeed)||ATMNativeTerrain::IsWater(Position.X,Position.Y,WorldSeed))
            return Fail(TEXT("Flooded ground."));
        if(FMath::Abs(Ground(Sample.X,Sample.Y)-CenterHeight)>60.f)return Fail(TEXT("Site is too steep."));
    }
    for(const ATMNativeBuilding* Building:Buildings)
    {
        if(!IsValid(Building))continue;
        const FBuildingRule* Other=FindRule(Building->Kind);
        if(FVector::Dist2D(Position,Building->GetActorLocation())<Rule->Radius+(Other?Other->Radius:500.f))
            return Fail(TEXT("Leave room around existing buildings."));
    }
    if (KindName==TEXT("Well"))
    {
        if (CountBuilding(KindName,false) >= TMFields::WellLimit) return Fail(TEXT("Eight wells maximum, including plans."));
        if (!ATMNativeTerrain::Survey(Position.X,Position.Y,WorldSeed).Supply())
            return Fail(TEXT("Groundwater below 35. Move toward the river."));
    }
    // Construction sites remain nonblocking until their workers have cleared.
    return true;
}
bool AThornmereNativeMode::SuggestSite(FVector Around,FVector& OutSite) const
{
    // Prefer a useful reach on the existing bounded G search. Keep a legal fallback.
    const ATMNativeBuilding* Anchor = nullptr;
    double Nearest = 2800.;
    if (BuildKind == TEXT("Well"))
    {
        if (!bFieldClimate || CountBuilding(BuildKind,false) >= TMFields::WellLimit) return false;
        for (const ATMNativeBuilding* Site : Buildings)
        {
            if (!IsValid(Site) || Site->Kind != TEXT("Farm")) continue;
            const double D = FVector::Dist2D(Around,Site->GetActorLocation());
            if (D < Nearest) { Anchor = Site; Nearest = D; }
        }
    }
    bool bFallback = false;
    auto TryPoint = [this,&OutSite,Anchor,&bFallback](FVector Candidate)
    {
        const bool bInReach = !Anchor || FVector::Dist2D(Candidate,Anchor->GetActorLocation()) <= TMFields::ReachCm;
        if ((!bInReach && bFallback) || !CanBuildAt(BuildKind,Candidate)) return false;
        bFallback = true;
        Candidate.Z = Ground(Candidate.X,Candidate.Y);
        OutSite=Candidate;
        return bInReach;
    };
    if (Around.SizeSquared2D()<4000000. && TryPoint(FVector(600,1200,0))) return true;
    if (TryPoint(Around)) return true;
    // Bound the search to one player request. Never charge or reserve on preview.
    for (int32 Ring=1;Ring<=10;++Ring)
        for (int32 I=0;I<12;++I)
        {
            const float Angle=(I+Ring*.35f)*PI/6.f;
            if (TryPoint(Around+FVector(FMath::Cos(Angle),FMath::Sin(Angle),0)*Ring*340.f)) return true;
        }
    return bFallback;
}
bool AThornmereNativeMode::TryBuild(FVector Position,int32 QuarterTurn)
{
    FString Failure;
    if(!CanBuildAt(BuildKind,Position,&Failure)){Status=Failure;return false;}
    const FBuildingRule* Rule=FindRule(BuildKind);
    if(!Rule)return false;
    ATMNativeBuilding* Building=SpawnBuilding(BuildKind,Position,QuarterTurn,0.02f);
    if(!Building){Status=TEXT("Could not create construction site.");return false;}
    if(Forest)Forest->ReserveBuildingFootprint(Position,Rule->Radius);
    Timber-=Rule->Timber; Stone-=Rule->Stone;
    for(ATMNativeCitizen* Resident:Citizens)
    {
        if(!IsValid(Resident)||!Resident->IsAliveUnit()||Resident->bHostile||Resident->bManual)continue;
        if(FVector::Dist2D(Resident->GetActorLocation(),Position)<Rule->Radius+80.f)
        {
            Resident->SetOrder(Approach(Building,Resident->GetUniqueID()));
            Resident->JobTimer=Rule->BuildSeconds+3.f;
        }
    }
    TMPlaySound(GetWorld(),TEXT("Build"));
    Status=Speed<=0.f ? TEXT("Foundation laid. Press Space to start work.") :
        FString::Printf(TEXT("%s foundation laid   /   %d seconds at normal speed"),*BuildKind.ToString(),FMath::RoundToInt(Rule->BuildSeconds));
    return true;
}
void AThornmereNativeMode::StepConstruction(float SimDelta)
{
    for(ATMNativeBuilding* Building:Buildings)
    {
        if(!IsValid(Building))continue;
        float& Progress=Progresses.FindOrAdd(Building);
        if(Progress>=1.f)continue;
        const FBuildingRule* Rule=FindRule(Building->Kind);
        const float Old=Progress;
        const float NextProgress=FMath::Min(1.f,Progress+SimDelta/(Rule?Rule->BuildSeconds:15.f));
        if (NextProgress >= .999f)
        {
            bool bOccupied=false;
            for (ATMNativeCitizen* Resident : Citizens)
            {
                if (!IsValid(Resident) || !Resident->IsAliveUnit() || !Building->ContainsPawn(Resident->GetActorLocation())) continue;
                bOccupied=true;
                if (Resident->bManual || Resident->bHostile) continue;
                if (!Building->bWaitingForClearance || !Resident->bHasOrder || Building->ContainsPawn(Resident->OrderGround))
                {
                    Resident->SetOrder(ToGround(this,Building->NearestExit(Resident->GetActorLocation())));
                    Resident->JobTimer=2.f;
                }
            }
            if (bOccupied && !Building->bWaitingForClearance)
                Status=TEXT("Clear the marked worksite so the builders can finish.");
            Building->bWaitingForClearance=bOccupied;
            Progress=bOccupied ? .998f : 1.f;
        }
        else Progress=NextProgress;
        if (Progress!=Old) Building->SetProgress(Progress);
        if (Old<1.f && Progress>=1.f)
        {
            Status=FString::Printf(TEXT("%s completed."),*Building->Kind.ToString());
            TMPlaySound(GetWorld(),TEXT("Complete"));
        }
    }
}
FVector AThornmereNativeMode::Approach(ATMNativeBuilding* Building,int32 Salt) const
{
    if(!IsValid(Building))return FVector::ZeroVector;
    const FBuildingRule* Rule=FindRule(Building->Kind);
    const float Distance=(Rule?Rule->Radius:500.f)+95.f;
    const float Angle=(Salt%8)*PI*.25f;
    FVector Point=Building->GetActorLocation()+FVector(FMath::Cos(Angle)*Distance,FMath::Sin(Angle)*Distance,0);
    Point.Z=Ground(Point.X,Point.Y);
    return Point;
}
void AThornmereNativeMode::AssignJob(ATMNativeCitizen* Citizen)
{
    if(!IsValid(Citizen)||Citizen->IsSoldier()||Citizen==Lord||Citizen->bHostile)return;
    // Prefer existing productive facilities; construction sites become a
    // temporary carpenter task. Workers always approach outside the walls.
    ATMNativeBuilding* Worksite=nullptr;
    for(ATMNativeBuilding* Building:Buildings)if(IsValid(Building)&&Building->Progress<1.f){Worksite=Building;break;}
    if(!Worksite)
    {
        TArray<ATMNativeBuilding*> Options;
        for(ATMNativeBuilding* Building:Buildings)
            if(IsValid(Building)&&Building->Progress>=.999f&&(Building->Kind==TEXT("Farm")||Building->Kind==TEXT("Wood")||Building->Kind==TEXT("Store")||Building->Kind==TEXT("House")))
                Options.Add(Building);
        if(Options.Num()) Worksite=Options[Random.RandRange(0,Options.Num()-1)];
    }
    if(Worksite)
    {
        Citizen->Job=Worksite->Progress<1.f?FName(TEXT("Builder")):Worksite->Kind;
        Citizen->JobHome=Approach(Worksite,Citizen->GetUniqueID());
        Citizen->SetOrder(Citizen->JobHome);
    }
}
void AThornmereNativeMode::SelectCitizen(ATMNativeCitizen* Citizen,bool bAdd)
{
    if(!bAdd){for(ATMNativeCitizen* Old:Selected)if(IsValid(Old))Old->SetSelected(false);Selected.Reset();}
    if(IsValid(Citizen)&&!Citizen->bHostile&&Citizen->IsAliveUnit())
    {
        if(bAdd&&Selected.Contains(Citizen)){Selected.Remove(Citizen);Citizen->SetSelected(false);}
        else {Selected.AddUnique(Citizen);Citizen->SetSelected(true);}
        Status=FString::Printf(TEXT("Selected %s • %s"),*Citizen->UnitType.ToString(),*Citizen->Job.ToString());
    }
    SelectedCount=Selected.Num();
}
void AThornmereNativeMode::OrderSelected(FVector Position,ATMNativeCitizen* TargetEnemy)
{
    if(!Selected.Num()){Status=TEXT("Select a resident before giving an order.");return;}
    TMPlaySound(GetWorld(),TEXT("Order"));
    for(int32 I=0;I<Selected.Num();++I)
    {
        ATMNativeCitizen* Unit=Selected[I];
        if(!IsValid(Unit)||!Unit->IsAliveUnit())continue;
        Unit->bEscort=false;
        Unit->AssignedSite.Reset();
        Unit->JobTimer=12.f;
        FVector Destination=IsValid(TargetEnemy)&&TargetEnemy->bHostile?TargetEnemy->GetActorLocation():Position;
        const float Angle=I*2.399963f;
        const float Radius=I==0?0.f:85.f*FMath::Sqrt(float(I));
        Destination+=FVector(FMath::Cos(Angle)*Radius,FMath::Sin(Angle)*Radius,0);
        for (const ATMNativeBuilding* Site : Buildings)
            if (IsValid(Site) && Site->ContainsPawn(Destination)) Destination=Site->NearestExit(Destination);
        Unit->SetOrder(ToGround(this,Destination));
    }
    Status=TEXT("Marching to ordered position.");
}
void AThornmereNativeMode::ToggleEscort()
{
    if(!IsValid(Lord))return;
    bool bNew=true;
    for(const ATMNativeCitizen* Unit:Citizens)if(IsValid(Unit)&&!Unit->bHostile&&Unit->IsSoldier()&&Unit->bEscort){bNew=false;break;}
    for(ATMNativeCitizen* Unit:Citizens)if(IsValid(Unit)&&!Unit->bHostile&&Unit->IsSoldier()&&Unit->IsAliveUnit())Unit->bEscort=bNew;
    Status=bNew?TEXT("The company follows and protects the lord."):TEXT("The company holds its current ground.");
}
void AThornmereNativeMode::MusterGuard(bool bArcher)
{
    Recount();
    if(bDefeated||ArmyCount>=FMath::Min(80,CountBuilding(TEXT("Hall"))*20)||Population-ArmyCount<3||Food<5||Gold<8)
    {
        Status=TEXT("Muster needs 5 food, 8 crowns, spare residents and town capacity.");return;
    }
    ATMNativeCitizen* Recruit=nullptr;
    for(ATMNativeCitizen* Unit:Citizens)if(IsValid(Unit)&&Unit->IsAliveUnit()&&!Unit->bHostile&&!Unit->IsSoldier()&&Unit!=Lord){Recruit=Unit;break;}
    if(!Recruit){Status=TEXT("No available villager.");return;}
    FVector Position=Recruit->GetActorLocation();Position.Z=0;
    ATMNativeCitizen* Soldier=SpawnCitizen(bArcher?TEXT("Archer"):TEXT("Guard"),Position,false,TEXT("Defence"));
    if(!Soldier)return;
    TMPlaySound(GetWorld(),TEXT("Muster"));
    Food-=5;Gold-=8;
    Selected.Remove(Recruit);Citizens.Remove(Recruit);Recruit->Destroy();
    Recount();
    Status=bArcher?TEXT("Archer mustered."):TEXT("Guard mustered.");
}
void AThornmereNativeMode::PlayerAttack()
{
    if(!IsValid(Lord)||!Lord->IsAliveUnit()||bDefeated||Speed<=0.f||Lord->NextAttack>SimTime)return;
    Lord->NextAttack=SimTime+.85f;

    ATMNativeCitizen* Victim=nullptr;float Nearest=220.f;
    for(ATMNativeCitizen* Unit:Citizens)
    {
        if(!IsValid(Unit)||!Unit->bHostile||!Unit->IsAliveUnit())continue;
        const float Distance=FVector::Dist2D(Unit->GetActorLocation(),Lord->GetActorLocation());
        if(Distance<Nearest){Nearest=Distance;Victim=Unit;}
    }
    if (Victim) QueueStrike(Lord,Victim,32.f,false,.8f);
    else {Lord->BeginAction(TEXT("Attack"),.8f); Status=TEXT("No raider within sword reach.");}
}
void AThornmereNativeMode::PlayerHarvest()
{
    if(!IsValid(Lord)||!Lord->IsAliveUnit()||Speed<=0.f||HarvestCooldown>SimTime||Lord->NextAttack>SimTime)return;
    Lord->NextAttack=SimTime+1.35f;
    // A small native gathering interaction. Wild hunting/imported fauna
    // inventory will be connected in a later simulation migration.
    if(ATMNativeTerrain::IsWater(Lord->GetActorLocation().X,Lord->GetActorLocation().Y,WorldSeed))
    {Status=TEXT("Cast for fish from dry ground.");return;}
    TMPlaySound(GetWorld(),TEXT("Gather"));
    HarvestCooldown=SimTime+4.f;Lord->BeginAction(TEXT("Harvest"),1.35f);
    const int32 WoodYield = Forest ? Forest->HarvestNearestTree(Lord->GetActorLocation(), 250.f, Day) : 0;
    if (WoodYield > 0) { Timber += WoodYield; Status=FString::Printf(TEXT("Harvested %d timber."), WoodYield); }
    else { Food+=2; Status=TEXT("Gathered two provisions."); }
}
void AThornmereNativeMode::SetSimulationSpeed(float Value)
{
    Speed=FMath::Clamp(Value,0.f,4.f);
    if (Speed > 0.f) LastRunningSpeed = Speed;
    Status=Speed<=0.f?TEXT("Paused"):FString::Printf(TEXT("Simulation x%.1f"),Speed);
}
void AThornmereNativeMode::Recount()
{
    Population=ArmyCount=RaidersAlive=0;
    for(ATMNativeCitizen* Citizen:Citizens)if(IsValid(Citizen)&&Citizen->IsAliveUnit())
    {
        if(Citizen->bHostile)++RaidersAlive;
        else if(Citizen!=Lord){++Population;if(Citizen->IsSoldier())++ArmyCount;}
    }
    SelectedCount=Selected.Num();
}
void AThornmereNativeMode::DailyEconomy()
{
    Recount();
    const int32 Productive=FMath::Max(0,Population-ArmyCount);
    const int32 Farms=FMath::Min(CountBuilding(TEXT("Farm")),Productive/2);
    const int32 WoodSites=FMath::Min(CountBuilding(TEXT("Wood")),Productive/2);
    const int32 Phase=bFieldClimate ? TMFields::Phase(Day) : ((Day-1)/10)%4;
    const TCHAR* Seasons[]={TEXT("Spring"),TEXT("Summer"),TEXT("Autumn"),TEXT("Winter")};
    Season=bFieldClimate ? TMFields::Season(Day) : Seasons[Phase];
    // Consume exactly V27's one stream draw so climate never shifts the raid roll.
    const int32 WeatherRoll=Random.RandRange(0,9);
    Weather=bFieldClimate ? TMFields::Name(TMFields::Sky(WorldSeed,Day)) :
        WeatherRoll<2?TEXT("Rain"):WeatherRoll==2?TEXT("Mist"):TEXT("Clear");
    Timber+=6*WoodSites;
    ApplyWorkBonus();
    Food+=(bFieldClimate ? HarvestFields(Farms) : Farms*(Phase==3?3:Weather==TEXT("Rain")?10:8))+2;
    Food=FMath::Max(0,Food-FMath::Max(2,(Population+3)/4));
    Gold+=FMath::Max(1,Population/5);
    if(Forest) Forest->AdvanceDay(Day);
    Stone+=FMath::Max(1,Productive/4);
    if(Phase==3)Timber=FMath::Max(0,Timber-2);
    if(Food<=0)Approval=FMath::Max(10.f,Approval-5.f);
    else Approval=FMath::Min(100.f,Approval+1.f);
    const int32 Cap=80+CountBuilding(TEXT("Store"))*75;
    Timber=FMath::Min(Timber,Cap); Food=FMath::Min(Food,Cap); Stone=FMath::Min(Stone,Cap);
    if(Day>=NextArrival&&Population<Housing()&&Food>=8&&Approval>=55.f)
    {
        const FVector Welcome(0,1400+Population*15,0);
        if(ATMNativeCitizen* NewCitizen=SpawnCitizen(TEXT("Villager"),Welcome,false,TEXT("House"))){AssignJob(NewCitizen);Food-=3;Status=TEXT("A settler has arrived.");}
        NextArrival=Day+2.f;
    }
    if (TMCharter::RaidDue(Day) && RaidersAlive==0 && !bRaidActive) SpawnRaid();
    else TMPlaySound(GetWorld(),TEXT("Day"));
    for (ATMNativeBuilding* Site : Buildings) if (IsValid(Site)) Site->UpdateCrops();
    Recount();
}
void AThornmereNativeMode::SpawnRaid()
{
    ++RaidNumber;
    bRaidActive=true;
    TMPlaySound(GetWorld(),TEXT("Raid"));
    const float Bearing=Random.FRandRange(0.f,2.f*PI);
    const int32 Count=FMath::Min(32,2+RaidNumber*2);
    for(int32 I=0;I<Count;++I)
    {
        const float Angle=Bearing+(I%3-1)*.13f;
        FVector Location=ToGround(this,FVector(FMath::Cos(Angle)*7800,FMath::Sin(Angle)*7800,0));
        if(ATMNativeTerrain::IsWater(Location.X,Location.Y,WorldSeed))Location=ToGround(this,-Location);
        ATMNativeCitizen* Raider=SpawnCitizen(I%4==0?TEXT("Archer"):TEXT("Guard"),Location+FVector(I*95,0,0),true,TEXT("Raid"));
        if(Raider)Raider->SetOrder(ToGround(this,FVector(0,-50,0)));
    }
    Recount();
    if (RaidersAlive == 0)
    {
        // No wave was created. Never grant a defence for a failed spawn.
        bRaidActive = false;
        --RaidNumber;
        Status = TEXT("No raiders reached the valley. Watch for the next raid.");
        return;
    }
    if (RaidsDefended == 0) WatchReport = {};
    Status=FString::Printf(TEXT("Raid %d • enemy companies approach from the frontier."),RaidNumber);
}
void AThornmereNativeMode::StepDecisions(float StepTime)
{
    // A bounded native agent loop. Decision work is separate from movement
    // and pose evaluation, so raising animation quality does not change rules.
    for(ATMNativeCitizen* Unit:Citizens)
    {
        if(!IsValid(Unit)||!Unit->IsAliveUnit())continue;
        Unit->JobTimer=FMath::Max(0.f,Unit->JobTimer-StepTime);
        if(Unit==Lord)continue;
        if(Unit->bHostile||Unit->IsSoldier())
        {
            ATMNativeCitizen* Foe=nullptr;float Best=Unit->bHostile?1600.f:1300.f;
            const FVector P=Unit->GetActorLocation();
            for(ATMNativeCitizen* Other:Citizens)
            {
                if(!IsValid(Other)||Other==Unit||!Other->IsAliveUnit()||Unit->bHostile==Other->bHostile)continue;
                const float Range=FVector::Dist2D(P,Other->GetActorLocation());
                if(Range<Best){Best=Range;Foe=Other;}
            }
            const bool bRanged=Unit->UnitType==TEXT("Archer");
            if(Foe)
            {
                if(Best<(bRanged?730.f:195.f))
                {
                    Unit->bHasOrder=false;
                    if(Unit->NextAttack<=SimTime)
                    {
                        Unit->NextAttack=SimTime+(bRanged?1.35f:.95f);QueueStrike(Unit,Foe,(bRanged?14.f:18.f)*(1.f+FMath::Min(.3f,Unit->Merit*.012f)),bRanged,bRanged?1.25f:.85f);
                    }
                }
                else if(Unit->NextAttack<=SimTime)
                    Unit->SetOrder(ToGround(this,Foe->GetActorLocation()));
            }
            else if(bSparring && Unit->bHostile)
            {
                if (IsValid(Lord.Get()) && Lord->IsAliveUnit()) Unit->SetOrder(Lord->GetActorLocation());
                else Unit->bHasOrder = false;
            }
            else if(Unit->bHostile)
            {
                if(!Buildings.Num())continue;
                ATMNativeBuilding* Target=nullptr;float Nearest=1e10f;
                for(ATMNativeBuilding* Building:Buildings)if(IsValid(Building))
                {
                    const float D=FVector::Dist2D(P,Building->GetActorLocation());
                    if(D<Nearest){Nearest=D;Target=Building;}
                }
                if(Target)
                {
                    const FBuildingRule* Rule=FindRule(Target->Kind);
                    const float Range=(Rule?Rule->Radius:500.f)+200.f;
                    if(Nearest<Range&&Unit->NextAttack<=SimTime)
                    {
                        Unit->bHasOrder=false;Unit->NextAttack=SimTime+1.1f;
                        Unit->BeginAction(TEXT("Attack"),.8f);
                        float& Integrity=BuildingHealth.FindOrAdd(Target);Integrity-=10.f;
                        if(Target->Kind==TEXT("Hall"))HallIntegrity=FMath::Clamp(Integrity/4.75f,0.f,100.f);
                        if(Integrity<=0.f)
                        {
                            if (WatchPhase() == TMFirstWatch::EPhase::Battle) ++WatchReport.LostBuildings;
                            const bool bHall=Target->Kind==TEXT("Hall");
                            Progresses.Remove(Target);BuildingHealth.Remove(Target);Buildings.Remove(Target);Target->Destroy();
                            Status=TEXT("A building has fallen to the raiders.");
                            if(bHall&&CountBuilding(TEXT("Hall"),false)==0){bDefeated=true;Status=TEXT("Your last town centre has fallen.");
                                TMPlaySound(GetWorld(),TEXT("Loss"));OpenRealmMenu(4);return;}
                        }
                    }
                    else if(Nearest>=Range&&(!Unit->bHasOrder || Unit->IsAtOrder()))Unit->SetOrder(Approach(Target,Unit->GetUniqueID()));
                }
            }
            else if(Unit->bEscort&&IsValid(Lord))
            {
                const float Angle=(Unit->GetUniqueID()%12)*PI/6.f;
                FVector Position=Lord->GetActorLocation()+FVector(FMath::Cos(Angle)*350,FMath::Sin(Angle)*350,0);
                if(FVector::Dist2D(P,Position)>130.f)Unit->SetOrder(ToGround(this,Position));
            }
        }
        else if(Unit->JobTimer<=0.f&&Unit->IsAtOrder())
        {
            if (Unit->AssignedSite.IsValid())
            {
                if (FVector::Dist2D(Unit->GetActorLocation(),Unit->JobHome)>100.)
                    Unit->SetOrder(Unit->JobHome);
                else Unit->BeginAction(Unit->Job==TEXT("Farm") ? TEXT("Harvest") : TEXT("Work"),2.8f);
                Unit->JobTimer=3.1f;
            }
            else if(Random.FRand()<.50f){Unit->BeginAction(TEXT("Work"),2.8f);Unit->JobTimer=3.1f;}
            else {AssignJob(Unit);Unit->JobTimer=3.f;}
        }
    }
    if (bSparring) { Recount(); return; }
    // Completed watchtowers quietly defend their immediate neighborhood.
    const float DecisionTime = SimTime - DecisionAccumulator;
    if(FMath::FloorToInt(DecisionTime*2.f)!=FMath::FloorToInt((DecisionTime-StepTime)*2.f))
    for(ATMNativeBuilding* Tower:Buildings)if(IsValid(Tower)&&Tower->Kind==TEXT("Tower")&&Tower->Progress>=.999f)
    {
        for (ATMNativeCitizen* Raider : Citizens)
        {
            if (!IsValid(Raider) || !Raider->bHostile || !Raider->IsAliveUnit() ||
                FVector::Dist2D(Tower->GetActorLocation(),Raider->GetActorLocation()) >= 1300.f) continue;
            Raider->DamageUnit(8.f, Tower->GetActorLocation(), true);
            ReportImpact(nullptr, Raider);
            break;
        }
    }
    Recount();
}
void AThornmereNativeMode::RemoveDead()
{
    Citizens.RemoveAll([](const TObjectPtr<ATMNativeCitizen>& Item){return !IsValid(Item);});
    Selected.RemoveAll([](const TObjectPtr<ATMNativeCitizen>& Item){return !IsValid(Item)||!Item->IsAliveUnit();});
    Buildings.RemoveAll([](const TObjectPtr<ATMNativeBuilding>& Item){return !IsValid(Item);});
}
void AThornmereNativeMode::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
#if WITH_DEV_AUTOMATION_TESTS
    if (IsWatchTest()) StepWatchTest(); // Poll even on defeat, before the pause return.
#endif
    if(!Terrain)return;
    if(!bSunCaptured&&GetWorld()->GetTimeSeconds()>2.f&&SkyFill){SkyFill->RecaptureSky();bSunCaptured=true;}
    const float Dt=FMath::Min(.1f,DeltaSeconds)*Speed;
    if(Dt<=0.f)return;
    SimTime+=Dt;
    if (!bSparring)
    {
        // Use the threshold crossing, not a save flag or a frame-by-frame sound.
        // Loading inside the warning window restores the banner silently.
        WatchReport.SecondsLeft = FMath::Max(0.f, WatchReport.SecondsLeft - DeltaSeconds);
        for (int32 I = WatchEvents.Num()-1; I >= 0; --I)
        {
            WatchEvents[I].Seconds -= DeltaSeconds;
            if (WatchEvents[I].Seconds <= 0.f) WatchEvents.RemoveAt(I);
        }
        const float PreviousClock = Clock;
        Clock += Dt / DayDuration;
        if (Clock >= 1.f) { Clock -= 1.f; ++Day; DailyEconomy(); }
        else if (PreviousClock < TMFirstWatch::WarningAt && WatchPhase() == TMFirstWatch::EPhase::Warning)
        {
            TMPlaySound(GetWorld(), TEXT("Raid"));
            Status = TEXT("Raiders sighted! Rally your defenders before midnight.");
        }
    }
    DecisionAccumulator+=Dt;LightAccumulator+=Dt;
    StepConstruction(Dt);
    ApplyStrikes();
    while(DecisionAccumulator>=.18f && !bDefeated)
    {
        DecisionAccumulator-=.18f;
        StepDecisions(.18f);
        if (!bSparring) { ResolveWave(); AdvanceCharter(); }
    }
    if (LightAccumulator >= .8f) { LightAccumulator = 0.f; RemoveDead(); }
    // Bound visual updates in real time even at 4x simulation speed.
    LampAccumulator += DeltaSeconds;
    if (LampAccumulator >= .125f)
    {
        if (!bFieldClimate)
        {
            const float Ease = 1.f - FMath::Exp(-LampAccumulator * .36f);
            RainBlend = FMath::Lerp(RainBlend, Weather == TEXT("Rain") ? 1.f : 0.f, Ease);
            MistBlend = FMath::Lerp(MistBlend, Weather == TEXT("Mist") ? 1.f : 0.f, Ease);
        }
        UpdateLighting();
        LampAccumulator = 0.f;
    }
}

void AThornmereNativeMode::QueueStrike(ATMNativeCitizen* Attacker,ATMNativeCitizen* Target,float Power,bool bRanged,float Duration)
{
    Attacker->SetActorRotation((Target->GetActorLocation()-Attacker->GetActorLocation()).GetSafeNormal2D().Rotation());
    Attacker->BeginAction(bRanged ? TEXT("Bow") : TEXT("Attack"),Duration);
    FPendingStrike& Pending = Strikes.AddDefaulted_GetRef();
    Pending.Source = Attacker;
    Pending.Victim = Target;
    Pending.Strength = Power;
    Pending.ImpactTime = SimTime + Duration * (bRanged ? .68f : .48f);
    Pending.bRanged = bRanged;
}

bool AThornmereNativeMode::WindingUp(const ATMNativeCitizen* Person) const
{
    for (const FPendingStrike& Pending : Strikes)
        if (Pending.Source.Get() == Person) return true;
    return false;
}

// Report applied damage, never wind-ups, cancelled swings or overkill.
void AThornmereNativeMode::ReportImpact(const ATMNativeCitizen* Attacker, const ATMNativeCitizen* Victim)
{
    if (WatchPhase() != TMFirstWatch::EPhase::Battle || !IsValid(Victim) || Victim->LastDamage <= 0.f) return;
    const bool bKill = !Victim->IsAliveUnit();
    if (bKill)
    {
        if (!Victim->bHostile) ++WatchReport.Fallen;
        else if (!Attacker) ++WatchReport.TowerKills;
        else if (Attacker == Lord.Get()) ++WatchReport.LordKills;
        else ++WatchReport.SoldierKills;
    }
    auto NameOf = [](const ATMNativeCitizen* Person) -> const TCHAR*
    {
        if (!Person) return TEXT("Tower");
        if (Person->bHostile) return Person->UnitType == TEXT("Archer") ? TEXT("Enemy bow") : TEXT("Raider");
        if (Person->UnitType == TEXT("Lord")) return TEXT("Lord");
        if (Person->UnitType == TEXT("Archer")) return TEXT("Archer");
        return Person->IsSoldier() ? TEXT("Guard") : TEXT("Villager");
    };
    // Keep a short, separate combat log beside the card. The summary
    // retains every kill by source even when multiple hits share a frame.
    if (WatchEvents.Num() >= 4) WatchEvents.RemoveAt(0);
    FWatchEvent& Event = WatchEvents.AddDefaulted_GetRef();
    Event.Line = FString::Printf(TEXT("%s %s %s   -%d"), NameOf(Attacker),
        bKill ? TEXT("slew") : TEXT("hit"), NameOf(Victim), FMath::RoundToInt(Victim->LastDamage));
    Event.Seconds = bKill ? 6.f : 3.f;
    Event.bEnemyHit = Victim->bHostile;
}

void AThornmereNativeMode::ApplyStrikes()
{
    for (int32 Index=Strikes.Num()-1; Index>=0; --Index)
    {
        if (Strikes[Index].ImpactTime > SimTime) continue;
        const FPendingStrike Strike=Strikes[Index];
        Strikes.RemoveAtSwap(Index);
        ATMNativeCitizen* Attacker=Strike.Source.Get();
        ATMNativeCitizen* Victim=Strike.Victim.Get();
        if (!Attacker || !Victim || !Attacker->IsAliveUnit() || !Victim->IsAliveUnit() || Attacker->bHasOrder) continue;
        const float Limit = Strike.bRanged ? 850.f : 235.f;
        if (FVector::DistSquared2D(Attacker->GetActorLocation(),Victim->GetActorLocation()) > Limit*Limit) continue;
        if (SimTime >= CombatSoundCooldown)
        {
            TMPlaySound(GetWorld(),Strike.bRanged ? TEXT("Bow") : TEXT("Sword"));
            CombatSoundCooldown = SimTime + .14f;
        }
        if (Victim->bHostile == Attacker->bHostile) continue;
        Victim->DamageUnit(Strike.Strength, Attacker->GetActorLocation(), Strike.bRanged);
        ReportImpact(Attacker, Victim);
        Attacker->Merit+=.25f;
        if (Attacker==Lord) Status=FString::Printf(TEXT("Sword hit   /   %d damage"),
            FMath::RoundToInt(Victim->LastDamage));
        if (!Victim->IsAliveUnit() && !Attacker->bHostile)
        {
            Gold+=3;
            Food+=1;
            Status=TEXT("Raider defeated. Recovered supplies.");
        }
    }
}
