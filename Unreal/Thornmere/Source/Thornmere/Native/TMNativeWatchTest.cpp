#include "ThornmereNativeMode.h"

#if WITH_DEV_AUTOMATION_TESTS
#include "TMFieldRules.h"
#include "TMNativeTerrain.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "TMNativeBuilding.h"
#include "TMNativeCitizen.h"
#include "TMNativeSave.h"
#include "TMWorkRules.h"
#include "HAL/PlatformMisc.h"
#include "HAL/PlatformTime.h"
#include "Kismet/GameplayStatics.h"
#include "Misc/AutomationTest.h"

// Independent fixed fixtures. Do not compute expected food with the gameplay functions.
// At (600,1200) on 438125, 43 groundwater + 8 residual rain = 51 moisture.
// Fair soil and neutral moisture leave 7 spring food. 18 + 7 + 6 + 2 - 2 = 31.
namespace TMWatchFixtures
{
    struct FDayFour
    {
        int32 Seed, Soil, Water;
        const TCHAR* Yesterday;
        const TCHAR* Today;
        int32 Provisions;
    };

    static const FDayFour* Find(int32 Seed)
    {
        static constexpr FDayFour Cases[] = {
            {438125, 44, 43, TEXT("Rain"),  TEXT("Clear"), 31},
            {73,     80, 52, TEXT("Clear"), TEXT("Rain"),  33},
            {1019,   64, 50, TEXT("Rain"),  TEXT("Rain"),  32},
            {4109,   46, 88, TEXT("Rain"),  TEXT("Rain"),  30},
            {87211,  55, 87, TEXT("Rain"),  TEXT("Clear"), 30}
        };
        for (const auto& Item : Cases) if (Seed == Item.Seed) return &Item;
        return nullptr;
    }
}

// A disposable standalone game world. No input, slot reads/writes, forced
// transforms, fake kills or direct calls to SpawnRaid. Poll on normal ticks.
struct FTMWatchRun
{
    enum class EStep { Build, Assign, Walk, Dawn, Fight, Done };
    EStep Step = EStep::Build;
    double Deadline = FPlatformTime::Seconds() + 300.;
    TWeakObjectPtr<ATMNativeBuilding> Farm;
    TWeakObjectPtr<ATMNativeCitizen> Workers[2];
    FVector From[2];
    int32 StartingGold = 0, StartingTimber = 0;
    float StartingApproval = 0.f, LastOrder = -100.f;
    bool bWarned = false, bAdvanced = false, bHit = false;
};

void AThornmereNativeMode::BeginWatchTest()
{
    WatchRun = MakeShared<FTMWatchRun>();
    // Keep the original invocation on classic rules even though a new game uses Fields.
    bFieldClimate = FParse::Param(FCommandLine::Get(),TEXT("ThornmereFieldsWatchTest"));
    Menu = 0;
    Speed = ReturnSpeed = 1.f;
    UE_LOG(LogTemp,Display,TEXT("FirstWatch BEGIN seed=%d profile=%s"),WorldSeed,
        bFieldClimate ? TEXT("fields") : TEXT("classic"));
}

