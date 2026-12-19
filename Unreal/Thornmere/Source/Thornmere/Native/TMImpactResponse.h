#pragma once
#include <cmath>

// Actor-space spring response, independent of frame rate and the render rig.
// One closed-form damped trajectory per degree of freedom, sampled from the
// last impulse. Repeated strikes carry the current pose and momentum forward.
namespace TMImpact
{
    inline float Limit(float Value, float MaxAbs)
    {
        return Value < -MaxAbs ? -MaxAbs : (Value > MaxAbs ? MaxAbs : Value);
    }

    struct FSpring
    {
        float Start = 0.f, Speed = 0.f;
        float Angle = 0.f, Rate = 0.f;
        void Kick(float Impulse)
        {
            Start = Angle;
            Speed = Rate = Limit(Rate + Impulse, 620.f);
        }
        void Evaluate(float Wave, float Cosine, float Sine, float Decay)
        {
            // Solution of x'' + 2*d*x' + (w*w+d*d)*x = 0.
            constexpr float D = 10.f;
            const float B = (Speed + D * Start) / Wave;
            Angle = Limit((Start*Cosine + B*Sine)*Decay, 24.f);
            Rate = Limit((B*Cosine - Start*Sine)*Wave*Decay - D*Angle, 620.f);
        }
    };

    struct FResponse
    {
        FSpring Back, Side, Yaw;
        float Age = 0.f, Flinch = 0.f, Wave = 0.f, Peak = 0.f, Initial = 0.f;
        bool Active = false;
        void Kick(float FromFront, float FromRight, float Damage, bool Ranged, bool Braced, float Swing)
        {
            if (!(Damage > 0.f) || !std::isfinite(Damage) ||
                !std::isfinite(FromFront) || !std::isfinite(FromRight)) return;
            const float Gain = (.36f + Limit(Damage,40.f)*.024f) * (Braced ? .78f : 1.f);
            const float Force = Gain*(Ranged ? 395.f : 495.f);
            Wave = Ranged ? 25.f : 18.f;
            Back.Kick(Force * FromFront);
            Side.Kick(-Force * FromRight);
            Yaw.Kick(Force * (.58f*FromRight + (Ranged ? .14f : .55f)*FromFront*Swing));
            Initial = Flinch;
            Peak = Limit(Gain + .18f*Initial, 1.f);
            Age = 0.f;
            Active = true;
        }
        void Step(float Delta)
        {
            if (!Active || !(Delta > 0.f)) return;
            Age += Delta;
            if (Age >= .58f) { *this = FResponse{}; return; }
            const float C = std::cos(Wave*Age), S = std::sin(Wave*Age), Falloff = std::exp(-10.f*Age);
            Back.Evaluate(Wave,C,S,Falloff);
            Side.Evaluate(Wave,C,S,Falloff);
            Yaw.Evaluate(Wave,C,S,Falloff);
            // Keyed chin tuck. Short compression, hold, then release.
            if (Age < .065f) Flinch = Initial + (Peak-Initial)*Age/.065f;
            else if (Age < .11f) Flinch = Peak;
            else if (Age < .37f)
            {
                const float T = (Age-.11f)/.26f;
                Flinch = Peak * (1.f - T*T*(3.f-2.f*T));
            }
            else Flinch = 0.f;
        }
    };
}
