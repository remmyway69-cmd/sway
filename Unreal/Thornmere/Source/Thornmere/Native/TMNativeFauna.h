#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TMNativeFauna.generated.h"

class USkeletalMeshComponent;
class UAnimSequenceBase;
class UStaticMeshComponent;

/** Native in-place quadruped visuals. One lightweight, deterministic wander
 * controller per animal. Domestic animals stay near their initial paddock. */
UCLASS()
class THORNMERE_API ATMNativeFauna : public AActor
{
    GENERATED_BODY()
public:
    ATMNativeFauna();
    UFUNCTION(BlueprintCallable, Category="Thornmere|Fauna")
    void Initialize(FName Species, int32 Seed, FVector Origin);
    UFUNCTION(BlueprintCallable, Category="Thornmere|Fauna")
    void SetFallen(bool bValue);
    UFUNCTION(BlueprintPure, Category="Thornmere|Fauna")
    FName GetSpecies() const { return SpeciesName; }
    UFUNCTION(BlueprintPure, Category="Thornmere|Fauna")
    bool IsFallen() const { return bFallen; }
    virtual void Tick(float DeltaSeconds) override;
protected:
    virtual void BeginPlay() override;
private:
    friend class AThornmereNativeMode; // Snapshot the original home, timers and wander state.
    UPROPERTY(VisibleAnywhere, Category="Thornmere|Fauna")
    TObjectPtr<USkeletalMeshComponent> Skeletal;
    UPROPERTY(Transient)
    TMap<FName,TObjectPtr<UAnimSequenceBase>> Clips;
    UPROPERTY(VisibleInstanceOnly, Category="Thornmere|Fauna")
    FName SpeciesName = TEXT("Deer");
    UPROPERTY(VisibleInstanceOnly, Category="Thornmere|Fauna")
    bool bFallen = false;

    FRandomStream Random;
    FVector Home=FVector::ZeroVector, Goal=FVector::ZeroVector;
    int32 TerrainSeed=0;
    float NeedTime=0.f, CheckTime=0.f, CurrentSpeed=0.f;
    float WalkSpeed=100.f, RunSpeed=250.f, WanderRadius=850.f;
    float LastRate=1.f;
    bool bInitialized=false, bMoving=false, bRunning=false, bNear=true;
    FName CurrentClip;
    void ChooseGoal();
    void PlayClip(FName Name,bool bLoop=true,float Rate=1.f);
    bool IsClear(FVector Candidate) const;
    void UpdateDistanceTier();
};
