#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "TMImpactResponse.h"
#include "TMNativeCitizen.generated.h"

class UAnimSequenceBase;
class UStaticMeshComponent;
class UTMNativeMotionInstance;
class UPhysicalAnimationComponent;
class ATMNativeBuilding;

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
    void DamageUnit(float Amount, const FVector& SourceLocation, bool bRanged);
    float HitIndicatorLeft = 0.f, LastDamage = 0.f;
    float MaxHealthForHUD() const { return UnitType == TEXT("Lord") ? 180.f : IsSoldier() ? 125.f : 80.f; }
    bool IsReacting() const { return Recoil.Active; }
    bool HasImpactDrive() const;
    void SetSelected(bool bNewSelected);
    bool IsAliveUnit() const { return Health > 0.f; }
    bool IsSoldier() const { return UnitType == TEXT("Guard") || UnitType == TEXT("Archer"); }
    bool IsAtOrder() const;
    bool bHostile = false, bManual = false, bEscort = false;
    float Health = 100.f, NextAttack = 0.f, JobTimer = 0.f;
    float Merit = 0.f;
    int32 AppearanceSeed = 1;
    FName UnitType, Job;
    TWeakObjectPtr<ATMNativeBuilding> AssignedSite;
    FVector JobHome = FVector::ZeroVector, OrderGround = FVector::ZeroVector;
    bool bHasOrder = false;
    virtual void Tick(float DeltaSeconds) override;
protected:
    virtual void BeginPlay() override;
private:
    friend class AThornmereNativeMode;
    UPROPERTY() TMap<FName, TObjectPtr<UAnimSequenceBase>> Clips;
    UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> FallbackParts;
    UPROPERTY() TObjectPtr<UStaticMeshComponent> SelectionDisc;
    FVector ManualDirection = FVector::ZeroVector;
    bool bManualSprint = false, bFallbackBody = false, bGaitActive = false, bRunGait = false;
    FName ActionName = NAME_None;
    FName PlayingClip = NAME_None;
    bool bTerrainRecovery=false;
    bool bMarkerSelected=false;
    float WalkCycleCm=155.f, RunCycleCm=210.f;
    float ActionLeft = 0.f, ActionDuration = 0.f, DeathLeft = 12.f, DistancePhase = 0.f;
    float StuckTime = 0.f, AvoidDirection = 1.f;
    FVector LastPosition = FVector::ZeroVector;
    FVector SteeringPoint = FVector::ZeroVector;
    float SteeringTimer = 0.f, FilteredSpeed = 0.f, IdlePhase = 0.f;
    bool bWaitingForPath = false;
    TMImpact::FResponse Recoil;
    UPROPERTY(Transient) TObjectPtr<UPhysicalAnimationComponent> Drive;
    FName DrivenBone;
    int32 HitCount = 0;
    void BeginPhysicalHit(const FVector& Away, float Strength);
    void EndPhysicalHit();
    void UpdateImpact(float Seconds);
    void BuildFallback();
    void UpdateAnimation(FName ClipName, float SpeedAmount, float DeltaSeconds);
};
