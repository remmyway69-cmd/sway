#include "../Source/Thornmere/Native/TMDaylight.h"
#include <cmath>
#include <cassert>
#include <cstdio>
int main()
{
    for (int Weather = 0; Weather <= 10; ++Weather)
    {
        auto Prev = TMDaylight::At(1.f, Weather*.1f);
        for (int S = 0; S <= 86400; ++S)
        {
            const auto Light = TMDaylight::At(S / 86400.f, Weather*.1f);
            assert(Light.Sun >= 0.f && Light.Sun <= 6.f);
            assert(Light.Moon >= 0.f && Light.Moon <= .42f);
            assert(Light.Sky >= .52f && Light.Sky <= 1.1f);
            assert(Light.Gold >= 0.f && Light.Gold <= 1.f);
            assert(Light.Lamps >= 0.f && Light.Lamps <= 1.f);
            assert(std::abs(Prev.Sun-Light.Sun) < .0011f);
            assert(std::abs(Prev.Lamps-Light.Lamps) < .0004f);
            assert(std::abs(Prev.Gold-Light.Gold) < .0007f);
            Prev=Light;
        }
    }
    assert(TMDaylight::At(0.f,0.f).Lamps==1.f);
    assert(TMDaylight::At(.5f,0.f).Lamps==0.f);
    assert(TMDaylight::At(.5f,1.f).Sun<TMDaylight::At(.5f,0.f).Sun);
    assert(TMDaylight::LampBudget(1)==3 && TMDaylight::LampBudget(2)==6 && TMDaylight::LampBudget(3)==10);
    std::puts("PASS: 950,411 time/weather samples, midnight continuity and local light budgets.");
}
