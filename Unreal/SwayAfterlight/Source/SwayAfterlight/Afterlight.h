#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "GameFramework/SaveGame.h"
#include "Afterlight.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UStaticMeshComponent;
class UStaticMesh;
class AStaticMeshActor;
class AAfterlightMode;
class AAfterlightCitizenActor;
struct FAfterlightRegion {
    FString Name, Capital, Biome;
    FIntPoint Tile;
};
USTRUCT()
struct FAfterlightCitizen {
    GENERATED_BODY()
    UPROPERTY() FString Name;
    UPROPERTY() FString Job;
    UPROPERTY() FString Personality;
    UPROPERTY() FString Activity;
    UPROPERTY() int32 Region=0;
    UPROPERTY() int32 Family=0;
    UPROPERTY() float Hunger=80;
    UPROPERTY() float Thirst=80;
    UPROPERTY() float Energy=80;
    UPROPERTY() float Hygiene=80;
    UPROPERTY() float Health=100;
    UPROPERTY() float Mood=75;
    UPROPERTY() float Trust=0;
    UPROPERTY() int32 Cash=100;
    UPROPERTY() int32 Meals=3;
    UPROPERTY() int32 Talks=0;
    UPROPERTY() int32 LastTalkDay=0;
    UPROPERTY() float LastTalkHour=-10.f;
    UPROPERTY() int32 AssignedRole=0; // 0 farmer, 1 medic, 2 guard
    UPROPERTY() bool Recruited=false;
    UPROPERTY() FVector Home=FVector::ZeroVector;
    UPROPERTY() FVector Work=FVector::ZeroVector;
    UPROPERTY() FVector Market=FVector::ZeroVector;
};

