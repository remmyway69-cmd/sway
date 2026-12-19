#include "TMNativeFauna.h"
#include "ThornmereNativeMode.h"
#include "TMNativeTerrain.h"
#include "TMNativeMotion.h"
#include "Animation/AnimSequenceBase.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"

namespace
{
struct FAnimalRule
{
    const TCHAR* Name;
    float Walk, Run, Radius;
    bool bDomestic;
    uint32 AltCoat, AltUnder; // authored RGB colours for the second coat
};
constexpr FAnimalRule FaunaRules[] = {
    { TEXT("Deer"), 94.f, 203.f, 1050.f, false, 0x805235, 0xd3b69a }, // chestnut
    { TEXT("Boar"), 55.f, 120.f, 700.f, false, 0x493d39, 0x8b7166 }, // charcoal brown
    { TEXT("Wolf"), 63.f, 138.f, 1050.f, false, 0x565a5a, 0xa5abb0 }, // slate grey
    { TEXT("Hare"), 25.f, 54.f, 430.f, false, 0xc5af8d, 0xeaddc5 }, // pale tawny
    { TEXT("Cow"), 85.f, 180.f, 300.f, true, 0x9b5c36, 0xe3d1b0 }, // red brown
    { TEXT("Sheep"), 59.f, 129.f, 260.f, true, 0x8d8578, 0xc8bfae }, // grey fleece
    { TEXT("Pig"), 50.f, 108.f, 240.f, true, 0x7b6257, 0xb08b7e }, // dark brown
    { TEXT("Goat"), 70.f, 151.f, 290.f, true, 0xd0bb9c, 0xeee0cb }, // cream
    { TEXT("Horse"), 115.f, 250.f, 350.f, true, 0x57463b, 0xa78e75 } // dark bay
};
const FAnimalRule& FindAnimalRule(FName Name)
{
    for(const FAnimalRule& Rule : FaunaRules)
    {
        if(Name == FName(Rule.Name))
            return Rule;
    }
    return FaunaRules[0];
}
FString AssetPath(const FString& ObjectName)
{
    return FString::Printf(TEXT("/Game/Native/Fauna/%s.%s"), *ObjectName, *ObjectName);
}
float GroundAt(const FVector& P,int32 Seed)
{
    return static_cast<float>(ATMNativeTerrain::SurfaceAt(P.X,P.Y,Seed));
}
uint32 ShadeCoat(uint32 RGB,float Weight)
{
    const auto Scale=[Weight](uint32 Value)->uint32
    {
        return static_cast<uint32>(FMath::Clamp(FMath::RoundToInt(static_cast<float>(Value)*Weight),0,255));
    };
    return (Scale((RGB>>16)&255u)<<16)|(Scale((RGB>>8)&255u)<<8)|Scale(RGB&255u);
}

// Imported Blender body patches use named slots, not slot indices. Keep
// matching the exact names: the other Coat_<n> entries are eyes/noses/skin.
bool GetCoatRGB(const FString& Slot,const FAnimalRule& Rule,uint32& Out)
{
    const FString Prefix=FString(Rule.Name)+TEXT("_");
    if(Slot.Equals(Prefix+TEXT("coat"),ESearchCase::IgnoreCase)||Slot.Equals(Prefix+TEXT("Coat_0"),ESearchCase::IgnoreCase))
        Out=Rule.AltCoat;
    else if(Slot.Equals(Prefix+TEXT("under"),ESearchCase::IgnoreCase)||Slot.Equals(Prefix+TEXT("Coat_2"),ESearchCase::IgnoreCase))
        Out=Rule.AltUnder;
    else if(Slot.Equals(Prefix+TEXT("Coat_1"),ESearchCase::IgnoreCase))
        Out=ShadeCoat(Rule.AltCoat,.91f);
    else if(Slot.Equals(Prefix+TEXT("Coat_3"),ESearchCase::IgnoreCase))
        Out=ShadeCoat(Rule.AltCoat,.72f);
    else if(Slot.Equals(Prefix+TEXT("Coat_4"),ESearchCase::IgnoreCase))
        Out=ShadeCoat(Rule.AltCoat,1.09f);
    else
        return false;
    return true;
}

void ApplyAlternateCoat(USkeletalMeshComponent* Component,USkeletalMesh* Mesh,const FAnimalRule& Rule,bool bAlternate)
{
    const auto& Slots=Mesh->GetMaterials();
    // Clear prior overrides in case a pooled actor is initialized again.
    for(int32 I=0;I<Slots.Num();++I)
        Component->SetMaterial(I,nullptr);
    if(!bAlternate)
        return;
    // Use a real vector parameter with skeletal mesh usage enabled by the
    // project importer. A constant FBX material has no runtime tint parameter.
    UMaterialInterface* Parent=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Native/Materials/M_ThornmereFaunaCoat.M_ThornmereFaunaCoat"));
    if(!Parent)
        return; // Older content packs retain their authored original coats.
    // Share each palette colour across actors; the mesh components retain
    // strong references while weak entries permit GC after level unload.
    static TMap<uint32,TWeakObjectPtr<UMaterialInstanceDynamic>> SharedCoats;
    for(int32 I=0;I<Slots.Num();++I)
    {
        const auto& Slot=Slots[I];
        uint32 RGB=0;
        if(!GetCoatRGB(Slot.MaterialSlotName.ToString(),Rule,RGB)&&
           (!Slot.MaterialInterface||!GetCoatRGB(Slot.MaterialInterface->GetName(),Rule,RGB)))
            continue;
        UMaterialInstanceDynamic* Coat=SharedCoats.FindRef(RGB).Get();
        if(!Coat)
        {
            Coat=UMaterialInstanceDynamic::Create(Parent,GetTransientPackage());
            if(!Coat)
                continue;
            Coat->SetVectorParameterValue(TEXT("Color"),FLinearColor::FromSRGBColor(FColor(
                static_cast<uint8>((RGB>>16)&255u),static_cast<uint8>((RGB>>8)&255u),static_cast<uint8>(RGB&255u))));
            SharedCoats.Add(RGB,Coat);
        }
        Component->SetMaterial(I,Coat);
    }
}
}

