#include "TMNativeBuilding.h"
#include "ThornmereNativeMode.h"
#include "Components/BoxComponent.h"
#include "Components/SceneComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "Misc/PackageName.h"
#include "ProceduralMeshComponent.h"
#include "UObject/ConstructorHelpers.h"

ATMNativeBuilding::ATMNativeBuilding()
{
    PrimaryActorTick.bCanEverTick = false;
    RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("GroundPivot"));
    VisualRoot = CreateDefaultSubobject<USceneComponent>(TEXT("ConstructionVisual"));
    VisualRoot->SetupAttachment(RootComponent);
    BuildingMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("ImportedArchitecture"));
    BuildingMesh->SetupAttachment(VisualRoot);
    BuildingMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    CompletedCollision = CreateDefaultSubobject<UBoxComponent>(TEXT("CompletedFootprint"));
    CompletedCollision->SetupAttachment(RootComponent);
    CompletedCollision->SetCollisionObjectType(ECC_WorldStatic);
    CompletedCollision->SetCollisionResponseToAllChannels(ECR_Block);
    CompletedCollision->SetGenerateOverlapEvents(false);
    CompletedCollision->SetCanEverAffectNavigation(true);
    CompletedCollision->SetCollisionEnabled(ECollisionEnabled::NoCollision);

    static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Cylinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Cone(TEXT("/Engine/BasicShapes/Cone.Cone"));
    CubeShape = Cube.Object;
    CylinderShape = Cylinder.Object;
    ConeShape = Cone.Object;
}

// Worksite clearance and walk orders use the same local-space footprint as the
// final collision. Include the 32 cm character capsule and a small margin.
bool ATMNativeBuilding::ContainsPawn(const FVector& Point) const
{
    const FVector LocalPoint = CompletedCollision->GetComponentTransform().InverseTransformPosition(Point);
    const FVector Extent = CompletedCollision->GetUnscaledBoxExtent();
    return FMath::Abs(LocalPoint.X) < Extent.X + 38. && FMath::Abs(LocalPoint.Y) < Extent.Y + 38.;
}

FVector ATMNativeBuilding::NearestExit(const FVector& Point) const
{
    const FTransform BoxTransform = CompletedCollision->GetComponentTransform();
    FVector LocalPoint = BoxTransform.InverseTransformPosition(Point);
    const FVector Extent = CompletedCollision->GetUnscaledBoxExtent();
    // Travel past the arrival tolerance so that a pawn cannot stop in a wall.
    if (Extent.X - FMath::Abs(LocalPoint.X) < Extent.Y - FMath::Abs(LocalPoint.Y))
        LocalPoint.X = (LocalPoint.X < 0. ? -1. : 1.) * (Extent.X + 150.);
    else
        LocalPoint.Y = (LocalPoint.Y < 0. ? -1. : 1.) * (Extent.Y + 150.);
    return BoxTransform.TransformPosition(LocalPoint);
}

FString ATMNativeBuilding::ResolveAssetName(FName InKind)
{
    const FString K = InKind.ToString().ToLower();
    if (K == TEXT("well")) return TEXT("Building_Well");
    if (K == TEXT("farm") || K == TEXT("crops") || K == TEXT("mill")) return TEXT("Building_Farm");
    if (K == TEXT("wood") || K == TEXT("woodcutter") || K == TEXT("lumber") || K == TEXT("workshop")) return TEXT("Building_Wood");
    if (K == TEXT("store") || K == TEXT("storage") || K == TEXT("granary") || K == TEXT("market") || K == TEXT("pit"))
        return TEXT("Building_Store");
    if (K == TEXT("hall") || K == TEXT("towncentre") || K == TEXT("towncenter") || K == TEXT("keep")) return TEXT("Building_Hall");
    if (K == TEXT("tower") || K == TEXT("watchtower")) return TEXT("Building_Tower");
    if (K == TEXT("wall") || K == TEXT("palisade") || K == TEXT("stonewall")) return TEXT("Building_Wall");
    if (K == TEXT("gate") || K == TEXT("gatehouse")) return TEXT("Building_Gate");
    if (K == TEXT("wagon") || K == TEXT("cart")) return TEXT("Building_Wagon");
    return TEXT("Building_House");
}

void ATMNativeBuilding::ClearGenerated()
{
    for (UStaticMeshComponent* Part : GeneratedParts)
    {
        if (IsValid(Part))
        {
            Part->DestroyComponent();
        }
    }
    GeneratedParts.Reset();
    ClearScaffold();
    if (IsValid(Field.Get())) Field->DestroyComponent();
    Field = nullptr;
    ConstructionStage = CropStage = INDEX_NONE;
    bWaitingForClearance = false;
}

void ATMNativeBuilding::ClearScaffold()
{
    if (IsValid(Scaffold.Get())) Scaffold->DestroyComponent();
    Scaffold = nullptr;
}

