#include "Afterlight.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/InputComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "Engine/DirectionalLight.h"
#include "Engine/SkyLight.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/PostProcessVolume.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/World.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "DrawDebugHelpers.h"
#include "InputCoreTypes.h"

namespace {
const TCHAR* GAfterlightMexicoSaveSlotName=TEXT("AfterlightDirectorV3");
UStaticMesh* LoadAfterlightStaticMesh(const FString& Name) {
    return AAfterlightMode::ResolveMesh(Name);
}
AAfterlightMode* Mode(const AActor* Actor) {
    return Actor && Actor->GetWorld()?Actor->GetWorld()->GetAuthGameMode<AAfterlightMode>():nullptr;
}
}

AAfterlightPlayer::AAfterlightPlayer() {
    PrimaryActorTick.bCanEverTick=true;
    GetCapsuleComponent()->InitCapsuleSize(36,92);
    bUseControllerRotationYaw=false;
    GetCharacterMovement()->bOrientRotationToMovement=true;
    GetCharacterMovement()->RotationRate=FRotator(0,720,0);
    GetCharacterMovement()->MaxWalkSpeed=360;
    GetCharacterMovement()->JumpZVelocity=420;
    GetCharacterMovement()->AirControl=.32f;
    GetCharacterMovement()->BrakingDecelerationWalking=1440;
    GetCharacterMovement()->MaxAcceleration=1800;
    Boom=CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraArm"));
    Boom->SetupAttachment(RootComponent); Boom->TargetArmLength=730;
    Boom->SetRelativeRotation(FRotator(-32,0,0)); Boom->bUsePawnControlRotation=true;
    Boom->bEnableCameraLag=true; Boom->CameraLagSpeed=8;
    View=CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
    View->SetupAttachment(Boom); View->FieldOfView=68;
    Visual=CreateDefaultSubobject<UStaticMeshComponent>(TEXT("AnimeSurvivor"));
    Visual->SetupAttachment(RootComponent); Visual->SetRelativeLocation(FVector(0,0,-92));
    Visual->SetRelativeRotation(FRotator(0,-90,0)); Visual->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}