ATMNativeFauna::ATMNativeFauna()
{
    PrimaryActorTick.bCanEverTick=true;
    PrimaryActorTick.bStartWithTickEnabled=false;
    PrimaryActorTick.TickGroup=TG_PrePhysics;
    Skeletal=CreateDefaultSubobject<USkeletalMeshComponent>(TEXT("FaunaMesh"));
    SetRootComponent(Skeletal);
    Skeletal->SetMobility(EComponentMobility::Movable);
    Skeletal->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Skeletal->SetGenerateOverlapEvents(false);
    Skeletal->bEnableUpdateRateOptimizations=true;
    Skeletal->VisibilityBasedAnimTickOption=EVisibilityBasedAnimTickOption::AlwaysTickPose;
}

void ATMNativeFauna::Initialize(FName Species,int32 Seed,FVector Origin)
{
    const FAnimalRule& Rule=FindAnimalRule(Species);
    SpeciesName=FName(Rule.Name);
    TerrainSeed=Seed;
    // Stable per-origin variation; use quantised world coordinates so loading
    // a save or a deterministic procedural map reproduces the initial walk.
    const uint32 OriginHash=HashCombineFast(GetTypeHash(FMath::RoundToInt(Origin.X)),GetTypeHash(FMath::RoundToInt(Origin.Y)));
    Random.Initialize(static_cast<int32>(HashCombineFast(static_cast<uint32>(Seed),OriginHash)));
    WalkSpeed=Rule.Walk;
    RunSpeed=Rule.Run;
    WanderRadius=Rule.Radius;
    Home=Origin;
    Goal=Origin;
    Home.Z=GroundAt(Home,TerrainSeed);
    SetActorLocation(Home);
    SetActorRotation(FRotator(0.f,Random.FRandRange(0.f,360.f),0.f));
    const FString AssetName=FString(TEXT("Animal_"))+Rule.Name;
    Clips.Reset();
    if(USkeletalMesh* Mesh=LoadObject<USkeletalMesh>(nullptr,*AssetPath(AssetName)))
    {
        Skeletal->SetSkeletalMesh(Mesh);
        // Stable colour selection, independent of the animal movement RNG.
        const uint32 CoatHash=HashCombineFast(HashCombineFast(static_cast<uint32>(Seed),OriginHash),0x5fe1935bu);
        ApplyAlternateCoat(Skeletal,Mesh,Rule,(CoatHash&1u)!=0);
        const FBoxSphereBounds Bounds=Mesh->GetImportedBounds();
        const float Actual=Bounds.BoxExtent.Z*2.f;
        const float Expected=SpeciesName==TEXT("Hare")?48.f:SpeciesName==TEXT("Horse")?190.f:SpeciesName==TEXT("Deer")?165.f:SpeciesName==TEXT("Cow")?140.f:85.f;
        if(Actual>.001f&&(Actual<Expected*.4f||Actual>Expected*3.f)) Skeletal->SetWorldScale3D(FVector(FMath::Clamp(Expected/Actual,.001f,1000.f)));
        Skeletal->bComponentUseFixedSkelBounds=true;
        Skeletal->SetAnimationMode(EAnimationMode::AnimationSingleNode);
        for(const TCHAR* ClipName : {TEXT("Idle"),TEXT("Walk"),TEXT("Run"),TEXT("Graze"),TEXT("Fall")})
        {
            const FString Name=AssetName+TEXT("_")+ClipName;
            if(UAnimSequenceBase* Clip=LoadObject<UAnimSequenceBase>(nullptr,*AssetPath(Name)))
                Clips.Add(FName(ClipName),Clip);
        }
        Skeletal->SetVisibility(true);
    }
    else
    {
        // Imports are generated from original Blender FBXs; do not secretly
        // replace missing named assets with generic cubes or copied art.
        UE_LOG(LogTemp,Warning,TEXT("Thornmere fauna mesh missing: %s"),*AssetName);
        Skeletal->SetVisibility(false);
    }
    CurrentClip=NAME_None;
    LastRate=1.f;
    CurrentSpeed=0.f;
    bFallen=false;
    bMoving=false;
    bRunning=false;
    NeedTime=Random.FRandRange(1.2f,3.4f);
    CheckTime=Random.FRandRange(0.f,.32f);
    bInitialized=true;
    SetActorTickEnabled(true);
    PlayClip(TEXT("Idle"));
}

