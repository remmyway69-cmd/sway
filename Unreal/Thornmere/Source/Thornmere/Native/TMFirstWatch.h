#pragma once

#include "TMCharterRules.h"

// Presentation only. The charter and ResolveWave own all progression and rewards.
namespace TMFirstWatch
{
    constexpr float DaySeconds = 180.f;
    constexpr float WarningAt = .75f;
    enum class EPhase { Hidden, Prepare, Warning, Battle, Held };

    struct FReport
    {
        int Fallen = 0;
        int LostBuildings = 0;
        int Bounty = 0;
        int LordKills = 0;
        int TowerKills = 0;
        int SoldierKills = 0;
        float ApprovalGained = 0.f;
        float SecondsLeft = 0.f;
        bool bSinceLoad = false;
    };

    inline EPhase Phase(bool Inactive, int Defences, bool Active, int Day, float Clock, float Recap)
    {
        if (Inactive) return EPhase::Hidden;
        if (Defences == 1 && !Active && Recap > 0.f) return EPhase::Held;
        if (Defences != 0) return EPhase::Hidden;
        if (Active) return EPhase::Battle;
        return Day + 1 == TMCharter::NextRaidDay(Day) && Clock >= WarningAt
            ? EPhase::Warning : EPhase::Prepare;
    }

    inline float SecondsToRaid(int Day, float Clock)
    {
        return (TMCharter::NextRaidDay(Day) - Day - Clock) * DaySeconds;
    }
}