UStaticMeshComponent* ATMNativeBuilding::AddPart(USceneComponent* Parent, UStaticMesh* Shape,
    const FVector& Center, const FVector& Dimensions, const FLinearColor& Tint, const FRotator& Rotation)
{
    if (!Shape || !Parent) return nullptr;
    UStaticMeshComponent* Piece = NewObject<UStaticMeshComponent>(this);
    Piece->SetupAttachment(Parent);
    Piece->SetStaticMesh(Shape);
    Piece->SetMobility(EComponentMobility::Movable);
    Piece->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Piece->SetGenerateOverlapEvents(false);
    Piece->SetCanEverAffectNavigation(false);
    Piece->SetRelativeLocation(Center);
    Piece->SetRelativeRotation(Rotation);
    Piece->SetRelativeScale3D(Dimensions / 100.);
    AddInstanceComponent(Piece);
    Piece->RegisterComponent();
    if (UMaterialInstanceDynamic* Dye = Piece->CreateDynamicMaterialInstance(0))
    {
        // The engine basic shape material exposes Color in common editor
        // builds. BaseColor/Tint are optional compatibility parameters.
        Dye->SetVectorParameterValue(TEXT("Color"), Tint);
        Dye->SetVectorParameterValue(TEXT("BaseColor"), Tint);
        Dye->SetVectorParameterValue(TEXT("Tint"), Tint);
    }
    GeneratedParts.Add(Piece);
    return Piece;
}

void ATMNativeBuilding::TimberBeam(USceneComponent* Parent, const FVector& A, const FVector& B,
    double Width, double Depth, const FLinearColor& Tint)
{
    const FVector D = B - A;
    const double Length = D.Size();
    if (Length <= KINDA_SMALL_NUMBER) return;
    const FQuat Orientation = FQuat::FindBetweenNormals(FVector::UpVector, D / Length);
    AddPart(Parent, CubeShape, (A + B) * .5, FVector(Width, Depth, Length), Tint, Orientation.Rotator());
}

void ATMNativeBuilding::Initialize(FName BuildingKind, int32 Level, float Completion)
{
    Kind = BuildingKind.IsNone() ? FName(TEXT("house")) : BuildingKind;
    Tier = FMath::Clamp(Level, 1, 3);
    const FString Name = ResolveAssetName(Kind);
    VisualKind = FName(*Name);
    ClearGenerated();
    BuildingMesh->SetStaticMesh(nullptr);

    const FString PackageName = FString(TEXT("/Game/Native/Buildings/")) + Name;
    UStaticMesh* Imported = nullptr;
    // Asset import is part of the supplied bootstrap. Absence is supported:
    // no repeated warning spam, invisible buildings, or missing collision.
    if (Kind != TEXT("Well") && FPackageName::DoesPackageExist(PackageName))
    {
        const FString FullName = PackageName + TEXT(".") + Name;
        Imported = LoadObject<UStaticMesh>(nullptr, *FullName);
    }
    if (Imported)
    {
        BuildingMesh->SetStaticMesh(Imported);
        BuildingMesh->SetVisibility(true);
        const FBoxSphereBounds Bounds = Imported->GetBounds();
        ArtCenter = Bounds.Origin;
        ArtExtent = FVector(FMath::Max(25.,Bounds.BoxExtent.X), FMath::Max(25.,Bounds.BoxExtent.Y), FMath::Max(25.,Bounds.BoxExtent.Z));
    }
    else
    {
        BuildingMesh->SetVisibility(false);
        MakeFallback(Name);
    }

    const double TierHeight = 1. + .065 * (Tier - 1);
    // Reserve/block the load-bearing structure, not the roof overhang,
    // porch cargo or hand carts visible outside. Values in centimetres
    // match the actual source FBX floor plans and all NativeMode radii.
    FVector Footprint = ArtExtent;
    FVector CollisionCenter = ArtCenter;
    if (Name == TEXT("Building_House")) Footprint = FVector(398.,248.,ArtExtent.Z);
    else if (Name == TEXT("Building_Farm")) Footprint = FVector(440.,282.,ArtExtent.Z);
    else if (Name == TEXT("Building_Store")) Footprint = FVector(428.,290.,ArtExtent.Z);
    else if (Name == TEXT("Building_Wood")) Footprint = FVector(365.,227.,ArtExtent.Z);
    else if (Name == TEXT("Building_Hall")) Footprint = FVector(670.,392.,ArtExtent.Z);
    else if (Name == TEXT("Building_Tower")) Footprint = FVector(186.,186.,ArtExtent.Z);
    else if (Name == TEXT("Building_Well")) Footprint = FVector(100.,100.,ArtExtent.Z);
    if (Name != TEXT("Building_Wagon") && Name != TEXT("Building_Wall") && Name != TEXT("Building_Gate"))
    {
        CollisionCenter.X=0.;
        CollisionCenter.Y=0.;
    }
    CompletedCollision->SetRelativeLocation(FVector(CollisionCenter.X, CollisionCenter.Y, CollisionCenter.Z * TierHeight));
    CompletedCollision->SetBoxExtent(FVector(Footprint.X, Footprint.Y, Footprint.Z * TierHeight), false);
    const AThornmereNativeMode* Game = GetWorld() ? GetWorld()->GetAuthGameMode<AThornmereNativeMode>() : nullptr;
    YardSeed = Game ? Game->WorldSeed : 0;
    SetProgress(Completion);
}

