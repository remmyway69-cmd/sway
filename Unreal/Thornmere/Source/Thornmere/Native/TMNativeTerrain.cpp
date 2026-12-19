#include "TMNativeTerrain.h"

#include "Components/SceneComponent.h"
#include "Components/BoxComponent.h"
#include "Materials/Material.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "ProceduralMeshComponent.h"
#include "UObject/ConstructorHelpers.h"
#include "UObject/UObjectGlobals.h"

namespace ThornmereTerrain
{
    constexpr int32 TilesPerSide = 8;
    constexpr int32 QuadsPerTile = 30;
    constexpr int32 SamplesPerTile = QuadsPerTile + 1;
    constexpr float TileSize = ATMNativeTerrain::GridStep * QuadsPerTile;

    enum ETone : uint8 { Meadow, DarkGrass, DryGrass, Soil, RiverBank, Rock, Snow, ToneCount };

    uint32 SeedHash(uint32 N)
    {
        // Integer mixing has no dependency on process RNG or actor creation order.
        N ^= N >> 16;
        N *= 0x7feb352du;
        N ^= N >> 15;
        N *= 0x846ca68bu;
        N ^= N >> 16;
        return N;
    }

    float SeedUnit(int32 Seed, uint32 Salt)
    {
        // Use 24 bits so float conversion is stable on all target platforms.
        return static_cast<float>(SeedHash(static_cast<uint32>(Seed) ^ Salt) & 0x00ffffffu) / 16777215.0f;
    }

    float Smooth(float A, float B, float Value)
    {
        const float Q = FMath::Clamp((Value - A) / (B - A), 0.0f, 1.0f);
        return Q * Q * (3.0f - 2.0f * Q);
    }

    float Noise(float X, float Y, float Frequency, int32 Seed, uint32 Salt)
    {
        const float OffsetX = SeedUnit(Seed, Salt) * 97.0f + 13.0f;
        const float OffsetY = SeedUnit(Seed, Salt ^ 0x4eb2d195u) * 101.0f + 29.0f;
        return FMath::PerlinNoise2D(FVector2D(X * Frequency + OffsetX, Y * Frequency + OffsetY));
    }

    float RiverX(float Y, int32 Seed)
    {
        const float Phase = SeedUnit(Seed, 0xa76547bdu) * 6.2831853f;
        return 8900.0f + 1350.0f * FMath::Sin(Y * 0.000277f + Phase)
            + 380.0f * FMath::Sin(Y * 0.00064f + Phase * 1.91f);
    }

    float RiverWidth(float Y, int32 Seed)
    {
        const float Phase = SeedUnit(Seed, 0x713ba951u) * 6.2831853f;
        return 660.0f + 115.0f * FMath::Sin(Y * 0.00043f + Phase);
    }

    FLinearColor Colour(uint8 R, uint8 G, uint8 B)
    {
        return FLinearColor::FromSRGBColor(FColor(R, G, B));
    }

    const FLinearColor& ToneColour(ETone Tone)
    {
        // Linear material base colours, expressed here as calibrated sRGB
        // swatches. A muted, cool temperate palette avoids an oversaturated
        // green tabletop in real directional light.
        static const FLinearColor Palette[ToneCount] = {
            Colour(99, 126, 68), Colour(80, 105, 57), Colour(130, 139, 84),
            Colour(132, 111, 78), Colour(156, 147, 117), Colour(113, 119, 115),
            Colour(204, 216, 216)
        };
        return Palette[static_cast<uint8>(Tone)];
    }

    struct FSample
    {
        FLinearColor Ink;
        ETone Tone = Meadow;
    };

