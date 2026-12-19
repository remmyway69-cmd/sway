#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TMNativeBuilding.generated.h"

class UBoxComponent;
class UProceduralMeshComponent;
class USceneComponent;
class UStaticMesh;
class UStaticMeshComponent;

// Native world actor: art, collision and construction appearance only.
// The simulation owns recipes, labour, HP and placement validation.
UCLASS()
class THORNMERE_API ATMNativeBuilding : public AActor
{
    GENERATED_BODY()
public:
    ATMNativeBuilding();
    static FString ResolveAssetName(FName InKind);
    bool ContainsPawn(const FVector& Point) const;
    FVector NearestExit(const FVector& Point) const;
    bool bWaitingForClearance = false;

    UFUNCTION(BlueprintCallable, Category="Thornmere|Construction")
    void Initialize(FName BuildingKind, int32 Level=1, float Completion=1.0f);

    UFUNCTION(BlueprintCallable, Category="Thornmere|Construction")
    void SetProgress(float Completion);

    // Re-evaluate once per day or load. No actor tick for fields.
    void UpdateCrops();

    UPROPERTY(VisibleInstanceOnly, BlueprintReadOnly, Category="Thornmere|Construction")
    FName Kind = FName(TEXT("house"));

    UPROPERTY(VisibleInstanceOnly, BlueprintReadOnly, Category="Thornmere|Construction")
    int32 Tier = 1;

    UPROPERTY(VisibleInstanceOnly, BlueprintReadOnly, Category="Thornmere|Construction")
    float Progress = 1.f;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Thornmere|Construction")
    TObjectPtr<USceneComponent> VisualRoot;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Thornmere|Construction")
    TObjectPtr<UStaticMeshComponent> BuildingMesh;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Thornmere|Construction")
    TObjectPtr<UBoxComponent> CompletedCollision;

private:
    UPROPERTY(Transient)
    TObjectPtr<UProceduralMeshComponent> Scaffold;

    UPROPERTY(Transient)
    TArray<TObjectPtr<UStaticMeshComponent>> GeneratedParts;

    UPROPERTY(Transient)
    TObjectPtr<UProceduralMeshComponent> Field;

    UPROPERTY()
    TObjectPtr<UStaticMesh> CubeShape;

    UPROPERTY()
    TObjectPtr<UStaticMesh> CylinderShape;

    UPROPERTY()
    TObjectPtr<UStaticMesh> ConeShape;

    FVector ArtCenter = FVector(0, 0, 250);
    FVector ArtExtent = FVector(400, 250, 250);
    FName VisualKind;
    int32 ConstructionStage = INDEX_NONE;
    int32 CropStage = INDEX_NONE;
    int32 YardSeed = 0;

    void ClearGenerated();
    void ClearScaffold();
    void MakeFallback(const FString& AssetName);
    void MakeScaffold();
    void ShowScaffoldStage();
    UProceduralMeshComponent* NewDetailMesh();
    UStaticMeshComponent* AddPart(USceneComponent* Parent, UStaticMesh* Shape, const FVector& Center,
        const FVector& Dimensions, const FLinearColor& Tint, const FRotator& Rotation=FRotator::ZeroRotator);
    void TimberBeam(USceneComponent* Parent, const FVector& A, const FVector& B, double Width,
        double Depth, const FLinearColor& Tint);
};
