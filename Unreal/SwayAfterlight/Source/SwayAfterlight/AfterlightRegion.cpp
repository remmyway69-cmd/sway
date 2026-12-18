#include "Afterlight.h"
#include "Engine/World.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/StaticMesh.h"
#include "Components/StaticMeshComponent.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"

namespace {
constexpr float Cell=100000.f; // 1 km, UE centimeters
AAfterlightMode* RegionMode(const AActor* Actor){return Actor->GetWorld()->GetAuthGameMode<AAfterlightMode>();}
float Distance2D(FVector A,FVector B){return FVector::Dist2D(A,B);}
}
FIntPoint AAfterlightMode::TileFor(FVector P){return FIntPoint(FMath::FloorToInt((P.X+Cell*.5f)/Cell),FMath::FloorToInt((P.Y+Cell*.5f)/Cell));}
FVector AAfterlightMode::TileCenter(FIntPoint P){return FVector(P.X*Cell,P.Y*Cell,0);}
bool AAfterlightMode::IsRoad(FVector P)const{FVector Local=P-TileCenter(TileFor(P));return FMath::Abs(Local.X)<850||FMath::Abs(Local.Y)<750;}
void AAfterlightMode::InitRegions(){
    // Deliberately compressed fictional layout, not survey or GIS data.
    Regions={
        {TEXT("Mexico City"),TEXT("Mexico City"),TEXT("Urban"),{0,0}},
        {TEXT("State of Mexico"),TEXT("Toluca"),TEXT("Highland"),{-2,0}},
        {TEXT("Baja California"),TEXT("Mexicali"),TEXT("Desert"),{-17,-11}},
        {TEXT("Baja California Sur"),TEXT("La Paz"),TEXT("Coast"),{-15,-6}},
        {TEXT("Sonora"),TEXT("Hermosillo"),TEXT("Desert"),{-12,-10}},
        {TEXT("Chihuahua"),TEXT("Chihuahua"),TEXT("Desert"),{-8,-10}},
        {TEXT("Coahuila"),TEXT("Saltillo"),TEXT("Desert"),{-3,-9}},
        {TEXT("Nuevo Leon"),TEXT("Monterrey"),TEXT("Industrial"),{0,-9}},
        {TEXT("Tamaulipas"),TEXT("Ciudad Victoria"),TEXT("Coast"),{3,-7}},
        {TEXT("Sinaloa"),TEXT("Culiacan"),TEXT("Coast"),{-10,-6}},
        {TEXT("Durango"),TEXT("Durango"),TEXT("Highland"),{-6,-6}},
        {TEXT("Zacatecas"),TEXT("Zacatecas"),TEXT("Highland"),{-4,-4}},
        {TEXT("San Luis Potosi"),TEXT("San Luis Potosi"),TEXT("Highland"),{0,-5}},
        {TEXT("Nayarit"),TEXT("Tepic"),TEXT("Coast"),{-9,-3}},
        {TEXT("Jalisco"),TEXT("Guadalajara"),TEXT("Urban"),{-7,-1}},
        {TEXT("Aguascalientes"),TEXT("Aguascalientes"),TEXT("Highland"),{-5,-2}},
        {TEXT("Guanajuato"),TEXT("Guanajuato"),TEXT("Industrial"),{-3,-2}},
        {TEXT("Queretaro"),TEXT("Queretaro"),TEXT("Industrial"),{-1,-3}},
        {TEXT("Hidalgo"),TEXT("Pachuca"),TEXT("Highland"),{1,-2}},
        {TEXT("Colima"),TEXT("Colima"),TEXT("Coast"),{-7,2}},
        {TEXT("Michoacan"),TEXT("Morelia"),TEXT("Highland"),{-4,2}},
        {TEXT("Morelos"),TEXT("Cuernavaca"),TEXT("Tropical"),{0,2}},
        {TEXT("Tlaxcala"),TEXT("Tlaxcala"),TEXT("Highland"),{3,-1}},
        {TEXT("Puebla"),TEXT("Puebla"),TEXT("Urban"),{3,1}},
        {TEXT("Veracruz"),TEXT("Xalapa"),TEXT("Tropical"),{5,-1}},
        {TEXT("Guerrero"),TEXT("Chilpancingo"),TEXT("Coast"),{-1,5}},
        {TEXT("Oaxaca"),TEXT("Oaxaca"),TEXT("Highland"),{4,5}},
        {TEXT("Tabasco"),TEXT("Villahermosa"),TEXT("Tropical"),{9,3}},
        {TEXT("Chiapas"),TEXT("Tuxtla Gutierrez"),TEXT("Tropical"),{9,7}},
        {TEXT("Campeche"),TEXT("Campeche"),TEXT("Tropical"),{12,1}},
        {TEXT("Yucatan"),TEXT("Merida"),TEXT("Coast"),{15,-2}},
        {TEXT("Quintana Roo"),TEXT("Chetumal"),TEXT("Coast"),{17,3}}
    };
}
int32 AAfterlightMode::NearestRegion(FIntPoint Key)const{
    int32 Best=0;int64 D=MAX_int64;for(int32 I=0;I<Regions.Num();I++){FIntPoint V=Regions[I].Tile-Key;int64 N=int64(V.X)*V.X+int64(V.Y)*V.Y;if(N<D){D=N;Best=I;}}return Best;
}
FString AAfterlightMode::RegionLabel()const{
    if(!Player()||!Regions.Num())return TEXT("Mexico");
    return Regions[NearestRegion(TileFor(Player()->GetActorLocation()))].Name;
}
void AAfterlightMode::InitCitizens(){
    if(!State||State->Citizens.Num()==Regions.Num()*12)return;
    State->Citizens.Reset();FRandomStream Rand(42731);
    const TCHAR* Names[]={TEXT("Luna"),TEXT("Mateo"),TEXT("Sofia"),TEXT("Diego"),TEXT("Valeria"),TEXT("Andres"),TEXT("Camila"),TEXT("Emilio"),TEXT("Lucia"),TEXT("Rafael"),TEXT("Elena"),TEXT("Nicolas")};
    const TCHAR* Surnames[]={TEXT("Rivera"),TEXT("Cruz"),TEXT("Morales"),TEXT("Vega"),TEXT("Santos"),TEXT("Reyes")};
    const TCHAR* Jobs[]={TEXT("Merchant"),TEXT("Farmer"),TEXT("Medic"),TEXT("Mechanic"),TEXT("Courier"),TEXT("Builder")};
    const TCHAR* Traits[]={TEXT("Friendly"),TEXT("Cautious"),TEXT("Ambitious"),TEXT("Reserved")};
    for(int32 R=0;R<Regions.Num();R++)for(int32 J=0;J<12;J++){
        FAfterlightCitizen C;C.Region=R;C.Family=R*6+J/2;C.Name=FString(Names[(J+R)%12])+TEXT(" ")+Surnames[(R+J/2)%6];C.Job=Jobs[J%6];C.Personality=Traits[Rand.RandRange(0,3)];C.Activity=TEXT("Going to work");
        FVector Origin=TileCenter(Regions[R].Tile);const float Side=J%2?1.f:-1.f;
        C.Home=Origin+FVector(Side*670,2000-(J/2)*1300,100);
        C.Work=Origin+FVector(Side*660,-500+(J%6)*950,100);C.Market=Origin+FVector(650,0,100);
        C.Cash=Rand.RandRange(50,220);C.Mood=Rand.FRandRange(65,90);State->Citizens.Add(C);
    }
}
void AAfterlightMode::Track(AActor* Actor,FIntPoint Key){if(IsValid(Actor))Chunks.FindOrAdd(Key).Add(Actor);}
void AAfterlightMode::UnloadChunk(FIntPoint Key){
    if(auto* Actors=Chunks.Find(Key)){for(auto& A:*Actors)if(A.IsValid())A->Destroy();Chunks.Remove(Key);}
    Loot.RemoveAll([](const FAfterlightLoot& L){return !L.Actor.IsValid();});
    VisibleCitizens.RemoveAll([](const TWeakObjectPtr<AAfterlightCitizenActor>& A){return !A.IsValid();});
    Infected.RemoveAll([](AAfterlightInfected* A){return !IsValid(A);});
}
void AAfterlightMode::UpdateChunks(bool bForce){
    if(!Player()||!Regions.Num())return;
    FIntPoint Key=TileFor(Player()->GetActorLocation());
    if(FMath::Abs(Key.X)>18||FMath::Abs(Key.Y)>12){FIntPoint Safe(FMath::Clamp(Key.X,-18,18),FMath::Clamp(Key.Y,-12,12));Player()->SetActorLocation(TileCenter(Safe)+FVector(0,900,110),false,nullptr,ETeleportType::TeleportPhysics);Key=Safe;}
    if(!bForce&&Key==CurrentChunk)return;CurrentChunk=Key;
    TArray<FIntPoint> Gone;for(auto& Pair:Chunks)if(FMath::Abs(Pair.Key.X-Key.X)>1||FMath::Abs(Pair.Key.Y-Key.Y)>1)Gone.Add(Pair.Key);
    for(auto& K:Gone)UnloadChunk(K);
    // Build neighbor floors before movement reaches the seam; only nine cells live.
    for(int32 DX=-1;DX<=1;DX++)for(int32 DY=-1;DY<=1;DY++){
        FIntPoint K(Key.X+DX,Key.Y+DY);if(FMath::Abs(K.X)>18||FMath::Abs(K.Y)>12||Chunks.Contains(K))continue;GenerateChunk(K);
    }
}
void AAfterlightMode::GenerateChunk(FIntPoint Key){
    GenerationKey=Key;Chunks.FindOrAdd(Key);
    FVector O=TileCenter(Key);int32 R=NearestRegion(Key);const auto& Info=Regions[R];const FString B=Info.Biome;
    bool Desert=B==TEXT("Desert"),Coast=B==TEXT("Coast"),Tropical=B==TEXT("Tropical"),Urban=B==TEXT("Urban")||B==TEXT("Industrial");
    FLinearColor Ground=Desert?FLinearColor(.57,.36,.17):Coast?FLinearColor(.38,.34,.18):Tropical?FLinearColor(.065,.25,.10):FLinearColor(.15,.29,.13);
    Block(O+FVector(0,0,-55),FVector(1000,1000,1),Ground);
    Block(O+FVector(0,0,-3),FVector(10,1000,.06),FLinearColor(.075,.09,.11));
    Block(O+FVector(0,0,-2),FVector(1000,8,.07),FLinearColor(.075,.09,.11));
    FRandomStream Rand(Key.X*73856093+Key.Y*19349663+381);
    FString TileId=FString::Printf(TEXT("%d_%d"),Key.X,Key.Y);
    bool Hub=Info.Tile==Key;
    if(Hub){
        PopulateDistrict(O,R,Urban);
        for(int32 Side:{-1,1})for(int32 Row=0;Row<(Urban?10:7);Row++){
            FVector P=O+FVector(Side*(1280+(Row%2)*180),3100-Row*1180,0);if(FMath::Abs(P.Y-O.Y)<800)continue;
            FString Kind=Row%3==1?TEXT("SM_TradePost"):TEXT("SM_Cabin");
            if(auto* A=Prop(Kind,P,FRotator(0,Side>0?-90:90,0)))AddLoot(A,TileId+FString::Printf(TEXT("_house_%d_%d"),Side,Row),TEXT("home"));
            if(Row%2==0)Prop(TEXT("SM_Van"),O+FVector(Side*400,P.Y-O.Y+230,0),FRotator(0,Side*4,0));
            if(auto* C=Prop(TEXT("SM_Crate"),O+FVector(Side*800,P.Y-O.Y+300,18),FRotator(0,Row*33,0),FVector(1),true))AddLoot(C,TileId+FString::Printf(TEXT("_crate_%d_%d"),Side,Row),TEXT("crate"));
        }
        // Street markings and farms / warehouse yards add recognizable local districts.
        for(int32 Y=-5200;Y<=5200;Y+=600)Block(O+FVector(0,Y,4),FVector(.12,2,.02),FLinearColor(.84,.76,.53));
        for(int32 J=0;J<3;J++)Prop(TEXT("SM_Farm"),O+FVector(-4300,J*950-3100,0));
        if(Urban)for(int32 J=0;J<5;J++)Prop(TEXT("SM_TradePost"),O+FVector(4200,J*1200-3000,0),FRotator(0,-90,0),FVector(1.35,1.5,1.5));
        for(int32 J=0;J<12;J++){
            int32 I=R*12+J;if(!State->Citizens.IsValidIndex(I))continue;
            FActorSpawnParameters Params;Params.SpawnCollisionHandlingOverride=ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;
            if(auto* A=GetWorld()->SpawnActor<AAfterlightCitizenActor>(State->Citizens[I].Home,FRotator::ZeroRotator,Params)){A->CitizenIndex=I;VisibleCitizens.Add(A);Track(A,Key);}
        }
        for(int32 J=0;J<(Urban?10:6);J++){
            FVector P=O+FVector((J%2?1:-1)*(1800+Rand.FRandRange(0,1500)),Rand.FRandRange(J<3?-1400:-5200,J<3?1000:-2000),110);
            FActorSpawnParameters Params;Params.SpawnCollisionHandlingOverride=ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButDontSpawnIfColliding;
            const FString Id=TileId+FString::Printf(TEXT("_infected_%d"),J);if(!State->DefeatedInfected.Contains(Id))if(auto* Z=GetWorld()->SpawnActor<AAfterlightInfected>(P,FRotator::ZeroRotator,Params)){Z->PersistentId=Id;Infected.Add(Z);Track(Z,Key);}
        }
    }
    // Roadside rural stops provide places to scavenge between the main hubs.
    if(!Hub&&(Key.X+Key.Y)%2==0){
        FVector PO=O+FVector(1700,2100,0);
        if(auto* A=Prop(TEXT("SM_Cabin"),PO,FRotator(0,-90,0)))AddLoot(A,TileId+TEXT("_rural"),TEXT("home"));
        Prop(TEXT("SM_Farm"),PO+FVector(900,0,0));
        if(auto* A=Prop(TEXT("SM_Crate"),PO+FVector(-550,300,18)))AddLoot(A,TileId+TEXT("_roadstop"),TEXT("crate"));
    }
    // Small landscape districts and distinct regional palettes.
    if(Coast||Tropical){Block(O+FVector(23000,-25000,-2),FVector(110,85,.05),FLinearColor(.03,.29,.38));}
    if(Desert||B==TEXT("Highland"))for(int32 J=0;J<9;++J){
        FVector P=O+FVector(Rand.FRandRange(9000,42000),Rand.FRandRange(9000,42000),0);
        if(!IsRoad(P))Block(P+FVector(0,0,260),FVector(8+Rand.FRandRange(0,10),8+Rand.FRandRange(0,10),5),Desert?FLinearColor(.48,.25,.12):FLinearColor(.25,.32,.24));
    }
    // Terrain variation is stylized, not externally sourced geography.
    const int32 Trees=Desert?12:Tropical?75:46;
    for(int32 J=0;J<Trees;J++){
        FVector P=O+FVector(Rand.FRandRange(-47000,47000),Rand.FRandRange(-47000,47000),0);
        if(IsRoad(P)||(Hub&&Distance2D(O,P)<6500))continue;
        if(auto* A=Prop(TEXT("SM_Tree"),P,FRotator(0,Rand.FRandRange(0,360),0),FVector(Desert?.65:Rand.FRandRange(.8,1.55))))AddLoot(A,TileId+FString::Printf(TEXT("_tree_%d"),J),TEXT("tree"));
    }
    if(Hub)for(int32 J=0;J<3;J++)if(auto* A=Prop(TEXT("SM_Tree"),O+FVector(-2200,900+J*650,0)))AddLoot(A,TileId+FString::Printf(TEXT("_starter_%d"),J),TEXT("tree"));
    for(const auto& Build:State->Buildings)if(TileFor(Build.Position)==Key)SpawnBuilding(Build);
    GenerationKey=FIntPoint(999,999);
}
void AAfterlightMode::NewDay(){
    State->Day++;State->Credits+=25;
    Weather=State->Day%5==0?TEXT("Storm"):State->Day%3==0?TEXT("Rain"):TEXT("Clear");
    ApplySettlementDay();
    for(auto& C:State->Citizens)if(C.Job==TEXT("Merchant"))C.Meals=FMath::Max(3,C.Meals);
    Save();
}
void AAfterlightMode::AdvanceTime(float Hours){
    // Batch at 12-minute increments to preserve schedules during travel and rest.
    while(Hours>0.0001f){float Step=FMath::Min(Hours,.2f);Hours-=Step;State->Hour+=Step;CitizenClock+=Step;
        if(State->Hour>=24){State->Hour-=24;NewDay();}
        if(CitizenClock>=.2f){SimulateCitizens(CitizenClock);CitizenClock=0;}
    }
}
void AAfterlightMode::SimulateCitizens(float Hours){
    if(!State)return;
    float H=FMath::Fmod(State->Hour+24.f,24.f);
    for(auto& C:State->Citizens){
        C.Hunger=FMath::Max(0.f,C.Hunger-Hours*3.2f);C.Thirst=FMath::Max(0.f,C.Thirst-Hours*4.8f);
        C.Hygiene=FMath::Max(0.f,C.Hygiene-Hours*2.0f);
        if(H<6||H>=22||C.Energy<18){C.Activity=TEXT("Sleeping");C.Energy=FMath::Min(100.f,C.Energy+Hours*14);}
        else if(C.Hunger<35||C.Thirst<40){
            C.Activity=TEXT("Buying groceries");
            if(C.Meals>0){C.Meals--;C.Hunger=FMath::Min(100.f,C.Hunger+50);C.Thirst=FMath::Min(100.f,C.Thirst+55);}
            else if(C.Cash>=12){C.Cash-=12;C.Meals+=3;}
        }else if(C.Health<50){C.Activity=TEXT("Recovering");C.Health=FMath::Min(100.f,C.Health+Hours*5);}
        else if(C.Hygiene<30){C.Activity=TEXT("Washing");C.Hygiene=FMath::Min(100.f,C.Hygiene+Hours*32);}
        else if(H>=7&&H<17){
            C.Activity=C.Job==TEXT("Settler")?TEXT("Settlement work"):TEXT("Working");
            C.Energy=FMath::Max(0.f,C.Energy-Hours*5);
            C.Cash+=FMath::Max(0,FMath::RoundToInt(Hours*(C.Personality==TEXT("Ambitious")?16:11)));
        }else{C.Activity=TEXT("Socializing");C.Energy=FMath::Max(0.f,C.Energy-Hours*2);C.Mood=FMath::Min(100.f,C.Mood+Hours*3);}
        if(C.Hunger<12||C.Thirst<12){C.Health=FMath::Max(1.f,C.Health-Hours*3);C.Mood=FMath::Max(0.f,C.Mood-Hours*5);}
        else C.Health=FMath::Min(100.f,C.Health+Hours*.5f);
    }
    // Family pairs share food if a member is in need.
    for(int32 I=0;I+1<State->Citizens.Num();I+=2){auto& A=State->Citizens[I];auto& B=State->Citizens[I+1];if(A.Family!=B.Family)continue;
        if(A.Hunger<25&&B.Meals>1){B.Meals--;A.Meals++;A.Mood=FMath::Min(100.f,A.Mood+3);}
        else if(B.Hunger<25&&A.Meals>1){A.Meals--;B.Meals++;B.Mood=FMath::Min(100.f,B.Mood+3);}
    }
}
AAfterlightCitizenActor::AAfterlightCitizenActor(){
    PrimaryActorTick.bCanEverTick=true;
    GetCapsuleComponent()->InitCapsuleSize(34,92);
    GetCharacterMovement()->bRunPhysicsWithNoController=true;
    GetCharacterMovement()->bOrientRotationToMovement=true;GetCharacterMovement()->RotationRate=FRotator(0,420,0);
    GetCharacterMovement()->MaxWalkSpeed=175;
    Visual=CreateDefaultSubobject<UStaticMeshComponent>(TEXT("CitizenVisual"));Visual->SetupAttachment(RootComponent);
    Visual->SetRelativeLocation(FVector(0,0,-92));Visual->SetRelativeRotation(FRotator(0,-90,0));Visual->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}