void AAfterlightPlayer::BeginPlay() {
    Super::BeginPlay(); Visual->SetStaticMesh(LoadAfterlightStaticMesh(TEXT("SM_Survivor"))); AAfterlightMode::ApplyCharacterArt(this,Visual,TEXT("Player"));
    if(APlayerController* PC=Cast<APlayerController>(Controller)) PC->SetControlRotation(FRotator(-32,-35,0));
}
void AAfterlightPlayer::Tick(float DT) {
    Super::Tick(DT);
    const AAfterlightMode* G=Mode(this);
    if(!G||!G->State)return;
    const bool Moving=GetVelocity().SizeSquared2D()>100;
    DodgeCooldown=FMath::Max(0.f,DodgeCooldown-DT); DodgeTime=FMath::Max(0.f,DodgeTime-DT);
    const bool Sprint=bRunning&&!bSneaking&&Moving&&Stamina>4&&G->State->Health>0;
    Stamina=FMath::Clamp(Stamina+(Sprint?-13.f:8.f)*DT,0.f,100.f);
    GetCharacterMovement()->MaxWalkSpeed=G->State->Health<=0?0:DodgeTime>0?900:bSneaking?160:Sprint?610:G->State->Health<30||G->State->Fatigue>75?230:360;
    if(bSneaking) Visual->SetRelativeScale3D(FVector(1,1,.88)); else Visual->SetRelativeScale3D(FVector(1));
    const float Phase=GetWorld()->GetTimeSeconds()*(Sprint?15:9);
    Visual->SetRelativeLocation(FVector(0,0,-92+(Moving&&GetCharacterMovement()->IsMovingOnGround()?FMath::Abs(FMath::Sin(Phase))*3.f:0)));
    Boom->TargetArmLength=FMath::FInterpTo(Boom->TargetArmLength,bIsometric?1600:730,DT,5);
}
void AAfterlightPlayer::SetupPlayerInputComponent(UInputComponent* I) {
    Super::SetupPlayerInputComponent(I);
    I->BindAxis("MoveForward",this,&AAfterlightPlayer::MoveForward);
    I->BindAxis("MoveRight",this,&AAfterlightPlayer::MoveRight);
    I->BindAxis("Turn",this,&AAfterlightPlayer::Turn);
    I->BindAxis("Look",this,&AAfterlightPlayer::Look);
    I->BindAction("Sprint",IE_Pressed,this,&AAfterlightPlayer::StartSprint);
    I->BindAction("Sprint",IE_Released,this,&AAfterlightPlayer::EndSprint);
    I->BindAction("Jump",IE_Pressed,this,&ACharacter::Jump);
    I->BindAction("Jump",IE_Released,this,&ACharacter::StopJumping);
#define ACTION(N,F) I->BindAction(N,IE_Pressed,this,&AAfterlightPlayer::F)
    ACTION("Interact",Interact); ACTION("Attack",Attack); ACTION("Eat",Eat); ACTION("Drink",Drink);
    ACTION("Bandage",Heal); ACTION("Cabin",Cabin); ACTION("Farm",Farm); ACTION("TradePost",TradePost);
    ACTION("Recruit",Recruit); ACTION("Save",Save); ACTION("Club",Club); ACTION("Deal",Deal);
    ACTION("Hit",Hit); ACTION("Stand",Stand); ACTION("Camera",Camera); ACTION("WorldMap",WorldMap); ACTION("PrevRegion",PrevRegion); ACTION("NextRegion",NextRegion); ACTION("Travel",Travel); ACTION("Talk",Talk); ACTION("BuyMeal",BuyMeal); ACTION("SellTimber",SellTimber); ACTION("Work",Work); ACTION("Rest",Rest); ACTION("Wash",Wash); ACTION("Pause",Pause); ACTION("Sneak",Sneak); ACTION("Dodge",Dodge); ACTION("Craft",Craft); ACTION("AssignRole",AssignRole); ACTION("Upgrade",Upgrade); ACTION("Journal",Journal); ACTION("ClaimContract",ClaimContract);
#undef ACTION
}
void AAfterlightPlayer::MoveForward(float V) { auto* G=Mode(this); if(G&&G->State&&!G->bClub&&!G->bMap&&!G->bJournal&&G->State->Health>0&&Controller)AddMovementInput(FRotationMatrix(FRotator(0,Controller->GetControlRotation().Yaw,0)).GetUnitAxis(EAxis::X),V); }
void AAfterlightPlayer::MoveRight(float V) { auto* G=Mode(this); if(G&&G->State&&!G->bClub&&!G->bMap&&!G->bJournal&&G->State->Health>0&&Controller)AddMovementInput(FRotationMatrix(FRotator(0,Controller->GetControlRotation().Yaw,0)).GetUnitAxis(EAxis::Y),V); }
void AAfterlightPlayer::Turn(float V) { if(Mode(this)&&!Mode(this)->bClub&&!Mode(this)->bMap&&!Mode(this)->bJournal) AddControllerYawInput(V); }
void AAfterlightPlayer::Look(float V) { if(!bIsometric&&Mode(this)&&!Mode(this)->bClub&&!Mode(this)->bMap&&!Mode(this)->bJournal) AddControllerPitchInput(V*.45f); }
void AAfterlightPlayer::StartSprint(){bRunning=true;bSneaking=false;}
void AAfterlightPlayer::Sneak(){if(auto* G=Mode(this))if(G->State&&!G->bClub&&!G->bMap&&!G->bJournal){bSneaking=!bSneaking;bRunning=false;}}
void AAfterlightPlayer::Dodge(){auto* G=Mode(this);if(!G||!G->State||G->bClub||G->bMap||G->bJournal||G->State->Health<=0||DodgeCooldown>0||Stamina<24||!GetCharacterMovement()->IsMovingOnGround())return;FVector Direction=GetLastMovementInputVector().GetSafeNormal2D();if(Direction.IsNearlyZero())Direction=GetActorForwardVector();Stamina-=24;DodgeCooldown=1.25f;DodgeTime=.45f;LaunchCharacter(Direction*750+FVector(0,0,75),true,true);}
void AAfterlightPlayer::Craft(){if(auto* M=Mode(this))M->CraftGear();}
void AAfterlightPlayer::AssignRole(){if(auto* M=Mode(this))M->CycleRole();}
void AAfterlightPlayer::Upgrade(){if(auto* M=Mode(this))M->UpgradeSettlement();}
void AAfterlightPlayer::Journal(){if(auto* M=Mode(this))M->ToggleJournal();}
void AAfterlightPlayer::ClaimContract(){if(auto* M=Mode(this))M->Claim();}
void AAfterlightPlayer::EndSprint(){bRunning=false;}
#define CALL(F,G) void AAfterlightPlayer::F(){if(auto* M=Mode(this))M->G();}
CALL(Interact,Interact) CALL(Attack,Attack) CALL(Eat,UseFood) CALL(Drink,UseWater) CALL(Heal,UseBandage) CALL(Recruit,Recruit) CALL(Save,Save) CALL(Club,ToggleClub) CALL(Hit,Hit) CALL(Stand,Stand) CALL(Deal,Deal)
#undef CALL
void AAfterlightPlayer::Cabin(){if(auto* M=Mode(this))M->Build(TEXT("Cabin"));}
void AAfterlightPlayer::Farm(){if(auto* M=Mode(this))M->Build(TEXT("Farm"));}
void AAfterlightPlayer::TradePost(){if(auto* M=Mode(this))M->Build(TEXT("TradePost"));}
void AAfterlightPlayer::Camera(){bIsometric=!bIsometric;if(Controller){FRotator R=Controller->GetControlRotation();R.Pitch=bIsometric?-66:-32;Controller->SetControlRotation(R);}}
void AAfterlightPlayer::Pause(){if(auto* M=Mode(this)){if(M->bJournal)M->ToggleJournal();else if(M->bMap)M->ToggleMap();else if(M->bClub)M->ToggleClub();}}
void AAfterlightPlayer::WorldMap(){if(auto* M=Mode(this))M->ToggleMap();}
void AAfterlightPlayer::PrevRegion(){if(auto* M=Mode(this))M->SelectRegion(-1);}
void AAfterlightPlayer::NextRegion(){if(auto* M=Mode(this))M->SelectRegion(1);}
void AAfterlightPlayer::Travel(){if(auto* M=Mode(this))M->TravelToRegion();}
void AAfterlightPlayer::Talk(){if(auto* M=Mode(this))M->TalkToCitizen();}
void AAfterlightPlayer::BuyMeal(){if(auto* M=Mode(this))M->BuyMeal();}
void AAfterlightPlayer::SellTimber(){if(auto* M=Mode(this))M->SellTimber();}
void AAfterlightPlayer::Work(){if(auto* M=Mode(this))M->WorkShift();}
void AAfterlightPlayer::Rest(){if(auto* M=Mode(this))M->Rest();}
void AAfterlightPlayer::Wash(){if(auto* M=Mode(this))M->Wash();}