void AThornmereNativeMode::StepWatchTest()
{
    using EStep = FTMWatchRun::EStep;
    using EPhase = TMFirstWatch::EPhase;
    FTMWatchRun& Run = *WatchRun;
    if (Run.Step == EStep::Done) return;
    auto Finish = [&](bool bOK, const TCHAR* Reason)
    {
        UE_LOG(LogTemp,Display,TEXT("FirstWatch %s seed=%d step=%d day=%d enemies=%d stage=%d  %s"),
            bOK ? TEXT("PASS") : TEXT("FAIL"),WorldSeed,static_cast<int32>(Run.Step),
            Day,RaidersAlive,CharterStage,Reason);
        Run.Step = EStep::Done;
        Speed = 0.f;
        FPlatformMisc::RequestExitWithStatus(false,bOK ? 0 : 1,TEXT("First Watch test"));
    };
    if (bDefeated || bWon || bSparring || FPlatformTime::Seconds() > Run.Deadline)
        return Finish(false,TEXT("Defeat, premature win, practice or timeout"));

    if (Run.Step == EStep::Build)
    {
        if (bFieldClimate && (FParse::Param(FCommandLine::Get(),TEXT("ThornmereFirstWatchTest")) ||
                              !TMWatchFixtures::Find(WorldSeed)))
            return Finish(false,TEXT("Choose one profile and a known Fields fixture seed"));
        Recount();
        if (Population != 8 || ArmyCount != 0 || Day != 1 || WatchPhase() != EPhase::Prepare)
            return Finish(false,TEXT("Unexpected starting settlement"));
        for (FName Kind : {FName(TEXT("Farm")), FName(TEXT("House")), FName(TEXT("Tower"))})
        {
            BuildKind = Kind;
            FVector Plot;
            if (!SuggestSite(FVector::ZeroVector,Plot) || !TryBuild(Plot,0))
                return Finish(false,TEXT("Could not start a required building"));
            if (Kind == TEXT("Farm")) Run.Farm = Buildings.Last().Get();
        }
        Run.Step = EStep::Assign;
        return;
    }
    if (Run.Step == EStep::Assign)
    {
        if (Day != 1 || SimTime > 50.f) return Finish(false,TEXT("Construction stalled"));
        if (CountBuilding(TEXT("Tower")) != 1 || CountBuilding(TEXT("House")) != 3 ||
            CountBuilding(TEXT("Farm")) != 1 || CharterStage != 1) return;
        if (Gold != 32 || Timber != 12 || Stone != 4)
            return Finish(false,TEXT("Building costs or farm grant"));
        // Muster before staffing. V27 converts the first eligible villager.
        const int32 BeforeFood = Food, BeforeGold = Gold, BeforePeople = Population;
        MusterGuard(false);
        MusterGuard(true);
        int32 Guards = 0, Bows = 0;
        for (const ATMNativeCitizen* Unit : Citizens)
        {
            if (!IsValid(Unit) || Unit->bHostile || !Unit->IsAliveUnit()) continue;
            if (Unit->UnitType == TEXT("Guard")) ++Guards;
            if (Unit->UnitType == TEXT("Archer")) ++Bows;
        }
        if (ArmyCount != 2 || Guards != 1 || Bows != 1 || Population != BeforePeople ||
            Population-ArmyCount != 6 || Food != BeforeFood-10 || Gold != BeforeGold-16)
            return Finish(false,TEXT("Recruitment costs, roles or population"));
        ATMNativeBuilding* Farm = Run.Farm.Get();
        if (!Farm) return Finish(false,TEXT("Farm disappeared"));
        const auto Job = TMWork::Contract(TMWork::EKind::Farm);
        int32 Chosen = 0;
        for (int32 I = Citizens.Num()-1; I >= 0 && Chosen < 2; --I)
        {
            ATMNativeCitizen* Unit = Citizens[I].Get();
            if (!IsValid(Unit) || Unit->UnitType != TEXT("Villager") || !Unit->IsAliveUnit()) continue;
            const FVector Post = Farm->GetActorTransform().TransformPosition(
                FVector(Chosen ? Job.Lateral : -Job.Lateral, Job.Front, 0));
            if (FVector::Dist2D(Unit->GetActorLocation(),Post) < 380.) continue;
            Run.Workers[Chosen] = Unit;
            Run.From[Chosen] = Unit->GetActorLocation();
            SelectCitizen(Unit,Chosen != 0);
            ++Chosen;
        }
        if (Chosen != 2 || !AssignSelectedWorkers(Farm) || WorkersAt(Farm) != 2 || PresentAt(Farm) != 0)
            return Finish(false,TEXT("Need two distant workers walking to different posts"));
        const int32 Stock = Food;
        ApplyWorkBonus();
        if (Stock != Food) return Finish(false,TEXT("Paid an en-route worker"));
        Run.Step = EStep::Walk;
        return;
    }
    if (Run.Step == EStep::Walk)
    {
        ATMNativeBuilding* Farm = Run.Farm.Get();
        if (!Farm || Day != 1 || SimTime > 95.f) return Finish(false,TEXT("Workers failed to arrive"));
        for (int32 I = 0; I < 2; ++I)
        {
            ATMNativeCitizen* Worker = Run.Workers[I].Get();
            if (!Worker || Worker->AssignedSite.Get() != Farm)
                return Finish(false,TEXT("Lost assignment"));
            if (Worker->bHasOrder || FVector::Dist2D(Worker->GetActorLocation(),Worker->JobHome) > TMWork::Reach) return;
            if (FVector::Dist2D(Worker->GetActorLocation(),Run.From[I]) < 200.)
                return Finish(false,TEXT("No physical travel"));
        }
        if (CharterStage != 2 || Gold != 26 || Stone != 10 || PresentAt(Farm) != 2)
            return Finish(false,TEXT("Two distinct arrivals and a single Watch grant required"));
        // Matched trials in the very same frame, with the same stock. No
        // weather roll, settlement arrival, upkeep or capacity clamp here.
        const int32 Stock = Food;
        for (int32 N = 0; N <= 2; ++N)
        {
            for (int32 I = 0; I < 2; ++I)
                Run.Workers[I]->AssignedSite = I < N ? Farm : nullptr;
            Food = Stock;
            ApplyWorkBonus();
            if (Food != Stock+N*3 || PresentAt(Farm) != N)
                return Finish(false,TEXT("Matched 0/1/2 attendance bonus"));
        }
        Food = Stock;
        UE_LOG(LogTemp,Display,TEXT("FirstWatch walked, matched food 0/3/6, guard and archer recruited"));
        // Skip uneventful calendar time only. Keep real movement and combat.
        if (Stock != 18 || Population != 8 || ArmyCount != 2 || CountBuilding(TEXT("Farm")) != 1 ||
            CountBuilding(TEXT("Well"),false) != 0 || PresentAt(Farm) != 2)
            return Finish(false,TEXT("Day four fixture drift"));
        Day = 3;
        if (bFieldClimate)
        {
            if (FVector::Dist2D(Farm->GetActorLocation(),FVector(600.,1200.,0.)) >= 1.)
                return Finish(false,TEXT("Unexpected Fields starter location"));
            // Only the test skips days. Align its calendar without drawing a roll or paying a harvest.
            Season = TMFields::Season(Day);
            Weather = TMFields::Name(TMFields::Sky(WorldSeed,Day));
            const auto* Fixture = TMWatchFixtures::Find(WorldSeed);
            const auto Plot = ATMNativeTerrain::Survey(600.f,1200.f,WorldSeed);
            if (!Fixture || Plot.Soil != Fixture->Soil || Plot.Water != Fixture->Water || Weather != Fixture->Yesterday)
                return Finish(false,TEXT("Unexpected starter survey or prior weather"));
        }
        Clock = TMFirstWatch::WarningAt - .001f;
        NextArrival = 5.f;
        Run.Step = EStep::Dawn;
        return;
    }
    if (Run.Step == EStep::Dawn)
    {
        if (Day == 3)
        {
            if (WatchPhase() == EPhase::Warning) Run.bWarned = true;
            if (bRaidActive || RaidNumber || RaidersAlive || RaidsDefended)
                return Finish(false,TEXT("Premature wave"));
            return;
        }
        // Keep V28's 18 + (rain ? 10 : 8) + 6. Eight people eat the passive two.
        int32 ExpectedFood = 0;
        if (bFieldClimate)
        {
            const auto* Fixture = TMWatchFixtures::Find(WorldSeed);
            if (!Fixture || Weather != Fixture->Today || Season != TEXT("Spring"))
                return Finish(false,TEXT("Unexpected Fields day four calendar"));
            ExpectedFood = Fixture->Provisions;
        }
        else
        {
            if (Season != TEXT("Spring") ||
                (Weather != TEXT("Clear") && Weather != TEXT("Mist") && Weather != TEXT("Rain")))
                return Finish(false,TEXT("Unexpected classic day four calendar"));
            ExpectedFood = Weather == TEXT("Rain") ? 34 : 32;
        }
        UE_LOG(LogTemp,Display,TEXT("FirstWatch D4 seed=%d profile=%s sky=%s actual=%d expected=%d"),
            WorldSeed,bFieldClimate ? TEXT("fields") : TEXT("classic"),*Weather,Food,ExpectedFood);
        if (!Run.bWarned || Day != 4 || Food != ExpectedFood ||
            RaidNumber != 1 || RaidersAlive != 4 || RaidsDefended || WatchPhase() != EPhase::Battle)
            return Finish(false,TEXT("Warning, real dawn production or scheduled first wave"));
        int32 EnemyBows = 0, EnemyGuards = 0;
        for (const ATMNativeCitizen* Unit : Citizens)
        {
            if (!IsValid(Unit) || !Unit->bHostile || !Unit->IsAliveUnit()) continue;
            if (!Unit->bHasOrder) return Finish(false,TEXT("Idle raider on arrival"));
            if (Unit->UnitType == TEXT("Archer")) ++EnemyBows;
            if (Unit->UnitType == TEXT("Guard")) ++EnemyGuards;
        }
        if (EnemyBows != 1 || EnemyGuards != 3) return Finish(false,TEXT("Unexpected first wave"));
        // Two reinforcements paid for out of the settlement's actual stocks.
        MusterGuard(false);
        MusterGuard(true);
        if (ArmyCount != 4) return Finish(false,TEXT("Reinforcements unavailable"));
        Run.StartingGold = Gold;
        Run.StartingTimber = Timber;
        Run.StartingApproval = Approval;
        Run.Step = EStep::Fight;
        return;
    }
    if (Day != 4 || RaidNumber != 1) return Finish(false,TEXT("Raid stalled or duplicated"));
    if (!WatchEvents.IsEmpty()) Run.bHit = true;
    if (bRaidActive)
    {
        if (RaidsDefended || CharterStage != 2) return Finish(false,TEXT("Premature defence credit"));
        ATMNativeCitizen* Target = nullptr;
        double Closest = 1.e9;
        for (ATMNativeCitizen* Unit : Citizens)
        {
            if (!IsValid(Unit) || !Unit->bHostile || !Unit->IsAliveUnit()) continue;
            const double Range = Unit->GetActorLocation().Size2D();
            if (Range < Closest) { Closest = Range; Target = Unit; }
        }
        if (Closest < 6500.) Run.bAdvanced = true;
        // Send only idle, distant soldiers. Never interrupt an attack.
        if (Target && Run.bAdvanced && SimTime > Run.LastOrder+2.f)
        {
            bool bAny = false;
            for (ATMNativeCitizen* Unit : Citizens)
            {
                if (!IsValid(Unit) || Unit->bHostile || !Unit->IsSoldier() || !Unit->IsAliveUnit() ||
                    WindingUp(Unit) || Unit->bHasOrder || Unit->NextAttack > SimTime ||
                    FVector::Dist2D(Unit->GetActorLocation(),Target->GetActorLocation()) < 1300.) continue;
                SelectCitizen(Unit,bAny);
                bAny = true;
            }
            if (bAny) OrderSelected(Target->GetActorLocation(),Target);
            Run.LastOrder = SimTime;
        }
        return;
    }
    // Population excludes the lord. No arrivals or extra construction are
    // scheduled during this controlled wave, and mustering preserves headcount.
    const int32 LostLord = IsValid(Lord.Get()) && Lord->IsAliveUnit() ? 0 : 1;
    const int32 UnitKills = WatchReport.LordKills + WatchReport.SoldierKills;
    if (!Run.bAdvanced || !Run.bHit || UnitKills+WatchReport.TowerKills != 4 ||
        WatchReport.Fallen != 8-Population+LostLord || WatchReport.LostBuildings != 7-Buildings.Num() ||
        RaidersAlive || RaidsDefended != 1 || CountBuilding(TEXT("Hall")) < 1 ||
        CharterStage != 3 || WatchPhase() != EPhase::Held || UpcomingRaidDay() != 7 ||
        WatchReport.Bounty != 7 || Gold != Run.StartingGold+3*UnitKills+7+15 ||
        Timber != Run.StartingTimber+10 || Approval != FMath::Min(100.f,Run.StartingApproval+4.f) ||
        WatchReport.ApprovalGained != Approval-Run.StartingApproval)
        return Finish(false,TEXT("Real combat, sources, hall, wave bounty or Watchfire grant"));
    const int32 Paid = Gold, Wood = Timber, Provisions = Food, Rock = Stone;
    const float Support = Approval;
    for (int32 I = 0; I < 3; ++I) { ResolveWave(); AdvanceCharter(); }
    if (Gold != Paid || Timber != Wood || Food != Provisions || Stone != Rock || Approval != Support ||
        RaidsDefended != 1 || CharterStage != 3 || bWon)
        return Finish(false,TEXT("Duplicate reward or full-charter victory on first defence"));
    Finish(true,TEXT("Real first defence, one bounty and one stage grant"));
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FTMWatchCheckpoint,
    "Thornmere.Native.Campaign.FirstWatch2601",
    EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)

