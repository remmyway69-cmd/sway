#pragma once

// Shared by the native settlement and the standalone balance/placement tests.
// Distances are local centimetres measured from the building's ground pivot.
namespace TMWork
{
    enum class EKind { None, Farm, Wood, Store };

    struct FContract
    {
        int Lateral, Front;
        int Food, Timber, Crowns;
    };

    constexpr FContract Contract(EKind Kind)
    {
        switch (Kind)
        {
            case EKind::Farm:  return {164, 405, 3, 0, 0};
            case EKind::Wood:  return {136, 355, 0, 3, 0};
            case EKind::Store: return {222, 412, 0, 0, 1};
            default:           return {0, 0, 0, 0, 0};
        }
    }

    constexpr int Capacity = 2;
    constexpr double Reach = 140.;

    struct FSeats
    {
        bool Left = false, Right = false;
        int Count() const { return int(Left) + int(Right); }

        // Keep the opposite post available when a worker is reassigned or dies.
        int Next() const { return !Left ? -1 : !Right ? 1 : 0; }
        void Reserve(double X) { if (X < 0.) Left = true; else Right = true; }

        // A worker en route reserves a seat, but does not earn output yet.
        // Duplicate and stale saved posts cannot multiply the daily reward.
        void Attend(const FContract& Job, double HomeX, double HomeY, double Distance)
        {
            const double Offset = (HomeX < 0. ? -HomeX : HomeX) - Job.Lateral;
            if (Job.Lateral > 0 && Distance >= 0. && Distance <= Reach &&
                Offset >= -1. && Offset <= 1. && HomeY >= Job.Front-1. && HomeY <= Job.Front+1.)
                Reserve(HomeX);
        }
    };
}
