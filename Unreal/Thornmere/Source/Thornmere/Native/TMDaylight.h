#pragma once

// Time of day is a fraction of one simulation day. Smooth ramps meet at
// midnight so a save/load, a pause or a rollover never needs a special case.
namespace TMDaylight
{
    inline float Ramp(float From, float To, float Time)
    {
        if (Time <= From) return 0.f;
        if (Time >= To) return 1.f;
        const float T = (Time - From) / (To - From);
        return T * T * (3.f - 2.f * T);
    }

    struct FPalette
    {
        float Day, Sun, Moon, Sky, Lamps, Gold;
    };

    inline FPalette At(float Time, float Rain)
    {
        const float Day = Ramp(.194f, .314f, Time) * (1.f - Ramp(.685f, .815f, Time));
        const float Warm = 4.f * Day * (1.f-Day) * (1.f-.58f*Rain);
        const float Sun = Ramp(.230f, .335f, Time) * (1.f - Ramp(.665f, .770f, Time));
        const float Lamp = 1.f - Ramp(.06f, .84f, Day);
        return {Day, (6.f - 2.6f*Rain)*Sun, .42f*(1.f-Day),
                .52f + .57f*Day, Lamp, Warm};
    }

    inline int LampBudget(int Profile)
    {
        return Profile <= 1 ? 3 : (Profile == 2 ? 6 : 10);
    }
}