void AAfterlightCitizenActor::BeginPlay(){Super::BeginPlay();Visual->SetStaticMesh(AAfterlightMode::ResolveMesh(TEXT("SM_Survivor")));AAfterlightMode::ApplyCharacterArt(this,Visual,TEXT("Citizen"));}
void AAfterlightCitizenActor::Tick(float DT){
    Super::Tick(DT);auto* G=RegionMode(this);if(!G||!G->State||G->bClub||G->bMap||G->bJournal||!G->State->Citizens.IsValidIndex(CitizenIndex))return;
    auto& C=G->State->Citizens[CitizenIndex];FVector Target=C.Home;bool Danger=false;
    for(auto* Z:G->Infected)if(IsValid(Z)&&Distance2D(GetActorLocation(),Z->GetActorLocation())<650){
        Danger=true;Target=GetActorLocation()+(GetActorLocation()-Z->GetActorLocation()).GetSafeNormal2D()*900;break;
    }
    if(!Danger){if(C.Activity.Contains(TEXT("work"))||C.Activity==TEXT("Working"))Target=C.Work;else if(C.Activity==TEXT("Buying groceries")||C.Activity==TEXT("Socializing"))Target=C.Market; }
    // Route along street toward home/work; character movement blocks collisions.
    FVector Delta=Target-GetActorLocation();GetCharacterMovement()->MaxWalkSpeed=Danger?370:175;
    if(Delta.Size2D()>95){
        FVector Direction=Delta.GetSafeNormal2D();FHitResult Hit;FCollisionQueryParams Q;Q.AddIgnoredActor(this);
        if(GetWorld()->LineTraceSingleByChannel(Hit,GetActorLocation(),GetActorLocation()+Direction*160,ECC_Visibility,Q))
            Direction=FVector(-Direction.Y,Direction.X,0);
        AddMovementInput(Direction,1);
    }
    if(Danger)C.Mood=FMath::Max(0.f,C.Mood-DT*.15f);
    Visual->SetRelativeLocation(FVector(0,0,-92+(GetVelocity().SizeSquared2D()>100?FMath::Abs(FMath::Sin(GetWorld()->GetTimeSeconds()*8))*2:0)));
}
int32 AAfterlightMode::NearbyCitizen(float Range)const{
    if(!Player()||!State)return INDEX_NONE;int32 Result=INDEX_NONE;
    for(const auto& W:VisibleCitizens)if(W.IsValid()){float D=Distance2D(W->GetActorLocation(),Player()->GetActorLocation());if(D<Range&&State->Citizens.IsValidIndex(W->CitizenIndex)){Range=D;Result=W->CitizenIndex;}}
    return Result;
}
void AAfterlightMode::ToggleMap(){if(bClub||bJournal||!State)return;bMap=!bMap;if(bMap)TravelSelection=NearestRegion(TileFor(Player()->GetActorLocation()));}
void AAfterlightMode::SelectRegion(int32 Offset){if(bMap&&Regions.Num())TravelSelection=(TravelSelection+Offset+Regions.Num())%Regions.Num();}
void AAfterlightMode::TravelToRegion(){
    if(!bMap||!State||!Player()||State->Health<=0||!Regions.IsValidIndex(TravelSelection))return;
    if(State->Cash<50){Message(TEXT("Travel costs 50 scrap."));return;}
    State->Cash-=50;State->Fatigue=FMath::Min(100.f,State->Fatigue+12);AdvanceTime(2);
    Player()->SetActorLocation(TileCenter(Regions[TravelSelection].Tile)+FVector(0,900,120),false,nullptr,ETeleportType::TeleportPhysics);
    bMap=false;UpdateChunks(true);Message(TEXT("Arrived: ")+Regions[TravelSelection].Capital);Save();
}
void AAfterlightMode::TalkToCitizen(){
    if(!State||bClub||bMap||bJournal||State->Health<=0)return;
    int32 I=NearbyCitizen();if(!State->Citizens.IsValidIndex(I)){Message(TEXT("Approach a person to talk."));return;}
    auto& C=State->Citizens[I];if(C.LastTalkDay!=State->Day||State->Hour-C.LastTalkHour>=.5f){C.Talks++;C.LastTalkDay=State->Day;C.LastTalkHour=State->Hour;C.Trust=FMath::Min(100.f,C.Trust+(C.Personality==TEXT("Friendly")?9.f:5.f));C.Mood=FMath::Min(100.f,C.Mood+1);}
    Message(FString::Printf(TEXT("%s | %s, %s | %s | Trust %d | Health %d | Cash %d"),*C.Name,*C.Job,*C.Personality,*C.Activity,FMath::RoundToInt(C.Trust),FMath::RoundToInt(C.Health),C.Cash));Save();
}
void AAfterlightMode::BuyMeal(){
    if(!State||bClub||bMap||bJournal||State->Health<=0)return;int32 I=NearbyCitizen();if(!State->Citizens.IsValidIndex(I)||State->Citizens[I].Job!=TEXT("Merchant")){Message(TEXT("Buy from a nearby merchant."));return;}
    auto& C=State->Citizens[I];int32 Price=C.Trust>=40?10:15;
    if(State->Cash<Price||C.Meals<1){Message(TEXT("Not enough cash or merchant supplies."));return;}
    C.Meals--;C.Cash+=Price;State->Cash-=Price;State->Food++;State->Water++;State->Reputation=FMath::Min(100.f,State->Reputation+.5f);Message(TEXT("Bought food and water."));Save();
}
void AAfterlightMode::SellTimber(){
    if(!State||bClub||bMap||bJournal||State->Health<=0)return;int32 I=NearbyCitizen();if(!State->Citizens.IsValidIndex(I)||State->Citizens[I].Job!=TEXT("Merchant")){Message(TEXT("Find a merchant."));return;}
    auto& C=State->Citizens[I];if(State->Timber<5||C.Cash<30){Message(TEXT("Need 5 timber and a merchant with cash."));return;}
    State->Timber-=5;State->Cash+=30;C.Cash-=30;C.Trust=FMath::Min(100.f,C.Trust+3);Message(TEXT("Sold 5 timber for 30 scrap."));Save();
}
void AAfterlightMode::WorkShift(){
    if(!State||bClub||bMap||bJournal||State->Health<=0)return;int32 I=NearbyCitizen();
    if(!State->Citizens.IsValidIndex(I)||State->Citizens[I].Activity!=TEXT("Working")){Message(TEXT("Find a working citizen between 7 and 17."));return;}
    auto& C=State->Citizens[I];if(State->LastWorkDay==State->Day||State->Fatigue>75||C.Cash<30){Message(TEXT("One shift per day; rest first or find an employer with cash."));return;}
    C.Cash-=30;State->Cash+=30;State->LastWorkDay=State->Day;State->JobsCompleted++;State->Fatigue+=18;AdvanceTime(2);State->XP+=20;C.Trust=FMath::Min(100.f,C.Trust+8);State->Reputation=FMath::Min(100.f,State->Reputation+2);Message(TEXT("Completed a paid shift."));Save();
}
void AAfterlightMode::Rest(){
    if(!State||bClub||bMap||bJournal||State->Health<=0)return;bool Home=false;
    for(const auto& B:State->Buildings)if(B.Kind==TEXT("Cabin")&&Distance2D(Player()->GetActorLocation(),B.Position)<650){Home=true;break;}
    if(!Home){Message(TEXT("Rest at your own cabin."));return;}
    State->Fatigue=FMath::Max(0.f,State->Fatigue-50);AdvanceTime(4);Player()->Stamina=100;State->Health=FMath::Min(100.f,State->Health+8);Message(TEXT("Rested at your cabin."));Save();
}
void AAfterlightMode::Wash(){
    if(!State||bClub||bMap||bJournal||State->Health<=0)return;if(State->Water<1){Message(TEXT("Need a bottle of water to wash."));return;}
    State->Water--;State->Hygiene=FMath::Min(100.f,State->Hygiene+60);Message(TEXT("Cleaned up."));Save();
}
