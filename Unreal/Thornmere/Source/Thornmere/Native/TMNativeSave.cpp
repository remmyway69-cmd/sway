#include "TMNativeSave.h"
#include "ThornmereNativeMode.h"
#include "TMCharterRules.h"
#include "TMFieldRules.h"
#include "TMNativeBuilding.h"
#include "TMNativeCitizen.h"
#include "TMNativeFauna.h"
#include "TMNativeForest.h"
#include "TMNativeTerrain.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"

namespace ThornmereCheckpoint
{
    constexpr int32 ClassicFormat = 2601;
    constexpr int32 FieldFormat = 27161;
    // A classic continuation cannot rotate out a field realm, or vice versa.
    // The original V27 / First Watch A/B pair is strictly an import source.
    const FString FieldA(TEXT("ThornmereFieldsWatch1_A")), FieldB(TEXT("ThornmereFieldsWatch1_B"));
    const FString ClassicA(TEXT("ThornmereClassicWatch1_A")), ClassicB(TEXT("ThornmereClassicWatch1_B"));
    const FString OriginalA(TEXT("ThornmereRealm26_A")), OriginalB(TEXT("ThornmereRealm26_B"));

    bool HasPair(const FString& A, const FString& B)
    {
        return UGameplayStatics::DoesSaveGameExist(A, 0) || UGameplayStatics::DoesSaveGameExist(B, 0);
    }

    bool AcceptsFormat(const FString& Slot, int32 Format)
    {
        if (Slot == FieldA || Slot == FieldB) return Format == FieldFormat;
        return Format == ClassicFormat && (Slot == ClassicA || Slot == ClassicB || Slot == OriginalA || Slot == OriginalB);
    }

    bool OnMap(const FVector& Point)
    {
        return !Point.ContainsNaN() && FMath::Abs(Point.X) <= 24000. && FMath::Abs(Point.Y) <= 24000.
            && FMath::Abs(Point.Z) <= 16000.;
    }