void ATMNativeBuilding::SetProgress(float Completion)
{
    Progress = FMath::IsFinite(Completion) ? FMath::Clamp(Completion, 0.f, 1.f) : 0.f;
    const bool bComplete = Progress >= .999f;
    // Reveal real assemblies in order. Compressing the entire mesh along Z
    // made the thatch look like a floor from the strategy camera.
    const int32 NextStage = bComplete ? 5 : Progress >= .82f ? 4 : Progress >= .6f ? 3 :
                            Progress >= .36f ? 2 : Progress >= .16f ? 1 : 0;
    if (NextStage != ConstructionStage)
    {
        ConstructionStage = NextStage;
        VisualRoot->SetRelativeScale3D(FVector(1., 1., 1. + .065 * (Tier - 1)));
        VisualRoot->SetHiddenInGame(NextStage < 4, true);
        if (bComplete) ClearScaffold();
        else
        {
            if (!Scaffold) MakeScaffold();
            ShowScaffoldStage();
        }
        UpdateCrops();
    }

    // Collision is a real world-static body independent of the animation
    // mesh. During construction the player may pass through the worksite;
    // when complete its blocker matches the load-bearing floor footprint.
    const ECollisionEnabled::Type DesiredCollision = bComplete ? ECollisionEnabled::QueryAndPhysics : ECollisionEnabled::NoCollision;
    if (CompletedCollision->GetCollisionEnabled() != DesiredCollision)
        CompletedCollision->SetCollisionEnabled(DesiredCollision);
}

