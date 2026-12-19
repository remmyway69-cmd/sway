#include "ThornmereNativeMode.h"
#include "TMNativeBuilding.h"
#include "TMNativeCitizen.h"
#include "TMNativeSound.h"
#include "TMWorkRules.h"

namespace
{
    TMWork::EKind Workplace(const ATMNativeBuilding* Site)
    {
        if (!IsValid(Site) || !(Site->Progress >= .999f)) return TMWork::EKind::None;
        if (Site->Kind == TEXT("Farm")) return TMWork::EKind::Farm;
        if (Site->Kind == TEXT("Wood")) return TMWork::EKind::Wood;
        if (Site->Kind == TEXT("Store")) return TMWork::EKind::Store;
        return TMWork::EKind::None;
    }

    bool CanStaff(const ATMNativeCitizen* Person)
    {
        return IsValid(Person) && Person->IsAliveUnit() && !Person->bHostile &&
               !Person->bManual && Person->UnitType == TEXT("Villager");
    }
}

int32 AThornmereNativeMode::WorkersAt(const ATMNativeBuilding* Site) const
{
    if (Workplace(Site) == TMWork::EKind::None) return 0;
    int32 Count = 0;
    for (const ATMNativeCitizen* Person : Citizens)
        if (CanStaff(Person) && Person->AssignedSite.Get() == Site) ++Count;
    return Count;
}

bool AThornmereNativeMode::AssignSelectedWorkers(ATMNativeBuilding* Site)
{
    const TMWork::EKind Facility = Workplace(Site);
    if (bDefeated || Facility == TMWork::EKind::None || !Buildings.Contains(Site)) return false;

    const TMWork::FContract Contract = TMWork::Contract(Facility);
    const FTransform Frame = Site->GetActorTransform();
    TMWork::FSeats Reserved;
    for (const ATMNativeCitizen* Person : Citizens)
    {
        if (CanStaff(Person) && Person->AssignedSite.Get() == Site)
            Reserved.Reserve(Frame.InverseTransformPosition(Person->JobHome).X);
    }

    int32 Eligible = 0, Accepted = 0;
    for (ATMNativeCitizen* Person : Selected)
    {
        if (!CanStaff(Person) || !Citizens.Contains(Person)) continue;
        ++Eligible;
        // Repeating an assignment never takes a second seat or interrupts work.
        if (Person->AssignedSite.Get() == Site) { ++Accepted; continue; }
        const int32 Side = Reserved.Next();
        if (!Side) continue;

        // Each post sits beyond the solid wall and in the building's reserved
        // parcel. Rotate with the barn and ground the order on the actual map.
        const double Offset = Side * Contract.Lateral;
        FVector Post = Frame.TransformPosition(FVector(Offset,Contract.Front,0.));
        Post.Z = Ground(Post.X,Post.Y);
        if (Post.ContainsNaN() || Site->ContainsPawn(Post)) continue;
        Reserved.Reserve(Offset);
        Person->AssignedSite = Site;
        Person->Job = Site->Kind;
        Person->JobHome = Post;
        Person->JobTimer = 0.f;
        Person->bEscort = false;
        Person->SetOrder(Post);
        ++Accepted;
    }

    if (!Eligible) return false;
    // Consume even a full-site command so a rejected assignment cannot be
    // interpreted as a move order that silently abandons the previous job.
    if (!Accepted)
    {
        Status = TEXT("Both work posts are occupied. Existing orders kept.");
        return true;
    }
    const TCHAR* Output = Contract.Food ? TEXT("+3 food") : Contract.Timber ? TEXT("+3 timber") : TEXT("+1 crown");
    Status = FString::Printf(TEXT("%s    %d/%d assigned    %s each per day%s"),
        *Site->Kind.ToString(), Reserved.Count(), TMWork::Capacity, Output,
        Accepted < Eligible ? TEXT("    Others kept their jobs.") : TEXT(""));
    TMPlaySound(GetWorld(), TEXT("Order"));
    return true;
}

void AThornmereNativeMode::ApplyWorkBonus()
{
    if (bDefeated) return;
    for (ATMNativeCitizen* Person : Citizens)
    {
        if (!IsValid(Person)) continue;
        ATMNativeBuilding* Site = Person->AssignedSite.Get();
        if (!CanStaff(Person) || Workplace(Site) == TMWork::EKind::None || !Buildings.Contains(Site))
            Person->AssignedSite.Reset();
    }

    // Count actual attendance, separately per building, once per day.
    // The original unstaffed economy and its storage clamp remain in the mode.
    for (const ATMNativeBuilding* Site : Buildings)
    {
        const TMWork::EKind Facility = Workplace(Site);
        if (Facility == TMWork::EKind::None) continue;
        const TMWork::FContract Contract = TMWork::Contract(Facility);
        const int32 Attending = PresentAt(Site);
        Food += Attending * Contract.Food;
        Timber += Attending * Contract.Timber;
        Gold += Attending * Contract.Crowns;
    }
}

int32 AThornmereNativeMode::PresentAt(const ATMNativeBuilding* Site) const
{
    const TMWork::EKind Facility = Workplace(Site);
    if (Facility == TMWork::EKind::None) return 0;
    const TMWork::FContract Contract = TMWork::Contract(Facility);
    TMWork::FSeats Present;
    const FTransform Frame = Site->GetActorTransform();
    for (const ATMNativeCitizen* Person : Citizens)
    {
        if (!CanStaff(Person) || Person->AssignedSite.Get() != Site) continue;
        const FVector Local = Frame.InverseTransformPosition(Person->JobHome);
        Present.Attend(Contract, Local.X, Local.Y, FVector::Dist2D(Person->GetActorLocation(), Person->JobHome));
        if (Present.Count() == TMWork::Capacity) break;
    }
    return Present.Count();
}
