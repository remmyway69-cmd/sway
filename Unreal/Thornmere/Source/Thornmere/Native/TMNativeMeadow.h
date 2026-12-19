#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TMNativeMeadow.generated.h"

class UHierarchicalInstancedStaticMeshComponent;
class USceneComponent;

/** Decorative meadow clumps. Never affect terrain queries or simulation RNG. */
UCLASS()
class THORNMERE_API ATMNativeMeadow : public AActor
{
    GENERATED_BODY()

public:
    ATMNativeMeadow();
    void Generate(int32 WorldSeed);
    void ReserveBuildingFootprint(FVector Position, float Radius);

private:
    UPROPERTY() TObjectPtr<USceneComponent> MeadowRoot;
    UPROPERTY() TObjectPtr<UHierarchicalInstancedStaticMeshComponent> Tufts;
    UPROPERTY() TObjectPtr<UHierarchicalInstancedStaticMeshComponent> Flowers;
};
