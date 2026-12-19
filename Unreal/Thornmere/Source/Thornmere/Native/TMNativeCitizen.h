#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "TMNativeCitizen.generated.h"

class UAnimSequenceBase;
class UStaticMeshComponent;
class UTMNativeMotionInstance;

UCLASS()
class THORNMERE_API ATMNativeCitizen : public ACharacter
{
    GENERATED_BODY()
public:
    ATMNativeCitizen();
    void Initialize(FName UnitKind, bool bInHostile, FName JobName, int32 InSeed);
    void SetOrder(const FVector& GroundDestination);
    void SetManualInput(FVector InputDirection, bool bSprint);
    void BeginAction(FName Clip, float Seconds);
    void DamageUnit(float Amount);
    void SetSelected(bool bNewSelected);
    bool IsAliveUnit() const { return Health > 0.f; }
    bool IsSoldier() const { return UnitType == TEXT("Guard") || UnitType == TEXT("Archer"); }
    bool IsAtOrder() const;
    bool bHostile = false, bManual = false, bEscort = false;
    float Health = 100.f, NextAttack = 0.f, JobTimer = 0.f;
    float Merit = 0.f;
    FName UnitType, Job;
    FVector JobHome = FVector::ZeroVector, OrderGround = FVector::ZeroVector;
    bool bHasOrder = false;
    virtual void Tick(float DeltaSeconds) override;
protected:
    virtual void BeginPlay() override;
private:
    UPROPERTY() TMap<FName, TObjectPtr<UAnimSequenceBase>> Clips;
    UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> FallbackParts;
    UPROPERTY() TObjectPtr<UStaticMeshComponent> SelectionDisc;
    FVector ManualDirection = FVector::ZeroVector;
    bool bManualSprint = false, bFallbackBody = false, bGaitActive = false, bRunGait = false;
    FName ActionName = NAME_None;
    FName PlayingClip = NAME_None;
    bool bTerrainRecovery=false;
    float ActionLeft = 0.f, DeathLeft = 12.f, DistancePhase = 0.f;
    float StuckTime = 0.f, AvoidDirection = 1.f;
    FVector LastPosition = FVector::ZeroVector;
    void BuildFallback();
    void UpdateAnimation(FName ClipName, float SpeedAmount, float DeltaSeconds);
};
