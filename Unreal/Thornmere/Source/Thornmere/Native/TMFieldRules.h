#pragma once

#include "CoreMinimal.h"

// Calendar, water balance and marginal farm output. No actor state or RNG draws.
namespace TMFields
{
    constexpr int32 WellLimit = 8;
    constexpr int32 ReachCm = 2000;
    constexpr int32 MinWater = 35;
    constexpr int32 StrongWater = 65;

    enum class ESky : uint8 { Clear, Rain, Mist, Dry, Frost };

    struct FGround
    {
        int32 Soil, Water;
        int32 Supply() const { return Water < MinWater ? 0 : Water < StrongWater ? 1 : 2; }
    };

    inline int32 Phase(int32 DayNumber) { return ((DayNumber - 1) / 5) % 4; }
    inline const TCHAR* Season(int32 DayNumber)
    {
        const TCHAR* Names[] = {TEXT("Spring"), TEXT("Summer"), TEXT("Autumn"), TEXT("Winter")};
        return Names[Phase(DayNumber)];
    }

    inline ESky Sky(int32 Seed, int32 DayNumber)
    {
        const int32 Part = Phase(DayNumber);
        if ((DayNumber - 1) % 5 == 0)
        {
            constexpr ESky Opening[] = {ESky::Clear, ESky::Dry, ESky::Rain, ESky::Frost};
            return Opening[Part];
        }
        uint32 N = static_cast<uint32>(Seed) ^ (static_cast<uint32>(DayNumber) * 0x9e3779b9u);
        N = (N ^ (N >> 16)) * 0x7feb352du;
        N = (N ^ (N >> 15)) * 0x846ca68bu;
        const uint32 Roll = (N ^ (N >> 16)) % 100u;
        switch (Part)
        {
            case 0: return Roll < 35 ? ESky::Rain : Roll < 50 ? ESky::Mist : ESky::Clear;
            case 1: return Roll < 45 ? ESky::Dry : Roll < 60 ? ESky::Rain : ESky::Clear;
            case 2: return Roll < 40 ? ESky::Rain : Roll < 65 ? ESky::Mist : ESky::Clear;
            default: return Roll < 55 ? ESky::Frost : Roll < 75 ? ESky::Mist : ESky::Clear;
        }
    }

    inline const TCHAR* Name(ESky Type)
    {
        switch (Type)
        {
            case ESky::Rain: return TEXT("Rain");
            case ESky::Mist: return TEXT("Mist");
            case ESky::Dry: return TEXT("Dry");
            case ESky::Frost: return TEXT("Frost");
            default: return TEXT("Clear");
        }
    }

    inline int32 Wetting(ESky Type)
    {
        switch (Type)
        {
            case ESky::Rain: return 16;
            case ESky::Dry: return -18;
            case ESky::Mist: return 6;
            case ESky::Frost: return -8;
            default: return 0;
        }
    }

    struct FHarvest
    {
        int32 Base, SoilDelta, Moisture, WaterDelta, Irrigation, Food;
    };

    inline FHarvest Harvest(FGround Plot, int32 Supply, int32 Seed, int32 DayNumber)
    {
        constexpr int32 Base[] = {7, 7, 8, 3};
        const int32 Part = Phase(DayNumber);
        const int32 Soil = Plot.Soil < 35 ? -1 : Plot.Soil >= 65 ? 1 : 0;
        const int32 Previous = DayNumber > 1 ? Wetting(Sky(Seed, DayNumber - 1)) / 2 : 0;
        const int32 Wet = FMath::Clamp(Plot.Water + Wetting(Sky(Seed, DayNumber)) + Previous, 0, 100);
        const int32 Water = Wet < 30 ? -2 : Wet < 50 ? -1 : Wet < 65 ? 0 : Wet <= 85 ? 1 : -1;
        // Show the marginal benefit after any winter floor, never irrigate saturated ground.
        const int32 Natural = Base[Part] + Soil + Water;
        const int32 Floor = Part == 3 ? 2 : 4;
        const int32 Result = FMath::Max(Floor, Natural + (Wet < 65 ? FMath::Min(Supply, 1 - Water) : 0));
        return {Base[Part], Soil, Wet, Water, Result - FMath::Max(Floor, Natural), Result};
    }
}
