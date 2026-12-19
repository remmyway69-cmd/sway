#include "TMNativeForest.h"
#include "TMNativeTerrain.h"
#include "Components/HierarchicalInstancedStaticMeshComponent.h"
#include "Components/SceneComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/CollisionProfile.h"
#include "EngineUtils.h"

ATMNativeForest::ATMNativeForest()
{
    PrimaryActorTick.bCanEverTick = false;
    ForestRoot = CreateDefaultSubobject<USceneComponent>(TEXT("ForestRoot"));
    SetRootComponent(ForestRoot);

    OakInstances = CreateDefaultSubobject<UHierarchicalInstancedStaticMeshComponent>(TEXT("OakTrees"));
    BeechInstances = CreateDefaultSubobject<UHierarchicalInstancedStaticMeshComponent>(TEXT("BeechTrees"));
    PineInstances = CreateDefaultSubobject<UHierarchicalInstancedStaticMeshComponent>(TEXT("PineTrees"));

    // HISM cells are spatially culled together, but static mesh LOD selection
    // remains instance-aware. The far LODs retain full three-dimensional
    // volume. Keep the view of the entire 480 m valley rather than culling
    // trees as soon as the camera moves above the settlement.
    for (UHierarchicalInstancedStaticMeshComponent* Component :
         {OakInstances.Get(), BeechInstances.Get(), PineInstances.Get()})
    {
        Component->SetupAttachment(ForestRoot);
        Component->SetMobility(EComponentMobility::Movable);
        Component->SetCollisionProfileName(UCollisionProfile::BlockAll_ProfileName);
        // Navigation generation must not rebuild itself for every regrowth;
        // gameplay can still query the actual imported simple trunk hulls.
        Component->SetCanEverAffectNavigation(false);
        Component->SetCullDistances(38000, 75000);
        Component->SetCastShadow(true);
        Component->bCastContactShadow = false;
        Component->bReceivesDecals = false;
        Component->NumCustomDataFloats = 2;
    }
}

UHierarchicalInstancedStaticMeshComponent* ATMNativeForest::GetSpecies(int32 SpeciesIndex) const
{
    switch (SpeciesIndex)
    {
    case 1: return BeechInstances.Get();
    case 2: return PineInstances.Get();
    default: return OakInstances.Get();
    }
}

void ATMNativeForest::SetupSpecies(UHierarchicalInstancedStaticMeshComponent* Component,
                                 const TCHAR* AssetPath, const TCHAR* FallbackPath)
{
    const FString NewPath=FString(AssetPath).Replace(TEXT("/Game/Native/Forest/"),TEXT("/Game/Native/ForestV25/"));
    UStaticMesh* Mesh=LoadObject<UStaticMesh>(nullptr,*NewPath,nullptr,LOAD_NoWarn);
    if(!Mesh) Mesh=LoadObject<UStaticMesh>(nullptr,AssetPath);
    const bool bImported = Mesh != nullptr;
    if (!Mesh)
    {
        Mesh = LoadObject<UStaticMesh>(nullptr, FallbackPath);
    }
    Component->SetStaticMesh(Mesh);
    // The real meshes have a UCX trunk collision hull. Do not make the
    // placeholder sphere/cone an artificial physics obstacle.
    Component->SetCollisionEnabled(bImported ? ECollisionEnabled::QueryAndPhysics : ECollisionEnabled::NoCollision);
}

