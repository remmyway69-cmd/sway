#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TMNativeForest.generated.h"

class UHierarchicalInstancedStaticMeshComponent;
class UStaticMesh;
class USceneComponent;

/**
 * Seeded, native world woodland. Imported meshes share three HISM batches:
 * every tree receives stable per-instance transforms and wind phase.
 */
UCLASS(BlueprintType)
class THORNMERE_API ATMNativeForest : public AActor
{
    GENERATED_BODY()

public:
    ATMNativeForest();

    /** Generate the same forest for any given terrain seed. */
    UFUNCTION(BlueprintCallable, Category = "Thornmere|Forest")
    void Generate(int32 Seed);

    /** Fells the closest living tree, returns timber collected or zero. */
    UFUNCTION(BlueprintCallable, Category = "Thornmere|Forest")
    int32 HarvestNearestTree(FVector WorldLocation, float SearchRadius, int32 CurrentDay);

    /** Call once per simulated day to restore ready trees. Returns regrown count. */
    UFUNCTION(BlueprintCallable, Category = "Thornmere|Forest")
    int32 AdvanceDay(int32 CurrentDay);

    UFUNCTION(BlueprintPure, Category = "Thornmere|Forest")
    int32 GetLivingTreeCount() const;

    /** Test a building footprint plus the nearby tree crown margin. */
    UFUNCTION(BlueprintPure, Category = "Thornmere|Forest")
    bool HasLivingTreeNear(FVector Position, float Radius) const;

    /** Suppress regrowth on successfully built land, including past harvest sites. */
    UFUNCTION(BlueprintCallable, Category = "Thornmere|Forest")
    void ReserveBuildingFootprint(FVector Position, float Radius);

    // Only record changes to the deterministic forest. INDEX_NONE is living,
    // -2 is a reserved site, and a positive value is the day it can regrow.
    void CaptureTreeState(TArray<int32>& OutDays) const;
    bool RestoreTreeState(const TArray<int32>& Days);

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Thornmere|Forest", meta=(ClampMin="0", ClampMax="2500"))
    int32 MaximumTrees = 850;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Thornmere|Forest", meta=(ClampMin="350.0", ClampMax="1800.0"))
    float CandidateSpacing = 900.f;

    /** Keep woodland outside the starter settlement around the origin. */
    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Thornmere|Forest")
    float ClearingRadius = 3500.f;

private:
    UPROPERTY(VisibleAnywhere, Category = "Thornmere|Forest")
    TObjectPtr<USceneComponent> ForestRoot;

    UPROPERTY(VisibleAnywhere, Category = "Thornmere|Forest")
    TObjectPtr<UHierarchicalInstancedStaticMeshComponent> OakInstances;

    UPROPERTY(VisibleAnywhere, Category = "Thornmere|Forest")
    TObjectPtr<UHierarchicalInstancedStaticMeshComponent> BeechInstances;

    UPROPERTY(VisibleAnywhere, Category = "Thornmere|Forest")
    TObjectPtr<UHierarchicalInstancedStaticMeshComponent> PineInstances;

    /** Geometry bookkeeping deliberately excludes transient component data from save files. */
    struct FForestRecord
    {
        FTransform OriginalTransform;
        int32 SpeciesIndex = 0;
        int32 InstanceIndex = INDEX_NONE;
        int32 RegrowDay = INDEX_NONE;
        int32 Timber = 0;
        float CrownClearance = 300.f;
        bool bReservedLand = false;
        bool IsLiving() const { return !bReservedLand && RegrowDay == INDEX_NONE; }
        bool OverlapsFootprint(const FVector& Position, float Radius) const
        {
            return FVector::DistSquared2D(Position, OriginalTransform.GetLocation()) <= FMath::Square(Radius + CrownClearance);
        }
    };

    TArray<FForestRecord> Trees;
    UHierarchicalInstancedStaticMeshComponent* GetSpecies(int32 SpeciesIndex) const;
    void SetupSpecies(UHierarchicalInstancedStaticMeshComponent* Component, const TCHAR* AssetPath, const TCHAR* FallbackPath);
};