void ATMNativeBuilding::MakeFallback(const FString& AssetName)
{
    const FLinearColor Oak(.23f,.115f,.043f), Deep(.085f,.047f,.024f), Lime(.63f,.54f,.40f);
    const FLinearColor Stone(.27f,.26f,.23f), Roof(.14f,.10f,.065f), Straw(.48f,.35f,.12f), Iron(.085f,.093f,.092f);
    if (AssetName == TEXT("Building_Well"))
    {
        // Built from V27's engine primitives. This tag is never an imported package.
        ArtExtent = FVector(100.,100.,118.);
        ArtCenter = FVector(0.,0.,118.);
        UStaticMesh* Round = CylinderShape ? CylinderShape.Get() : CubeShape.Get();
        AddPart(VisualRoot,Round,FVector(0,0,40),FVector(170,170,94),Stone);
        AddPart(VisualRoot,Round,FVector(0,0,89),FVector(192,192,15),Lime);
        AddPart(VisualRoot,Round,FVector(0,0,97),FVector(144,144,2),FLinearColor(.025f,.13f,.16f));
        for (double Side : {-1.,1.})
        {
            AddPart(VisualRoot,CubeShape,FVector(82.*Side,0,153),FVector(13,15,137),Oak);
            AddPart(VisualRoot,CubeShape,FVector(0,Side*45.,216),FVector(220,106,10),Roof,FRotator(0,0,Side*20.));
        }
        AddPart(VisualRoot,CubeShape,FVector(0,0,165),FVector(193,13,13),Deep);
        AddPart(VisualRoot,CubeShape,FVector(0,0,146),FVector(3,3,38),Straw);
        AddPart(VisualRoot,Round,FVector(0,0,119),FVector(27,27,24),Oak);
        return;
    }
    const bool bWall = AssetName == TEXT("Building_Wall"), bGate = AssetName == TEXT("Building_Gate");
    const bool bTower = AssetName == TEXT("Building_Tower"), bHall = AssetName == TEXT("Building_Hall");
    const bool bFarm = AssetName == TEXT("Building_Farm"), bStore = AssetName == TEXT("Building_Store");
    const bool bWood = AssetName == TEXT("Building_Wood"), bWagon = AssetName == TEXT("Building_Wagon");
    if (bWall || bGate)
    {
        ArtExtent = FVector(205., 52., 160.);
        ArtCenter = FVector(0., 20., 160.);
        const int32 NumPosts = bGate ? 2 : 11;
        for (int32 J = 0; J < NumPosts; ++J)
        {
            const double X = bGate ? (J == 0 ? -176. : 176.) : -182. + J * 36.4;
            AddPart(VisualRoot, CylinderShape, FVector(X,0,132.),FVector(35.,35.,264.),Oak);
            AddPart(VisualRoot, ConeShape,FVector(X,0,281.),FVector(36.,36.,35.),Straw);
        }
        if (bGate)
        {
            for (double X : {-68.,68.})
                AddPart(VisualRoot, CubeShape, FVector(X,0,132.), FVector(132.,26.,264.), Oak);
            for (double Z : {52.,225.,302.}) AddPart(VisualRoot,CubeShape,FVector(0,0,Z),FVector(388.,42.,19.),Deep);
        }
        else
        {
            AddPart(VisualRoot,CubeShape,FVector(0,15,96),FVector(408.,20.,21.),Deep);
            AddPart(VisualRoot,CubeShape,FVector(0,15,204),FVector(408.,20.,21.),Deep);
            for(double X : {-150.,150.})TimberBeam(VisualRoot,FVector(X,86,0),FVector(X,13,135),14.,14.,Oak);
        }
        return;
    }
    if (bWagon)
    {
        ArtExtent=FVector(213.,101.,75.);ArtCenter=FVector(46.,0.,75.);
        AddPart(VisualRoot,CubeShape,FVector(0,0,81.),FVector(282,133,16),Oak);
        for(double X : {-94.,86.})for(double Y : {-83.,83.})
        {
            AddPart(VisualRoot,CylinderShape,FVector(X,Y,51.),FVector(100,100,11),Deep,FRotator(0,0,90));
            AddPart(VisualRoot,CylinderShape,FVector(X,Y,51.),FVector(32,32,25),Oak,FRotator(0,0,90));
        }
        for(double Side : {-1.,1.})
        {
            AddPart(VisualRoot,CubeShape,FVector(0,Side*60.,106.),FVector(286,9,43),Oak);
            TimberBeam(VisualRoot,FVector(40,Side*45.,73),FVector(245,Side*30.,102.),10,10,Oak);
        }
        return;
    }
    const double L=bHall?1300.:bFarm?860.:bStore?825.:bWood?700.:bTower?320.:770.;
    const double D=bHall?740.:bFarm?540.:bStore?550.:bWood?428.:bTower?320.:470.;
    const double Eave=bTower?740.:bHall?475.:bStore?347.:bFarm?276.:bWood?262.:287.;
    const double Rise=bTower?135.:bHall?292.:bStore?206.:bFarm?215.:bWood?194.:204.;
    const double Base=bTower?65.:bHall?54.:bStore?66.:35.;
    ArtExtent = FVector(L*.5+40., D*.5+40., (Eave+Rise+10.)*.5);
    ArtCenter = FVector(0,0,ArtExtent.Z);
    AddPart(VisualRoot,CubeShape,FVector(0,0,Base*.5),FVector(L+15,D+15,Base),Stone);
    if (bTower)
    {
        for (double X : {-D*.45,D*.45})for(double Y : {-D*.45,D*.45})
        {
            AddPart(VisualRoot,CubeShape,FVector(X,Y,315.),FVector(28,28,540),Oak);
            AddPart(VisualRoot,CubeShape,FVector(X,Y,657.),FVector(19,19,200),Oak);
        }
        for(double Side : {-1.,1.})
        {
            for(double Z : {120.,320.,505.})
            {
                AddPart(VisualRoot,CubeShape,FVector(0,Side*D*.45,Z),FVector(L,21,22),Deep);
                AddPart(VisualRoot,CubeShape,FVector(Side*D*.45,0,Z),FVector(21,D,22),Deep);
            }
            TimberBeam(VisualRoot,FVector(-L*.43,Side*D*.45,136),FVector(L*.43,Side*D*.45,311),18,18,Oak);
            TimberBeam(VisualRoot,FVector(L*.43,Side*D*.45,335),FVector(-L*.43,Side*D*.45,500),18,18,Oak);
            TimberBeam(VisualRoot,FVector(Side*L*.45,-D*.43,136),FVector(Side*L*.45,D*.43,311),18,18,Oak);
            TimberBeam(VisualRoot,FVector(Side*L*.45,D*.43,335),FVector(Side*L*.45,-D*.43,500),18,18,Oak);
            AddPart(VisualRoot,CubeShape,FVector(0,Side*D*.56,575.),FVector(L+52,15,80),Oak);
            AddPart(VisualRoot,CubeShape,FVector(Side*L*.56,0,575.),FVector(15,D+52,80),Oak);
        }
        AddPart(VisualRoot,CubeShape,FVector(0,0,520),FVector(L+55,D+55,26),Oak);
    }
    else
    {
        const FLinearColor Body=(bFarm||bStore||bWood)?Oak:Lime;
        AddPart(VisualRoot,CubeShape,FVector(0,0,(Base+Eave)*.5),FVector(L,D,Eave-Base),Body);
        for(double Side : {-1.,1.})
        {
            const double Y=Side*(D*.5+6.);
            for(double X : {-L*.46,-L*.23,0.,L*.23,L*.46})
                AddPart(VisualRoot,CubeShape,FVector(X,Y,(Base+Eave)*.5),FVector(22,23,Eave-Base),Oak);
            for(double Z : {Base+8.,(Base+Eave)*.5,Eave-12.})
                AddPart(VisualRoot,CubeShape,FVector(0,Y,Z),FVector(L+15,23,20),Oak);
            for(double X : {-L*.40,L*.24})
                TimberBeam(VisualRoot,FVector(X,Y+Side*5.,Base+26),FVector(X+L*.15,Y+Side*5.,(Base+Eave)*.5-13.),14,16,Oak);
            // Recessed door with heavy jambs, shutters and raised step.
            AddPart(VisualRoot,CubeShape,FVector(0,Y+Side*10.,Base+98.),FVector(bHall?175.:122.,14,196),Deep);
            for(double X : {-69.,69.})AddPart(VisualRoot,CubeShape,FVector(X,Y+Side*14.,Base+104),FVector(17,23,222),Oak);
            AddPart(VisualRoot,CubeShape,FVector(0,Y+Side*14.,Base+208),FVector(155,25,18),Oak);
            for(double X : {-L*.30,L*.30})
            {
                AddPart(VisualRoot,CubeShape,FVector(X,Y+Side*9.,Base+170),FVector(73,15,77),Deep);
                AddPart(VisualRoot,CubeShape,FVector(X,Y+Side*14.,Base+170),FVector(7,15,83),Oak);
            }
        }
        for(double Side : {-1.,1.})
        {
            const double X=Side*(L*.5+6.);
            for(double Y : {-D*.46,0.,D*.46})AddPart(VisualRoot,CubeShape,FVector(X,Y,(Base+Eave)*.5),FVector(22,20,Eave-Base),Oak);
            AddPart(VisualRoot,CubeShape,FVector(X,0,Eave-13),FVector(22,D+18,22),Oak);
            // Close the gables with stepped timber infill, avoiding an
            // empty roof triangle while no imported mesh is installed.
            for(int32 J=0;J<8;++J)
            {
                const double T=(J+.5)/8.;
                AddPart(VisualRoot,CubeShape,FVector(X,0,Eave+Rise*T),FVector(20,D*(1.-T),Rise/8.+2.),Body);
            }
        }
        if (!bFarm && !bWood)
            AddPart(VisualRoot,CubeShape,FVector(L*.23,D*.15,Eave+Rise*.65),FVector(63,62,Rise*.95),Stone);
    }
    const double Half=D*.5+36.;
    const double Slope=FMath::Sqrt(Half*Half+Rise*Rise);
    const double Angle=FMath::RadiansToDegrees(FMath::Atan2(Rise,Half));
    for(double Side : {-1.,1.})
    {
        AddPart(VisualRoot,CubeShape,FVector(0,Side*Half*.5,Eave+Rise*.5),FVector(L+65,Slope,17),bFarm?Straw:Roof,FRotator(0,0,-Side*Angle));
        for(int32 Row=1;Row<6;++Row)
        {
            const double T=Row/6.;
            AddPart(VisualRoot,CubeShape,FVector(0,Side*Half*T,Eave+Rise*(1.-T)+8),FVector(L+60,7,7),bFarm?Straw:Deep);
        }
    }
    AddPart(VisualRoot,CubeShape,FVector(0,0,Eave+Rise+10),FVector(L+69,20,18),Deep);
}

