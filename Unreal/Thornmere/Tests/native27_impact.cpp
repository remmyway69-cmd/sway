#include "../Source/Thornmere/Native/TMImpactResponse.h"
#include <initializer_list>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <limits>

int main()
{
    using TMImpact::FResponse;
    FResponse Light, Heavy, Armoured, Side, Rear, Projectile;
    Light.Kick(1,0,8,false,false,1);
    Heavy.Kick(1,0,32,false,false,1);
    Armoured.Kick(1,0,32,false,true,1);
    Side.Kick(0,1,18,false,false,1);
    Rear.Kick(-1,0,18,false,false,1);
    Projectile.Kick(1,0,32,true,false,1);
    for (FResponse* R : {&Light,&Heavy,&Armoured,&Side,&Rear,&Projectile}) R->Step(.06f);
    assert(Heavy.Back.Angle>Light.Back.Angle && Heavy.Back.Angle>Armoured.Back.Angle);
    assert(Heavy.Back.Angle>Projectile.Back.Angle && Side.Side.Angle<0 && Rear.Back.Angle<0);
    const float Hold = Heavy.Back.Angle;
    Heavy.Step(0.f);
    assert(Heavy.Back.Angle==Hold);
    Heavy.Kick(0,-1,22,false,true,-1);
    assert(Heavy.Back.Angle==Hold);
    Heavy.Step(1.f);
    assert(!Heavy.Active && Heavy.Back.Angle==0 && Heavy.Flinch==0);
    Heavy.Kick(1,0,std::numeric_limits<float>::quiet_NaN(),false,false,1);
    assert(!Heavy.Active);
    for (int Hz : {30,60,90,120,144,240})
    {
        FResponse R;
        R.Kick(1,0,18,false,false,1);
        for(int N = 0; N < Hz; ++N)
        {
            R.Step(1.f/Hz);
            FResponse Exact;
            Exact.Kick(1,0,18,false,false,1);
            Exact.Step(float(N+1)/Hz);
            assert(std::abs(Exact.Back.Angle-R.Back.Angle)<.0001f);
        }
        for(int N=0; N<10000; ++N)
        {
            R.Kick(.6f,.8f,40,N%2,N%3,1.f);
            R.Step(1.f/Hz);
            assert(std::abs(R.Back.Angle)<=24 && std::abs(R.Side.Angle)<=24);
            assert(std::abs(R.Yaw.Angle)<=24 && R.Flinch>=0 && R.Flinch<=1);
        }
    }
    std::puts("PASS: impact directions, bow vs melee, armour, pause, recovery and 60,000 repeated impulses.");
}