void ATMNativeFauna::BeginPlay()
{
    Super::BeginPlay();
    // SpawnActor starts play before the procedural world supplies species,
    // seed and origin. Initialize() enables ticking after that configuration.
}

void ATMNativeFauna::PlayClip(FName Name,bool bLoop,float Rate)
{
    UAnimSequenceBase* const Clip=Clips.FindRef(Name);
    if(!Clip)
        return;
    if(CurrentClip==Name && FMath::Abs(LastRate-Rate)<0.04f)
        return;
    const bool bChanged=CurrentClip!=Name;
    CurrentClip=Name;
    LastRate=Rate;
    if(UTMNativeMotionInstance* Native=Cast<UTMNativeMotionInstance>(Skeletal->GetAnimInstance()))
    {
        Native->SetDesired(Clip,bLoop,Rate);
    }
    else
    {
        // If an anim instance could not be created (e.g. no cooked anim data)
        // keep the imported animation playable with the UE single node path.
        if(bChanged) Skeletal->PlayAnimation(Clip,bLoop);
        Skeletal->SetPlayRate(Rate);
    }
}

bool ATMNativeFauna::IsClear(FVector Candidate) const
{
    // Shared native terrain is generated in centimetres. Avoid map edges,
    // large terrain steps and deep water. This is deterministic terrain
    // steering; it is not a navmesh or an animal/actor collision solver.
    if(FMath::Abs(Candidate.X)>ATMNativeTerrain::HalfExtent-400.f||FMath::Abs(Candidate.Y)>ATMNativeTerrain::HalfExtent-400.f||ATMNativeTerrain::IsWater(Candidate.X,Candidate.Y,TerrainSeed))
        return false;
    const float Z=GroundAt(Candidate,TerrainSeed);
    if(!FMath::IsFinite(Z))
        return false;
    FVector OffsetX=Candidate+FVector(65.f,0.f,0.f),OffsetY=Candidate+FVector(0.f,65.f,0.f);
    return FMath::Abs(GroundAt(OffsetX,TerrainSeed)-Z)<55.f && FMath::Abs(GroundAt(OffsetY,TerrainSeed)-Z)<55.f;
}

void ATMNativeFauna::ChooseGoal()
{
    bMoving=false;
    for(int32 Attempt=0;Attempt<10;++Attempt)
    {
        const float A=Random.FRandRange(0.f,2.f*PI),R=Random.FRandRange(WanderRadius*.30f,WanderRadius);
        FVector Candidate=Home+FVector(FMath::Cos(A)*R,FMath::Sin(A)*R,0.f);
        if(!IsClear(Candidate)||FVector::DistSquared2D(Candidate,GetActorLocation())<100.f*100.f)
            continue;
        Candidate.Z=GroundAt(Candidate,TerrainSeed);
        Goal=Candidate;
        bMoving=true;
        bRunning=!FindAnimalRule(SpeciesName).bDomestic&&Random.FRand()<.12f;
        break;
    }
    NeedTime=bMoving?Random.FRandRange(5.f,10.f):Random.FRandRange(1.5f,3.5f);
}

