#include "ThornmereNativeMode.h"

#include "TMNativeBuilding.h"
#include "TMNativeSettings.h"
#include "TMDaylight.h"
#include "Components/PointLightComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "HAL/IConsoleManager.h"
#include "TMNativeCitizen.h"
#include "TMNativeTerrain.h"
#include "TMNativeForest.h"
#include "Components/BoxComponent.h"
#include "Engine/World.h"
#include "HAL/FileManager.h"
#include "HAL/PlatformMisc.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"

// Runs synchronously in a separate standalone game process. No PIE, level
// reloads, campaign slots or editor test framework are involved.
void AThornmereNativeMode::RunSmokeTest()
{
    if (!FParse::Param(FCommandLine::Get(), TEXT("ThornmereSmoke")) ||
        !GetWorld() || GetWorld()->WorldType != EWorldType::Game || GetNetMode() != NM_Standalone)
    {
        return;
    }

    FString Details = FString::Printf(TEXT("Thornmere native gameplay, seed %d\r\n"), WorldSeed);
    auto QualityValue = [](const TCHAR* Key)
    {
        IConsoleVariable* Variable = IConsoleManager::Get().FindConsoleVariable(Key);
        return Variable ? Variable->GetInt() : -1;
    };
    Details += FString::Printf(TEXT("Lighting request: %s   GI quality %d   Reflection quality %d   Mesh distance fields %d\r\n"),
        TMLumenRequested() ? TEXT("Lumen") : TEXT("Standard"), QualityValue(TEXT("sg.GlobalIlluminationQuality")),
        QualityValue(TEXT("sg.ReflectionQuality")), QualityValue(TEXT("r.GenerateMeshDistanceFields")));
    Details += FString::Printf(TEXT("Engine switches: Lumen diffuse %d   Lumen reflections %d   (-1 means unavailable)\r\n"),
        QualityValue(TEXT("r.Lumen.DiffuseIndirect.Allow")), QualityValue(TEXT("r.Lumen.Reflections.Allow")));
    int32 Failures = 0;
    auto Verify = [&Details, &Failures](bool bPassed, const TCHAR* TestLabel)
    {
        if (!bPassed) ++Failures;
        Details += FString::Printf(TEXT("%s  %s\r\n"), bPassed ? TEXT("OK") : TEXT("ERROR"), TestLabel);
        return bPassed;
    };

    // A failed precondition aborts the dependent cases but always reaches
    // the report and graceful shutdown below.
    auto Exercise = [this, &Verify, &Details]()
    {
        if (!Verify(IsValid(Terrain.Get()) && IsValid(Forest.Get()) && IsValid(Lord.Get()),
                    TEXT("Terrain, forest and lord spawned"))) return;
        Verify(CountBuilding(TEXT("Hall")) >= 1 && CountBuilding(TEXT("Farm"), false) == 0,
               TEXT("Fresh settlement has a hall and no farm"));
        ATMNativeCitizen* Worker = nullptr;
        for (ATMNativeCitizen* Unit : Citizens)
        {
            if (IsValid(Unit) && Unit != Lord.Get() && Unit->IsAliveUnit() && !Unit->bHostile && !Unit->IsSoldier())
            {
                Worker = Unit;
                break;
            }
        }
        if (!Verify(Worker != nullptr, TEXT("A living villager is available"))) return;

        Menu = 0;
        SetSimulationSpeed(0.f);
        BuildKind = TEXT("Farm");
        bBuildMode = true;
        const int32 InitialTimber = Timber;
        const int32 InitialStone = Stone;
        const int32 InitialGold = Gold;
        const int32 InitialCount = Buildings.Num();
        FVector Site = FVector::ZeroVector;
        if (!Verify(SuggestSite(FVector::ZeroVector, Site) && !Site.ContainsNaN() &&
                    CanBuildAt(BuildKind, Site), TEXT("Site finder returns legal ground while paused"))) return;
        Details += FString::Printf(TEXT("Farm site in cm: %.1f %.1f %.1f\r\n"), Site.X, Site.Y, Site.Z);
        Verify(!TryBuild(FVector(50000, 50000, 0), 0) && Buildings.Num() == InitialCount &&
               Timber == InitialTimber && Stone == InitialStone, TEXT("Out-of-map placement costs nothing"));
        Timber = 11;
        Verify(!TryBuild(Site, 0) && Timber == 11 && Stone == InitialStone && Buildings.Num() == InitialCount,
               TEXT("Insufficient timber rejects a farm without charging"));
        Timber = InitialTimber;
        if (!Verify(TryBuild(Site, 1) && Buildings.Num() == InitialCount + 1,
                    TEXT("A single rotated farm can be placed while paused"))) return;
        ATMNativeBuilding* Farm = Buildings.Last().Get();
        if (!Verify(IsValid(Farm) && Farm->Kind == TEXT("Farm") && IsValid(Farm->CompletedCollision.Get()),
                    TEXT("New site has a farm actor and footprint"))) return;
        Verify(FVector::Dist2D(Site, Farm->GetActorLocation()) < 1. &&
               FMath::Abs(Farm->GetActorRotation().Yaw - 90.) < .1, TEXT("Placement and quarter-turn are preserved"));
        Verify(Timber == InitialTimber - 12 && Stone == InitialStone, TEXT("Farm costs exactly 12 timber"));
        Verify(!TryBuild(Site, 2) && Buildings.Num() == InitialCount + 1 &&
               Timber == InitialTimber - 12 && Stone == InitialStone, TEXT("Rotated duplicate is rejected without charge"));

        const float InitialProgress = Farm->Progress;
        const float InitialClock = Clock;
        const float InitialTime = SimTime;
        Tick(.05f);
        Verify(Clock == InitialClock && SimTime == InitialTime && Farm->Progress == InitialProgress,
               TEXT("A paused game tick advances neither time nor construction"));
        SetSimulationSpeed(1.f);
        StepConstruction(1.f);
        Verify(Farm->Progress > InitialProgress && Farm->Progress < 1.f &&
               Farm->CompletedCollision->GetCollisionEnabled() == ECollisionEnabled::NoCollision,
               TEXT("The foundation rises after resuming and remains walkable"));

        SelectCitizen(Worker, false);
        OrderSelected(Site);
        Verify(Selected.Contains(Worker) && Worker->bHasOrder, TEXT("Selection and move order reach a villager"));

        // The synchronous test does not tick movement. Explicitly position the
        // lord in the doorway and move bystanders past the rotated footprint.
        const FVector Center = Farm->GetActorLocation();
        const FVector Outside = Farm->NearestExit(Center);
        if (!Verify(Farm->ContainsPawn(Center) && !Farm->ContainsPawn(Outside),
                    TEXT("Rotated footprint and its exit agree"))) return;
        auto MoveToGround = [this](ATMNativeCitizen* Unit, FVector Point)
        {
            Point.Z = Ground(Point.X, Point.Y) + 100.f;
            Unit->SetActorLocation(Point, false, nullptr, ETeleportType::TeleportPhysics);
        };
        for (ATMNativeCitizen* Unit : Citizens)
        {
            if (IsValid(Unit) && Unit != Lord.Get() && Farm->ContainsPawn(Unit->GetActorLocation()))
                MoveToGround(Unit, Outside);
        }
        Lord->bManual = true;
        MoveToGround(Lord.Get(), Center);
        if (!Verify(Farm->ContainsPawn(Lord->GetActorLocation()), TEXT("Lord occupies the worksite"))) return;
        for (int32 Step = 0; Step < 200; ++Step) StepConstruction(.1f);
        Verify(Farm->Progress < 1.f && CountBuilding(TEXT("Farm")) == 0 &&
               Farm->CompletedCollision->GetCollisionEnabled() == ECollisionEnabled::NoCollision,
               TEXT("An occupied worksite cannot complete or trap a pawn"));
        MoveToGround(Lord.Get(), Outside);
        Lord->bManual = false;
        for (int32 Step = 0; Step < 20; ++Step) StepConstruction(.1f);
        Verify(Farm->Progress >= 1.f && CountBuilding(TEXT("Farm")) == 1 &&
               Farm->CompletedCollision->GetCollisionEnabled() != ECollisionEnabled::NoCollision,
               TEXT("The cleared site finishes once and gains collision"));

        // A finished farm advances the first charter exactly once. The next
        // charter requires another cottage and guards, absent from this run.
        AdvanceCharter();
        AdvanceCharter();
        Verify(CharterStage == 1 && Gold == InitialGold + 8 && Timber == InitialTimber - 12 + 6,
               TEXT("First farm awards the charter bonus once"));

        // Exercise the live exchange with a normal order, insufficient funds
        // and full storage. No menu is opened because it reads save metadata.
        const int32 BeforeTradeGold = Gold;
        const int32 BeforeTradeTimber = Timber;
        Trade(0);
        Verify(Gold == BeforeTradeGold - 6 && Timber == BeforeTradeTimber + 12,
               TEXT("Trade exchanges 6 crowns for 12 timber"));
        Gold = 5;
        const int32 BeforeRejectedTrade = Timber;
        Trade(0);
        Verify(Gold == 5 && Timber == BeforeRejectedTrade,
               TEXT("Rejected trade keeps both balances when short of crowns"));
        Gold = BeforeTradeGold;
        Timber = 80 + 75 * CountBuilding(TEXT("Store"));
        const int32 FullTimber = Timber;
        Trade(0);
        Verify(Gold == BeforeTradeGold && Timber == FullTimber,
               TEXT("Full storage refuses an order without charging"));

        if (!Verify(IsValid(Sun.Get()) && IsValid(Moon.Get()), TEXT("Sun and moon exist"))) return;
        const float BeforeLightingCheck = Clock;
        Clock = .5f;
        UpdateLighting();
        Verify(Sun->Intensity > 0.f && Moon->Intensity == 0.f,
               TEXT("Daylight uses sunlight with no moon contribution"));
        Clock = .0f;
        UpdateLighting();
        Verify(Sun->Intensity == 0.f && Moon->Intensity > 0.f,
               TEXT("Night switches to moonlight"));
        int32 LitLamps = 0;
        for (ATMNativeBuilding* LampSite : Buildings)
            if (IsValid(LampSite))
                if (const UPointLightComponent* Glow = LampSite->FindComponentByClass<UPointLightComponent>())
                    if (Glow->IsVisible()) ++LitLamps;
        Verify(LitLamps <= TMDaylight::LampBudget(TMGetGraphicsPreset()) &&
               (!LanternDye || LitLamps > 0), TEXT("Night respects the local light limit"));
        Details += FString::Printf(TEXT("Lantern mesh: %s   Active local lights: %d\r\n"),
            LanternDye ? TEXT("loaded") : TEXT("fallback"), LitLamps);
        Clock = BeforeLightingCheck;
        UpdateLighting();

        SelectCitizen(Worker,false);
        if (!Verify(AssignSelectedWorkers(Farm) && WorkersAt(Farm) == 1 &&
                    Worker->AssignedSite.Get() == Farm, TEXT("A villager takes a farm work post"))) return;
        const int32 UnstaffedFood = Food;
        MoveToGround(Worker, Worker->JobHome);
        ApplyWorkBonus();
        Verify(Food == UnstaffedFood + 3, TEXT("A staffed farm produces its attendance bonus"));
        OrderSelected(FVector::ZeroVector);
        Verify(WorkersAt(Farm) == 0, TEXT("A move order releases the work post"));

        // Use the throwaway realm after the original farm and worker checks.
        BuildKind = TEXT("Well");
        FVector WaterPoint = FVector::ZeroVector;
        const int32 StreamBefore = Random.GetCurrentSeed();
        const int32 StockBefore = Food;
        const int32 DryHarvest = HarvestFields(1);
        const int32 WoodBefore = Timber, RockBefore = Stone;
        if (!Verify(SuggestSite(Site, WaterPoint) && CanBuildAt(BuildKind, WaterPoint) &&
                    FVector::Dist2D(Site, WaterPoint) <= TMFields::ReachCm,
                    TEXT("Starter farm has an eligible nearby well"))) return;
        const auto Deposit = ATMNativeTerrain::Survey(WaterPoint.X, WaterPoint.Y, WorldSeed);
        Verify(Deposit.Supply() > 0 && !FieldReport(BuildKind,WaterPoint).IsEmpty() &&
               StreamBefore == Random.GetCurrentSeed(), TEXT("Probing is deterministic and does not spend a roll"));
        if (!Verify(TryBuild(WaterPoint, 0), TEXT("Well foundation placed"))) return;
        ATMNativeBuilding* Well = Buildings.Last().Get();
        if (!Verify(IsValid(Well) && Well->Kind==TEXT("Well"), TEXT("Well actor exists"))) return;
        Verify(HarvestFields(1)==DryHarvest && !TryBuild(WaterPoint,1) &&
               Timber==WoodBefore-6 && Stone==RockBefore-2, TEXT("No unfinished irrigation or duplicate charge"));
        for (ATMNativeCitizen* Unit : Citizens)
            if (IsValid(Unit) && Well->ContainsPawn(Unit->GetActorLocation()))
                MoveToGround(Unit, Well->NearestExit(Unit->GetActorLocation()));
        for (int32 Step = 0; Step < 110; ++Step) StepConstruction(.1f);
        const auto Soil = ATMNativeTerrain::Survey(Site.X,Site.Y,WorldSeed);
        Verify(Well->Progress>=1.f && Well->Kind==TEXT("Well") && HarvestFields(0)==0 &&
               HarvestFields(1)==TMFields::Harvest(Soil,Deposit.Supply(),WorldSeed,Day).Food &&
               Food==StockBefore && Gold==BeforeTradeGold && CharterStage==1,
               TEXT("Completed well affects only eligible crop estimates, without grants"));
        // Cross midnight through the real clock. Eight civilians eat the two passive
        // provisions, no worker is assigned, and the first arrival costs three.
        const int32 ExpectedFood = StockBefore + TMFields::Harvest(Soil,Deposit.Supply(),WorldSeed,2).Food - 3;
        Clock = .9999f;
        SetSimulationSpeed(0.f);
        Tick(.05f);
        Verify(Day==1 && Food==StockBefore, TEXT("Pause holds the pending payout"));
        SetSimulationSpeed(1.f);
        Tick(.05f);
        Tick(.05f);
        Verify(Day==2 && Population==9 && Food==ExpectedFood &&
               Weather==TMFields::Name(TMFields::Sky(WorldSeed,2)) && Season==TMFields::Season(2),
               TEXT("Single real midnight payout including irrigation and arrival"));
        // Avoid changing the original duel spawn and clearance test.
        Progresses.Remove(Well);
        BuildingHealth.Remove(Well);
        Buildings.Remove(Well);
        Well->Destroy();
        Verify(HarvestFields(1)==TMFields::Harvest(Soil,0,WorldSeed,Day).Food && Food==ExpectedFood,
               TEXT("Removed well stops irrigating without clawing back food"));

        // This is a throwaway world. Don't open a menu or read a save slot.
        Menu = 1;
        StartSparring();
        if (!Verify(bSparring && Citizens.Num() == 2 && IsValid(Lord.Get()) && IsValid(Citizens.Last().Get())
                && Citizens.Last()->bHostile, TEXT("Sparring creates a lord and a practice guard"))) return;
        ATMNativeCitizen* Rival = Citizens.Last().Get();
        MoveToGround(Rival, Lord->GetActorLocation() + FVector(160.,0.,0.));
        const float InitialHealth = Rival->Health;
        PlayerAttack();
        ApplyStrikes();
        Verify(Rival->Health == InitialHealth && !Rival->IsReacting(), TEXT("Windup costs no health"));
        SimTime += .4f;
        ApplyStrikes();
        ApplyStrikes();
        Verify(Rival->Health == InitialHealth - 32.f && Rival->IsReacting() && Rival->HitIndicatorLeft > 0.f,
               TEXT("Sword impact fires once and triggers recoil"));
        Details += FString::Printf(TEXT("Practice upper body: %s\r\n"),
            Rival->HasImpactDrive() ? TEXT("Physical Animation active") : TEXT("native pose fallback"));
        SimTime += 1.f;
        PlayerAttack();
        Verify(!Strikes.IsEmpty(), TEXT("The second strike starts after recovery"));
        MoveToGround(Rival, Lord->GetActorLocation() + FVector(520.,0.,0.));
        SimTime += .4f;
        ApplyStrikes();
        Verify(Rival->Health == InitialHealth - 32.f, TEXT("Moving out of range avoids the next strike"));
        Rival->DamageUnit(1000.f,Lord->GetActorLocation(),false);
        Verify(!Rival->IsAliveUnit() && !Rival->IsReacting() && !Rival->HasImpactDrive(),
               TEXT("Fatal hit releases upper body for the fall animation"));
        StartSparring();
        Verify(Citizens.Num() == 2 && IsValid(Lord.Get()) && Lord->Health == 180.f && Strikes.IsEmpty(),
               TEXT("Resetting the drill restores health and clears old attacks"));
    };
    Exercise();
    Speed = 0.f;
    const FString Folder = FPaths::ProjectSavedDir();
    IFileManager::Get().MakeDirectory(*Folder, true);
    const bool bCurrentReport = FParse::Param(FCommandLine::Get(), TEXT("ThornmereCheck27"));
    const FString ReportPath = FPaths::Combine(Folder, bCurrentReport ?
        TEXT("Thornmere-v27-smoke.txt") : TEXT("Thornmere-smoke.txt"));
    const FString Report = FString(Failures ? TEXT("FAIL\r\n") : TEXT("PASS\r\n")) + Details;
    const bool bWritten = FFileHelper::SaveStringToFile(Report, *ReportPath,
        FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
    UE_LOG(LogTemp, Display, TEXT("Thornmere smoke test\n%s"), *Report);
    if (!bWritten) UE_LOG(LogTemp, Error, TEXT("Could not write smoke test report to %s"), *ReportPath);
    const uint8 ExitCode = !bWritten ? 2 : (Failures > 0 ? 1 : 0);
    FPlatformMisc::RequestExitWithStatus(false, ExitCode, TEXT("Thornmere smoke test completed"));
}