    UTMNativeSave* ReadChecked(const FString& Slot)
    {
        if (!UGameplayStatics::DoesSaveGameExist(Slot, 0)) return nullptr;
        UTMNativeSave* Data = Cast<UTMNativeSave>(UGameplayStatics::LoadGameFromSlot(Slot, 0));
        return Data && AcceptsFormat(Slot, Data->Format) && Data->IsPlayable() ? Data : nullptr;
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
    const bool bFields = Format == ThornmereCheckpoint::FieldFormat;
    if ((!bFields && Format != ThornmereCheckpoint::ClassicFormat) || Revision < 1 || Revision >= MAX_int64 - 1 ||
        Day < 1 || Day > 1000000 || RaidNumber < 0 || RaidNumber > Day ||
        CharterStage < 0 || CharterStage > TMCharter::FinalStage || bWon != (CharterStage == TMCharter::FinalStage) ||
        RaidsDefended < 0 || RaidsDefended > RaidNumber ||
        !(Clock >= 0.f && Clock < 1.f) || !(Speed >= 0.f && Speed <= 4.f) ||
        !(Approval >= 0.f && Approval <= 100.f) || !(HallIntegrity >= 0.f && HallIntegrity <= 100.f) ||
        Buildings.IsEmpty() || Buildings.Num() > 8192 || Units.Num() > 8192 || Animals.Num() > 1024 ||
        TreeDays.Num() > 2500 || Season.IsEmpty() || Weather.IsEmpty()) return false;
    if (bFields && (Season != TMFields::Season(Day) || Weather != TMFields::Name(TMFields::Sky(WorldSeed,Day)) ||
        !(LastRunningSpeed > 0.f && LastRunningSpeed <= 4.f))) return false;
    for (int32 Value : {Timber, Stone, Food, Gold})
        if (Value < 0 || Value > 1000000000) return false;
    for (float Value : {SimTime, NextArrival, HarvestCooldown, DecisionAccumulator, LightAccumulator})
        if (!FMath::IsFinite(Value) || Value < 0.f) return false;
    for (int32 Regrowth : TreeDays)
        if (Regrowth != INDEX_NONE && Regrowth != -2 && (Regrowth <= 0 || Regrowth > Day + 10)) return false;
    int32 Halls = 0, Wells = 0;
    for (const FTMStoredBuilding& Site : Buildings)
    {
        if (!OnMap(Site.Position) || !FMath::IsFinite(Site.Yaw) || Site.Tier < 1 || Site.Tier > 3 ||
            !(Site.Progress >= 0.f && Site.Progress <= 1.f) || !(Site.Integrity > 0.f && Site.Integrity < 100000.f))
            return false;
        if (Site.Kind == TEXT("Hall")) ++Halls;
        else if (Site.Kind == TEXT("Well"))
        {
            const FVector& P = Site.Position;
            if (!bFields || ++Wells > TMFields::WellLimit || FMath::Abs(P.X) > 22980. || FMath::Abs(P.Y) > 22980. ||
                ATMNativeTerrain::IsWater(P.X,P.Y,WorldSeed) || !ATMNativeTerrain::Survey(P.X,P.Y,WorldSeed).Supply())
                return false;
        }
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
    using namespace ThornmereCheckpoint;
    const bool bTitleOrDrill = Menu == 1 || bSparring;
    if ((bTitleOrDrill || bFieldClimate) && HasPair(FieldA, FieldB)) return true;
    return (bTitleOrDrill || !bFieldClimate) && (HasPair(ClassicA, ClassicB) || HasPair(OriginalA, OriginalB));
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
    const FString& SlotA = bFieldClimate ? FieldA : ClassicA;
    const FString& SlotB = bFieldClimate ? FieldB : ClassicB;
    FString& ProtectedSlot = bFieldClimate ? ProtectedFieldSlot : ProtectedClassicSlot;
    const UTMNativeSave* A = ReadChecked(SlotA);
    const UTMNativeSave* B = ReadChecked(SlotB);
    const bool bNewerA = A && (!B || A->Revision >= B->Revision);
    const UTMNativeSave* Previous = bNewerA ? A : B;
    // A newer file can pass record checks but fail actor staging. Protect the recovered partner.
    const FString& Destination = ProtectedSlot == SlotA ? SlotB : ProtectedSlot == SlotB ? SlotA :
        bNewerA ? SlotB : SlotA;
    Data->Format = bFieldClimate ? FieldFormat : ClassicFormat;
    Data->Revision = Previous ? Previous->Revision + 1 : 1;
    Data->WorldSeed = WorldSeed;
    Data->StreamSeed = Random.GetCurrentSeed();
    Data->Day = Day;
    Data->Clock = Clock;
    Data->Speed = Menu != 0 ? ReturnSpeed : Speed;
    Data->LastRunningSpeed = Data->Speed > 0.f ? Data->Speed : LastRunningSpeed;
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
    if (!Checked || Checked->Revision != Data->Revision || Checked->Format != Data->Format ||
        Checked->WorldSeed != WorldSeed || Checked->Day != Day || Checked->Buildings.Num() != Data->Buildings.Num())
    {
        Status = TEXT("Could not verify the save. Your previous checkpoint is intact.");
        return false;
    }
    ProtectedSlot.Reset();
    bReadingOriginal = false;
    bHasSave = true;
    Status = FString::Printf(TEXT("Realm saved  /  Day %d  /  Seed %d  /  %s"), Day, WorldSeed,
        bFieldClimate ? TEXT("Fields") : TEXT("Classic"));
    return true;
}

bool AThornmereNativeMode::LoadRealm(bool bClassic, bool bOriginal)
{
    using namespace ThornmereCheckpoint;
    if (!GetWorld()) return false;
    // Choose once. Failure cannot redirect a running campaign into a different profile.
    const bool bTitleOrDrill = Menu == 1 || bSparring;
    const bool bUseFields = bTitleOrDrill ? !bClassic && !bOriginal && HasPair(FieldA, FieldB) : bFieldClimate;
    const bool bImport = !bUseFields && ((Menu == 1 && bOriginal) ||
        (!bTitleOrDrill && bReadingOriginal) || !HasPair(ClassicA, ClassicB));
    const FString& SlotA = bUseFields ? FieldA : bImport ? OriginalA : ClassicA;
    const FString& SlotB = bUseFields ? FieldB : bImport ? OriginalB : ClassicB;
    FString& ProtectedSlot = bUseFields ? ProtectedFieldSlot : ProtectedClassicSlot;
    const UTMNativeSave* First = ReadChecked(SlotA);
    const UTMNativeSave* Second = ReadChecked(SlotB);
    const bool bFirstIsB = Second && (!First || Second->Revision > First->Revision);
    if (bFirstIsB) Swap(First, Second);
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
        bFieldClimate = Data.Format == FieldFormat;
        if (!bFieldClimate && BuildKind == TEXT("Well")) BuildKind = TEXT("House");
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
        LastRunningSpeed = Speed > 0.f ? Speed :
            (Data.LastRunningSpeed > 0.f && Data.LastRunningSpeed <= 4.f ? Data.LastRunningSpeed : 1.f);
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
        // Discard the previous world's banner only on a successful restore.
        WatchReport = {};
        WatchEvents.Reset();
        WatchReport.bSinceLoad = bRaidActive && RaidsDefended == 0;
        bDefeated = false;
        bSparring = false;
        bBuildMode = bPinnedSite = bHasPreview = bPreviewAllowed = false;
        InspectedPlot.Reset();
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
        bReadingOriginal = bImport;
        if (!bImport) ProtectedSlot.Reset();
        Status = FString::Printf(TEXT("Realm restored  /  Day %d  /  Seed %d  /  %s%s"), Day, WorldSeed,
            bFieldClimate ? TEXT("Fields") : bImport ? TEXT("Classic import") : TEXT("Classic"),
            Speed <= 0.f ? TEXT("  /  Space to resume") : TEXT(""));
        return true;
    }
    if (Second && Restore(*Second))
    {
        bReadingOriginal = bImport;
        if (!bImport) ProtectedSlot = bFirstIsB ? SlotA : SlotB;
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
    Source->Format = ThornmereCheckpoint::ClassicFormat;
    using namespace ThornmereCheckpoint;
    TestTrue(TEXT("Classic and Fields are isolated"),
        AcceptsFormat(FieldA, FieldFormat) && AcceptsFormat(FieldB, FieldFormat) &&
        !AcceptsFormat(FieldA, ClassicFormat) && !AcceptsFormat(FieldB, ClassicFormat) &&
        AcceptsFormat(ClassicA, ClassicFormat) && AcceptsFormat(OriginalB, ClassicFormat) &&
        !AcceptsFormat(ClassicB, FieldFormat) && !AcceptsFormat(OriginalA, FieldFormat));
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
    FTMStoredBuilding& Well = Copy->Buildings.AddDefaulted_GetRef();
    Well.Kind = TEXT("Well");
    Well.Integrity = 175.f;
    Well.Progress = .998f;
    Well.bWaiting = true;
    Well.Position = FVector(600.,1200.,0.);
    TestFalse(TEXT("No well on classic saves"), Copy->IsPlayable());
    Copy->Format = ThornmereCheckpoint::FieldFormat;
    Copy->WorldSeed = 96143;
    Copy->Season = TMFields::Season(Copy->Day);
    Copy->Weather = TMFields::Name(TMFields::Sky(Copy->WorldSeed, Copy->Day));
    Copy->Speed = 0.f;
    Copy->LastRunningSpeed = 4.f;
    TestTrue(TEXT("New climate and unfinished well"), Copy->IsPlayable());
    Bytes.Reset();
    if (!TestTrue(TEXT("Write field profile"), UGameplayStatics::SaveGameToMemory(Copy, Bytes))) return false;
    Copy = Cast<UTMNativeSave>(UGameplayStatics::LoadGameFromMemory(Bytes));
    if (!TestTrue(TEXT("Read field profile"), Copy && Copy->IsPlayable() && Copy->Buildings.Num() == 2)) return false;
    TestTrue(TEXT("Well waiting and pause restored"), Copy->Buildings[1].bWaiting && Copy->Speed == 0.f &&
             Copy->LastRunningSpeed == 4.f && Copy->Format == ThornmereCheckpoint::FieldFormat);
    Copy->Weather = TEXT("Mist");
    TestFalse(TEXT("Reject a forecast mismatch"), Copy->IsPlayable());
    Copy->Weather = TMFields::Name(TMFields::Sky(Copy->WorldSeed, Copy->Day));
    Copy->Format = -1;
    TestFalse(TEXT("Reject unknown profile"), Copy->IsPlayable());
    Copy->Format = ThornmereCheckpoint::FieldFormat;
    // Synthetic snapshots in memory only. Leave the original FirstWatch2601 test intact.
    Copy->WorldSeed = 438125;
    Copy->StreamSeed = 1234567;
    Copy->Buildings[0].Position = FVector(0.,-750.,0.);
    Copy->Buildings[1].Position = FVector(1470.,1733.,0.);
    Copy->Buildings[1].bWaiting = false;
    Copy->Buildings[1].Progress = 1.f;
    FTMStoredBuilding& Plot = Copy->Buildings.AddDefaulted_GetRef();
    Plot.Kind = TEXT("Farm");
    Plot.Position = FVector(600.,1200.,0.);
    Plot.Progress = 1.f;
    Plot.Integrity = 175.f;
    Copy->Day = 3;
    Copy->Season = TEXT("Spring");
    Copy->Weather = TEXT("Rain");
    Copy->Clock = .8f;
    Copy->RaidNumber = Copy->RaidsDefended = 0;
    Copy->CharterStage = 2;
    Copy->Food = 18;
    auto PreservesWatch = [Copy](TMFirstWatch::EPhase Expected)
    {
        TArray<uint8> Snapshot;
        if (!UGameplayStatics::SaveGameToMemory(Copy, Snapshot)) return false;
        const auto* Read = Cast<UTMNativeSave>(UGameplayStatics::LoadGameFromMemory(Snapshot));
        return Read && Read->IsPlayable() && Read->Format == 27161 && Read->WorldSeed == 438125 &&
            Read->StreamSeed == 1234567 && Read->Clock == Copy->Clock && Read->Day == Copy->Day &&
            Read->Speed == 0.f && Read->LastRunningSpeed == 4.f && Read->Weather == Copy->Weather &&
            Read->Buildings.Num() == 3 && Read->Buildings[1].Kind == TEXT("Well") &&
            Read->Buildings[2].Kind == TEXT("Farm") && Read->Food == Copy->Food && Read->Gold == Copy->Gold &&
            Read->RaidNumber == Copy->RaidNumber && Read->RaidsDefended == Copy->RaidsDefended &&
            Read->CharterStage == Copy->CharterStage && Read->bWon == Copy->bWon &&
            Read->bRaidActive == Copy->bRaidActive && Read->Units.Num() == Copy->Units.Num() &&
            (!Read->bRaidActive || (Read->Units.Last().bHostile && Read->Units.Last().Health == 63.f)) &&
            TMFirstWatch::Phase(Read->bWon,Read->RaidsDefended,Read->bRaidActive,Read->Day,Read->Clock,0.f) == Expected;
    };
    TestTrue(TEXT("Fields warning survives a paused round trip"), PreservesWatch(TMFirstWatch::EPhase::Warning));
    Copy->Day = 4;
    Copy->Clock = .01f;
    Copy->Weather = TEXT("Clear");
    Copy->RaidNumber = 1;
    Copy->Food = 27; // Arbitrary stock for serialization. No day tick in this test.
    Copy->Gold = 41;
    Copy->bRaidActive = true;
    FTMStoredUnit& Enemy = Copy->Units.AddDefaulted_GetRef();
    Enemy.Kind = TEXT("Guard");
    Enemy.bHostile = true;
    Enemy.Health = 63.f;
    TestTrue(TEXT("Fields battle and survivor"), PreservesWatch(TMFirstWatch::EPhase::Battle));
    Copy->Units.RemoveAt(1);
    Copy->bRaidActive = false;
    Copy->CharterStage = 3;
    Copy->RaidsDefended = 1;
    TestTrue(TEXT("Fields post-wave without recap replay"), PreservesWatch(TMFirstWatch::EPhase::Hidden));
    Copy->bWon = true;
    TestFalse(TEXT("First defence is not victory"), Copy->IsPlayable());
    Copy->Day = 7;
    Copy->Season = TEXT("Summer");
    Copy->RaidNumber = Copy->RaidsDefended = 2;
    Copy->CharterStage = TMCharter::FinalStage;
    TestTrue(TEXT("Fields full victory survives"), PreservesWatch(TMFirstWatch::EPhase::Hidden));
    Copy->Buildings.Reset();
    TestFalse(TEXT("Reject a realm without a hall"), Copy->IsPlayable());
    return true;
}
#endif
