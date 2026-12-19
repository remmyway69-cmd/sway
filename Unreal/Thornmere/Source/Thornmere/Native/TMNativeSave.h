#pragma once

#include "CoreMinimal.h"
#include "GameFramework/SaveGame.h"
#include "TMNativeSave.generated.h"

// All records are data only. No transient actor, material or component pointers
// need to survive a level reload, a new seed or an editor restart.
USTRUCT()
struct FTMStoredBuilding
{
    GENERATED_BODY()

    UPROPERTY(SaveGame) FName Kind;
    UPROPERTY(SaveGame) FVector Position = FVector::ZeroVector;
    UPROPERTY(SaveGame) float Yaw = 0.f;
    UPROPERTY(SaveGame) int32 Tier = 1;
    UPROPERTY(SaveGame) float Progress = 0.f;
    UPROPERTY(SaveGame) float Integrity = 0.f;
    UPROPERTY(SaveGame) bool bWaiting = false;
};

USTRUCT()
struct FTMStoredUnit
{
    GENERATED_BODY()

    UPROPERTY(SaveGame) FName Kind;
    UPROPERTY(SaveGame) FName Job;
    UPROPERTY(SaveGame) int32 Workplace = INDEX_NONE;
    UPROPERTY(SaveGame) FName Action;
    UPROPERTY(SaveGame) FVector Position = FVector::ZeroVector;
    UPROPERTY(SaveGame) FVector Order = FVector::ZeroVector;
    UPROPERTY(SaveGame) FVector Home = FVector::ZeroVector;
    UPROPERTY(SaveGame) int32 AppearanceSeed = 1;
    UPROPERTY(SaveGame) float Yaw = 0.f;
    UPROPERTY(SaveGame) float Health = 0.f;
    UPROPERTY(SaveGame) float Merit = 0.f;
    UPROPERTY(SaveGame) float JobTimer = 0.f;
    UPROPERTY(SaveGame) float NextAttack = 0.f;
    UPROPERTY(SaveGame) float ActionLeft = 0.f;
    UPROPERTY(SaveGame) float ActionDuration = 0.f;
    UPROPERTY(SaveGame) float Phase = 0.f;
    UPROPERTY(SaveGame) bool bHostile = false;
    UPROPERTY(SaveGame) bool bEscort = false;
    UPROPERTY(SaveGame) bool bHasOrder = false;
    UPROPERTY(SaveGame) bool bSelected = false;
};

USTRUCT()
struct FTMStoredAnimal
{
    GENERATED_BODY()

    UPROPERTY(SaveGame) FName Species;
    UPROPERTY(SaveGame) FVector Position = FVector::ZeroVector;
    UPROPERTY(SaveGame) FVector Home = FVector::ZeroVector;
    UPROPERTY(SaveGame) FVector Goal = FVector::ZeroVector;
    UPROPERTY(SaveGame) int32 StreamSeed = 0;
    UPROPERTY(SaveGame) float Yaw = 0.f;
    UPROPERTY(SaveGame) float NeedTime = 0.f;
    UPROPERTY(SaveGame) float CheckTime = 0.f;
    UPROPERTY(SaveGame) float CurrentSpeed = 0.f;
    UPROPERTY(SaveGame) bool bFallen = false;
    UPROPERTY(SaveGame) bool bMoving = false;
    UPROPERTY(SaveGame) bool bRunning = false;
};

UCLASS()
class THORNMERE_API UTMNativeSave : public USaveGame
{
    GENERATED_BODY()

public:
    UPROPERTY(SaveGame) int32 Format = 0;
    UPROPERTY(SaveGame) int64 Revision = 0;
    UPROPERTY(SaveGame) int32 WorldSeed = 0;
    UPROPERTY(SaveGame) int32 StreamSeed = 0;
    UPROPERTY(SaveGame) int32 Timber = 0;
    UPROPERTY(SaveGame) int32 Stone = 0;
    UPROPERTY(SaveGame) int32 Food = 0;
    UPROPERTY(SaveGame) int32 Gold = 0;
    UPROPERTY(SaveGame) int32 Day = 1;
    UPROPERTY(SaveGame) int32 RaidNumber = 0;
    UPROPERTY(SaveGame) int32 CharterStage = 0;
    UPROPERTY(SaveGame) int32 RaidsDefended = 0;
    UPROPERTY(SaveGame) bool bRaidActive = false;
    UPROPERTY(SaveGame) bool bWon = false;
    UPROPERTY(SaveGame) float Approval = 0.f;
    UPROPERTY(SaveGame) float HallIntegrity = 0.f;
    UPROPERTY(SaveGame) float Clock = 0.f;
    UPROPERTY(SaveGame) float Speed = 1.f;
    UPROPERTY(SaveGame) float LastRunningSpeed = 1.f;
    UPROPERTY(SaveGame) float SimTime = 0.f;
    UPROPERTY(SaveGame) float NextArrival = 0.f;
    UPROPERTY(SaveGame) float HarvestCooldown = 0.f;
    UPROPERTY(SaveGame) float DecisionAccumulator = 0.f;
    UPROPERTY(SaveGame) float LightAccumulator = 0.f;
    UPROPERTY(SaveGame) FString Season;
    UPROPERTY(SaveGame) FString Weather;
    UPROPERTY(SaveGame) TArray<int32> TreeDays;
    UPROPERTY(SaveGame) TArray<FTMStoredBuilding> Buildings;
    UPROPERTY(SaveGame) TArray<FTMStoredUnit> Units;
    UPROPERTY(SaveGame) TArray<FTMStoredAnimal> Animals;

    bool IsPlayable() const;
};
