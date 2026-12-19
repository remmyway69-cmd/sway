#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TMFieldRules.h"
#include "TMNativeTerrain.generated.h"

class UProceduralMeshComponent;
class USceneComponent;
class UMaterialInterface;
class UMaterialInstanceDynamic;

/**
 * Native, deterministic terrain. All coordinates and elevations are Unreal
 * centimetres. The game mode spawns this actor at world origin and calls
 * Generate before placing a pawn or a building. No Blueprint/map assets are
 * needed for the mesh or the collision.
 */
UCLASS()
class THORNMERE_API ATMNativeTerrain : public AActor
{
    GENERATED_BODY()

public:
    ATMNativeTerrain();

    static constexpr float HalfExtent = 24000.0f;
    static constexpr float GridStep = 200.0f;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category="Thornmere|Terrain")
    int32 WorldSeed = 96143;

    /** Rebuild the world for a new seed. Same-seed repeat calls are no-ops. */
    UFUNCTION(BlueprintCallable, Category="Thornmere|Terrain")
    void Generate(int32 Seed);

    /** Continuous seeded height field, including the river bed. */
    UFUNCTION(BlueprintPure, Category="Thornmere|Terrain")
    static float HeightAt(float X, float Y, int32 Seed);

    /** Seeded height interpolated exactly as the rendered/collision triangles. */
    UFUNCTION(BlueprintPure, Category="Thornmere|Terrain")
    static float SurfaceAt(float X, float Y, int32 Seed);

    /** Physical world surface for this generated terrain. */
    UFUNCTION(BlueprintPure, Category="Thornmere|Terrain")
    float GroundZ(float X, float Y) const;

    /** The shallow river is walkable, but this mask keeps structures/trees dry. */
    UFUNCTION(BlueprintPure, Category="Thornmere|Terrain")
    static bool IsWater(float X, float Y, int32 Seed);

    // Continuous subsoil at a plot centre, independent of construction and weather.
    static TMFields::FGround Survey(float X, float Y, int32 Seed);

    static float WaterLevel() { return -45.0f; }

private:
    UPROPERTY(VisibleAnywhere, Category="Thornmere|Terrain")
    TObjectPtr<USceneComponent> TerrainRoot;

    UPROPERTY(Transient)
    TArray<TObjectPtr<UProceduralMeshComponent>> TerrainChunks;

    UPROPERTY(Transient)
    TObjectPtr<UProceduralMeshComponent> WaterMesh;

    UPROPERTY()
    TObjectPtr<UMaterialInterface> FallbackMaterial;

    UPROPERTY(Transient)
    TObjectPtr<UMaterialInterface> VertexTerrainMaterial;

    UPROPERTY(Transient)
    TObjectPtr<UMaterialInterface> RiverMaterial;

    UPROPERTY(Transient)
    TArray<TObjectPtr<UMaterialInstanceDynamic>> FallbackShades;

    bool bGenerated = false;
    int32 GeneratedSeed = 0;

    void BuildChunk(int32 TileX, int32 TileY);
    void BuildRiver();
    void ResolveMaterials();
    UProceduralMeshComponent* NewMesh(FName MeshName, bool bCollision);
};
