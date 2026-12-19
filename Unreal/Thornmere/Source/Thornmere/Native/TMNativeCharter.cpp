#include "ThornmereNativeMode.h"
#include "TMCharterRules.h"
#include "TMNativeBuilding.h"
#include "TMNativeCitizen.h"
#include "TMNativeHUD.h"
#include "TMNativeSound.h"
#include "InputCoreTypes.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"
#include "Kismet/KismetSystemLibrary.h"

int32 AThornmereNativeMode::UpcomingRaidDay() const
{
    return TMCharter::NextRaidDay(Day);
}

FString AThornmereNativeMode::CharterGoal() const
{
    switch (CharterStage)
    {
        case 0: return TEXT("Build your first farm");
        case 1: return FString::Printf(TEXT("Cottages %d/3    Guards %d/2"), CountBuilding(TEXT("House")), ArmyCount);
        case 2: return FString::Printf(TEXT("Tower %d/1    Defence %d/1"), CountBuilding(TEXT("Tower")), RaidsDefended);
        case 3: return FString::Printf(TEXT("Raids %d/2   People %d/10   Food %d/12"), RaidsDefended, Population, Food);
        default: return FString::Printf(TEXT("Hold the valley   /   %d raids repelled"), RaidsDefended);
    }
}

void AThornmereNativeMode::AdvanceCharter()
{
    if (bWon || bDefeated) return;
    const TMCharter::Status Current{ CountBuilding(TEXT("Farm")), CountBuilding(TEXT("House")),
        ArmyCount, CountBuilding(TEXT("Tower")), RaidsDefended, Population, Food, CountBuilding(TEXT("Hall")) };
    if (!TMCharter::Ready(CharterStage,Current)) return;
    const TMCharter::Reward Prize = TMCharter::Grant(CharterStage);
    Gold += Prize.Crowns;
    Timber += Prize.Timber;
    Stone += Prize.Stone;
    ++CharterStage;
    bWon = CharterStage >= TMCharter::FinalStage;
    if (bWon)
    {
        Status = TEXT("Charter secured!  +30 crowns. Your realm continues.");
        TMPlaySound(GetWorld(),TEXT("Win"));
    }
    else
    {
        Status = FString::Printf(TEXT("Charter reward    +%d crowns   +%d timber   +%d stone"),
                                  Prize.Crowns, Prize.Timber, Prize.Stone);
        TMPlaySound(GetWorld(),TEXT("Complete"));
    }
}

void AThornmereNativeMode::ResolveWave()
{
    if (!bRaidActive || RaidersAlive > 0 || bDefeated) return;
    bRaidActive = false;
    ++RaidsDefended;
    const int32 Bounty = 6 + FMath::Min(RaidsDefended, 10);
    Gold += Bounty;
    const float PreviousApproval = Approval;
    Approval = FMath::Min(100.f, Approval + 4.f);
    const float Gained = Approval - PreviousApproval;
    if (RaidsDefended == 1)
    {
        // AdvanceCharter can update Status in this very tick. Retain the
        // actual wave payout independently, without a second payment path.
        WatchReport.Bounty = Bounty;
        WatchReport.ApprovalGained = Gained;
        WatchReport.SecondsLeft = 20.f;
    }
    Status = FString::Printf(TEXT("Raid repelled. +%d crowns   /   +%.0f approval"), Bounty, Gained);
    TMPlaySound(GetWorld(), TEXT("Win"));
}

void AThornmereNativeMode::OpenRealmMenu(int32 PanelIndex)
{
    if (Menu == 0) ReturnSpeed = Speed;
    Speed = 0.f;
    Menu = PanelIndex;
    bHasPreview = false;
    if (PanelIndex != 7) bBuildMode = bPinnedSite = false;
    bHasSave = !IsWatchTest() && HasSavedRealm();
}

void AThornmereNativeMode::CloseRealmMenu()
{
    if (bDefeated) return;
    Menu = 0;
    Speed = ReturnSpeed;
}

void AThornmereNativeMode::Trade(int32 Offer)
{
    if (bDefeated) return;
    const int32 Capacity = 80 + 75 * CountBuilding(TEXT("Store"));
    bool bSuccess = false;
    switch (Offer)
    {
        case 0: bSuccess = TMCharter::Exchange(Gold,6,Timber,12,Capacity); break;
        case 1: bSuccess = TMCharter::Exchange(Gold,5,Stone,6,Capacity); break;
        case 2: bSuccess = TMCharter::Exchange(Gold,4,Food,10,Capacity); break;
        case 3: bSuccess = TMCharter::Exchange(Timber,10,Gold,3,100000000); break;
        case 4: bSuccess = TMCharter::Exchange(Food,10,Gold,3,100000000); break;
        case 5:
        {
            if (Timber < 5 || Stone < 2) break;
            for (ATMNativeBuilding* Site : Buildings)
            {
                if (!IsValid(Site) || Site->Progress < 1.f) continue;
                float* HP = BuildingHealth.Find(Site);
                const bool bIsHall = Site->Kind == TEXT("Hall");
                const float Maximum = bIsHall ? 475.f : 175.f;
                if (!HP || *HP >= Maximum) continue;
                *HP = FMath::Min(Maximum, *HP + 95.f);
                if (bIsHall) HallIntegrity = *HP / 4.75f;
                bSuccess = true;
            }
            if (bSuccess) { Timber -= 5; Stone -= 2; }
            break;
        }
        case 6:
        {
            if (Food < 6 || Gold < 3) break;
            for (ATMNativeCitizen* Person : Citizens)
            {
                if (!IsValid(Person) || Person->bHostile || !Person->IsAliveUnit()) continue;
                const float Maximum = Person == Lord ? 180.f : Person->IsSoldier() ? 125.f : 80.f;
                if (Person->Health >= Maximum) continue;
                Person->Health = FMath::Min(Maximum, Person->Health + 40.f);
                bSuccess = true;
            }
            if (bSuccess) { Food -= 6; Gold -= 3; }
            break;
        }
        default: return;
    }
    Status = bSuccess ? TEXT("Order fulfilled.") :
        Offer == 5 ? TEXT("Need damaged buildings, 5 timber and 2 stone.") :
        Offer == 6 ? TEXT("Need wounded people, 6 food and 3 crowns.") :
        TEXT("Insufficient supplies or storage space.");
    if (bSuccess) TMPlaySound(GetWorld(),TEXT("Trade"));
}

