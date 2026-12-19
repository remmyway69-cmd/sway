#pragma once

// Campaign rules are engine-independent so the same transitions can be tested
// without baking any test-specific path into the playable world.
namespace TMCharter
{
    constexpr int FirstRaid = 4;
    constexpr int RaidInterval = 3;
    constexpr int VictoryWaves = 2;
    constexpr int FinalStage = 4;

    inline bool RaidDue(int DayNumber)
    {
        return DayNumber >= FirstRaid && (DayNumber - FirstRaid) % RaidInterval == 0;
    }
    inline int NextRaidDay(int DayNumber)
    {
        if (DayNumber < FirstRaid) return FirstRaid;
        return DayNumber + RaidInterval - (DayNumber - FirstRaid) % RaidInterval;
    }
    struct Status
    {
        int Farms, Cottages, Guards, Towers, Defences, People, Food, Halls;
    };
    inline bool Ready(int Stage, const Status& State)
    {
        if (State.Halls < 1) return false;
        switch (Stage)
        {
        case 0: return State.Farms >= 1;
        case 1: return State.Cottages >= 3 && State.Guards >= 2;
        case 2: return State.Towers >= 1 && State.Defences >= 1;
        case 3: return State.Defences >= VictoryWaves && State.People >= 10 && State.Food >= 12;
        default: return false;
        }
    }
    struct Reward { int Crowns, Timber, Stone; };
    inline Reward Grant(int Stage)
    {
        switch (Stage)
        {
        case 0: return {8, 6, 0};
        case 1: return {10, 0, 6};
        case 2: return {15, 10, 0};
        case 3: return {30, 0, 0};
        default: return {0, 0, 0};
        }
    }

    // Each transaction succeeds in full or leaves both balances untouched.
    inline bool Exchange(int& Payment, int Cost, int& Stock, int Gain, int Capacity)
    {
        if (Cost <= 0 || Gain <= 0 || Payment < Cost || Stock > Capacity - Gain) return false;
        Payment -= Cost;
        Stock += Gain;
        return true;
    }
}