namespace ThornmereYard
{
    // All pieces using one surface share one section and one draw. No collision
    // cooks, individual stalk actors, runtime material compilation or per-frame
    // mesh edits. Geometry uses local cm, with the same yaw as the preview.
    struct FBatch
    {
        TArray<FVector> Points, Normals;
        TArray<int32> Triangles;
        TArray<FVector2D> UV;
        TArray<FLinearColor> Colors;
        TArray<FProcMeshTangent> Tangents;

        void Quad(FVector A, FVector B, FVector C, FVector D,
                  FLinearColor Base = FLinearColor::White, FLinearColor Tip = FLinearColor::White)
        {
            const int32 First = Points.Num();
            const FVector Normal = FVector::CrossProduct(B-A,D-A).GetSafeNormal();
            const FVector Along = (B-A).GetSafeNormal();
            const double U = (B-A).Size() * .0115, V = (D-A).Size() * .0115;
            Points.Add(A); Points.Add(B); Points.Add(C); Points.Add(D);
            Colors.Add(Base); Colors.Add(Base); Colors.Add(Tip); Colors.Add(Tip);
            UV.Emplace(0.,0.); UV.Emplace(U,0.); UV.Emplace(U,V); UV.Emplace(0.,V);
            for (int32 I=0; I<4; ++I)
            {
                Normals.Add(Normal);
                Tangents.Emplace(Along, false);
            }
            Triangles.Add(First); Triangles.Add(First+2); Triangles.Add(First+1);
            Triangles.Add(First); Triangles.Add(First+3); Triangles.Add(First+2);
        }

        void Beam(FVector A, FVector B, double Width, double Depth)
        {
            const FVector Axis = (B-A).GetSafeNormal();
            const FVector Guide = FMath::Abs(Axis.Z) > .95 ? FVector::ForwardVector : FVector::UpVector;
            const FVector Across = FVector::CrossProduct(Guide,Axis).GetSafeNormal();
            const FVector Y = Across * (.5*Width);
            const FVector Z = FVector::CrossProduct(Axis,Across) * (.5*Depth);
            Quad(A-Y+Z, B-Y+Z, B+Y+Z, A+Y+Z);
            Quad(A+Y-Z, B+Y-Z, B-Y-Z, A-Y-Z);
            Quad(A-Y-Z, B-Y-Z, B-Y+Z, A-Y+Z);
            Quad(A+Y+Z, B+Y+Z, B+Y-Z, A+Y-Z);
            Quad(B-Y-Z, B+Y-Z, B+Y+Z, B-Y+Z);
            Quad(A+Y-Z, A-Y-Z, A-Y+Z, A+Y+Z);
        }

        void Submit(UProceduralMeshComponent* Mesh, int32 Index, UMaterialInterface* Surface) const
        {
            Mesh->CreateMeshSection_LinearColor(Index, Points, Triangles, Normals, UV, Colors, Tangents, false);
            if (Surface) Mesh->SetMaterial(Index, Surface);
        }
    };

    UMaterialInterface* Surface(const TCHAR* Path)
    {
        return LoadObject<UMaterialInterface>(nullptr, Path, nullptr, LOAD_NoWarn);
    }

