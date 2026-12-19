#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"
#include "ThornmereNativeMode.generated.h"

class ATMNativeTerrain;
class ATMNativeForest;
class ATMNativeBuilding;
class ATMNativeCitizen;
class ATMNativeFauna;
class UCameraComponent;
class USpringArmComponent;
class UDirectionalLightComponent;
class USkyLightComponent;
class UExponentialHeightFogComponent;

UCLASS()
class THORNMERE_API AThornmereNativeCamera : public APawn
{
    GENERATED_BODY()
public:
    AThornmereNativeCamera();
    void SetCamera(float InYaw, float InPitch, float InDistance, bool bThirdPerson, float DeltaSeconds);
    UPROPERTY(VisibleAnywhere) TObjectPtr<USpringArmComponent> Boom;
    UPROPERTY(VisibleAnywhere) TObjectPtr<UCameraComponent> Camera;
};

UCLASS()
class THORNMERE_API AThornmereNativeController : public APlayerController
{
    GENERATED_BODY()
public:
    AThornmereNativeController();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
private:
    float CameraYaw = -38.f, CameraDistance = 3800.f;
    FVector CameraPivot = FVector(0,0,0);
    bool bThirdPerson = false;
    int32 RotationQuarter = 0;
    FVector CursorGround(bool& bValid) const;
    void ToggleThirdPerson();
};

UCLASS()
class THORNMERE_API AThornmereNativeMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    AThornmereNativeMode();
    virtual void StartPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    int32 Timber = 40, Stone = 12, Food = 28, Gold = 24, Population = 0, Day = 1;
    int32 ArmyCount = 0, RaidersAlive = 0, SelectedCount = 0;
    float Clock = .40f, Speed = 1.f, Approval = 75.f;
    FString Weather = TEXT("Clear"), Season = TEXT("Spring"), Status = TEXT("Preparing the settlement...");
    FName BuildKind = TEXT("House");
    FString PlacementHint;
    bool bBuildMode = false;
    float HallIntegrity = 100.f;
    int32 WorldSeed = 438125;
    bool bDefeated = false;
    UPROPERTY() TObjectPtr<ATMNativeCitizen> Lord;
    float Ground(float X, float Y) const;
    bool CanBuildAt(FName KindName, FVector Position, FString* Why = nullptr) const;
    bool TryBuild(FVector Position, int32 QuarterTurn);
    void SelectCitizen(ATMNativeCitizen* Citizen, bool bAdd);
    void OrderSelected(FVector Position, ATMNativeCitizen* TargetEnemy = nullptr);
    void ToggleEscort();
    void MusterGuard(bool bArcher);
    void PlayerAttack();
    void PlayerHarvest();
    void SetSimulationSpeed(float Value);
private:
    UPROPERTY() TObjectPtr<ATMNativeTerrain> Terrain;
    UPROPERTY() TObjectPtr<ATMNativeForest> Forest;
    UPROPERTY() TArray<TObjectPtr<ATMNativeBuilding>> Buildings;
    UPROPERTY() TArray<TObjectPtr<ATMNativeCitizen>> Citizens;
    UPROPERTY() TArray<TObjectPtr<ATMNativeFauna>> Animals;
    UPROPERTY() TArray<TObjectPtr<ATMNativeCitizen>> Selected;
    UPROPERTY() TObjectPtr<UDirectionalLightComponent> Sun;
    UPROPERTY() TObjectPtr<USkyLightComponent> SkyFill;
    UPROPERTY() TObjectPtr<UExponentialHeightFogComponent> HeightFog;
    FRandomStream Random;
    UPROPERTY() TMap<TObjectPtr<ATMNativeBuilding>, float> Progresses;
    UPROPERTY() TMap<TObjectPtr<ATMNativeBuilding>, float> BuildingHealth;
    float DecisionAccumulator = 0.f, LightAccumulator = 0.f, SimTime = 0.f;
    float HarvestCooldown = 0.f, NextArrival = 2.f;
    bool bSunCaptured = false;
    int32 RaidNumber = 0;
    void SpawnLighting();
    void UpdateLighting();
    void SpawnInitialSettlement();
    ATMNativeBuilding* SpawnBuilding(FName KindName, FVector Position, int32 QuarterTurn, float Progress);
    ATMNativeCitizen* SpawnCitizen(FName KindName, FVector Position, bool bEnemy, FName JobName);
    int32 CountBuilding(FName KindName, bool bComplete = true) const;
    int32 Housing() const;
    void DailyEconomy();
    void SpawnRaid();
    void StepDecisions(float StepTime);
    void StepConstruction(float SimDelta);
    void Recount();
    void RemoveDead();
    FVector Approach(ATMNativeBuilding* Building, int32 Salt) const;
    void AssignJob(ATMNativeCitizen* Citizen);
};
