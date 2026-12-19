#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"
#include "TMFirstWatch.h"
#include "ThornmereNativeMode.generated.h"

class ATMNativeTerrain;
class AThornmereNativeMode;
class ATMNativeForest;
class ATMNativeMeadow;
class ATMNativeBuilding;
class ATMNativeCitizen;
class ATMNativeFauna;
struct FTMWatchRun;
class UCameraComponent;
class UStaticMeshComponent;
class UMaterialInterface;
class UMaterialInstanceDynamic;
class UStaticMesh;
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
    void ShowPlan(FName Kind, const FVector& Point, int32 Turns, bool bAllowed);
    void HidePlan();
    void RefreshLightingMethod();
private:
    UPROPERTY() TObjectPtr<UStaticMeshComponent> PlanMesh;
    UPROPERTY() TObjectPtr<UMaterialInterface> PlanYes;
    UPROPERTY() TObjectPtr<UMaterialInterface> PlanNo;
    FName ShownKind;
    bool bLastAllowed = false;
    bool bPlanMaterialsLoaded = false;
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
    float StrategyPitch = -52.f;
    float LordPitch = -13.f, LordDistance = 495.f;
    float ObstructionHold = 0.f;
    float ClearLordPitch(const AThornmereNativeMode& Game, float DeltaSeconds);
    int32 RotationQuarter = 0;
    void ResetView(AThornmereNativeMode* Game);
    bool ProcessMenu(AThornmereNativeMode* Game, bool bGameKeys);
    FVector PinnedSite = FVector::ZeroVector;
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
    bool bPinnedSite = false;
    bool bHasPreview = false;
    bool bPreviewAllowed = false;
    FVector PreviewPoint = FVector::ZeroVector;
    float PreviewRadius = 0.f;
    int32 PreviewTurns = 0;
    bool SuggestSite(FVector Around, FVector& OutSite) const;
    const TArray<TObjectPtr<ATMNativeBuilding>>& GetBuildings() const { return Buildings; }
    float HallIntegrity = 100.f;
    int32 WorldSeed = 438125;
    bool bDefeated = false;
    bool bFieldClimate = true;
    TWeakObjectPtr<ATMNativeBuilding> InspectedPlot;
    float LastRunningSpeed = 1.f;
    FString FieldReport(FName KindName, const FVector& Point, const ATMNativeBuilding* Existing = nullptr) const;
    bool bSparring = false;
    void StartSparring();
    bool IsWatchTest() const { return WatchRun.IsValid(); }
    bool AssignSelectedWorkers(ATMNativeBuilding* Site);
    void ApplyWorkBonus();
    int32 WorkersAt(const ATMNativeBuilding* Site) const;
    int32 PresentAt(const ATMNativeBuilding* Site) const;
    bool bWon = false;
    int32 CharterStage = 0;
    int32 RaidsDefended = 0;
    bool bRaidActive = false;
    TMFirstWatch::FReport WatchReport;
    struct FWatchEvent
    {
        FString Line;
        float Seconds = 0.f;
        bool bEnemyHit = false;
    };
    TArray<FWatchEvent> WatchEvents;
    bool WindingUp(const ATMNativeCitizen* Person) const;
    TMFirstWatch::EPhase WatchPhase() const
    {
        return TMFirstWatch::Phase(bSparring || bDefeated || bWon, RaidsDefended,
            bRaidActive, Day, Clock, WatchReport.SecondsLeft);
    }
    bool SaveRealm();
    bool LoadRealm(bool bClassic = false, bool bOriginal = false);
    bool HasSavedRealm() const;
    // Menu values: 0 gameplay, 1 introduction, 2 pause, 4 loss, 5 market, 6 restart confirmation.
    int32 Menu = 1;
    float ReturnSpeed = 1.f;
    bool bHasSave = false;
    void OpenRealmMenu(int32 PanelIndex);
    void CloseRealmMenu();
    void Trade(int32 Offer);
    FString CharterGoal() const;
    int32 UpcomingRaidDay() const;
    int32 BuiltCount(FName KindName) const { return CountBuilding(KindName); }
    void RefreshMeadow();
    const TArray<TObjectPtr<ATMNativeCitizen>>& GetCitizens() const { return Citizens; }
    const TArray<TObjectPtr<ATMNativeCitizen>>& GetSelected() const { return Selected; }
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
    UPROPERTY() TObjectPtr<ATMNativeMeadow> Meadow;
    UPROPERTY() TArray<TObjectPtr<ATMNativeBuilding>> Buildings;
    UPROPERTY() TArray<TObjectPtr<ATMNativeCitizen>> Citizens;
    UPROPERTY() TArray<TObjectPtr<ATMNativeFauna>> Animals;
    UPROPERTY() TArray<TObjectPtr<ATMNativeCitizen>> Selected;
    UPROPERTY() TObjectPtr<UDirectionalLightComponent> Sun;
    UPROPERTY() TObjectPtr<USkyLightComponent> SkyFill;
    UPROPERTY() TObjectPtr<UDirectionalLightComponent> Moon;
    UPROPERTY() TObjectPtr<UStaticMesh> LanternMesh;
    UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> LanternDye;
    float RainBlend = 0.f, MistBlend = 0.f;
    float LampAccumulator = 0.f;
    float LastLampLevel = -1.f;
    void UpdateLanterns(float Strength);
    UPROPERTY() TObjectPtr<UExponentialHeightFogComponent> HeightFog;
    FRandomStream Random;
    UPROPERTY() TMap<TObjectPtr<ATMNativeBuilding>, float> Progresses;
    UPROPERTY() TMap<TObjectPtr<ATMNativeBuilding>, float> BuildingHealth;
    float DecisionAccumulator = 0.f, LightAccumulator = 0.f, SimTime = 0.f;
    float HarvestCooldown = 0.f, NextArrival = 2.f;
    bool bSunCaptured = false;
    int32 RaidNumber = 0;
    void RunSmokeTest();
    // Allocated only by the opt-in standalone development check.
    TSharedPtr<FTMWatchRun> WatchRun;
    void BeginWatchTest();
    void StepWatchTest();
    void SpawnLighting();
    void UpdateLighting();
    void SpawnInitialSettlement();
    ATMNativeBuilding* SpawnBuilding(FName KindName, FVector Position, int32 QuarterTurn, float Progress);
    ATMNativeCitizen* SpawnCitizen(FName KindName, FVector Position, bool bEnemy, FName JobName);
    int32 CountBuilding(FName KindName, bool bComplete = true) const;
    int32 Housing() const;
    void DailyEconomy();
    int32 HarvestFields(int32 BaseSlots) const;
    FString ProtectedFieldSlot, ProtectedClassicSlot;
    bool bReadingOriginal = false;
    void SpawnRaid();
    void StepDecisions(float StepTime);
    void AdvanceCharter();
    void ResolveWave();
    float CombatSoundCooldown = 0.f;
    struct FPendingStrike
    {
        TWeakObjectPtr<ATMNativeCitizen> Source;
        TWeakObjectPtr<ATMNativeCitizen> Victim;
        float ImpactTime, Strength;
        bool bRanged;
    };
    TArray<FPendingStrike> Strikes;
    void QueueStrike(ATMNativeCitizen* Attacker, ATMNativeCitizen* Target, float Power, bool bRanged, float Duration);
    void ApplyStrikes();
    void ReportImpact(const ATMNativeCitizen* Attacker, const ATMNativeCitizen* Victim);
    void StepConstruction(float SimDelta);
    void Recount();
    void RemoveDead();
    FVector Approach(ATMNativeBuilding* Building, int32 Salt) const;
    void AssignJob(ATMNativeCitizen* Citizen);
};
