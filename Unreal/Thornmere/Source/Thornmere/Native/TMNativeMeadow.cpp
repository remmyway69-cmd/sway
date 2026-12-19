#include "TMNativeMeadow.h"
#include "TMNativeTerrain.h"
#include "Components/HierarchicalInstancedStaticMeshComponent.h"
#include "Components/SceneComponent.h"
#include "Engine/StaticMesh.h"

ATMNativeMeadow::ATMNativeMeadow()
{
    PrimaryActorTick.bCanEverTick = false;
    MeadowRoot = CreateDefaultSubobject<USceneComponent>(TEXT("MeadowRoot"));
    SetRootComponent(MeadowRoot);
    Tufts = CreateDefaultSubobject<UHierarchicalInstancedStaticMeshComponent>(TEXT("MeadowGrass"));
    Flowers = CreateDefaultSubobject<UHierarchicalInstancedStaticMeshComponent>(TEXT("MeadowFlowers"));
    for (UHierarchicalInstancedStaticMeshComponent* Batch : {Tufts.Get(), Flowers.Get()})
    {
        Batch->SetupAttachment(MeadowRoot);
        Batch->SetMobility(EComponentMobility::Movable);
        Batch->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Batch->SetGenerateOverlapEvents(false);
        Batch->SetCanEverAffectNavigation(false);
        Batch->SetCastShadow(false);
        Batch->bReceivesDecals = false;
        Batch->SetCullDistances(4900, 7100);
    }
}

void ATMNativeMeadow::Generate(int32 WorldSeed)
{
    Tufts->ClearInstances();
    Flowers->ClearInstances();
    Tufts->SetStaticMesh(LoadObject<UStaticMesh>(nullptr,
        TEXT("/Game/Native/Meadow26/MeadowGrass.MeadowGrass"), nullptr, LOAD_NoWarn));
    Flowers->SetStaticMesh(LoadObject<UStaticMesh>(nullptr,
        TEXT("/Game/Native/Meadow26/MeadowFlowers.MeadowFlowers"), nullptr, LOAD_NoWarn));
    if (!Tufts->GetStaticMesh() && !Flowers->GetStaticMesh()) return;

    constexpr float Half = ATMNativeTerrain::HalfExtent;
    constexpr float Step = ATMNativeTerrain::GridStep;
    constexpr int32 Cells = static_cast<int32>(2.f * Half / Step);
    constexpr int32 Stride = Cells + 1;
    // Cache one height per terrain vertex. Same diagonal and barycentric
    // weights as SurfaceAt, so the blades sit on the actual visible triangles.
    TArray<float> Heights;
    Heights.SetNumUninitialized(Stride * Stride);
    for (int32 Row = 0; Row < Stride; ++Row)
    {
        for (int32 Col = 0; Col < Stride; ++Col)
        {
            Heights[Row * Stride + Col] = ATMNativeTerrain::HeightAt(
                Col * Step - Half, Row * Step - Half, WorldSeed);
        }
    }

    TArray<FTransform> GrassList, BloomList;
    GrassList.Reserve(Cells * Cells / 2);
    BloomList.Reserve(Cells * Cells / 12);
    FRandomStream Stream(WorldSeed ^ 0x10B2C619);
    const float OffsetX = Stream.FRandRange(-65000.f, 65000.f);
    const float OffsetY = Stream.FRandRange(-65000.f, 65000.f);
    for (int32 Row = 1; Row < Cells - 1; ++Row)
    {
        for (int32 Col = 1; Col < Cells - 1; ++Col)
        {
            const float U = Stream.FRandRange(.05f, .95f);
            const float V = Stream.FRandRange(.05f, .95f);
            const float X = (Col + U) * Step - Half;
            const float Y = (Row + V) * Step - Half;
            const FVector2D Field(X + OffsetX, Y + OffsetY);
            const float Meadow = FMath::PerlinNoise2D(Field * .00082f);
            const float Cluster = FMath::PerlinNoise2D(Field * .0026f);
            const float Density = FMath::Clamp(.51f + Meadow * .78f + Cluster * .46f, .035f, .94f);
            if (Stream.FRand() > Density) continue;
            const int32 I = Row * Stride + Col;
            const float A = Heights[I], B = Heights[I + 1];
            const float C = Heights[I + Stride + 1], D = Heights[I + Stride];
            const float DX = U >= V ? B - A : C - D;
            const float DY = U >= V ? C - B : D - A;
            const float Z = A + U * DX + V * DY;
            if (DX * DX + DY * DY > Step * Step * .19f || Z > 3100.f) continue;
            if (Z < ATMNativeTerrain::WaterLevel() + 12.f &&
                ATMNativeTerrain::IsWater(X, Y, WorldSeed)) continue;

            const FVector Normal = FVector(-DX, -DY, Step).GetSafeNormal();
            const float Azimuth = Stream.FRandRange(0.f, 2.f * PI);
            const FQuat Orientation = FQuat::FindBetweenNormals(FVector::UpVector, Normal) *
                                      FQuat(FVector::UpVector, Azimuth);
            const float Width = Stream.FRandRange(.66f, 1.28f);
            const float HeightScale = Stream.FRandRange(.61f, 1.23f) * (.76f + Density * .42f);
            const bool bBloom = Stream.FRand() < FMath::Clamp(.10f - Meadow * .44f + Cluster * .32f, .018f, .53f);
            TArray<FTransform>& Group = bBloom ? BloomList : GrassList;
            Group.Emplace(Orientation, FVector(X, Y, Z - 1.f), FVector(Width, Width, HeightScale));
        }
    }

    if (Tufts->GetStaticMesh()) Tufts->AddInstances(GrassList, false, true, false);
    if (Flowers->GetStaticMesh()) Flowers->AddInstances(BloomList, false, true, false);
}

void ATMNativeMeadow::ReserveBuildingFootprint(FVector Position, float Radius)
{
    if (Position.ContainsNaN() || !FMath::IsFinite(Radius) || Radius <= 0.f) return;
    // Removing instances may reorder the remaining indices. Re-query only at
    // placement time rather than caching stale indices or ticking every frame.
    const double CutoffSquared = FMath::Square(static_cast<double>(Radius) + 155.0);
    for (UHierarchicalInstancedStaticMeshComponent* Batch : {Tufts.Get(), Flowers.Get()})
    {
        TArray<int32> Remove;
        FTransform Site;
        for (int32 Index = Batch->GetInstanceCount() - 1; Index >= 0; --Index)
        {
            if (Batch->GetInstanceTransform(Index, Site, true) &&
                FVector::DistSquared2D(Site.GetLocation(), Position) <= CutoffSquared)
                Remove.Add(Index);
        }
        if (!Remove.IsEmpty()) Batch->RemoveInstances(Remove);
    }
}
