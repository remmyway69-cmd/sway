#include "Afterlight.h"
#include "Animation/AnimInstance.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Misc/ConfigCacheIni.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "NiagaraFunctionLibrary.h"
#include "NiagaraSystem.h"
#include "Sound/SoundBase.h"

namespace {
const TCHAR* GAfterlightAssetConfigSection=TEXT("Afterlight.Assets");
FString FindAfterlightArtPath(const FString& Key){
    FString Path;
    if(GConfig) GConfig->GetString(GAfterlightAssetConfigSection,*Key,Path,GGameIni);
    return Path;
}
bool CanUseAfterlightGameplay(const AAfterlightMode* G){
    return G&&G->State&&G->Player()&&G->State->Health>0&&!G->bClub&&!G->bMap&&!G->bJournal;
}
}

UStaticMesh* AAfterlightMode::ResolveMesh(const FString& Name){
    const FString Override=FindAfterlightArtPath(Name);
    if(!Override.IsEmpty()) if(auto* M=LoadObject<UStaticMesh>(nullptr,*Override)) return M;
    return LoadObject<UStaticMesh>(nullptr,*FString::Printf(TEXT("/Game/Afterlight/Meshes/%s.%s"),*Name,*Name));
}
bool AAfterlightMode::ApplyCharacterArt(ACharacter* Character,UStaticMeshComponent* Fallback,const FString& AfterlightRoleKey){
    if(!Character||!Fallback)return false;
    const FString MeshPath=FindAfterlightArtPath(AfterlightRoleKey+TEXT("SkeletalMesh"));
    const FString AnimPath=FindAfterlightArtPath(AfterlightRoleKey+TEXT("AnimClass"));
    if(MeshPath.IsEmpty()||AnimPath.IsEmpty())return false;
    auto* SK=LoadObject<USkeletalMesh>(nullptr,*MeshPath);
    auto* Anim=LoadClass<UAnimInstance>(nullptr,*AnimPath);
    auto* Component=Character->GetMesh();
    if(!SK||!Anim||!Component)return false;
    Component->SetSkeletalMesh(SK);
    Component->SetRelativeLocation(FVector(0,0,-92));
    Component->SetRelativeRotation(FRotator(0,-90,0));
    Component->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Component->SetAnimInstanceClass(Anim);
    Component->SetVisibility(true);
    Fallback->SetVisibility(false);
    return true;
}
int32 AAfterlightMode::CountBuildings(const FString& Kind)const {
    int32 Count=0;
    if(State)for(const auto& B:State->Buildings)if(B.Kind==Kind)Count++;
    return Count;
}
int32 AAfterlightMode::CountSettlers(int32 AfterlightRoleKey)const {
    int32 Count=0;
    if(State)for(const auto& C:State->Citizens)if(C.Recruited&&C.AssignedRole==AfterlightRoleKey)Count++;
    return Count;
}
int32 AAfterlightMode::NearbyInfectedCount()const{
    if(!Player())return 0;
    int32 Count=0;
    for(const auto* Z:Infected)if(IsValid(Z)&&FVector::Dist2D(Z->GetActorLocation(),Player()->GetActorLocation())<2500.f)Count++;
    return Count;
}
FString AAfterlightMode::ContractTitle()const{
    switch(State->ContractIndex){
        case 0:return TEXT("A foothold: search three supply sites");
        case 1:return TEXT("Safe haven: establish a cabin");
        case 2:return TEXT("Hold the line: defeat three infected");
        case 3:return TEXT("New roots: recruit a settler");
        case 4:return TEXT("Self-sufficient: build a farm and workshop");
        case 5:return TEXT("Rebuild: reach settlement level two");
        default:return TEXT("Community rebuilt - continue exploring Mexico");
    }
}
FString AAfterlightMode::ContractProgress()const{
    switch(State->ContractIndex){
        case 0:return FString::Printf(TEXT("%d / 3 supply sites"),State->LootRuns);
        case 1:return FString::Printf(TEXT("%d / 1 cabins"),CountBuildings(TEXT("Cabin")));
        case 2:return FString::Printf(TEXT("%d / 3 infected defeated"),State->Kills);
        case 3:return FString::Printf(TEXT("%d / 1 settlers"),State->Survivors);
        case 4:return FString::Printf(TEXT("Farm %d / 1   Trading post %d / 1"),CountBuildings(TEXT("Farm")),CountBuildings(TEXT("TradePost")));
        case 5:return FString::Printf(TEXT("Settlement level %d / 2"),State->SettlementLevel);
        default:return TEXT("All founding contracts completed");
    }
}
bool AAfterlightMode::CanClaimContract()const{
    if(!State)return false;
    switch(State->ContractIndex){
        case 0:return State->LootRuns>=3;
        case 1:return CountBuildings(TEXT("Cabin"))>=1;
        case 2:return State->Kills>=3;
        case 3:return State->Survivors>=1;
        case 4:return CountBuildings(TEXT("Farm"))>=1&&CountBuildings(TEXT("TradePost"))>=1;
        case 5:return State->SettlementLevel>=2;
        default:return false;
    }
}
void AAfterlightMode::Claim(){
    if(!State||!bJournal||!CanClaimContract())return;
    const int32 Reward=80+State->ContractIndex*40;
    State->Cash+=Reward;State->XP+=100;State->Parts+=2;State->ContractIndex++;
    Message(FString::Printf(TEXT("Contract complete: +%d scrap, 100 XP, 2 parts"),Reward));
    Save();
}
void AAfterlightMode::ToggleJournal(){
    if(State&&!bClub&&!bMap&&State->Health>0)bJournal=!bJournal;
}
void AAfterlightMode::CraftGear(){
    if(!CanUseAfterlightGameplay(this))return;
    bool Workshop=false;
    for(const auto& B:State->Buildings)if(B.Kind==TEXT("TradePost")&&FVector::Dist2D(B.Position,Player()->GetActorLocation())<950.f){Workshop=true;break;}
    if(!Workshop){Message(TEXT("Build or approach your trading post to craft."));return;}
    if(State->WeaponTier<2){
        const int32 Cost=3+State->WeaponTier*3;
        if(State->Parts<Cost||State->Timber<5){Message(FString::Printf(TEXT("Upgrade needs %d parts and 5 timber"),Cost));return;}
        State->Parts-=Cost;State->Timber-=5;State->WeaponTier++;
        Message(FString::Printf(TEXT("Equipment upgraded to tier %d: more damage, wider reach"),State->WeaponTier));
    }else{
        if(State->Parts<2||State->Medicine<1){Message(TEXT("Field dressing needs 2 parts and 1 medicine"));return;}
        State->Parts-=2;State->Medicine--;State->Bandages+=3;Message(TEXT("Crafted three bandages"));
    }
    Save();
}
void AAfterlightMode::CycleRole(){
    if(!CanUseAfterlightGameplay(this))return;
    const int32 Index=NearbyCitizen(650.f);
    if(!State->Citizens.IsValidIndex(Index)||!State->Citizens[Index].Recruited){Message(TEXT("Approach a recruited settler to assign work."));return;}
    auto& C=State->Citizens[Index];
    C.AssignedRole=(C.AssignedRole+1)%3;
    const TCHAR* AfterlightRoleKey=C.AssignedRole==0?TEXT("Farmer"):C.AssignedRole==1?TEXT("Medic"):TEXT("Guard");
    Message(C.Name+TEXT(" assigned as ")+AfterlightRoleKey);Save();
}
void AAfterlightMode::UpgradeSettlement(){
    if(!CanUseAfterlightGameplay(this))return;
    if(CountBuildings(TEXT("Cabin"))<1||CountBuildings(TEXT("Farm"))<1||CountBuildings(TEXT("TradePost"))<1){Message(TEXT("Requires a cabin, farm and trading post."));return;}
    const int32 Cost=State->SettlementLevel*150;
    const int32 PartsCost=State->SettlementLevel*4;
    if(State->SettlementLevel>=5){Message(TEXT("Settlement is at its maximum level."));return;}
    if(State->Cash<Cost||State->Parts<PartsCost){Message(FString::Printf(TEXT("Upgrade requires %d scrap and %d parts"),Cost,PartsCost));return;}
    State->Cash-=Cost;State->Parts-=PartsCost;State->SettlementLevel++;State->Morale=FMath::Min(100.f,State->Morale+8.f);
    Message(FString::Printf(TEXT("Settlement level %d: greater production and defenses"),State->SettlementLevel));Save();
}
void AAfterlightMode::ApplySettlementDay(){
    if(!State)return;
    const int32 Farmers=CountSettlers(0), Medics=CountSettlers(1), Guards=CountSettlers(2);
    const int32 FoodMade=CountBuildings(TEXT("Farm"))*(3+State->SettlementLevel)+Farmers*3;
    const int32 FoodNeed=State->Survivors*2;
    const int32 WaterNeed=State->Survivors;
    const bool Shortage=State->Food+FoodMade<FoodNeed||State->Water+CountBuildings(TEXT("Farm"))<WaterNeed;
    State->Food=FMath::Max(0,State->Food+FoodMade-FoodNeed);
    State->Water=FMath::Max(0,State->Water+CountBuildings(TEXT("Farm"))-WaterNeed);
    State->Cash+=CountBuildings(TEXT("TradePost"))*(45+State->SettlementLevel*15);
    State->Bandages+=Medics;
    State->Morale=FMath::Clamp(State->Morale+(Shortage?-12.f:4.f),0.f,100.f);
    if(State->Survivors>0&&State->Day%3==0){
        const int32 Loss=FMath::Max(0,4-Guards-State->SettlementLevel);
        State->Parts=FMath::Max(0,State->Parts-Loss);
        State->Morale=FMath::Max(0.f,State->Morale-Loss*3.f);
        State->LastRaidDay=State->Day;
        Message(Loss?TEXT("Overnight raid: supplies lost. Assign guards."):TEXT("Guards protected your settlement overnight."));
    }else Message(FString::Printf(TEXT("Settlement: +%d food produced, %d consumed; morale %d"),FoodMade,FoodNeed,FMath::RoundToInt(State->Morale)));
}
void AAfterlightMode::UpdateThreat(float DT){
    if(!CanUseAfterlightGameplay(this))return;
    const float Target=FMath::Clamp(NearbyInfectedCount()*18.f+(Player()->bRunning?20.f:0.f),0.f,100.f);
    Threat=FMath::FInterpTo(Threat,Target,DT,2.f);
}
void AAfterlightMode::PopulateDistrict(FVector O,int32 RegionIndex,bool bUrban){
    const FLinearColor Concrete(.26f,.30f,.32f);
    const FLinearColor Brick(.47f,.22f,.13f);
    const FLinearColor Metal(.10f,.15f,.18f);
    const FLinearColor Trim(.85f,.59f,.23f);
    // Walkable pavement, curbs, market shelters and facade details. Kept away from existing homes.
    for(int32 Side:{-1,1}){
        Block(O+FVector(Side*650,0,7),FVector(2,104,.16f),Concrete);
        Block(O+FVector(Side*545,0,13),FVector(.12f,104,.22f),Metal);
        for(int32 Y=-4800;Y<=4800;Y+=1600){
            Block(O+FVector(Side*760,Y,195),FVector(.13f,.13f,3.9f),Metal);
            Block(O+FVector(Side*705,Y,390),FVector(1.25f,.20f,.12f),Metal);
            Block(O+FVector(Side*655,Y,380),FVector(.32f,.35f,.12f),Trim);
        }
        for(int32 J=0;J<3;++J){
            const FVector P=O+FVector(Side*3050,-3100+J*1450,0);
            Block(P+FVector(0,0,12),FVector(6,6,.24f),Concrete);
            for(int32 X:{-1,1})for(int32 Y:{-1,1})Block(P+FVector(X*250,Y*250,145),FVector(.16f,.16f,2.9f),Metal);
            Block(P+FVector(0,0,302),FVector(6.2f,6.2f,.22f),(J+RegionIndex)%2?Trim:Brick);
            Prop(TEXT("SM_Crate"),P+FVector(0,150,18));
        }
    }
    if(bUrban)for(int32 J=0;J<3;++J){
        FVector P=O+FVector(-6600,-2500+J*2200,0);
        const float Height=900.f+J*320.f;
        Block(P+FVector(0,0,Height*.5f),FVector(15,12,Height/100.f),Concrete);
        for(float Z=185;Z<Height-70;Z+=220)for(int32 Y=-450;Y<=450;Y+=300)
            Block(P+FVector(755,Y,Z),FVector(.08f,1.9f,1.35f),Metal);
        Block(P+FVector(0,0,Height+22),FVector(15.4f,12.4f,.44f),Brick);
    }
}

void AAfterlightMode::PlayFeedback(const FString& AfterlightRoleKey,FVector Position){
    const FString FXPath=FindAfterlightArtPath(AfterlightRoleKey+TEXT("FX"));
    const FString SoundPath=FindAfterlightArtPath(AfterlightRoleKey+TEXT("Sound"));
    if(!FXPath.IsEmpty())if(auto* FX=LoadObject<UNiagaraSystem>(nullptr,*FXPath))
        UNiagaraFunctionLibrary::SpawnSystemAtLocation(GetWorld(),FX,Position);
    if(!SoundPath.IsEmpty())if(auto* Sound=LoadObject<USoundBase>(nullptr,*SoundPath))
        UGameplayStatics::PlaySoundAtLocation(this,Sound,Position);
}
