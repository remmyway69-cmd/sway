#include "TMNativeSave.h"
#include "ThornmereNativeMode.h"
#include "TMCharterRules.h"
#include "TMNativeBuilding.h"
#include "TMNativeCitizen.h"
#include "TMNativeFauna.h"
#include "TMNativeForest.h"
#include "TMNativeTerrain.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"

namespace ThornmereCheckpoint
{
    constexpr int32 CurrentFormat = 2601;
    const FString SlotA(TEXT("ThornmereRealm26_A"));
    const FString SlotB(TEXT("ThornmereRealm26_B"));

    bool OnMap(const FVector& Point)
    {
        return !Point.ContainsNaN() && FMath::Abs(Point.X) <= 24000. && FMath::Abs(Point.Y) <= 24000.
            && FMath::Abs(Point.Z) <= 16000.;
    }

    UTMNativeSave* ReadChecked(const FString& Slot)
    {
        if (!UGameplayStatics::DoesSaveGameExist(Slot, 0)) return nullptr;
        UTMNativeSave* Data = Cast<UTMNativeSave>(UGameplayStatics::LoadGameFromSlot(Slot, 0));
        return Data && Data->IsPlayable() ? Data : nullptr;
    }

    // New actors are built in a single game-thread call before any live
    // actor is removed. Roll back the staged actors if anything fails.
    struct FStaging
    {
        TArray<AActor*> Pending;
        UWorld* World;
        explicit FStaging(UWorld* InWorld) : World(InWorld) {}
        ~FStaging()
        {
            for (AActor* Item : Pending)
                if (IsValid(Item)) Item->Destroy();
        }

        template<class T>
        T* Create(FVector Position = FVector::ZeroVector, float Yaw = 0.f)
        {
            FActorSpawnParameters Params;
            Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
            T* Instance = World->SpawnActor<T>(T::StaticClass(), Position, FRotator(0.f, Yaw, 0.f), Params);
            if (Instance) Pending.Add(Instance);
            return Instance;
        }
    };
}

bool UTMNativeSave::IsPlayable() const
{
    using ThornmereCheckpoint::OnMap;
    if (Format != ThornmereCheckpoint::CurrentFormat || Revision < 1 || Revision >= MAX_int64 - 1 ||
        Day < 1 || Day > 1000000 || RaidNumber < 0 || RaidNumber > Day ||
        CharterStage < 0 || CharterStage > TMCharter::FinalStage || bWon != (CharterStage == TMCharter::FinalStage) ||
        RaidsDefended < 0 || RaidsDefended > RaidNumber ||
        !(Clock >= 0.f && Clock < 1.f) || !(Speed >= 0.f && Speed <= 4.f) ||
        !(Approval >= 0.f && Approval <= 100.f) || !(HallIntegrity >= 0.f && HallIntegrity <= 100.f) ||
        Buildings.IsEmpty() || Buildings.Num() > 8192 || Units.Num() > 8192 || Animals.Num() > 1024 ||
        TreeDays.Num() > 2500 || Season.IsEmpty() || Weather.IsEmpty()) return false;
    for (int32 Value : {Timber, Stone, Food, Gold})
        if (Value < 0 || Value > 1000000000) return false;
    for (float Value : {SimTime, NextArrival, HarvestCooldown, DecisionAccumulator, LightAccumulator})
        if (!FMath::IsFinite(Value) || Value < 0.f) return false;
    for (int32 Regrowth : TreeDays)
        if (Regrowth != INDEX_NONE && Regrowth != -2 && (Regrowth <= 0 || Regrowth > Day + 10)) return false;
    int32 Halls = 0;
    for (const FTMStoredBuilding& Site : Buildings)
    {
        if (!OnMap(Site.Position) || !FMath::IsFinite(Site.Yaw) || Site.Tier < 1 || Site.Tier > 3 ||
            !(Site.Progress >= 0.f && Site.Progress <= 1.f) || !(Site.Integrity > 0.f && Site.Integrity < 100000.f))
            return false;
        if (Site.Kind == TEXT("Hall")) ++Halls;
        else if (Site.Kind != TEXT("House") && Site.Kind != TEXT("Farm") && Site.Kind != TEXT("Wood") &&
            Site.Kind != TEXT("Store") && Site.Kind != TEXT("Tower")) return false;
    }
    if (Halls == 0 || Halls > 4) return false;
    int32 Lords = 0;
    for (const FTMStoredUnit& Unit : Units)
    {
        if (!OnMap(Unit.Position) || Unit.Home.ContainsNaN() || Unit.Order.ContainsNaN() ||
            !FMath::IsFinite(Unit.Yaw) || !(Unit.Health > 0.f && Unit.Health < 10000.f) ||
            !FMath::IsFinite(Unit.Merit) || !FMath::IsFinite(Unit.JobTimer) || !FMath::IsFinite(Unit.NextAttack) ||
            !FMath::IsFinite(Unit.ActionLeft) || !FMath::IsFinite(Unit.ActionDuration) || !FMath::IsFinite(Unit.Phase)) return false;
        if (Unit.Kind == TEXT("Lord"))
        {
            if (Unit.bHostile || ++Lords > 1) return false;
        }
        else if (Unit.Kind != TEXT("Villager") && Unit.Kind != TEXT("Guard") && Unit.Kind != TEXT("Archer"))
            return false;
    }
    for (const FTMStoredAnimal& Animal : Animals)
        if (Animal.Species.IsNone() || !OnMap(Animal.Position) || !OnMap(Animal.Home) || !OnMap(Animal.Goal)
            || !FMath::IsFinite(Animal.NeedTime) || !FMath::IsFinite(Animal.CheckTime)
            || !FMath::IsFinite(Animal.CurrentSpeed) || !FMath::IsFinite(Animal.Yaw)) return false;
    return true;
}