bool FTMWatchCheckpoint::RunTest(const FString& Parameters)
{
    // Synthetic legacy-shaped records, entirely in memory. Pin the literal
    // format so a future incompatible format change fails this test.
    auto* Save = Cast<UTMNativeSave>(UGameplayStatics::CreateSaveGameObject(UTMNativeSave::StaticClass()));
    if (!TestNotNull(TEXT("Create legacy-shaped fixture"),Save)) return false;
    Save->Format = 2601;
    Save->Revision = 23;
    Save->WorldSeed = 438125;
    Save->Food = 25;
    Save->Timber = 37;
    Save->Gold = 19;
    Save->Approval = 98.f;
    Save->HallIntegrity = 100.f;
    Save->Season = TEXT("Spring");
    Save->Weather = TEXT("Mist");
    Save->Clock = .81f;
    for (FName Kind : {FName(TEXT("Hall")),FName(TEXT("Farm")),FName(TEXT("Farm")),FName(TEXT("House"))})
    {
        auto& Site = Save->Buildings.AddDefaulted_GetRef();
        Site.Kind = Kind;
        Site.Progress = Kind == TEXT("House") ? .52f : 1.f;
        Site.Integrity = Kind == TEXT("Hall") ? 475.f : 175.f;
        Site.Position.X = Save->Buildings.Num()*1800.;
    }
    auto& Worker = Save->Units.AddDefaulted_GetRef();
    Worker.Kind = TEXT("Villager");
    Worker.Job = TEXT("Farm");
    Worker.Health = 80.f;
    Worker.Workplace = 2;
    Worker.Home = Save->Buildings[2].Position + FVector(-164,405,0);
    Worker.Position = Worker.Home;
    auto RoundTrip = [](UTMNativeSave* Data) -> UTMNativeSave*
    {
        TArray<uint8> Bytes;
        if (!UGameplayStatics::SaveGameToMemory(Data,Bytes)) return nullptr;
        return Cast<UTMNativeSave>(UGameplayStatics::LoadGameFromMemory(Bytes));
    };
    auto Check = [&](TMFirstWatch::EPhase Expected)
    {
        auto* Copy = RoundTrip(Save);
        if (!Copy || !Copy->IsPlayable() || Copy->Units.Num()!=Save->Units.Num() ||
            Copy->Buildings.Num()!=4 || Copy->Format!=2601 || Copy->Revision!=23 ||
            Copy->WorldSeed != Save->WorldSeed || Copy->Day != Save->Day || Copy->Clock != Save->Clock ||
            Copy->Buildings[3].Progress!=.52f || Copy->Units[0].Workplace!=2 ||
            !Copy->Units[0].Home.Equals(Save->Units[0].Home) || Copy->Food!=25 ||
            Copy->Gold!=19 || Copy->Timber!=37 || Copy->RaidNumber!=Save->RaidNumber ||
            Copy->CharterStage!=Save->CharterStage || Copy->RaidsDefended!=Save->RaidsDefended ||
            Copy->bWon!=Save->bWon || Copy->bRaidActive!=Save->bRaidActive) return false;
        if (Copy->bRaidActive && (!Copy->Units.Last().bHostile || Copy->Units.Last().Health!=63.f)) return false;
        return TMFirstWatch::Phase(Copy->bWon,Copy->RaidsDefended,Copy->bRaidActive,Copy->Day,
            Copy->Clock,0.f) == Expected;
    };
    Save->CharterStage = 1;
    TestTrue(TEXT("Day one, second farm, partial cottage"),Check(TMFirstWatch::EPhase::Prepare));
    Save->Day = 3;
    TestTrue(TEXT("Warning restored from time"),Check(TMFirstWatch::EPhase::Warning));
    Save->Day = 4;
    Save->CharterStage = 2;
    Save->RaidNumber = 1;
    Save->bRaidActive = true;
    auto& Enemy = Save->Units.AddDefaulted_GetRef();
    Enemy.Kind = TEXT("Guard");
    Enemy.Health = 63.f;
    Enemy.bHostile = true;
    TestTrue(TEXT("Live first raid"),Check(TMFirstWatch::EPhase::Battle));
    Save->Units.RemoveAt(1);
    Save->bRaidActive = false;
    Save->RaidsDefended = 1;
    Save->CharterStage = 3;
    TestTrue(TEXT("Cleared raid, no stale result"),Check(TMFirstWatch::EPhase::Hidden));
    Save->bWon = true;
    TestFalse(TEXT("One defence cannot set the stage-three victory flag"),Save->IsPlayable());
    Save->Day = 7;
    Save->RaidNumber = Save->RaidsDefended = 2;
    Save->CharterStage = TMCharter::FinalStage;
    TestTrue(TEXT("Keep a completed charter won"),Check(TMFirstWatch::EPhase::Hidden));
    Save->Format = 9999;
    TestFalse(TEXT("Unknown format rejected"),Save->IsPlayable());
    return true;
}
#endif