USTRUCT()
struct FAfterlightBuilding {
    GENERATED_BODY()
    UPROPERTY() FString Kind;
    UPROPERTY() FVector Position = FVector::ZeroVector;
    UPROPERTY() FRotator Rotation = FRotator::ZeroRotator;
};
UCLASS()
class SWAYAFTERLIGHT_API UAfterlightSave : public USaveGame {
    GENERATED_BODY()
public:
    UPROPERTY() FVector Position = FVector(0,800,120);
    UPROPERTY() int32 Day=1;
    UPROPERTY() float Hour=8;
    UPROPERTY() float Health=100;
    UPROPERTY() float Hunger=100;
    UPROPERTY() float Thirst=100;
    UPROPERTY() int32 Timber=15;
    UPROPERTY() int32 Food=5;
    UPROPERTY() int32 Water=5;
    UPROPERTY() int32 Bandages=2;
    UPROPERTY() int32 Cash=500;
    UPROPERTY() int32 Credits=250;
    UPROPERTY() int32 XP=0;
    UPROPERTY() int32 Survivors=0;
    UPROPERTY() TArray<FAfterlightBuilding> Buildings;
    UPROPERTY() TArray<FString> Looted;
    UPROPERTY() TArray<FAfterlightCitizen> Citizens;
    UPROPERTY() float Fatigue=0;
    UPROPERTY() float Hygiene=100;
    UPROPERTY() float Reputation=0;
    UPROPERTY() int32 LastWorkDay=0;
    UPROPERTY() int32 JobsCompleted=0;
    UPROPERTY() int32 Parts=0;
    UPROPERTY() int32 Medicine=0;
    UPROPERTY() int32 WeaponTier=0;
    UPROPERTY() int32 LootRuns=0;
    UPROPERTY() int32 Kills=0;
    UPROPERTY() int32 ContractIndex=0;
    UPROPERTY() int32 SettlementLevel=1;
    UPROPERTY() float Morale=75.f;
    UPROPERTY() int32 LastRaidDay=0;
    UPROPERTY() TArray<FString> DefeatedInfected;
};
UCLASS()
class SWAYAFTERLIGHT_API AAfterlightPlayer : public ACharacter {
    GENERATED_BODY()
public:
    AAfterlightPlayer();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    virtual void SetupPlayerInputComponent(UInputComponent* Input) override;
    UPROPERTY() USpringArmComponent* Boom;
    UPROPERTY() UCameraComponent* View;
    UPROPERTY() UStaticMeshComponent* Visual;
    float Stamina=100;
    bool bRunning=false, bIsometric=false;
    bool bSneaking=false;
    float DodgeCooldown=0.f, DodgeTime=0.f;
    void Sneak(); void Dodge(); void Craft(); void AssignRole(); void Upgrade(); void Journal(); void ClaimContract();
    void MoveForward(float Value); void MoveRight(float Value);
    void Turn(float Value); void Look(float Value);
    void StartSprint(); void EndSprint();
    void Interact(); void Attack(); void Eat(); void Drink(); void Heal();
    void Cabin(); void Farm(); void TradePost(); void Recruit(); void Save();
    void Club(); void Hit(); void Stand(); void Deal(); void Camera(); void Pause();
    void WorldMap(); void PrevRegion(); void NextRegion(); void Travel();
    void Talk(); void BuyMeal(); void SellTimber(); void Work(); void Rest(); void Wash();
};
UCLASS()
class SWAYAFTERLIGHT_API AAfterlightInfected : public ACharacter {
    GENERATED_BODY()
public:
    AAfterlightInfected();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    UPROPERTY() UStaticMeshComponent* Visual;
    int32 HP=3;
    float AttackCooldown=0, Stagger=0;
    FVector WanderGoal=FVector::ZeroVector;
    float WanderClock=0;
    float AlertTime=0.f;
    float Windup=0.f;
    bool bStriking=false;
    FVector LastSeen=FVector::ZeroVector;
    FString PersistentId;
};
UCLASS()
class SWAYAFTERLIGHT_API AAfterlightCitizenActor : public ACharacter {
    GENERATED_BODY()
public:
    AAfterlightCitizenActor();
    virtual void BeginPlay() override;
    virtual void Tick(float DT) override;
    UPROPERTY() UStaticMeshComponent* Visual;
    int32 CitizenIndex=INDEX_NONE;
};
struct FAfterlightLoot {
    TWeakObjectPtr<AStaticMeshActor> Actor;
    FString Id;
    FString Kind;
};
UCLASS()
class SWAYAFTERLIGHT_API AAfterlightHUD : public AHUD {
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
};
UCLASS()
class SWAYAFTERLIGHT_API AAfterlightMode : public AGameModeBase {
    GENERATED_BODY()
public:
    AAfterlightMode();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    UPROPERTY() UAfterlightSave* State=nullptr;
    UPROPERTY() class ADirectionalLight* Sun=nullptr;
    UPROPERTY() class ASkyLight* Sky=nullptr;
    UPROPERTY() TArray<AAfterlightInfected*> Infected;
    TArray<FAfterlightLoot> Loot;
    FString Notice=TEXT("Explore the town, collect supplies and establish your haven.");
    float NoticeTimer=8, CombatCooldown=0, AutosaveTimer=0;
    bool bClub=false, bHand=false, bMap=false, bJournal=false;
    float Threat=0.f;
    float RaidClock=0.f;
    int32 NearbyInfectedCount() const;
    int32 CountBuildings(const FString& Kind) const;
    int32 CountSettlers(int32 AfterlightRoleKey) const;
    FString ContractTitle() const;
    FString ContractProgress() const;
    bool CanClaimContract() const;
    void CraftGear(); void CycleRole(); void UpgradeSettlement(); void ToggleJournal(); void Claim();
    void ApplySettlementDay(); void UpdateThreat(float DT);
    void PopulateDistrict(FVector Center,int32 RegionIndex,bool bUrban);
    void PlayFeedback(const FString& AfterlightRoleKey,FVector Position);
    static UStaticMesh* ResolveMesh(const FString& Name);
    static bool ApplyCharacterArt(ACharacter* Character,UStaticMeshComponent* Fallback,const FString& AfterlightRoleKey);
    TArray<FAfterlightRegion> Regions;
    TMap<FIntPoint,TArray<TWeakObjectPtr<AActor>>> Chunks;
    TArray<TWeakObjectPtr<AAfterlightCitizenActor>> VisibleCitizens;
    FIntPoint CurrentChunk=FIntPoint(999,999);
    FIntPoint GenerationKey=FIntPoint(999,999);
    int32 TravelSelection=0;
    float CitizenClock=0, StreamClock=0;
    FString Weather=TEXT("Clear");
    void InitRegions(); void InitCitizens();
    void UpdateChunks(bool bForce=false); void GenerateChunk(FIntPoint Key); void UnloadChunk(FIntPoint Key);
    void Track(AActor* Actor,FIntPoint Key);
    void SimulateCitizens(float GameHours); void AdvanceTime(float GameHours); void NewDay();
    void ToggleMap(); void SelectRegion(int32 Offset); void TravelToRegion();
    int32 NearbyCitizen(float Range=550) const;
    int32 NearestRegion(FIntPoint Key) const;
    FString RegionLabel() const;
    void TalkToCitizen(); void BuyMeal(); void SellTimber(); void WorkShift(); void Rest(); void Wash();
    static FIntPoint TileFor(FVector P);
    static FVector TileCenter(FIntPoint P);
    bool IsRoad(FVector P) const;
    TArray<int32> Hand, Dealer, Deck;
    FString ClubResult;
    AAfterlightPlayer* Player() const;
    void Message(const FString& Text);
    void Interact(); void Attack(); void Build(const FString& Kind); void Recruit();
    void Save(); void UseFood(); void UseWater(); void UseBandage();
    void ToggleClub(); void Deal(); void Hit(); void Stand();
    int32 Score(const TArray<int32>& Cards) const;
    FString Cards(const TArray<int32>& Values,bool Hide=false) const;
    FString Nearby() const;
private:
    void MakeWorld(); void SpawnBuilding(const FAfterlightBuilding& Building);
    AStaticMeshActor* Prop(const FString& MeshName,FVector P,FRotator R=FRotator::ZeroRotator,FVector Scale=FVector(1),bool bPhysics=false);
    AStaticMeshActor* Block(FVector P,FVector Scale,FLinearColor Color);
    void AddLoot(AStaticMeshActor* Actor,const FString& Id,const FString& Kind);
    void FinishHand();
};