bool AThornmereNativeMode::HasSavedRealm() const
{
    return UGameplayStatics::DoesSaveGameExist(ThornmereCheckpoint::SlotA, 0) ||
           UGameplayStatics::DoesSaveGameExist(ThornmereCheckpoint::SlotB, 0);
}

bool AThornmereNativeMode::SaveRealm()
{
    using namespace ThornmereCheckpoint;
    if (bSparring) { Status = TEXT("Practice never overwrites your realm."); return false; }
    if (bDefeated || !IsValid(Terrain) || !IsValid(Forest))
    {
        Status = TEXT("Cannot save a fallen or unfinished realm.");
        return false;
    }
    UTMNativeSave* Data = Cast<UTMNativeSave>(UGameplayStatics::CreateSaveGameObject(UTMNativeSave::StaticClass()));
    if (!Data) { Status = TEXT("Could not prepare a save."); return false; }
    // Alternate slots. The previous valid revision is never the write target.
    const UTMNativeSave* A = ReadChecked(SlotA);
    const UTMNativeSave* B = ReadChecked(SlotB);
    const bool bNewerA = A && (!B || A->Revision >= B->Revision);
    const UTMNativeSave* Previous = bNewerA ? A : B;
    const FString& Destination = bNewerA ? SlotB : SlotA;
    Data->Format = CurrentFormat;
    Data->Revision = Previous ? Previous->Revision + 1 : 1;
    Data->WorldSeed = WorldSeed;
    Data->StreamSeed = Random.GetCurrentSeed();
    Data->Day = Day;
    Data->Clock = Clock;
    Data->Speed = Menu != 0 ? ReturnSpeed : Speed;
    Data->Season = Season;
    Data->Weather = Weather;
    Data->SimTime = SimTime;
    Data->NextArrival = NextArrival;
    Data->HarvestCooldown = HarvestCooldown;
    Data->DecisionAccumulator = DecisionAccumulator;
    Data->LightAccumulator = LightAccumulator;
    Data->Approval = Approval;
    Data->HallIntegrity = HallIntegrity;
    Data->RaidNumber = RaidNumber;
    Data->CharterStage = CharterStage;
    Data->RaidsDefended = RaidsDefended;
    Data->bWon = bWon;
    Data->bRaidActive = bRaidActive;
    Data->Timber = Timber;
    Data->Stone = Stone;
    Data->Food = Food;
    Data->Gold = Gold;
    Forest->CaptureTreeState(Data->TreeDays);
    TArray<const ATMNativeBuilding*> StoredSites;
    for (ATMNativeBuilding* Site : Buildings)
    {
        if (!IsValid(Site)) continue;
        StoredSites.Add(Site);
        FTMStoredBuilding& Record = Data->Buildings.AddDefaulted_GetRef();
        Record.Kind = Site->Kind;
        Record.Position = Site->GetActorLocation();
        Record.Yaw = static_cast<float>(Site->GetActorRotation().Yaw);
        Record.Tier = Site->Tier;
        Record.Progress = Site->Progress;
        Record.Integrity = BuildingHealth.FindRef(Site);
        Record.bWaiting = Site->bWaitingForClearance;
    }
    for (ATMNativeCitizen* Unit : Citizens)
    {
        if (!IsValid(Unit) || !Unit->IsAliveUnit()) continue;
        FTMStoredUnit& Record = Data->Units.AddDefaulted_GetRef();
        Record.Kind = Unit->UnitType;
        Record.Job = Unit->Job;
        if (Unit->AssignedSite.IsValid()) Record.Workplace = StoredSites.IndexOfByKey(Unit->AssignedSite.Get());
        Record.Action = Unit->ActionName;
        Record.Position = Unit->GetActorLocation();
        Record.Order = Unit->OrderGround;
        Record.Home = Unit->JobHome;
        Record.AppearanceSeed = Unit->AppearanceSeed;
        Record.Yaw = static_cast<float>(Unit->GetActorRotation().Yaw);
        Record.Health = Unit->Health;
        Record.Merit = Unit->Merit;
        Record.JobTimer = Unit->JobTimer;
        Record.NextAttack = Unit->NextAttack;
        Record.ActionLeft = Unit->ActionLeft;
        Record.ActionDuration = Unit->ActionDuration;
        Record.Phase = Unit->DistancePhase;
        Record.bHostile = Unit->bHostile;
        Record.bEscort = Unit->bEscort;
        Record.bHasOrder = Unit->bHasOrder;
        Record.bSelected = Selected.Contains(Unit);
    }
    for (const ATMNativeFauna* Animal : Animals)
    {
        if (!IsValid(Animal)) continue;
        FTMStoredAnimal& Record = Data->Animals.AddDefaulted_GetRef();
        Record.Species = Animal->GetSpecies();
        Record.Position = Animal->GetActorLocation();
        Record.Home = Animal->Home;
        Record.Goal = Animal->Goal;
        Record.StreamSeed = Animal->Random.GetCurrentSeed();
        Record.Yaw = static_cast<float>(Animal->GetActorRotation().Yaw);
        Record.NeedTime = Animal->NeedTime;
        Record.CheckTime = Animal->CheckTime;
        Record.CurrentSpeed = Animal->CurrentSpeed;
        Record.bFallen = Animal->IsFallen();
        Record.bMoving = Animal->bMoving;
        Record.bRunning = Animal->bRunning;
    }
    if (!Data->IsPlayable() || !UGameplayStatics::SaveGameToSlot(Data, Destination, 0))
    {
        Status = TEXT("Save failed. The previous checkpoint is unchanged.");
        return false;
    }
    const UTMNativeSave* Checked = ReadChecked(Destination);
    if (!Checked || Checked->Revision != Data->Revision)
    {
        Status = TEXT("Could not verify the save. Your previous checkpoint is intact.");
        return false;
    }
    bHasSave = true;
    Status = FString::Printf(TEXT("Realm saved  /  Day %d  /  Seed %d"), Day, WorldSeed);
    return true;
}