void AThornmereNativeController::ResetView(AThornmereNativeMode* Game)
{
    bThirdPerson = false;
    Game->bBuildMode = Game->bPinnedSite = Game->bHasPreview = false;
    if (IsValid(Game->Lord)) Game->Lord->bManual = false;
    CameraPivot = IsValid(Game->Lord) ? Game->Lord->GetActorLocation() : FVector::ZeroVector;
    CameraDistance = 3800.f;
    CameraYaw = -38.f;
    StrategyPitch = -52.f;
    LordPitch = -13.f;
    LordDistance = 495.f;
    ObstructionHold = 0.f;
    RotationQuarter = 0;
    if (AThornmereNativeCamera* ViewPawn = Cast<AThornmereNativeCamera>(GetPawn()))
    {
        ViewPawn->HidePlan();
        ViewPawn->SetActorLocation(CameraPivot);
    }
}

bool AThornmereNativeController::ProcessMenu(AThornmereNativeMode* Game, bool bGameKeys)
{
    auto Press = [this,bGameKeys](const FKey& Key) { return bGameKeys && WasInputKeyJustPressed(Key); };
    AThornmereNativeHUD* Interface = Cast<AThornmereNativeHUD>(GetHUD());
    const bool bClick = Press(EKeys::LeftMouseButton);
    const bool bBack = Press(EKeys::Escape);
    if (Press(EKeys::N)) TMPlaySound(GetWorld(), TEXT("ToggleAudio"));
    if ((Game->Menu == 1 || (Game->bSparring && Game->Menu == 0)) && Press(EKeys::J))
    {
        Game->StartSparring();
        if (Game->bSparring && IsValid(Game->Lord.Get()))
        {
            ResetView(Game);
            CameraYaw = -12.f;
            LordPitch = -16.f;
            LordDistance = 535.f;
            ToggleThirdPerson();
            if (Interface) Interface->bHideHUD = false;
        }
        return true;
    }
    if (Game->Menu == 0)
    {
        const int32 Side = Interface && bClick ? Interface->SideActionAtCursor() : INDEX_NONE;
        if (Press(EKeys::Tab) || Side == 2)
        {
            Game->OpenRealmMenu(7);
            return true;
        }
        if ((bBack && !Game->bBuildMode) || Side == 1 || Press(EKeys::P))
        {
            Game->OpenRealmMenu(2);
            return true;
        }
        if (!Game->bSparring && (Side == 0 || Press(EKeys::V)))
        {
            Game->OpenRealmMenu(5);
            return true;
        }
    }
    const int32 Page = Game->Menu;
    const int32 Row = Page && Interface && bClick ? Interface->MenuActionAtCursor(Page) : INDEX_NONE;
    if (Page == 7)
    {
        if (bBack || Press(EKeys::Tab) || Press(EKeys::Enter) || Row == 0) Game->CloseRealmMenu();
        return true;
    }
    if (Page == 5)
    {
        if (bBack || Press(EKeys::V) || Row == 7) Game->CloseRealmMenu();
        else if (Row >= 0) Game->Trade(Row);
        return true;
    }
    if (Page == 6)
    {
        if (Row == 0 || bBack) Game->Menu = 2;
        else if (Row == 1) UGameplayStatics::OpenLevel(this,FName(TEXT("/Engine/Maps/Entry")));
        return true;
    }
    // A fresh key press on a visible menu is required. Walking backwards
    // or holding S while opening pause must never write a save.
    const bool bCanLoadHere = Page == 1 || Page == 2 || Page == 4;
    if (bCanLoadHere && (Press(EKeys::L) || Row == 1))
    {
        // Only title actions may explicitly select a different save family.
        const bool bClassic = Page == 1 && (IsInputKeyDown(EKeys::LeftShift) || IsInputKeyDown(EKeys::RightShift));
        if (Game->bHasSave && Game->LoadRealm(bClassic, bClassic && Row == 1))
        {
            ResetView(Game);
            Game->RefreshMeadow();
        }
        return true;
    }
    if (Page == 2 && (Press(EKeys::S) || Row == 2))
    {
        if (!Game->bSparring && Game->SaveRealm()) Game->bHasSave = true;
        return true;
    }
    if (!Page) return false;
    if (Page == 2 && Row == 3) Game->Menu = 6;
    else if ((Page == 1 && Row == 2) || (Page == 2 && Row == 4) || (Page == 4 && Row == 2))
        UKismetSystemLibrary::QuitGame(GetWorld(), this, EQuitPreference::Quit, false);
    else if (Row == 0 || Press(EKeys::Enter) || (Page == 2 && Press(EKeys::P)) || (bBack && Page != 4))
    {
        if (Page == 4) UGameplayStatics::OpenLevel(this,FName(TEXT("/Engine/Maps/Entry")));
        else Game->CloseRealmMenu();
    }
    return true;
}
