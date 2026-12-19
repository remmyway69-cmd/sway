#include "ThornmereNativeMode.h"
#include "TMFieldRules.h"
#include "TMNativeBuilding.h"
#include "TMNativeTerrain.h"

namespace TMFieldSites
{
    struct FWell
    {
        FVector Centre;
        int32 Supply;
    };

    using FWells = TArray<FWell, TInlineAllocator<TMFields::WellLimit>>;

    static bool InRange(const FVector& A, const FVector& B)
    {
        return FVector::DistSquared2D(A, B) <= double(TMFields::ReachCm) * TMFields::ReachCm;
    }

    static FWells Gather(const AThornmereNativeMode& Realm)
    {
        FWells Wells;
        for (const ATMNativeBuilding* Site : Realm.GetBuildings())
        {
            if (!IsValid(Site) || Site->Kind != TEXT("Well") || Site->Progress < .999f) continue;
            const FVector P = Site->GetActorLocation();
            Wells.Add(FWell{P, ATMNativeTerrain::Survey(P.X, P.Y, Realm.WorldSeed).Supply()});
        }
        return Wells;
    }

    static int32 BestSupply(const FVector& P, const FWells& Wells)
    {
        int32 Best = 0;
        for (const FWell& Well : Wells)
            if (InRange(P, Well.Centre)) Best = FMath::Max(Best, Well.Supply);
        return Best;
    }
}

int32 AThornmereNativeMode::HarvestFields(int32 BaseSlots) const
{
    if (BaseSlots <= 0) return 0;
    const auto Wells = TMFieldSites::Gather(*this);
    int32 Total = 0;
    // First completed plots in saved building order. Work posts pay separately.
    for (const ATMNativeBuilding* Site : Buildings)
    {
        if (!IsValid(Site) || Site->Kind != TEXT("Farm") || Site->Progress < .999f) continue;
        const FVector P = Site->GetActorLocation();
        const TMFields::FGround Plot = ATMNativeTerrain::Survey(P.X, P.Y, WorldSeed);
        Total += TMFields::Harvest(Plot, TMFieldSites::BestSupply(P, Wells), WorldSeed, Day).Food;
        if (--BaseSlots == 0) break;
    }
    return Total;
}

FString AThornmereNativeMode::FieldReport(FName KindName, const FVector& Point,
                                         const ATMNativeBuilding* Existing) const
{
    if (!bFieldClimate || (KindName != TEXT("Farm") && KindName != TEXT("Well"))) return FString();
    const TMFields::FGround Plot = ATMNativeTerrain::Survey(Point.X, Point.Y, WorldSeed);
    if (KindName == TEXT("Well"))
    {
        if (!Plot.Supply())
            return FString::Printf(TEXT("Groundwater %d/100   |   Need 35 to dig. Try lower land or the riverbank."), Plot.Water);
        int32 FarmsNear = 0;
        for (const ATMNativeBuilding* Site : Buildings)
            if (IsValid(Site) && Site->Kind == TEXT("Farm") && TMFieldSites::InRange(Point, Site->GetActorLocation()))
                ++FarmsNear;
        return FString::Printf(TEXT("Groundwater %d/100  |  Up to +%d food per farm within 20 m  |  %d plots  |  Best well only"),
            Plot.Water, Plot.Supply(), FarmsNear);
    }

    const int32 NextDay = Day + 1;
    const int32 Supply = TMFieldSites::BestSupply(Point, TMFieldSites::Gather(*this));
    const auto Crop = TMFields::Harvest(Plot, Supply, WorldSeed, NextDay);
    int32 Earlier = 0;
    for (const ATMNativeBuilding* Site : Buildings)
    {
        if (Existing && Site == Existing) break;
        if (IsValid(Site) && Site->Kind == TEXT("Farm") && Site->Progress >= .999f) ++Earlier;
    }
    const bool bLabor = Earlier < FMath::Max(0, Population - ArmyCount) / 2;
    const TCHAR* Soil = Crop.SoilDelta < 0 ? TEXT("Poor") : Crop.SoilDelta > 0 ? TEXT("Rich") : TEXT("Fair");
    const TCHAR* Water = Crop.Moisture > 85 ? TEXT("Soggy") : Crop.Moisture < 50 ? TEXT("Dry") :
                         Crop.Moisture < 65 ? TEXT("Moist") : TEXT("Ideal");
    const bool bImproves = TMFields::Harvest(Plot, 2, WorldSeed, NextDay).Food > Crop.Food;
    const TCHAR* Help = !bLabor ? TEXT("No base slot") : bImproves ?
        (Supply ? TEXT("Stronger well helps") : TEXT("Try a strong well")) :
        Crop.Moisture > 85 ? TEXT("Too wet") : Supply ? TEXT("In reach") : TEXT("No well needed");
    return FString::Printf(TEXT("D%d %s base %d | %s soil %d (%+d) | %s %d (%+d) | Well +%d | %d food | %s"),
        NextDay, TMFields::Name(TMFields::Sky(WorldSeed, NextDay)), Crop.Base, Soil, Plot.Soil, Crop.SoilDelta,
        Water, Crop.Moisture, Crop.WaterDelta, bLabor ? Crop.Irrigation : 0, bLabor ? Crop.Food : 0, Help);
}

#if WITH_DEV_AUTOMATION_TESTS
#include "Misc/AutomationTest.h"

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FTMFieldCalendarTest,
    "Thornmere.Native.Fields.CalendarAndWater",
    EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)

bool FTMFieldCalendarTest::RunTest(const FString& Parameters)
{
    using namespace TMFields;
    const FGround Starter = ATMNativeTerrain::Survey(600.f,1200.f,96143);
    TestTrue(TEXT("Stable starter plot"), Starter.Soil == 17 && Starter.Water == 48);
    TestTrue(TEXT("Season boundaries"), Phase(5)==0 && Phase(6)==1 && Phase(11)==2 && Phase(16)==3 && Phase(21)==0);
    TestTrue(TEXT("Seeded daily sky"), Sky(1,2)==ESky::Rain && Sky(1,3)==ESky::Mist && Sky(96143,2)==ESky::Clear);
    TestTrue(TEXT("Aquifer thresholds"), FGround{50,34}.Supply()==0 && FGround{50,35}.Supply()==1 &&
             FGround{50,64}.Supply()==1 && FGround{50,65}.Supply()==2);
    TestTrue(TEXT("Dry plot relief"), Harvest({20,25},0,1,6).Food==4 && Harvest({20,25},2,1,6).Food==6);
    TestTrue(TEXT("Saturated ground has no irrigation gain"), Harvest({50,95},2,1,11).Irrigation==0);
    TestTrue(TEXT("Dry and poor winter floor"), Harvest({10,5},0,1,16).Food==2);
    TMFieldSites::FWells Wells;
    Wells.Add(TMFieldSites::FWell{FVector(2000.,0.,0.),1});
    Wells.Add(TMFieldSites::FWell{FVector(2001.,0.,0.),2});
    TestTrue(TEXT("20 m inclusive boundary"), TMFieldSites::BestSupply(FVector::ZeroVector,Wells)==1);
    Wells.Add(TMFieldSites::FWell{FVector(0.,1700.,0.),2});
    TestTrue(TEXT("Strongest well wins"), TMFieldSites::BestSupply(FVector::ZeroVector,Wells)==2);
    return true;
}
#endif