    FSample Paint(float X, float Y, float Z, const FVector& Normal, int32 Seed)
    {
        const float Community = FMath::Clamp(0.5f + Noise(X, Y, 0.00053f, Seed, 0x293feaadu) * 1.08f, 0.0f, 1.0f);
        const float Detail = 0.5f + Noise(X, Y, 0.0031f, Seed, 0x768fb421u) * 0.8f;
        const float Exposed = 1.0f - static_cast<float>(Normal.Z);
        const float DryBank = FMath::Abs(X - RiverX(Y, Seed)) / RiverWidth(Y, Seed);
        FSample Out;
        Out.Tone = Community < 0.34f ? DarkGrass : Community > 0.68f ? DryGrass : Meadow;
        Out.Ink = FMath::Lerp(ToneColour(DarkGrass), ToneColour(DryGrass), Community);
        // Gravel shelves and riparian soil, not a green river channel.
        if (DryBank < 1.75f)
        {
            const float Gravel = 1.0f - Smooth(1.15f, 1.75f, DryBank);
            Out.Ink = FMath::Lerp(Out.Ink, ToneColour(RiverBank), Gravel);
            if (Gravel > 0.5f)
            {
                Out.Tone = RiverBank;
            }
        }
        else if (Community > 0.76f && Detail > 0.50f)
        {
            Out.Ink = FMath::Lerp(Out.Ink, ToneColour(Soil), Smooth(0.76f, 0.93f, Community) * 0.8f);
            Out.Tone = Soil;
        }
        // Dark shale ledges contrast with exposed soil as the terrain rises.
        const float RockAmount = FMath::Max(Smooth(0.08f, 0.33f, Exposed) * 0.88f, Smooth(2600.0f, 5000.0f, Z) * 0.91f);
        const float Strata = 0.5f + 0.5f * FMath::Sin(Z * 0.0060f + X * 0.0011f - Y * 0.00038f);
        const FLinearColor Slate = ToneColour(Rock) * (0.94f + Strata * 0.12f);
        Out.Ink = FMath::Lerp(Out.Ink, Slate, RockAmount);
        if (RockAmount > 0.52f)
        {
            Out.Tone = Rock;
        }
        const float SnowAmount = Smooth(4650.0f, 6550.0f, Z) * (1.0f - Smooth(0.11f, 0.32f, Exposed));
        Out.Ink = FMath::Lerp(Out.Ink, ToneColour(Snow), SnowAmount);
        if (SnowAmount > 0.58f)
        {
            Out.Tone = Snow;
        }
        Out.Ink *= (0.92f + Detail * 0.15f);
        Out.Ink.A = 1.0f;
        return Out;
    }

    ETone FaceTone(ETone A, ETone B, ETone C)
    {
        if (A == B || A == C) { return A; }
        if (B == C) { return B; }
        return A;
    }

    // Each colour section receives only the vertices its faces need. This
    // matters on a fresh project with no vertex-colour material asset.
    void CompactSection(
        const TArray<FVector>& V, const TArray<FVector>& N, const TArray<FVector2D>& UV,
        const TArray<FLinearColor>& Colors, const TArray<FProcMeshTangent>& T,
        const TArray<int32>& SourceIndices,
        TArray<FVector>& OutV, TArray<int32>& OutI, TArray<FVector>& OutN,
        TArray<FVector2D>& OutUV, TArray<FLinearColor>& OutColors, TArray<FProcMeshTangent>& OutT)
    {
        TArray<int32> Remap;
        Remap.Init(INDEX_NONE, V.Num());
        OutI.Reserve(SourceIndices.Num());
        for (int32 Idx : SourceIndices)
        {
            if (Remap[Idx] == INDEX_NONE)
            {
                Remap[Idx] = OutV.Add(V[Idx]);
                OutN.Add(N[Idx]);
                OutUV.Add(UV[Idx]);
                OutColors.Add(Colors[Idx]);
                OutT.Add(T[Idx]);
            }
            OutI.Add(Remap[Idx]);
        }
    }
}

