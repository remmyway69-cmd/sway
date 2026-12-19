#include "TMNativeBuilding.h"
#include "Components/BoxComponent.h"
#include "Components/SceneComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/PackageName.h"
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
    ScaffoldRoot = CreateDefaultSubobject<USceneComponent>(TEXT("ConstructionScaffold"));
    ScaffoldRoot->SetupAttachment(RootComponent);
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
}

void ATMNativeBuilding::ClearScaffold()
{
    for (UStaticMeshComponent* Part : ScaffoldParts)
    {
        if (IsValid(Part)) Part->DestroyComponent();
    }
    ScaffoldParts.Reset();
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
    if (Parent == ScaffoldRoot) ScaffoldParts.Add(Piece);
    else GeneratedParts.Add(Piece);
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
    if (FPackageName::DoesPackageExist(PackageName))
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
    if (Name != TEXT("Building_Wagon") && Name != TEXT("Building_Wall") && Name != TEXT("Building_Gate"))
    {
        CollisionCenter.X=0.;
        CollisionCenter.Y=0.;
    }
    CompletedCollision->SetRelativeLocation(FVector(CollisionCenter.X, CollisionCenter.Y, CollisionCenter.Z * TierHeight));
    CompletedCollision->SetBoxExtent(FVector(Footprint.X, Footprint.Y, Footprint.Z * TierHeight), false);
    SetProgress(Completion);
}

void ATMNativeBuilding::SetProgress(float Completion)
{
    Progress = FMath::IsFinite(Completion) ? FMath::Clamp(Completion, 0.f, 1.f) : 0.f;
    // A reinforced tier grows vertically within the original land claim.
    // Source meshes have ground-level pivots, so staged raising never floats.
    const double TierHeight = 1. + 0.065 * (Tier - 1);
    const bool bComplete = Progress >= .999f;
    const double Lift = FMath::Max(.025, static_cast<double>(Progress)) * TierHeight;
    VisualRoot->SetRelativeScale3D(FVector(1., 1., Lift));
    // Completed buildings retain no dormant scaffold components.
    if (bComplete) ClearScaffold();
    else if (ScaffoldParts.IsEmpty()) MakeScaffold();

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

void ATMNativeBuilding::MakeScaffold()
{
    const FLinearColor Scaffold(.35f,.215f,.095f);
    const double W=FMath::Max(100.,ArtExtent.X)+35.;
    const double D=FMath::Max(55.,ArtExtent.Y)+24.;
    const double H=FMath::Clamp(ArtCenter.Z+ArtExtent.Z,160.,570.);
    for(double X : {-W,W})for(double Y : {-D,D})
        AddPart(ScaffoldRoot,CubeShape,FVector(X,Y,H*.5),FVector(10,10,H),Scaffold);
    for(double Side : {-1.,1.})
    {
        TimberBeam(ScaffoldRoot,FVector(-W,Side*D,22),FVector(W,Side*D,H*.66),9,10,Scaffold);
        AddPart(ScaffoldRoot,CubeShape,FVector(0,Side*D,H*.60),FVector(W*2+18,18,11),Scaffold);
        AddPart(ScaffoldRoot,CubeShape,FVector(0,Side*D,H*.33),FVector(W*2+18,42,9),Scaffold);
    }
}