    UMaterialInterface* Timber()
    {
        UMaterialInterface* Mat = Surface(TEXT("/Game/Native/Buildings/Surfaces27/M27_Oak.M27_Oak"));
        if (!Mat) Mat = Surface(TEXT("/Game/Native/Buildings/Surfaces26/M26_Oak.M26_Oak"));
        return Mat ? Mat : Surface(TEXT("/Game/Native/Buildings/Materials/M_TM_Oak.M_TM_Oak"));
    }

    // Convert a local sample to the exact visible terrain. Buildings have yaw
    // only. The terrain stays in world coordinates, even for quarter turns.
    struct FSite
    {
        const AThornmereNativeMode* Game;
        const FTransform Frame;

        FVector At(double X, double Y, double Above = 0.) const
        {
            const FVector P = Frame.TransformPosition(FVector(X,Y,0.));
            const double Offset = Game ? Game->Ground(P.X,P.Y) - P.Z : 0.;
            return FVector(X,Y,Offset+Above);
        }
    };
}

UProceduralMeshComponent* ATMNativeBuilding::NewDetailMesh()
{
    UProceduralMeshComponent* Detail = NewObject<UProceduralMeshComponent>(this);
    Detail->SetupAttachment(RootComponent);
    Detail->SetMobility(EComponentMobility::Movable);
    Detail->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Detail->SetGenerateOverlapEvents(false);
    Detail->SetCanEverAffectNavigation(false);
    AddInstanceComponent(Detail);
    Detail->RegisterComponent();
    return Detail;
}

void ATMNativeBuilding::ShowScaffoldStage()
{
    for (int32 Layer = 0; Layer < 4; ++Layer)
        Scaffold->SetMeshSectionVisible(Layer, ConstructionStage < 4 && Layer <= ConstructionStage);
    Scaffold->SetMeshSectionVisible(4, ConstructionStage >= 2);
}

void ATMNativeBuilding::MakeScaffold()
{
    using namespace ThornmereYard;
    if (!Scaffold) Scaffold = NewDetailMesh();
    const FSite Site{GetWorld() ? GetWorld()->GetAuthGameMode<AThornmereNativeMode>() : nullptr, GetActorTransform()};
    const FVector Box = CompletedCollision->GetUnscaledBoxExtent();
    const double W = FMath::Max(60., Box.X-16.);
    const double D = FMath::Max(26., Box.Y-14.);
    const bool bTower = VisualKind == TEXT("Building_Tower");
    const double Peak = FMath::Clamp(Box.Z*2.-16., 152., 990.);
    const double Eave = Peak * (bTower ? .82 : .56);
    const double Deck = Eave*.69;
    const int32 Bays = FMath::Max(2, FMath::RoundToInt(W/108.));
    FBatch Plinth, Sills, Posts, Rafters, Rig;
    // Each stage is built once. The four structural layers are temporary,
    // while the outside staging remains until the last resident has left.
    for (double Side : {-1.,1.})
    {
        const double Y = Side*D;
        Plinth.Beam(FVector(-W-14.,Y,-12.), FVector(W+14.,Y,-12.), 28., 80.);
        Plinth.Beam(FVector(Side*W,-D,-12.), FVector(Side*W,D,-12.), 28., 80.);
        Sills.Beam(FVector(-W,Y,36.), FVector(W,Y,36.), 21., 16.);
        Posts.Beam(FVector(-W,Y,Eave), FVector(W,Y,Eave), 18., 18.);
        const double DeckY = Side*(D+57.);
        Rig.Beam(FVector(-W,DeckY,Deck+59.), FVector(W,DeckY,Deck+59.), 9., 8.);
        for (int32 I=0; I<3; ++I)
        {
            const double PlankY = DeckY-Side*(I*15.+4.);
            Rig.Beam(FVector(-W-10.,PlankY,Deck), FVector(W+10.,PlankY,Deck), 14., 7.);
        }
        for (int32 I=0; I<=Bays; ++I)
        {
            const double X = W*(2.*I/Bays-1.);
            Posts.Beam(FVector(X,Y,43.), FVector(X,Y,Eave), 17., 17.);
            Rig.Beam(Site.At(X,DeckY,-9.), FVector(X,DeckY,Deck+70.), 10., 10.);
            Rig.Beam(FVector(X,Y,Deck-8.), FVector(X,DeckY,Deck-8.), 11., 9.);
            if (I<Bays)
            {
                const double Run = 2.*W/Bays;
                const double High = (I%2) ? X : X+Run;
                const double Low = (I%2) ? X+Run : X;
                Rig.Beam(FVector(Low,DeckY,12.), FVector(High,DeckY,Deck-9.), 8., 9.);
                Posts.Beam(FVector(Low,Y,45.), FVector(High,Y,Eave-9.), 13., 13.);
            }
        }
    }
    for (int32 I=0; I<=Bays*2; ++I)
    {
        const double X = W*(double(I)/Bays-1.);
        Sills.Beam(FVector(X,-D,36.), FVector(X,D,36.), 16., 15.);
        if (I%2 == 0) Posts.Beam(FVector(X,-D,Eave), FVector(X,D,Eave), 14., 17.);
        for (double Side : {-1.,1.})
            Rafters.Beam(FVector(X,Side*(D+18.),Eave-6.), FVector(X,0,Peak), 13., 15.);
    }
    Rafters.Beam(FVector(-W,0,Peak), FVector(W,0,Peak), 16., 17.);
    // Short wood stack and a ladder leaning into the first scaffold deck.
    for (int32 I=0; I<5; ++I)
        Sills.Beam(FVector(-W*.75,-21.+I*14.,51.), FVector(W*.54,-21.+I*14.,51.), 13., 14.);
    const FVector Foot = Site.At(0.,-D-92.,-3.);
    const FVector Head(0., -D-57., Deck+34.);
    for (double X : {-22.,22.})
        Rig.Beam(Foot+FVector(X,0,0), Head+FVector(X,0,0), 6., 7.);
    const int32 Steps = FMath::Max(2, FMath::RoundToInt((Head-Foot).Size()/30.));
    for (int32 I=1; I<Steps; ++I)
    {
        const FVector P = Foot+(Head-Foot)*(double(I)/Steps);
        Rig.Beam(P-FVector(22,0,0),P+FVector(22,0,0),5.,5.);
    }
    UMaterialInterface* Oak = Timber();
    UMaterialInterface* Stone = Surface(TEXT("/Game/Native/Buildings/Surfaces26/M26_Rubble.M26_Rubble"));
    UMaterialInterface* Ash = Surface(TEXT("/Game/Native/Buildings/Surfaces27/M27_Ash.M27_Ash"));
    if (!Ash) Ash = Surface(TEXT("/Game/Native/Buildings/Surfaces26/M26_Ash.M26_Ash"));
    if (!Stone) Stone = Surface(TEXT("/Game/Native/Buildings/Materials/M_TM_Rubble.M_TM_Rubble"));
    Plinth.Submit(Scaffold,0,Stone);
    Sills.Submit(Scaffold,1,Oak);
    Posts.Submit(Scaffold,2,Oak);
    Rafters.Submit(Scaffold,3,Oak);
    Rig.Submit(Scaffold,4,Ash ? Ash : Oak);
}