AAfterlightInfected::AAfterlightInfected() {
    PrimaryActorTick.bCanEverTick=true;
    GetCapsuleComponent()->InitCapsuleSize(34,92);
    GetCharacterMovement()->MaxWalkSpeed=195;
    GetCharacterMovement()->bRunPhysicsWithNoController=true;
    GetCharacterMovement()->bOrientRotationToMovement=true;
    GetCharacterMovement()->RotationRate=FRotator(0,540,0);
    Visual=CreateDefaultSubobject<UStaticMeshComponent>(TEXT("AnimeInfected"));
    Visual->SetupAttachment(RootComponent);Visual->SetRelativeLocation(FVector(0,0,-92));
    Visual->SetRelativeRotation(FRotator(0,-90,0));Visual->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}
void AAfterlightInfected::BeginPlay() {Super::BeginPlay();Visual->SetStaticMesh(LoadAfterlightStaticMesh(TEXT("SM_Infected"))); AAfterlightMode::ApplyCharacterArt(this,Visual,TEXT("Infected")); WanderGoal=GetActorLocation();}
void AAfterlightInfected::Tick(float DT) {
    Super::Tick(DT);
    auto* G=Mode(this);if(!G||!G->State||G->bClub||G->bMap||G->bJournal||G->State->Health<=0||!G->Player()) return;
    AttackCooldown=FMath::Max(0.f,AttackCooldown-DT); Stagger=FMath::Max(0.f,Stagger-DT);
    if(Stagger>0){Windup=0;bStriking=false;return;}
    auto* P=G->Player();
    const FVector To=P->GetActorLocation()-GetActorLocation();
    const float Distance=To.Size2D();
    const float Detection=P->bSneaking?480.f:P->bRunning?2400.f:1250.f;
    FHitResult Trace;FCollisionQueryParams Params(SCENE_QUERY_STAT(InfectedVision),true,this);Params.AddIgnoredActor(P);
    const bool Clear=!GetWorld()->LineTraceSingleByChannel(Trace,GetActorLocation(),P->GetActorLocation(),ECC_Visibility,Params);
    if(Distance<Detection&&Clear){AlertTime=5.f;LastSeen=P->GetActorLocation();}
    else AlertTime=FMath::Max(0.f,AlertTime-DT);
    if(bStriking){
        GetCharacterMovement()->StopMovementImmediately();
        Windup-=DT;
        if(Windup<=0){bStriking=false;AttackCooldown=1.3f;
            if(Distance<150.f&&Clear&&P->DodgeTime<=0){G->State->Health=FMath::Max(0.f,G->State->Health-10.f);G->Message(TEXT("Infected hit! Dodge the wind-up or interrupt with melee."));}}
    }else if(AlertTime>0){
        GetCharacterMovement()->MaxWalkSpeed=230.f+(G->State->Day%5)*10.f;
        if(Distance<145.f&&Clear&&AttackCooldown<=0){bStriking=true;Windup=.55f;G->Message(TEXT("Incoming strike - dodge (Left Alt) or counter!"));}
        else AddMovementInput((LastSeen-GetActorLocation()).GetSafeNormal2D(),1.f);
    }else{
        GetCharacterMovement()->MaxWalkSpeed=145.f;
        WanderClock-=DT;
        if(WanderClock<=0){WanderClock=4.f;WanderGoal=GetActorLocation()+FVector(FMath::FRandRange(-400.0f,400.0f),FMath::FRandRange(-400.0f,400.0f),0);}
        AddMovementInput((WanderGoal-GetActorLocation()).GetSafeNormal2D(),.45f);
    }
    Visual->SetRelativeLocation(FVector(0,0,-92+FMath::Abs(FMath::Sin(GetWorld()->GetTimeSeconds()*7))*2));
}