bool AThornmereNativeMode::LoadRealm()
{
    using namespace ThornmereCheckpoint;
    if (!GetWorld()) return false;
    const UTMNativeSave* First = ReadChecked(SlotA);
    const UTMNativeSave* Second = ReadChecked(SlotB);
    if (Second && (!First || Second->Revision > First->Revision)) Swap(First, Second);
    if (!First)
    {
        Status = TEXT("No valid checkpoint found. The current realm is unchanged.");
        return false;
    }

    const auto Restore = [this](const UTMNativeSave& Data) -> bool
    {
        FStaging Stage(GetWorld());
        ATMNativeTerrain* NewTerrain = Terrain.Get();
        if (!IsValid(NewTerrain) || NewTerrain->WorldSeed != Data.WorldSeed)
        {
            NewTerrain = Stage.Create<ATMNativeTerrain>();
            if (!NewTerrain) return false;
            NewTerrain->Generate(Data.WorldSeed);
        }
        ATMNativeForest* NewForest = Stage.Create<ATMNativeForest>();
        if (!NewForest) return false;
        NewForest->Generate(Data.WorldSeed);
        if (!NewForest->RestoreTreeState(Data.TreeDays)) return false;

        TArray<TObjectPtr<ATMNativeBuilding>> NewSites;
        TArray<TObjectPtr<ATMNativeCitizen>> NewPeople;
        TArray<TObjectPtr<ATMNativeFauna>> NewAnimals;
        for (const FTMStoredBuilding& Record : Data.Buildings)
        {
            ATMNativeBuilding* Site = Stage.Create<ATMNativeBuilding>(Record.Position, Record.Yaw);
            if (!Site) return false;
            Site->Initialize(Record.Kind, Record.Tier, Record.Progress);
            Site->bWaitingForClearance = Record.bWaiting;
            NewSites.Add(Site);
        }
        for (const FTMStoredUnit& Record : Data.Units)
        {
            ATMNativeCitizen* Unit = Stage.Create<ATMNativeCitizen>(Record.Position, Record.Yaw);
            if (!Unit) return false;
            Unit->Initialize(Record.Kind, Record.bHostile, Record.Job, Record.AppearanceSeed);
            Unit->JobHome = Record.Home;
            if (NewSites.IsValidIndex(Record.Workplace) && !Unit->bHostile && Record.Kind == TEXT("Villager"))
            {
                ATMNativeBuilding* Employer = NewSites[Record.Workplace].Get();
                if (Employer && Employer->Progress >= 1.f && Employer->Kind == Record.Job)
                    Unit->AssignedSite = Employer;
            }
            Unit->OrderGround = Record.Order;
            Unit->Health = Record.Health;
            Unit->Merit = Record.Merit;
            Unit->NextAttack = Record.NextAttack;
            Unit->JobTimer = Record.JobTimer;
            Unit->bHasOrder = Record.bHasOrder;
            Unit->bEscort = Record.bEscort;
            Unit->DistancePhase = Record.Phase;
            // A pending strike references actors from the previous world.
            // Keep its cooldown, but never replay a wind-up with no target.
            if (Record.Action != TEXT("Attack") && Record.Action != TEXT("Bow"))
            {
                Unit->ActionName = Record.Action;
                Unit->ActionDuration = Record.ActionDuration;
                Unit->ActionLeft = Record.ActionLeft;
            }
            NewPeople.Add(Unit);
        }
        for (const FTMStoredAnimal& Record : Data.Animals)
        {
            ATMNativeFauna* Animal = Stage.Create<ATMNativeFauna>();
            if (!Animal) return false;
            Animal->Initialize(Record.Species, Data.WorldSeed, Record.Home);
            Animal->SetActorLocationAndRotation(Record.Position, FRotator(0.f,Record.Yaw,0.f), false, nullptr, ETeleportType::TeleportPhysics);
            Animal->Random.Initialize(Record.StreamSeed);
            Animal->Goal = Record.Goal;
            Animal->NeedTime = Record.NeedTime;
            Animal->CheckTime = Record.CheckTime;
            Animal->CurrentSpeed = Record.CurrentSpeed;
            Animal->bMoving = Record.bMoving;
            Animal->bRunning = Record.bRunning;
            if (Record.bFallen) Animal->SetFallen(true);
            NewAnimals.Add(Animal);
        }

        // Commit only after all terrain, tree instances, units and structures
        // were reconstructed. No new random rolls or construction charges.
        Stage.Pending.Reset();
        for (ATMNativeCitizen* Unit : Citizens) if (IsValid(Unit)) Unit->Destroy();
        for (ATMNativeFauna* Animal : Animals) if (IsValid(Animal)) Animal->Destroy();
        for (ATMNativeBuilding* Site : Buildings) if (IsValid(Site)) Site->Destroy();
        if (IsValid(Forest)) Forest->Destroy();
        if (IsValid(Terrain) && Terrain.Get() != NewTerrain) Terrain->Destroy();
        Terrain = NewTerrain;
        Forest = NewForest;
        Buildings = MoveTemp(NewSites);
        Citizens = MoveTemp(NewPeople);
        Animals = MoveTemp(NewAnimals);
        Progresses.Reset();
        BuildingHealth.Reset();
        for (int32 I = 0; I < Buildings.Num(); ++I)
        {
            Progresses.Add(Buildings[I], Data.Buildings[I].Progress);
            BuildingHealth.Add(Buildings[I], Data.Buildings[I].Integrity);
        }
        Selected.Reset();
        Lord = nullptr;
        for (int32 I = 0; I < Citizens.Num(); ++I)
        {
            ATMNativeCitizen* Unit = Citizens[I].Get();
            if (Unit->UnitType == TEXT("Lord")) Lord = Unit;
            if (Data.Units[I].bSelected && !Unit->bHostile)
            {
                Unit->SetSelected(true);
                Selected.Add(Unit);
            }
        }
        WorldSeed = Data.WorldSeed;
        Random.Initialize(Data.StreamSeed);
        Timber = Data.Timber;
        Stone = Data.Stone;
        Food = Data.Food;
        Gold = Data.Gold;
        Approval = Data.Approval;
        HallIntegrity = Data.HallIntegrity;
        Day = Data.Day;
        Clock = Data.Clock;
        Speed = Data.Speed;
        ReturnSpeed = Data.Speed;
        Season = Data.Season;
        Weather = Data.Weather;
        RainBlend = Weather == TEXT("Rain") ? 1.f : 0.f;
        MistBlend = Weather == TEXT("Mist") ? 1.f : 0.f;
        LampAccumulator = 0.f;
        for (ATMNativeBuilding* Site : Buildings) if (IsValid(Site)) Site->UpdateCrops();
        SimTime = Data.SimTime;
        NextArrival = Data.NextArrival;
        HarvestCooldown = Data.HarvestCooldown;
        DecisionAccumulator = Data.DecisionAccumulator;
        LightAccumulator = Data.LightAccumulator;
        RaidNumber = Data.RaidNumber;
        CharterStage = Data.CharterStage;
        RaidsDefended = Data.RaidsDefended;
        bRaidActive = Data.bRaidActive;
        bWon = Data.bWon;
        bDefeated = false;
        bSparring = false;
        bBuildMode = bPinnedSite = bHasPreview = bPreviewAllowed = false;
        PlacementHint.Reset();
        bSunCaptured = false;
        CombatSoundCooldown = 0.f;
        Strikes.Reset();
        Menu = 0;
        bHasSave = true;
        Recount();
        UpdateLighting();
        return true;
    };

    if (Restore(*First))
    {
        Status = FString::Printf(TEXT("Realm restored  /  Day %d  /  Seed %d%s"), Day, WorldSeed,
            Speed <= 0.f ? TEXT("  /  Space to resume") : TEXT(""));
        return true;
    }
    if (Second && Restore(*Second))
    {
        Status = TEXT("Recovered the previous checkpoint.");
        return true;
    }
    Status = TEXT("Could not restore this save. The current realm is unchanged.");
    return false;
}