void ATMNativeBuilding::UpdateCrops()
{
    const bool bFarm = VisualKind == TEXT("Building_Farm");
    if (!bFarm && !Scaffold) return;
    using namespace ThornmereYard;
    const AThornmereNativeMode* Game = GetWorld() ? GetWorld()->GetAuthGameMode<AThornmereNativeMode>() : nullptr;
    // Checkpoint load stages buildings before the terrain swap. Refit the
    // supports and beds on commit even if the restored season is identical.
    const bool bNewSeed = Game && Game->WorldSeed != YardSeed;
    if (bNewSeed)
    {
        YardSeed = Game->WorldSeed;
        if (Scaffold) { MakeScaffold(); ShowScaffoldStage(); }
    }
    if (!bFarm) return;
    // Bare tilth during construction, then green ears, ripe wheat, bronze
    // heads and cut stubble. Reuse all three batches between transitions.
    const int32 Phase = ConstructionStage < 4 ? 0 :
        Game && Game->Season == TEXT("Summer") ? 2 :
        Game && Game->Season == TEXT("Autumn") ? 3 :
        Game && Game->Season == TEXT("Winter") ? 4 : 1;
    const bool bNewPlot = !Field || bNewSeed;
    if (!bNewPlot && CropStage == Phase) return;
    if (!Field) Field = NewDetailMesh();
    CropStage = Phase;
    const FSite Site{Game, GetActorTransform()};
    const FVector Origin = GetActorLocation();
    FRandomStream Random(FMath::RoundToInt(Origin.X*13. + Origin.Y*7.));
    FBatch Soil, Rails, Grain;
    const double Height[] = {0., 62., 89., 78., 15.};
    const FLinearColor Blade[] = {{0,0,0,0}, {.26f,.39f,.068f,1.f}, {.57f,.405f,.085f,1.f},
                                  {.36f,.19f,.048f,1.f}, {.32f,.26f,.15f,1.f}};
    const FLinearColor Ear[] = {{0,0,0,0}, {.64f,.66f,.19f,1.f}, {.94f,.69f,.23f,1.f},
                                {.8f,.43f,.10f,1.f}, {.54f,.44f,.21f,1.f}};
    const FLinearColor Loam(.43f,.19f,.08f,0.f);
    const FLinearColor Root(.083f,.088f,.023f,0.f);
    auto Bed = [&](double CX, double CY, double HalfLength, double HalfDepth, int32 Rows, bool bAcross)
    {
        // Rotation in the horizontal plane preserves the winding of each bed.
        auto Ground = [&](double U, double V, double Z)
        {
            return bAcross ? Site.At(CX-V, CY+U, Z) : Site.At(CX+U, CY+V, Z);
        };
        const double RowWidth = HalfDepth*2./Rows;
        const int32 Segments = FMath::CeilToInt(HalfLength/24.);
        if (bNewPlot)
        {
            // Feather the tilth into the turf. Keep the seeded ridges full
            // height a few centimetres in from the perimeter.
            auto Bank = [&](FVector A, FVector B, FVector Out)
            {
                Soil.Quad(A,B,B+Out,A+Out,Loam,Loam);
            };
            for (int32 I=0; I<Segments; ++I)
            {
                const double U0 = HalfLength*(2.*I/Segments-1.);
                const double U1 = HalfLength*(2.*(I+1)/Segments-1.);
                const FVector OutU = bAcross ? FVector(0.,9.,0.) : FVector(9.,0.,0.);
                const FVector OutV = bAcross ? FVector(-9.,0.,0.) : FVector(0.,9.,0.);
                const FVector Down(0.,0.,-19.);
                Bank(Ground(U1,-HalfDepth,2.5),Ground(U0,-HalfDepth,2.5),Down-OutV);
                Bank(Ground(U0, HalfDepth,2.5),Ground(U1, HalfDepth,2.5),Down+OutV);
                for (int32 J=0; J<Rows*2; ++J)
                {
                    const double V0 = -HalfDepth + .5*RowWidth*J;
                    const double V1 = V0 + .5*RowWidth;
                    const double Z0 = J%2 ? 12. : 2.5, Z1 = J%2 ? 2.5 : 12.;
                    Soil.Quad(Ground(U0,V0,Z0), Ground(U1,V0,Z0),
                              Ground(U1,V1,Z1), Ground(U0,V1,Z1), Loam, Loam);
                    if (I==0) Bank(Ground(U0,V0,Z0),Ground(U0,V1,Z1),Down-OutU);
                    if (I==Segments-1) Bank(Ground(U1,V1,Z1),Ground(U1,V0,Z0),Down+OutU);
                }
            }
            const double Side = (bAcross ? -CX : CY) > 0. ? 1. : -1.;
            const double Edge = Side*(HalfDepth+7.);
            const int32 Posts = bAcross ? 4 : 3;
            FVector Previous = FVector::ZeroVector;
            for (int32 I=0; I<Posts; ++I)
            {
                const FVector Base = Ground(HalfLength*(2.*I/(Posts-1)-1.),Edge,0.);
                Rails.Beam(Base-FVector(0,0,6.),Base+FVector(0,0,48.+3.*(I%2)),8.,8.);
                if (I>0)
                    for (double Z : {17.,37.})
                        Rails.Beam(Previous+FVector(0,0,Z),Base+FVector(0,0,Z),6.,7.);
                Previous = Base;
            }
        }
        if (!Phase) return;
        for (int32 Row=0; Row<Rows; ++Row)
        {
            const double V = (Row+.5)*RowWidth-HalfDepth;
            for (double U=-HalfLength+7.; U<HalfLength-3.; U+=11.)
            {
                const double Jitter = Random.FRandRange(-3.f,3.f);
                const FVector Base = Ground(U+Jitter,V+Random.FRandRange(-4.f,4.f),5.);
                const double H = Height[Phase]*Random.FRandRange(.78f,1.13f);
                const double Tilt = Random.FRandRange(-.14f,.14f);
                const FVector Stem(H*Tilt,H*.065,H);
                const FVector Tip = Base+Stem;
                const double Angle = Random.FRandRange(0.f,PI);
                const FVector A(FMath::Cos(Angle), FMath::Sin(Angle), 0.);
                const FVector B(-A.Y,A.X,0.);
                const FLinearColor Tint = Blade[Phase]*Random.FRandRange(.8f,1.f);
                // Opaque crossed blades. Alpha weights the meadow shader's
                // breeze, anchoring roots while the seed heads bend.
                for (const FVector& Axis : {A,B})
                {
                    Grain.Quad(Base-Axis*2.7,Base+Axis*2.7,Tip+Axis*.68,Tip-Axis*.68,Root,Tint);
                    if (Phase == 4) continue;
                    const FVector Leaf = Base+Stem*.43;
                    const FVector Cross(-Axis.Y,Axis.X,0.);
                    const FVector End = Leaf+Stem*.32+Axis*11.;
                    Grain.Quad(Leaf-Cross*2.8, Leaf+Cross*2.8, End+Cross*.35, End-Cross*.35, Tint, Blade[Phase]);
                    const FVector Neck = Tip-Stem*.12;
                    const FVector Top = Tip+Stem*.1;
                    Grain.Quad(Neck-Axis*2.35,Neck+Axis*2.35,Top+Axis*.85,Top-Axis*.85,Tint,Ear[Phase]);
                }
            }
        }
    };
    // Six raised beds in the 650 cm reservation. Clear the 368 cm lean-to,
    // leave a 190 cm door aisle, and keep the existing solid barn footprint.
    for (double Side : {-1.,1.})
    {
        for (double X : {-228.,228.}) Bed(X,Side*444.,133.,66.,4,false);
        Bed(Side*530.,0.,193.,46.,3,true);
    }
    if (bNewPlot)
    {
        for (int32 I=0; I<Soil.Points.Num(); ++I)
        {
            const FVector P = Soil.Points[I];
            Soil.UV[I] = FVector2D(P.X/340.,P.Y/340.);
        }
        Soil.Submit(Field,0,Surface(TEXT("/Game/Native/Materials/M_ThornmereTerrain.M_ThornmereTerrain")));
        Rails.Submit(Field,1,Timber());
    }
    if (Phase)
    {
        UMaterialInterface* Meadow = Surface(TEXT("/Game/Native/Meadow26/M26_Meadow.M26_Meadow"));
        if (!Meadow) Meadow = Surface(TEXT("/Game/Native/Buildings/Materials/M_TM_Thatch.M_TM_Thatch"));
        Grain.Submit(Field,2,Meadow);
    }
    else if (!bNewPlot) Field->ClearMeshSection(2);
}