void ATMNativeFauna::UpdateDistanceTier()
{
    const APlayerController* PC=GetWorld()?GetWorld()->GetFirstPlayerController():nullptr;
    const FVector Eye=PC&&PC->PlayerCameraManager?PC->PlayerCameraManager->GetCameraLocation():GetActorLocation();
    const float D2=FVector::DistSquared2D(Eye,GetActorLocation());
    bNear=D2<9000.f*9000.f;
    const bool bVeryFar=D2>19000.f*19000.f;
    const bool bShow=Skeletal->GetSkeletalMeshAsset()!=nullptr&&!bVeryFar;
    Skeletal->SetVisibility(bShow);
    Skeletal->SetComponentTickEnabled(bShow);
    Skeletal->SetComponentTickInterval(D2<5500.f*5500.f?0.f:0.07f);
    SetActorTickInterval(bNear?0.f:0.20f);
}

void ATMNativeFauna::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    if(!bInitialized)
        return;

    // Keep LOD responsive to camera panning during a pause, but freeze
    // movement, grazing, and skeletal playback with the rest of the realm.
    const float RealDelta = FMath::Min(DeltaSeconds, .24f);
    CheckTime -= RealDelta;
    if(CheckTime<=0.f)
    {
        UpdateDistanceTier();
        CheckTime=bNear?.42f:1.0f;
    }
    const AThornmereNativeMode* Mode = GetWorld() ? GetWorld()->GetAuthGameMode<AThornmereNativeMode>() : nullptr;
    const float SimulationRate = Mode ? FMath::Clamp(Mode->Speed, 0.f, 1.6f) : 1.f;
    Skeletal->bPauseAnims = SimulationRate <= 0.f;
    Skeletal->GlobalAnimRateScale = SimulationRate;
    if (bFallen || SimulationRate <= 0.f) return;

    const float Dt = RealDelta * SimulationRate;
    NeedTime-=Dt;
    if(!bMoving)
    {
        CurrentSpeed=FMath::FInterpTo(CurrentSpeed,0.f,Dt,5.f);
        if(NeedTime<=0.f)
            ChooseGoal();
        else
            PlayClip(NeedTime>1.0f?TEXT("Graze"):TEXT("Idle"));
    }
    if(!bMoving)
        return;

    const FVector P=GetActorLocation();
    FVector Diff=Goal-P;
    Diff.Z=0.f;
    const float Distance=Diff.Size();
    if(Distance<=45.f||NeedTime<=0.f)
    {
        bMoving=false;
        NeedTime=Random.FRandRange(2.4f,5.5f);
        PlayClip(TEXT("Idle"));
        return;
    }

    const FVector Dir=Diff.GetSafeNormal();
    const float Speed=bRunning?RunSpeed:WalkSpeed;
    const float Desired=Speed*FMath::Clamp(Distance/120.f,.30f,1.f);
    CurrentSpeed=FMath::FInterpTo(CurrentSpeed,Desired,Dt,4.f);
    const float GoalYaw=Dir.Rotation().Yaw;
    const FRotator NewRot=FMath::RInterpTo(GetActorRotation(),FRotator(0.f,GoalYaw,0.f),Dt,5.5f);
    const float Facing=FMath::Clamp(FVector::DotProduct(NewRot.Vector(),Dir),0.f,1.f);
    // Rotate before accelerating, making in-place foot contacts close to
    // displacement speed rather than sliding sideways when a new target is chosen.
    FVector Next=P+NewRot.Vector()*FMath::Min(Distance,CurrentSpeed*Dt*Facing);
    if(!IsClear(Next))
    {
        bMoving=false;
        NeedTime=.55f;
        PlayClip(TEXT("Idle"));
        return;
    }
    Next.Z=GroundAt(Next,TerrainSeed);
    SetActorLocationAndRotation(Next,NewRot,false,nullptr,ETeleportType::None);
    if(Facing<.15f)
        PlayClip(TEXT("Idle"));
    else
        PlayClip(bRunning?TEXT("Run"):TEXT("Walk"),true,FMath::Clamp(CurrentSpeed/Speed*Facing,.30f,1.1f));
}

void ATMNativeFauna::SetFallen(bool bValue)
{
    if(bValue==bFallen)
        return;
    bFallen=bValue;
    bMoving=false;
    CurrentSpeed=0.f;
    if(bFallen)
        PlayClip(TEXT("Fall"),false);
    else
    {
        NeedTime=Random.FRandRange(1.f,2.5f);
        PlayClip(TEXT("Idle"));
    }
}