#if WITH_DEV_AUTOMATION_TESTS
#include "Misc/AutomationTest.h"

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FTMCheckpointRoundTrip,
    "Thornmere.Native.Campaign.CheckpointRoundTrip",
    EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)

bool FTMCheckpointRoundTrip::RunTest(const FString& Parameters)
{
    // Exercise Unreal serialization without touching either player slot.
    UTMNativeSave* Source = Cast<UTMNativeSave>(UGameplayStatics::CreateSaveGameObject(UTMNativeSave::StaticClass()));
    if (!TestNotNull(TEXT("Create checkpoint"), Source)) return false;
    Source->Format = ThornmereCheckpoint::CurrentFormat;
    Source->Revision = 12;
    Source->WorldSeed = -57261;
    Source->Day = 6;
    Source->RaidNumber = 1;
    Source->RaidsDefended = 1;
    Source->CharterStage = 3;
    Source->Season = TEXT("Spring");
    Source->Weather = TEXT("Mist");
    Source->TreeDays = {-1, -2, 11};
    FTMStoredBuilding& Hall = Source->Buildings.AddDefaulted_GetRef();
    Hall.Kind = TEXT("Hall");
    Hall.Integrity = 412.f;
    Hall.Progress = 1.f;
    FTMStoredUnit& Knight = Source->Units.AddDefaulted_GetRef();
    Knight.Kind = TEXT("Guard");
    Knight.bEscort = true;
    Knight.Health = 117.f;
    FTMStoredAnimal& Deer = Source->Animals.AddDefaulted_GetRef();
    Deer.Species = TEXT("Deer");
    Deer.Goal = FVector(533.f, 44.f, 0.f);
    TArray<uint8> Bytes;
    if (!TestTrue(TEXT("Save to memory"), UGameplayStatics::SaveGameToMemory(Source, Bytes))) return false;
    UTMNativeSave* Copy = Cast<UTMNativeSave>(UGameplayStatics::LoadGameFromMemory(Bytes));
    if (!TestTrue(TEXT("Load playable save"), Copy && Copy->IsPlayable())) return false;
    TestTrue(TEXT("Campaign day and progress restored"),
        Copy->WorldSeed == Source->WorldSeed && Copy->Day == 6 && Copy->CharterStage == 3 && Copy->RaidsDefended == 1);
    TestTrue(TEXT("Regrowth and reservations restored"), Copy->TreeDays == Source->TreeDays);
    TestTrue(TEXT("Damage restored"), Copy->Buildings.Num() == 1 && Copy->Buildings[0].Integrity == 412.f);
    TestTrue(TEXT("Unit order restored"), Copy->Units.Num() == 1 && Copy->Units[0].bEscort);
    TestTrue(TEXT("Wander target restored"), Copy->Animals.Num() == 1 && Copy->Animals[0].Goal == Deer.Goal);
    Copy->Buildings.Reset();
    TestFalse(TEXT("Reject a realm without a hall"), Copy->IsPlayable());
    return true;
}
#endif
