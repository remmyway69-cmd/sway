#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TMNativeBuilding.generated.h"

class UBoxComponent;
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
    UPROPERTY()
    TObjectPtr<USceneComponent> ScaffoldRoot;

    UPROPERTY(Transient)
    TArray<TObjectPtr<UStaticMeshComponent>> GeneratedParts;

    UPROPERTY(Transient)
    TArray<TObjectPtr<UStaticMeshComponent>> ScaffoldParts;

    UPROPERTY()
    TObjectPtr<UStaticMesh> CubeShape;

    UPROPERTY()
    TObjectPtr<UStaticMesh> CylinderShape;

    UPROPERTY()
    TObjectPtr<UStaticMesh> ConeShape;

    FVector ArtCenter = FVector(0, 0, 250);
    FVector ArtExtent = FVector(400, 250, 250);
    FName VisualKind;


    void ClearGenerated();
    void ClearScaffold();
    void MakeFallback(const FString& AssetName);
    void MakeScaffold();
    UStaticMeshComponent* AddPart(USceneComponent* Parent, UStaticMesh* Shape, const FVector& Center,
        const FVector& Dimensions, const FLinearColor& Tint, const FRotator& Rotation=FRotator::ZeroRotator);
    void TimberBeam(USceneComponent* Parent, const FVector& A, const FVector& B, double Width,
        double Depth, const FLinearColor& Tint);
};
