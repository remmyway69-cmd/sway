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
class AStaticMeshActor;
class AAfterlightMode;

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
    void MoveForward(float Value); void MoveRight(float Value);
    void Turn(float Value); void Look(float Value);
    void StartSprint(); void EndSprint();
    void Interact(); void Attack(); void Eat(); void Drink(); void Heal();
    void Cabin(); void Farm(); void TradePost(); void Recruit(); void Save();
    void Club(); void Hit(); void Stand(); void Deal(); void Camera(); void Pause();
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
    bool bClub=false, bHand=false;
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