ATMNativeTerrain::ATMNativeTerrain()
{
    PrimaryActorTick.bCanEverTick = false;
    TerrainRoot = CreateDefaultSubobject<USceneComponent>(TEXT("TerrainRoot"));
    SetRootComponent(TerrainRoot);
    TerrainRoot->SetMobility(EComponentMobility::Movable);

    // The direct third-person movement uses a physical character capsule.
    // Keep it on the finite generated map even if the player walks past the
    // RTS camera limit. These barriers never obstruct cursor or camera rays.
    static const FName BorderNames[] = {
        TEXT("WestWorldBoundary"), TEXT("EastWorldBoundary"),
        TEXT("SouthWorldBoundary"), TEXT("NorthWorldBoundary")
    };
    constexpr float WallHalfThickness = 100.0f;
    for (int32 Index = 0; Index < UE_ARRAY_COUNT(BorderNames); ++Index)
    {
        UBoxComponent* Border = CreateDefaultSubobject<UBoxComponent>(BorderNames[Index]);
        Border->SetupAttachment(TerrainRoot);
        const bool bXAxis = Index < 2;
        const float Sign = Index % 2 == 0 ? -1.0f : 1.0f;
        Border->InitBoxExtent(FVector(bXAxis ? WallHalfThickness : HalfExtent + WallHalfThickness,
            bXAxis ? HalfExtent + WallHalfThickness : WallHalfThickness, 6500.0f));
        Border->SetRelativeLocation(FVector(bXAxis ? Sign * HalfExtent : 0.0f,
            bXAxis ? 0.0f : Sign * HalfExtent, 4000.0f));
        Border->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
        Border->SetCollisionObjectType(ECC_WorldStatic);
        Border->SetCollisionResponseToAllChannels(ECR_Ignore);
        Border->SetCollisionResponseToChannel(ECC_Pawn, ECR_Block);
        Border->SetCollisionResponseToChannel(ECC_PhysicsBody, ECR_Block);
        Border->SetGenerateOverlapEvents(false);
        Border->SetCanEverAffectNavigation(false);
        Border->SetHiddenInGame(true);
    }

    // Hard reference to a stock engine material so the fallback is also cooked
    // in a packaged project; no Fab/Marketplace downloads are required.
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> ShapeMaterial(
        TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    FallbackMaterial = ShapeMaterial.Succeeded() ? ShapeMaterial.Object : UMaterial::GetDefaultMaterial(MD_Surface);
}

float ATMNativeTerrain::HeightAt(float X, float Y, int32 Seed)
{
    using namespace ThornmereTerrain;

    X = FMath::Clamp(X, -HalfExtent, HalfExtent);
    Y = FMath::Clamp(Y, -HalfExtent, HalfExtent);
    const float Dist = FMath::Sqrt(X * X + Y * Y);
    const float CenterBlend = Smooth(3300.0f, 7200.0f, Dist);
    const float Edge = Smooth(10500.0f, 23700.0f, FMath::Max(FMath::Abs(X), FMath::Abs(Y)));
    const float Roll = Noise(X, Y, 0.000117f, Seed, 0x867bc901u);
    const float Gullies = Noise(X, Y, 0.00035f, Seed, 0x951cc24du);
    const float Small = Noise(X, Y, 0.00104f, Seed, 0x8874d1b3u);
    const float Crest = 1.0f - FMath::Abs(Noise(X, Y, 0.000094f, Seed, 0x4c9a702fu));
    const float CrestSquared = FMath::Square(Crest);
    const float Highlands = (0.68f + 0.32f * Noise(X, Y, 0.000078f, Seed, 0x7d3c1f5u)) *
        (1100.0f + 4600.0f * CrestSquared * CrestSquared + 1450.0f * Roll);
    const float Foothills = Smooth(6400.0f, 13600.0f, Dist) * (210.0f + 930.0f * (0.5f + Roll));
    const float Rolling = FMath::Max(25.0f, 95.0f + 390.0f * Roll + 150.0f * Gullies + 25.0f * Small + Foothills);
    float Earth = CenterBlend * (Rolling + Highlands * Edge);
    // A broad, gentle floodplain protects the meandering river from turning
    // into a narrow vertical ravine at the mountain range on the south/north.
    const float RiverDist = FMath::Abs(X - RiverX(Y, Seed));
    const float HalfWidth = RiverWidth(Y, Seed);
    const float Floodplain = 85.0f + 45.0f * Gullies;
    Earth = FMath::Lerp(Floodplain, Earth, Smooth(1700.0f, 3700.0f, RiverDist));
    const float Bed = -145.0f + 13.0f * Small;
    return FMath::Lerp(Bed, Earth, Smooth(HalfWidth * 0.56f, HalfWidth * 1.56f, RiverDist));
}

float ATMNativeTerrain::SurfaceAt(float X, float Y, int32 Seed)
{
    // Static HeightAt is analytical; this uses the same diagonal as the
    // generated floor, ensuring foot planting and building placement can
    // agree exactly with the contact surface between grid vertices.
    X = FMath::Clamp(X, -HalfExtent, HalfExtent);
    Y = FMath::Clamp(Y, -HalfExtent, HalfExtent);
    const int32 MaxCell = ThornmereTerrain::TilesPerSide * ThornmereTerrain::QuadsPerTile - 1;
    const int32 CellX = FMath::Clamp(FMath::FloorToInt((X + HalfExtent) / GridStep), 0, MaxCell);
    const int32 CellY = FMath::Clamp(FMath::FloorToInt((Y + HalfExtent) / GridStep), 0, MaxCell);
    const float X0 = -HalfExtent + CellX * GridStep;
    const float Y0 = -HalfExtent + CellY * GridStep;
    const float U = FMath::Clamp((X - X0) / GridStep, 0.0f, 1.0f);
    const float V = FMath::Clamp((Y - Y0) / GridStep, 0.0f, 1.0f);
    const float A = HeightAt(X0, Y0, Seed);
    const float B = HeightAt(X0 + GridStep, Y0, Seed);
    const float C = HeightAt(X0 + GridStep, Y0 + GridStep, Seed);
    const float D = HeightAt(X0, Y0 + GridStep, Seed);
    if (U >= V)
    {
        return A + (B - A) * U + (C - B) * V;
    }
    return A + (C - D) * U + (D - A) * V;
}

float ATMNativeTerrain::GroundZ(float X, float Y) const
{
    return SurfaceAt(X, Y, bGenerated ? GeneratedSeed : WorldSeed);
}

bool ATMNativeTerrain::IsWater(float X, float Y, int32 Seed)
{
    using namespace ThornmereTerrain;
    if (FMath::Abs(X) > HalfExtent || FMath::Abs(Y) > HalfExtent)
    {
        return false;
    }
    // Match the physical floor (not just its source noise) so placement at
    // the edge of an uneven channel never selects a submerged triangle.
    return FMath::Abs(X - RiverX(Y, Seed)) <= RiverWidth(Y, Seed) * 1.85f &&
        SurfaceAt(X, Y, Seed) < WaterLevel();
}

TMFields::FGround ATMNativeTerrain::Survey(float X, float Y, int32 Seed)
{
    using namespace ThornmereTerrain;
    const float Bank = 1.f - Smooth(0.f, 3000.f, FMath::Abs(X - RiverX(Y, Seed)) - RiverWidth(Y, Seed));
    const float Hill = Smooth(150.f, 1800.f, SurfaceAt(X, Y, Seed));
    const auto PhaseAt = [Seed](uint32 Salt) { return 2.f * UE_PI * SeedUnit(Seed, Salt); };
    // Two seeded strata vary even on the level starting plain. Alluvium helps both.
    const float Water = 50.f + 25.f * FMath::Sin(.0012f*X + .0008f*Y + PhaseAt(1u))
        + 20.f * FMath::Cos(.0014f*Y - .0004f*X + PhaseAt(2u)) + 25.f*Bank - 30.f*Hill;
    const float Soil = 50.f + 25.f * FMath::Sin(.0014f*Y + .0004f*X + PhaseAt(3u))
        + 20.f * FMath::Cos(.0013f*X - .0005f*Y + PhaseAt(4u)) + 12.f*Bank - 25.f*Hill;
    return {FMath::Clamp(FMath::RoundToInt(Soil), 0, 100), FMath::Clamp(FMath::RoundToInt(Water), 0, 100)};
}

void ATMNativeTerrain::ResolveMaterials()
{
    // Optional authored PBR assets can replace the colored fallback without
    // changing the simulation. The terrain material should read VertexColor
    // for its diffuse albedo; water may use an animated normal/roughness map.
    VertexTerrainMaterial = LoadObject<UMaterialInterface>(
        nullptr, TEXT("/Game/Native/Materials/M_ThornmereTerrain.M_ThornmereTerrain"), nullptr, LOAD_NoWarn);
    RiverMaterial = LoadObject<UMaterialInterface>(
        nullptr, TEXT("/Game/Native/Materials/M_ThornmereWater.M_ThornmereWater"), nullptr, LOAD_NoWarn);
    FallbackShades.Reset();
    for (uint8 Index = 0; Index < ThornmereTerrain::ToneCount; ++Index)
    {
        UMaterialInstanceDynamic* Shade = UMaterialInstanceDynamic::Create(FallbackMaterial, this);
        if (Shade)
        {
            Shade->SetVectorParameterValue(TEXT("Color"), ThornmereTerrain::ToneColour(static_cast<ThornmereTerrain::ETone>(Index)));
            Shade->SetScalarParameterValue(TEXT("Roughness"), 0.88f);
        }
        FallbackShades.Add(Shade);
    }
    if (!RiverMaterial)
    {
        UMaterialInstanceDynamic* RiverShade = UMaterialInstanceDynamic::Create(FallbackMaterial, this);
        if (RiverShade)
        {
            RiverShade->SetVectorParameterValue(TEXT("Color"), ThornmereTerrain::Colour(67, 113, 119));
            RiverShade->SetScalarParameterValue(TEXT("Roughness"), 0.25f);
        }
        RiverMaterial = RiverShade ? static_cast<UMaterialInterface*>(RiverShade) : FallbackMaterial.Get();
    }
}

UProceduralMeshComponent* ATMNativeTerrain::NewMesh(FName MeshName, bool bCollision)
{
    UProceduralMeshComponent* Mesh = NewObject<UProceduralMeshComponent>(this, MakeUniqueObjectName(this, UProceduralMeshComponent::StaticClass(), MeshName));
    AddInstanceComponent(Mesh);
    Mesh->SetupAttachment(TerrainRoot);
    Mesh->SetMobility(EComponentMobility::Movable);
    Mesh->SetCollisionObjectType(ECC_WorldStatic);
    Mesh->SetCollisionEnabled(bCollision ? ECollisionEnabled::QueryAndPhysics : ECollisionEnabled::NoCollision);
    Mesh->SetCollisionResponseToAllChannels(ECR_Block);
    Mesh->SetGenerateOverlapEvents(false);
    Mesh->SetCanEverAffectNavigation(bCollision);
    // Synchronous cooking of these modest tiles guarantees the collision is
    // available before the game mode spawns the player on the Entry map.
    Mesh->bUseAsyncCooking = false;
    Mesh->bUseComplexAsSimpleCollision = bCollision;
    Mesh->SetCastShadow(bCollision);
    Mesh->RegisterComponent();
    return Mesh;
}

void ATMNativeTerrain::Generate(int32 Seed)
{
    using namespace ThornmereTerrain;
    if (bGenerated && GeneratedSeed == Seed && TerrainChunks.Num() == TilesPerSide * TilesPerSide)
    {
        WorldSeed = Seed;
        return;
    }
    for (UProceduralMeshComponent* OldMesh : TerrainChunks)
    {
        if (IsValid(OldMesh)) { OldMesh->DestroyComponent(); }
    }
    TerrainChunks.Reset();
    if (IsValid(WaterMesh))
    {
        WaterMesh->DestroyComponent();
        WaterMesh = nullptr;
    }
    // HeightAt and GroundZ use world centimetres with an immutable origin.
    SetActorTransform(FTransform::Identity);
    WorldSeed = Seed;
    ResolveMaterials();
    TerrainChunks.Reserve(TilesPerSide * TilesPerSide);
    for (int32 TileY = 0; TileY < TilesPerSide; ++TileY)
    {
        for (int32 TileX = 0; TileX < TilesPerSide; ++TileX)
        {
            BuildChunk(TileX, TileY);
        }
    }
    BuildRiver();
    GeneratedSeed = Seed;
    bGenerated = true;
}

void ATMNativeTerrain::BuildChunk(int32 TileX, int32 TileY)
{
    using namespace ThornmereTerrain;
    const float OriginX = -HalfExtent + TileX * TileSize;
    const float OriginY = -HalfExtent + TileY * TileSize;
    UProceduralMeshComponent* Chunk = NewMesh(FName(*FString::Printf(TEXT("Ground_%02d_%02d"), TileX, TileY)), true);
    TerrainChunks.Add(Chunk);
    Chunk->SetRelativeLocation(FVector(OriginX, OriginY, 0.0f));

    const int32 VertexCount = SamplesPerTile * SamplesPerTile;
    TArray<FVector> Vertices, Normals;
    TArray<FVector2D> UV;
    TArray<FLinearColor> Colors;
    TArray<FProcMeshTangent> Tangents;
    TArray<ETone> Tones;
    Vertices.Reserve(VertexCount); Normals.Reserve(VertexCount); UV.Reserve(VertexCount);
    Colors.Reserve(VertexCount); Tangents.Reserve(VertexCount); Tones.Reserve(VertexCount);

    for (int32 J = 0; J < SamplesPerTile; ++J)
    {
        for (int32 I = 0; I < SamplesPerTile; ++I)
        {
            const float X = OriginX + I * GridStep;
            const float Y = OriginY + J * GridStep;
            const float Z = HeightAt(X, Y, WorldSeed);
            // All chunks use the same continuous central difference, including
            // shared boundaries, so adjacent tiles do not reveal normal seams.
            const float DX = (HeightAt(X + 50.0f, Y, WorldSeed) - HeightAt(X - 50.0f, Y, WorldSeed)) / 100.0f;
            const float DY = (HeightAt(X, Y + 50.0f, WorldSeed) - HeightAt(X, Y - 50.0f, WorldSeed)) / 100.0f;
            const FVector Normal = FVector(-DX, -DY, 1.0f).GetSafeNormal();
            const FSample Ink = Paint(X, Y, Z, Normal, WorldSeed);
            Vertices.Add(FVector(I * GridStep, J * GridStep, Z));
            Normals.Add(Normal);
            UV.Add(FVector2D(X / 400.0f, Y / 400.0f));
            Colors.Add(Ink.Ink);
            Tangents.Emplace(FVector(1.0f, 0.0f, DX).GetSafeNormal(), false);
            Tones.Add(Ink.Tone);
        }
    }

    TArray<int32> AllIndices;
    AllIndices.Reserve(QuadsPerTile * QuadsPerTile * 6);
    TArray<int32> ByTone[ToneCount];
    auto AddTriangle = [&](int32 A, int32 B, int32 C)
    {
        AllIndices.Add(A); AllIndices.Add(B); AllIndices.Add(C);
        if (!VertexTerrainMaterial)
        {
            TArray<int32>& Indices = ByTone[FaceTone(Tones[A], Tones[B], Tones[C])];
            Indices.Add(A); Indices.Add(B); Indices.Add(C);
        }
    };
    for (int32 J = 0; J < QuadsPerTile; ++J)
    {
        for (int32 I = 0; I < QuadsPerTile; ++I)
        {
            const int32 A = J * SamplesPerTile + I;
            const int32 B = A + 1;
            const int32 D = A + SamplesPerTile;
            const int32 C = D + 1;
            // Unreal convention: triangles wind clockwise for the visible
            // +Z face. GroundZ uses the identical A--C diagonal.
            AddTriangle(A, C, B);
            AddTriangle(A, D, C);
        }
    }

    if (VertexTerrainMaterial)
    {
        Chunk->CreateMeshSection_LinearColor(0, Vertices, AllIndices, Normals, UV, Colors, Tangents, true);
        Chunk->SetMaterial(0, VertexTerrainMaterial);
        return;
    }

    // Without authored material assets (the default Git checkout), geometry
    // is split into muted, region-specific colors. Render colors and the
    // height/collision surface use identical indices and exact same positions.
    int32 Section = 0;
    for (uint8 Index = 0; Index < ToneCount; ++Index)
    {
        if (ByTone[Index].IsEmpty()) { continue; }
        TArray<FVector> V, N;
        TArray<int32> Indices;
        TArray<FVector2D> TexCoords;
        TArray<FLinearColor> C;
        TArray<FProcMeshTangent> T;
        CompactSection(Vertices, Normals, UV, Colors, Tangents, ByTone[Index], V, Indices, N, TexCoords, C, T);
        Chunk->CreateMeshSection_LinearColor(Section, V, Indices, N, TexCoords, C, T, false);
        Chunk->SetMaterial(Section, FallbackShades[Index] ? static_cast<UMaterialInterface*>(FallbackShades[Index].Get()) : FallbackMaterial.Get());
        ++Section;
    }
    // A single collidable section cooks once per tile. Its visibility is
    // disabled only after the physical surface has been created; this does
    // not alter collision and avoids an overlapping visible duplicate.
    Chunk->CreateMeshSection_LinearColor(Section, Vertices, AllIndices, Normals, UV, Colors, Tangents, true);
    Chunk->SetMeshSectionVisible(Section, false);
}

void ATMNativeTerrain::BuildRiver()
{
    using namespace ThornmereTerrain;
    WaterMesh = NewMesh(TEXT("RiverSurface"), false);
    constexpr int32 Segments = 240; // 2m strips match the terrain sampling scale.
    constexpr int32 Across = 5;
    TArray<FVector> Vertices, Normals;
    TArray<int32> Indices;
    TArray<FVector2D> UV;
    TArray<FLinearColor> Colors;
    TArray<FProcMeshTangent> Tangents;
    const FLinearColor Deep = Colour(50, 94, 106);
    const FLinearColor Shelf = Colour(96, 138, 136);
    for (int32 J = 0; J <= Segments; ++J)
    {
        const float Y = -HalfExtent + 2.0f * HalfExtent * J / Segments;
        const float Mid = RiverX(Y, WorldSeed);
        const float Width = RiverWidth(Y, WorldSeed) * 1.76f;
        for (int32 I = 0; I < Across; ++I)
        {
            const float U = static_cast<float>(I) / (Across - 1);
            Vertices.Add(FVector(Mid + Width * (2.0f * U - 1.0f), Y, WaterLevel()));
            Normals.Add(FVector::UpVector);
            UV.Add(FVector2D(U, (Y + HalfExtent) / 1600.0f));
            Colors.Add(FMath::Lerp(Deep, Shelf, FMath::Abs(2.0f * U - 1.0f)));
            Tangents.Emplace(FVector::ForwardVector, false);
        }
    }
    for (int32 J = 0; J < Segments; ++J)
    {
        for (int32 I = 0; I < Across - 1; ++I)
        {
            const int32 A = J * Across + I, B = A + 1, D = A + Across, C = D + 1;
            Indices.Add(A); Indices.Add(C); Indices.Add(B);
            Indices.Add(A); Indices.Add(D); Indices.Add(C);
        }
    }
    WaterMesh->CreateMeshSection_LinearColor(0, Vertices, Indices, Normals, UV, Colors, Tangents, false);
    WaterMesh->SetMaterial(0, RiverMaterial);
}