void ATMNativeForest::Generate(int32 Seed)
{
    Trees.Reset();
    for (int32 Index = 0; Index < 3; ++Index)
    {
        GetSpecies(Index)->ClearInstances();
    }
    SetupSpecies(OakInstances.Get(), TEXT("/Game/Native/Forest/Oak.Oak"), TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    SetupSpecies(BeechInstances.Get(), TEXT("/Game/Native/Forest/Beech.Beech"), TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    SetupSpecies(PineInstances.Get(), TEXT("/Game/Native/Forest/Pine.Pine"), TEXT("/Engine/BasicShapes/Cone.Cone"));

    FRandomStream Random(Seed ^ 0x159e3821);
    constexpr float WorldExtent = 24000.f;
    const float Step = FMath::Clamp(CandidateSpacing, 350.f, 1800.f);
    const float Jitter = Step * .35f;
    const float OffsetX = Random.FRandRange(-120000.f, 120000.f);
    const float OffsetY = Random.FRandRange(-120000.f, 120000.f);

    struct FCandidate
    {
        FVector Position;
        int32 Species = 0;
        float Scale = 1.f;
        float Yaw = 0.f;
        float Priority = 0.f;
    };
    TArray<FCandidate> Candidates;

    const FVector2D Shift(OffsetX, OffsetY);
    for (float Y = -WorldExtent + Step; Y < WorldExtent - Step; Y += Step)
    {
        for (float X = -WorldExtent + Step; X < WorldExtent - Step; X += Step)
        {
            const float Px = X + Random.FRandRange(-Jitter, Jitter);
            const float Py = Y + Random.FRandRange(-Jitter, Jitter);
            const FVector2D XY(Px, Py);
            if (XY.SizeSquared() < FMath::Square(ClearingRadius + 300.f))
            {
                continue;
            }

            // More realistic forest stands: clustered large biome fields
            // overlaid with smaller shelterbelts and patches of open meadow.
            const FVector2D NoisePoint = XY + Shift;
            const float Broad = FMath::PerlinNoise2D(NoisePoint * .00018f);
            const float Clusters = FMath::PerlinNoise2D(NoisePoint * .00062f);
            const float ForestDensity = .66f * Broad + .34f * Clusters;
            const float Probability = FMath::Clamp(.26f + ForestDensity * .84f, .02f, .92f);
            if (Random.FRand() > Probability ||
                ATMNativeTerrain::IsWater(Px, Py, Seed))
            {
                continue;
            }

            const float Z = ATMNativeTerrain::HeightAt(Px, Py, Seed);
            const float Dx = ATMNativeTerrain::HeightAt(Px + 155.f, Py, Seed) -
                             ATMNativeTerrain::HeightAt(Px - 155.f, Py, Seed);
            const float Dy = ATMNativeTerrain::HeightAt(Px, Py + 155.f, Seed) -
                             ATMNativeTerrain::HeightAt(Px, Py - 155.f, Seed);
            const float Gradient = FMath::Sqrt(FMath::Square(Dx) + FMath::Square(Dy)) / 310.f;
            if (!FMath::IsFinite(Z) || !FMath::IsFinite(Gradient) || Gradient > .90f)
            {
                continue;
            }

            // Avoid roots at the submerged edge even if the analytical
            // center happens to lie just above the riverbank.
            if (ATMNativeTerrain::IsWater(Px + 110.f, Py, Seed) ||
                ATMNativeTerrain::IsWater(Px - 110.f, Py, Seed) ||
                ATMNativeTerrain::IsWater(Px, Py + 110.f, Seed) ||
                ATMNativeTerrain::IsWater(Px, Py - 110.f, Seed))
            {
                continue;
            }

            FCandidate Candidate;
            Candidate.Position = FVector(Px, Py, Z - 3.f);
            const float Altitude = FMath::Clamp((Z - 350.f) / 1700.f, 0.f, 1.f);
            const float NorthernSlope = FMath::Clamp(-Py / WorldExtent, 0.f, 1.f);
            const float PineChance = .23f + Altitude * .34f + NorthernSlope * .19f;
            const float Roll = Random.FRand();
            Candidate.Species = Roll < PineChance ? 2 : (Random.FRand() < .57f ? 0 : 1);
            Candidate.Scale = Random.FRandRange(.72f, 1.24f);
            Candidate.Yaw = Random.FRandRange(0.f, 360.f);
            Candidate.Priority = Random.FRand() + FMath::Max(0.f, ForestDensity) * .48f;
            Candidates.Add(Candidate);
        }
    }

    // A cap never preferentially empties the eastern/northern portion of
    // the map due to scan order; the deterministic priority selects stands.
    Candidates.Sort([](const FCandidate& A, const FCandidate& B)
    {
        return A.Priority > B.Priority;
    });
    const int32 Count = FMath::Min(FMath::Clamp(MaximumTrees, 0, 2500), Candidates.Num());
    Trees.Reserve(Count);
    TArray<FTransform> SpeciesTransforms[3];
    TArray<int32> SpeciesTimber[3];
    TArray<float> SpeciesClearance[3];
    ATMNativeTerrain* RenderTerrain = nullptr;
    if (GetWorld())
    {
        for (TActorIterator<ATMNativeTerrain> It(GetWorld()); It; ++It)
        {
            if (It->WorldSeed == Seed) { RenderTerrain = *It; break; }
        }
    }
    // A separate stream preserves all generated stand positions and species.
    // Native transforms give juvenile, tall/narrow and spreading crowns more
    // silhouettes without introducing extra meshes or increasing draw calls.
    FRandomStream ShapeRandom(Seed ^ 0x3965bc0a);
    for (int32 Index = 0; Index < Count; ++Index)
    {
        const FCandidate& Candidate = Candidates[Index];
        UStaticMesh* Mesh = GetSpecies(Candidate.Species)->GetStaticMesh();
        if (!Mesh)
        {
            continue;
        }

        const float Age = ShapeRandom.FRand();
        const float AgeSize = Age < .13f ? .78f : (Age > .86f ? 1.10f : 1.f);
        const float Canopy = ShapeRandom.FRandRange(.86f, 1.13f);
        const float WidthAspect = ShapeRandom.FRandRange(.88f, 1.12f);
        const float TreeHeight = ShapeRandom.FRandRange(.87f, 1.16f);
        const float Size = Candidate.Scale * AgeSize;
        FVector Scale(Size * Canopy * WidthAspect, Size * Canopy / WidthAspect, Size * TreeHeight);
        const float Crown = Candidate.Species == 0 ? 420.f : Candidate.Species == 1 ? 340.f : 240.f;
        const float Clearance = Crown * static_cast<float>(FMath::Max(Scale.X,Scale.Y)) + 30.f;
        // Sample separately: argument evaluation order must never change a
        // seeded layout between compilers.
        const float Pitch = ShapeRandom.FRandRange(-1.6f,1.6f);
        const float Roll = ShapeRandom.FRandRange(-1.6f,1.6f);
        FRotator Rotation(Pitch, Candidate.Yaw, Roll);
        FVector Position = Candidate.Position;
        // Root exactly on the visible/collision triangle surface if the
        // matching terrain actor has generated its grid.
        if (RenderTerrain)
        {
            Position.Z = RenderTerrain->GroundZ(static_cast<float>(Position.X),static_cast<float>(Position.Y)) - 3.f;
        }
        // Engine primitive fallback is a 1 m debug placeholder only. It
        // remains readable at world scale until the authored FBXs import.
        if (Mesh->GetPathName().StartsWith(TEXT("/Engine/")))
        {
            Scale = FVector(Scale.X * 4.f, Scale.Y * 4.f, Scale.Z * 9.f);
            Position.Z += Scale.Z * 50.f;
            Rotation = FRotator(0.f,Candidate.Yaw,0.f);
        }
        SpeciesTransforms[Candidate.Species].Emplace(Rotation, Position, Scale);
        SpeciesTimber[Candidate.Species].Add(FMath::Clamp(FMath::RoundToInt(Size * 8.f), 4, 12));
        SpeciesClearance[Candidate.Species].Add(Clearance);
    }
    // Bulk-add exactly once per species, rather than triggering an HISM
    // spatial-tree update for each of several hundred individual objects.
    for (int32 SpeciesIndex = 0; SpeciesIndex < 3; ++SpeciesIndex)
    {
        UHierarchicalInstancedStaticMeshComponent* Component = GetSpecies(SpeciesIndex);
        const TArray<FTransform>& Transforms = SpeciesTransforms[SpeciesIndex];
        const TArray<int32> InstanceIndices = Component->AddInstances(Transforms, true, true, false);
        for (int32 I = 0; I < InstanceIndices.Num() && I < Transforms.Num(); ++I)
        {
            const int32 InstanceIndex = InstanceIndices[I];
            if (InstanceIndex == INDEX_NONE)
            {
                continue;
            }
            FForestRecord Record;
            Record.OriginalTransform = Transforms[I];
            Record.SpeciesIndex = SpeciesIndex;
            Record.InstanceIndex = InstanceIndex;
            Record.Timber = SpeciesTimber[SpeciesIndex][I];
            Record.CrownClearance = SpeciesClearance[SpeciesIndex][I];
            Component->SetCustomDataValue(InstanceIndex, 0, Random.FRand(), false);
            Component->SetCustomDataValue(InstanceIndex, 1, static_cast<float>(Transforms[I].GetScale3D().Z), false);
            Trees.Add(Record);
        }
        Component->MarkRenderStateDirty();
    }
}

int32 ATMNativeForest::HarvestNearestTree(FVector WorldLocation, float SearchRadius, int32 CurrentDay)
{
    // Only finite, bounded gameplay inputs may write the forest state.
    if (!HasAuthority() || WorldLocation.ContainsNaN() || !FMath::IsFinite(SearchRadius) ||
        SearchRadius <= 0.f || CurrentDay < 1 || CurrentDay > MAX_int32 - 10)
    {
        return 0;
    }
    const float Radius = FMath::Clamp(SearchRadius, 0.f, 1200.f);
    double BestSquared = FMath::Square(Radius);
    FForestRecord* Chosen = nullptr;
    for (FForestRecord& Tree : Trees)
    {
        if (!Tree.IsLiving())
        {
            continue;
        }
        const double DistanceSquared = FVector::DistSquared2D(WorldLocation, Tree.OriginalTransform.GetLocation());
        if (DistanceSquared < BestSquared)
        {
            BestSquared = DistanceSquared;
            Chosen = &Tree;
        }
    }
    if (!Chosen)
    {
        return 0;
    }
    // Retain stable instance indices (HISM removal can reorder them).
    // Scaling the harvested instance below a metre leaves it effectively
    // absent without moving its cluster bounds outside the woodland.
    FTransform Hidden = Chosen->OriginalTransform;
    Hidden.SetScale3D(FVector(.0001f));
    if (!GetSpecies(Chosen->SpeciesIndex)->UpdateInstanceTransform(Chosen->InstanceIndex, Hidden, true, true, true))
    {
        return 0;
    }
    Chosen->RegrowDay = CurrentDay + 7 + Chosen->InstanceIndex % 3;
    return Chosen->Timber;
}

int32 ATMNativeForest::AdvanceDay(int32 CurrentDay)
{
    if (!HasAuthority() || CurrentDay < 1)
    {
        return 0;
    }
    int32 Restored = 0;
    for (FForestRecord& Tree : Trees)
    {
        if (Tree.bReservedLand || Tree.RegrowDay == INDEX_NONE || Tree.RegrowDay > CurrentDay)
        {
            continue;
        }
        if (GetSpecies(Tree.SpeciesIndex)->UpdateInstanceTransform(Tree.InstanceIndex, Tree.OriginalTransform, true, false, true))
        {
            Tree.RegrowDay = INDEX_NONE;
            ++Restored;
        }
    }
    if (Restored)
    {
        for (int32 Index = 0; Index < 3; ++Index)
        {
            GetSpecies(Index)->MarkRenderStateDirty();
        }
    }
    return Restored;
}

int32 ATMNativeForest::GetLivingTreeCount() const
{
    int32 Count = 0;
    for (const FForestRecord& Tree : Trees)
    {
        Count += Tree.IsLiving() ? 1 : 0;
    }
    return Count;
}


bool ATMNativeForest::HasLivingTreeNear(FVector Position, float Radius) const
{
    if (Position.ContainsNaN() || !FMath::IsFinite(Radius) || Radius < 0.f || Radius > 2500.f)
    {
        return true; // invalid placement is blocked rather than bypassing clearance
    }
    for (const FForestRecord& Tree : Trees)
    {
        if (Tree.IsLiving() && Tree.OverlapsFootprint(Position, Radius))
        {
            return true;
        }
    }
    return false;
}

void ATMNativeForest::ReserveBuildingFootprint(FVector Position, float Radius)
{
    if (!HasAuthority() || Position.ContainsNaN() || !FMath::IsFinite(Radius) ||
        Radius < 0.f || Radius > 2500.f)
    {
        return;
    }

    // Called only after a successful building spawn. The normal placement
    // check already requires nearby live trees to be harvested. Hide any
    // instance that changed since that check, but never grant free timber.
    // Reserved woodland does not grow back through building foundations.
    bool DirtySpecies[3] = {false, false, false};
    for (FForestRecord& Tree : Trees)
    {
        if (Tree.bReservedLand || !Tree.OverlapsFootprint(Position,Radius))
        {
            continue;
        }
        if (Tree.IsLiving())
        {
            FTransform Hidden = Tree.OriginalTransform;
            Hidden.SetScale3D(FVector(.0001f));
            if (!GetSpecies(Tree.SpeciesIndex)->UpdateInstanceTransform(Tree.InstanceIndex,Hidden,true,false,true))
            {
                continue;
            }
            DirtySpecies[Tree.SpeciesIndex] = true;
        }
        Tree.bReservedLand = true;
    }
    for (int32 Index=0; Index<3; ++Index)
    {
        if (DirtySpecies[Index])
        {
            GetSpecies(Index)->MarkRenderStateDirty();
        }
    }
}

void ATMNativeForest::CaptureTreeState(TArray<int32>& OutDays) const
{
    OutDays.Reset(Trees.Num());
    for (const FForestRecord& Tree : Trees)
        OutDays.Add(Tree.bReservedLand ? -2 : Tree.RegrowDay);
}

bool ATMNativeForest::RestoreTreeState(const TArray<int32>& Days)
{
    // Called once on a freshly generated stand with the saved seed. A different
    // stand size means this save cannot safely be applied to the new layout.
    if (Days.Num() != Trees.Num()) return false;
    bool Dirty[3] = {};
    for (int32 I = 0; I < Trees.Num(); ++I)
    {
        if (Days[I] == INDEX_NONE) continue;
        if (Days[I] != -2 && Days[I] <= 0) return false;
        FForestRecord& Tree = Trees[I];
        FTransform HiddenTree = Tree.OriginalTransform;
        HiddenTree.SetScale3D(FVector(.0001));
        if (!GetSpecies(Tree.SpeciesIndex)->UpdateInstanceTransform(Tree.InstanceIndex, HiddenTree, true, false, true))
            return false;
        Tree.bReservedLand = Days[I] == -2;
        Tree.RegrowDay = Tree.bReservedLand ? INDEX_NONE : Days[I];
        Dirty[Tree.SpeciesIndex] = true;
    }
    for (int32 I = 0; I < 3; ++I)
        if (Dirty[I]) GetSpecies(I)->MarkRenderStateDirty();
    return true;
}