AAfterlightMode::AAfterlightMode(){
    PrimaryActorTick.bCanEverTick=true;
    DefaultPawnClass=AAfterlightPlayer::StaticClass(); HUDClass=AAfterlightHUD::StaticClass();
}
AAfterlightPlayer* AAfterlightMode::Player()const{return Cast<AAfterlightPlayer>(UGameplayStatics::GetPlayerPawn(this,0));}
void AAfterlightMode::BeginPlay() {
    Super::BeginPlay();
    State=Cast<UAfterlightSave>(UGameplayStatics::LoadGameFromSlot(GAfterlightMexicoSaveSlotName,0));
    if(!State) State=Cast<UAfterlightSave>(UGameplayStatics::CreateSaveGameObject(UAfterlightSave::StaticClass()));
    if(Player())Player()->SetActorLocation(State->Position,false,nullptr,ETeleportType::TeleportPhysics);
    MakeWorld();
}
AStaticMeshActor* AAfterlightMode::Prop(const FString& Name,FVector P,FRotator R,FVector Scale,bool bPhysics) {
    UStaticMesh* M=LoadAfterlightStaticMesh(Name); if(!M){UE_LOG(LogTemp,Warning,TEXT("Missing generated mesh %s; run import script"),*Name);return nullptr;}
    auto* A=GetWorld()->SpawnActor<AStaticMeshActor>(AStaticMeshActor::StaticClass(),P,R);
    if(!A)return nullptr;auto* C=A->GetStaticMeshComponent();
    C->SetMobility(EComponentMobility::Movable);C->SetStaticMesh(M);A->SetActorScale3D(Scale);
    C->SetCollisionProfileName(bPhysics?TEXT("PhysicsActor"):TEXT("BlockAll"));
    C->SetSimulatePhysics(bPhysics);if(GenerationKey.X!=999)Track(A,GenerationKey);return A;
}
AStaticMeshActor* AAfterlightMode::Block(FVector P,FVector Scale,FLinearColor Color){
    auto* A=GetWorld()->SpawnActor<AStaticMeshActor>(AStaticMeshActor::StaticClass(),P,FRotator::ZeroRotator);
    if(!A)return nullptr;auto* C=A->GetStaticMeshComponent();C->SetMobility(EComponentMobility::Movable);
    C->SetStaticMesh(LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cube.Cube")));A->SetActorScale3D(Scale);
    if(auto* M=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Afterlight/M_World.M_World"))){
        auto* D=UMaterialInstanceDynamic::Create(M,A);D->SetVectorParameterValue(TEXT("Tint"),Color); C->SetMaterial(0,D);
    }
    C->SetCollisionProfileName(TEXT("BlockAll"));if(GenerationKey.X!=999)Track(A,GenerationKey);return A;
}
void AAfterlightMode::AddLoot(AStaticMeshActor* A,const FString& Id,const FString& Kind){if(A&&!State->Looted.Contains(Id))Loot.Add({A,Id,Kind});else if(A&&(Kind==TEXT("tree")||Kind==TEXT("crate")))A->Destroy();}
void AAfterlightMode::MakeWorld(){
    InitRegions(); InitCitizens(); Weather=State->Day%5==0?TEXT("Storm"):State->Day%3==0?TEXT("Rain"):TEXT("Clear");
    UpdateChunks(true);
    Sun=GetWorld()->SpawnActor<ADirectionalLight>(FVector(0,0,1000),FRotator(-42,-40,0));
    if(Sun){if(auto* C=Sun->FindComponentByClass<UDirectionalLightComponent>()){C->SetMobility(EComponentMobility::Movable);C->SetIntensity(3.7f);C->SetLightColor(FLinearColor(1.f,.79f,.62f));}}
    Sky=GetWorld()->SpawnActor<ASkyLight>();if(Sky){Sky->GetLightComponent()->SetMobility(EComponentMobility::Movable);Sky->GetLightComponent()->SetIntensity(.9f);Sky->GetLightComponent()->RecaptureSky();}
    if(auto* PP=GetWorld()->SpawnActor<APostProcessVolume>()){PP->bUnbound=true;PP->Settings.bOverride_ColorSaturation=true;PP->Settings.ColorSaturation=FVector4(1.12,1.08,1.03,1);PP->Settings.bOverride_AutoExposureBias=true;PP->Settings.AutoExposureBias=.5;}
}
void AAfterlightMode::Message(const FString& Text){Notice=Text;NoticeTimer=6;}
void AAfterlightMode::Tick(float DT){
    Super::Tick(DT);if(!State||!Player())return;
    StreamClock+=DT;if(StreamClock>=.6f){StreamClock=0;UpdateChunks();}
    if(bClub||bMap||bJournal||State->Health<=0)return;
    State->Fatigue=FMath::Clamp(State->Fatigue+DT*(Player()->bRunning?.20f:.07f),0.f,100.f);
    State->Hygiene=FMath::Max(0.f,State->Hygiene-DT*(Weather==TEXT("Clear")?.09f:.16f));
    

    NoticeTimer=FMath::Max(0.f,NoticeTimer-DT);CombatCooldown=FMath::Max(0.f,CombatCooldown-DT);
    State->Hunger=FMath::Max(0.f,State->Hunger-DT*.13f);
    State->Thirst=FMath::Max(0.f,State->Thirst-DT*.19f);
    if(State->Hunger<=0||State->Thirst<=0)State->Health=FMath::Max(0.f,State->Health-DT*1.3f);
    AdvanceTime(DT*.035f); UpdateThreat(DT);
    if(Sun){float Light=FMath::Max(.12f,FMath::Sin((State->Hour-6)*PI/12));Sun->SetActorRotation(FRotator(-15-60*Light,-40,0));if(auto* C=Sun->FindComponentByClass<UDirectionalLightComponent>()) C->SetIntensity(3.7f*Light*(Weather==TEXT("Storm")?.40f:Weather==TEXT("Rain")?.65f:1.f));}
    AutosaveTimer+=DT;if(AutosaveTimer>40){AutosaveTimer=0;Save();}
}
FString AAfterlightMode::Nearby()const{
    if(!Player())return TEXT("");
    int32 I=NearbyCitizen(380);if(State&&State->Citizens.IsValidIndex(I))return TEXT("T Talk  |  ")+State->Citizens[I].Name+TEXT(" - ")+State->Citizens[I].Activity;
    for(const auto& L:Loot)if(L.Actor.IsValid()&&FVector::Dist2D(Player()->GetActorLocation(),L.Actor->GetActorLocation())<(L.Kind==TEXT("home")?570:270))return TEXT("E  INTERACT  |  ")+L.Kind;
    return TEXT("Explore the town for supplies");
}
void AAfterlightMode::Interact(){
    if(!State||!Player()||State->Health<=0||bClub||bMap||bJournal)return;
    int32 Best=INDEX_NONE;float Dist=1.e9f;
    for(int32 I=0;I<Loot.Num();++I){auto& L=Loot[I];if(!L.Actor.IsValid())continue;float D=FVector::Dist2D(Player()->GetActorLocation(),L.Actor->GetActorLocation());if(D<Dist&&D<(L.Kind==TEXT("home")?570:270)){Dist=D;Best=I;}}
    if(Best==INDEX_NONE){Message(TEXT("Move closer to a building, supply crate or tree."));return;}
    auto L=Loot[Best];State->Looted.Add(L.Id);Loot.RemoveAtSwap(Best);State->XP+=15;
    if(L.Kind==TEXT("tree")){State->Timber+=15;Message(TEXT("+15 timber"));if(L.Actor.IsValid())L.Actor->Destroy();}
    else {State->LootRuns++;PlayFeedback(TEXT("Loot"),Player()->GetActorLocation());FRandomStream LootRandom(int32(GetTypeHash(L.Id)));const int32 FoodFound=LootRandom.RandRange(1,4),WaterFound=LootRandom.RandRange(1,3),PartsFound=LootRandom.RandRange(0,3);State->Food+=FoodFound;State->Water+=WaterFound;State->Parts+=PartsFound;State->Medicine+=LootRandom.RandRange(0,1);State->Cash+=LootRandom.RandRange(15,55);State->Bandages+=LootRandom.RandRange(0,1);Message(FString::Printf(TEXT("Scavenged: %d food, %d water, %d parts and currency"),FoodFound,WaterFound,PartsFound));if(L.Kind==TEXT("crate")&&L.Actor.IsValid())L.Actor->Destroy();Save();}
}
void AAfterlightMode::Attack(){
    if(!State||!Player()||State->Health<=0||bClub||bMap||bJournal||CombatCooldown>0||Player()->Stamina<10)return;
    CombatCooldown=.55f-State->WeaponTier*.07f;Player()->Stamina-=10;
    AAfterlightInfected* Target=nullptr;float Best=205.f+State->WeaponTier*35.f;
    for(auto* Z:Infected)if(IsValid(Z)){float D=FVector::Dist2D(Z->GetActorLocation(),Player()->GetActorLocation());if(D<Best&&FVector::DotProduct(Player()->GetActorForwardVector(),(Z->GetActorLocation()-Player()->GetActorLocation()).GetSafeNormal2D())>-.10f){FHitResult HitResult;FCollisionQueryParams Query;Query.AddIgnoredActor(Player());Query.AddIgnoredActor(Z);if(!GetWorld()->LineTraceSingleByChannel(HitResult,Player()->GetActorLocation(),Z->GetActorLocation(),ECC_Visibility,Query)){Target=Z;Best=D;}}}
    if(!Target){Message(TEXT("No infected in melee range."));return;}
    PlayFeedback(TEXT("Hit"),Target->GetActorLocation());Target->HP-=1+State->WeaponTier;Target->Stagger=.65f;Target->bStriking=false;
    Target->LaunchCharacter((Target->GetActorLocation()-Player()->GetActorLocation()).GetSafeNormal2D()*380+FVector(0,0,95),true,true);
    if(Target->HP<=0){if(!Target->PersistentId.IsEmpty())State->DefeatedInfected.AddUnique(Target->PersistentId);Infected.RemoveSingleSwap(Target);Target->Destroy();State->Kills++;State->Parts++;State->XP+=40;Message(TEXT("Infected defeated. +40 XP, +1 part"));Save();}else Message(TEXT("Infected staggered"));
}
void AAfterlightMode::SpawnBuilding(const FAfterlightBuilding& B){
    if(auto* A=Prop(TEXT("SM_")+B.Kind,B.Position,B.Rotation))if(GenerationKey.X==999)Track(A,TileFor(B.Position));
}
void AAfterlightMode::Build(const FString& Kind){
    if(!State||!Player()||State->Health<=0||bClub||bMap||bJournal)return;
    int32 Wood=Kind==TEXT("Farm")?10:Kind==TEXT("Cabin")?15:20;
    int32 Price=Kind==TEXT("TradePost")?200:0;
    if(State->Timber<Wood||State->Cash<Price){Message(TEXT("You need more materials."));return;}
    FVector P=Player()->GetActorLocation()+Player()->GetActorForwardVector()*850;P.Z=0;
    if(IsRoad(P)||FMath::Abs(TileFor(P).X)>18||FMath::Abs(TileFor(P).Y)>12){Message(TEXT("Find open land off the road."));return;}
    FCollisionQueryParams Q; Q.AddIgnoredActor(Player());
    if(GetWorld()->OverlapAnyTestByChannel(P+FVector(0,0,180),FQuat::Identity,ECC_Visibility,FCollisionShape::MakeBox(FVector(360,330,150)),Q)){Message(TEXT("Construction space obstructed."));return;}
    FAfterlightBuilding B;B.Kind=Kind;B.Position=P;B.Rotation=FRotator(0,Player()->GetActorRotation().Yaw,0);
    State->Timber-=Wood;State->Cash-=Price;State->Buildings.Add(B);State->XP+=50;SpawnBuilding(B);PlayFeedback(TEXT("Build"),B.Position);Message(TEXT("Built ")+Kind);Save();
}
void AAfterlightMode::Recruit(){
    if(!State||State->Health<=0||bClub||bMap||bJournal)return;
    int32 Homes=0;for(const auto& B:State->Buildings)Homes+=B.Kind==TEXT("Cabin");
    int32 I=NearbyCitizen();if(!State->Citizens.IsValidIndex(I)){Message(TEXT("Approach a citizen first."));return;}
    auto& C=State->Citizens[I];if(C.Recruited||C.Trust<20||State->Cash<100||State->Survivors>=Homes*3){Message(TEXT("Need trust 20, an available cabin bed and 100 scrap."));return;}
    C.Recruited=true;C.Job=TEXT("Settler");C.AssignedRole=0;C.Cash+=100;State->Cash-=100;State->Survivors++;State->XP+=30;Message(C.Name+TEXT(" joined your settlement."));Save();
}
void AAfterlightMode::Save(){if(!State||!Player())return;State->Position=Player()->GetActorLocation();UGameplayStatics::SaveGameToSlot(State,GAfterlightMexicoSaveSlotName,0);}
void AAfterlightMode::UseFood(){if(State&&State->Food>0&&State->Health>0&&!bClub&&!bMap&&!bJournal){State->Food--;State->Hunger=FMath::Min(100.f,State->Hunger+33);Message(TEXT("Ate food."));}}
void AAfterlightMode::UseWater(){if(State&&State->Water>0&&State->Health>0&&!bClub&&!bMap&&!bJournal){State->Water--;State->Thirst=FMath::Min(100.f,State->Thirst+42);Message(TEXT("Drank water."));}}
void AAfterlightMode::UseBandage(){if(State&&State->Bandages>0&&State->Health>0&&State->Health<100&&!bClub&&!bMap&&!bJournal){State->Bandages--;State->Health=FMath::Min(100.f,State->Health+30);Message(TEXT("Treated wounds."));}}
void AAfterlightMode::ToggleClub(){if(!State||State->Health<=0||bMap||bJournal)return;if(bClub&&bHand)Stand();bClub=!bClub;ClubResult=TEXT("Enter G to deal, H to hit, J to stand. Fictional credits only.");}
int32 AAfterlightMode::Score(const TArray<int32>& C)const{int32 S=0;bool Ace=false;for(int32 V:C){S+=FMath::Min(V,10);Ace|=V==1;}if(Ace&&S+10<=21)S+=10;return S;}
FString AAfterlightMode::Cards(const TArray<int32>& C,bool Hide)const{FString S;for(int32 I=0;I<C.Num();++I){if(Hide&&I>0){S+=TEXT("[?] ");continue;}int32 V=C[I];S+=FString::Printf(TEXT("[%s] "),*(V==1?FString(TEXT("A")):V==11?FString(TEXT("J")):V==12?FString(TEXT("Q")):V==13?FString(TEXT("K")):FString::FromInt(V)));}return S;}
void AAfterlightMode::Deal(){if(!State||!bClub||bHand)return;if(State->Credits<25){ClubResult=TEXT("Not enough club credits.");return;}State->Credits-=25;Hand.Reset();Dealer.Reset();Deck.Reset();for(int32 I=0;I<52;++I)Deck.Add(I%13+1);for(int32 I=51;I>0;--I)Deck.Swap(I,FMath::RandRange(0,I));Hand.Add(Deck.Pop());Dealer.Add(Deck.Pop());Hand.Add(Deck.Pop());Dealer.Add(Deck.Pop());bHand=true;ClubResult=TEXT("Hit or stand.");if(Score(Hand)==21)FinishHand();}
void AAfterlightMode::Hit(){if(!bHand||!bClub)return;if(Deck.Num())Hand.Add(Deck.Pop());if(Score(Hand)>=21)FinishHand();}
void AAfterlightMode::Stand(){if(bHand&&bClub)FinishHand();}
void AAfterlightMode::FinishHand(){while(Score(Dealer)<17&&Deck.Num())Dealer.Add(Deck.Pop());int32 A=Score(Hand),B=Score(Dealer);bool W=A<=21&&(B>21||A>B),T=A<=21&&A==B;State->Credits+=W?50:T?25:0;ClubResult=W?TEXT("You win 25 credits."):T?TEXT("Push - stake returned."):TEXT("Dealer wins.");bHand=false;Save();}

void AAfterlightHUD::DrawHUD(){
    Super::DrawHUD();auto* G=Mode(this);if(!G||!G->State||!Canvas||!G->Player())return;auto* S=G->State;float W=Canvas->SizeX,H=Canvas->SizeY;
    FLinearColor Panel(.016,.025,.045,.94), Ivory(.97,.9,.76), Cyan(.26,.86,.85), Red(.95,.32,.32);
    auto Text=[&](const FString& T,float X,float Y,float Scale=1.f,FLinearColor Col=FLinearColor::White){DrawText(T,Col,X,Y,GEngine->GetSmallFont(),Scale,false);};
    auto Bar=[&](const FString& L,float V,float X,float Y,FLinearColor Color){Text(L+FString::Printf(TEXT("  %d%%"),FMath::RoundToInt(V)),X,Y);DrawRect(FLinearColor(.12,.15,.2,1),X,Y+17,168,6);DrawRect(Color,X,Y+17,1.68*FMath::Clamp(V,0.f,100.f),6);};
    if(!G->bMap&&!G->bClub&&!G->bJournal){if(auto* PC=Cast<APlayerController>(G->Player()->GetController())){
        auto Marker=[&](FVector Location,const FString& Name,FLinearColor Color){FVector2D Screen;if(PC->ProjectWorldLocationToScreen(Location,Screen)&&Screen.X>10&&Screen.X<W-130&&Screen.Y>15&&Screen.Y<H-125)Text(Name,Screen.X-35,Screen.Y,.9f,Color);};
        for(const auto& Citizen:G->VisibleCitizens)if(Citizen.IsValid()&&S->Citizens.IsValidIndex(Citizen->CitizenIndex)&&FVector::Dist2D(Citizen->GetActorLocation(),G->Player()->GetActorLocation())<1400.f){const auto& C=S->Citizens[Citizen->CitizenIndex];Marker(Citizen->GetActorLocation()+FVector(0,0,125),C.Name+(C.Recruited?TEXT(" / Settler"):TEXT("")),Ivory);}
        for(const auto* Z:G->Infected)if(IsValid(Z)&&Z->bStriking&&FVector::Dist2D(Z->GetActorLocation(),G->Player()->GetActorLocation())<2000.f)Marker(Z->GetActorLocation()+FVector(0,0,125),TEXT("! STRIKE"),Red);
        for(const auto& Item:G->Loot)if(Item.Actor.IsValid()&&Item.Kind!=TEXT("tree")&&FVector::Dist2D(Item.Actor->GetActorLocation(),G->Player()->GetActorLocation())<700.f)Marker(Item.Actor->GetActorLocation()+FVector(0,0,120),TEXT("SUPPLIES"),Cyan);
    }}
    DrawRect(Panel,22,22,270,216);DrawRect(Cyan,22,22,4,216);Text(TEXT("SWAY / AFTERLIGHT"),38,34,1.8,Ivory);Text(FString::Printf(TEXT("DAY %02d    %02d:00     LV %d"),S->Day,(int)S->Hour,1+S->XP/100),38,66,1.15,Cyan);
    Bar(TEXT("HEALTH"),S->Health,38,95,Red);Bar(TEXT("HUNGER"),S->Hunger,38,127,Ivory);Bar(TEXT("THIRST"),S->Thirst,38,159,Cyan);Bar(TEXT("STAMINA"),G->Player()->Stamina,38,191,FLinearColor(.45,.85,.38));
    DrawRect(Panel,W-280,22,258,190);Text(TEXT("BACKPACK"),W-262,34,1.5f,Cyan);
    Text(FString::Printf(TEXT("Timber %d      Food %d"),S->Timber,S->Food),W-262,67,1.15);Text(FString::Printf(TEXT("Water %d       Bandages %d"),S->Water,S->Bandages),W-262,91,1.15);Text(FString::Printf(TEXT("Scrap $%d    Survivors %d"),S->Cash,S->Survivors),W-262,115,1.15);Text(FString::Printf(TEXT("XP %d       Club %d"),S->XP,S->Credits),W-262,139,1.15f);Text(FString::Printf(TEXT("Parts %d   Med %d   Gear %d"),S->Parts,S->Medicine,S->WeaponTier),W-262,166,1.05f,Cyan);
    DrawRect(Panel,22,H-106,W-44,84);
    Text(TEXT("WASD Move   /   Shift Sprint   /   Space Jump   /   E Loot   /   LMB Melee   /   V Camera"),38,H-94,1.1,Ivory);
    Text(TEXT("1 Food   2 Water   3 Heal   |   F1 Cabin   F2 Farm   F3 Shop   F4 Recruit   F5 Save   F6 Cards"),38,H-67,1.05);
    Text(G->Nearby(),38,H-40,1.15,Cyan);
    if(G->NoticeTimer>0){DrawRect(Panel,W*.23,H*.73,W*.54,50);Text(G->Notice,W*.25,H*.74,1.2,Ivory);}
    if(S->Health<=0){DrawRect(Panel,W*.25,H*.35,W*.5,110);Text(TEXT("YOUR JOURNEY ENDS HERE"),W*.29,H*.39,2,Red);Text(TEXT("Restart the level or remove the local save to begin again."),W*.29,H*.44,1.1);}
    Text(G->RegionLabel()+TEXT(" | ")+G->Weather,W*.32,28,1.2,Ivory);
    Text(FString::Printf(TEXT("Fatigue %d%%  Hygiene %d%%  Reputation %d"),FMath::RoundToInt(S->Fatigue),FMath::RoundToInt(S->Hygiene),FMath::RoundToInt(S->Reputation)),W*.32,49,1.0,Cyan);
    Text(TEXT("M Map   Tab Journal   T Talk   C Craft   P Role   U Upgrade   Ctrl Sneak   Alt Dodge"),38,H-125,1.f,Cyan);
    DrawRect(Panel,22,254,270,103);Text(G->ContractTitle(),38,264,.95f,Ivory);Text(G->ContractProgress(),38,288,1.f,Cyan);Bar(TEXT("THREAT"),G->Threat,38,314,Red);
    if(G->bJournal){DrawRect(Panel,W*.16f,H*.14f,W*.68f,H*.67f);float X=W*.19f,Y=H*.18f;Text(TEXT("SETTLEMENT JOURNAL"),X,Y,1.85f,Cyan);Text(G->ContractTitle(),X,Y+46,1.35f,Ivory);Text(G->ContractProgress(),X,Y+80,1.16f);Text(G->CanClaimContract()?TEXT("F7 Claim contract reward"):TEXT("Complete the objective to unlock the reward"),X,Y+112,1.15f,Cyan);Text(FString::Printf(TEXT("Level %d   Morale %d%%   Settlers %d"),S->SettlementLevel,FMath::RoundToInt(S->Morale),S->Survivors),X,Y+170,1.15f);Text(FString::Printf(TEXT("Farmers %d   Medics %d   Guards %d"),G->CountSettlers(0),G->CountSettlers(1),G->CountSettlers(2)),X,Y+206,1.15f);Text(FString::Printf(TEXT("Cabins %d   Farms %d   Posts %d"),G->CountBuildings(TEXT("Cabin")),G->CountBuildings(TEXT("Farm")),G->CountBuildings(TEXT("TradePost"))),X,Y+242,1.15f);Text(TEXT("P assign nearby settler | C craft at trading post | U upgrade"),X,Y+282,1.05f,Ivory);Text(TEXT("B Buy  N Sell  K Work  R Rest  Y Wash | Tab / Esc close"),X,Y+320,1.05f,Cyan);}
    if(G->bMap){DrawRect(Panel,W*.12,H*.08,W*.76,H*.80);float MX=W*.15,MY=H*.12,MW=W*.70,MH=H*.62;
        Text(TEXT("MEXICO / AFTERLIGHT  -  32 REGIONAL HUBS"),MX,MY,1.7,Ivory);
        for(int32 J=0;J<G->Regions.Num();J++){const auto& R=G->Regions[J];float X=MX+(R.Tile.X+18)/36.f*MW,Y=MY+55+(R.Tile.Y+12)/24.f*MH;
            DrawRect(J==G->TravelSelection?Cyan:Ivory,X,Y,7,7);Text(FString::FromInt(J+1),X+9,Y-4,.8,J==G->TravelSelection?Cyan:Ivory);}
        if(G->Regions.IsValidIndex(G->TravelSelection)){const auto& R=G->Regions[G->TravelSelection];Text(FString::Printf(TEXT("%d. %s / %s / %s"),G->TravelSelection+1,*R.Name,*R.Capital,*R.Biome),MX,MY+MH+66,1.2,Cyan);}
        Text(TEXT("[ Previous  ] Next  Enter travel (50 scrap)  |  M Close"),MX,MY+MH+90,1.05,Ivory);
    }
    if(G->bClub){DrawRect(Panel,W*.25,H*.2,W*.5,H*.55);float X=W*.28,Y=H*.25;Text(TEXT("AFTERLIGHT SOCIAL CLUB"),X,Y,1.8,Cyan);Text(TEXT("Fictional credits only - no purchases or payouts."),X,Y+40,1.1,Ivory);Text(FString::Printf(TEXT("Balance: %d  |  Stake: 25"),S->Credits),X,Y+72,1.2);Text(TEXT("DEALER  ")+G->Cards(G->Dealer,G->bHand),X,Y+110,1.6);Text(TEXT("YOU  ")+G->Cards(G->Hand)+FString::Printf(TEXT("  (%d)"),G->Score(G->Hand)),X,Y+157,1.6,Ivory);Text(G->ClubResult,X,Y+208,1.2,Cyan);Text(TEXT("G Deal  /  H Hit  /  J Stand  /  F6 Close"),X,Y+250,1.1);}
}
