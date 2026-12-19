#include "ThornmereNativeMode.h"

#include "TMNativeBuilding.h"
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
    };
    Exercise();
    Speed = 0.f;
    const FString Folder = FPaths::ProjectSavedDir();
    IFileManager::Get().MakeDirectory(*Folder, true);
    const FString ReportPath = FPaths::Combine(Folder, TEXT("Thornmere-smoke.txt"));
    const FString Report = FString(Failures ? TEXT("FAIL\r\n") : TEXT("PASS\r\n")) + Details;
    const bool bWritten = FFileHelper::SaveStringToFile(Report, *ReportPath,
        FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
    UE_LOG(LogTemp, Display, TEXT("Thornmere smoke test\n%s"), *Report);
    if (!bWritten) UE_LOG(LogTemp, Error, TEXT("Could not write smoke test report to %s"), *ReportPath);
    const uint8 ExitCode = !bWritten ? 2 : (Failures > 0 ? 1 : 0);
    FPlatformMisc::RequestExitWithStatus(false, ExitCode, TEXT("Thornmere smoke test completed"));
}
