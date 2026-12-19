// g++ -std=c++17 -Wall -Wextra -Werror Tests/native27_work.cpp -o /tmp/work && /tmp/work
#include "../Source/Thornmere/Native/TMWorkRules.h"
#include <cassert>
#include <cmath>
#include <iostream>
#include <limits>

int main()
{
    using namespace TMWork;
    static_assert(Capacity == 2 && Reach == 140.);
    static_assert(Contract(EKind::Farm).Food == 3 && Contract(EKind::Wood).Timber == 3);
    static_assert(Contract(EKind::Store).Crowns == 1);
    for (EKind Kind : {EKind::Farm, EKind::Wood, EKind::Store})
    {
        const FContract Job = Contract(Kind);
        const int Depth = Kind == EKind::Farm ? 282 : Kind == EKind::Wood ? 227 : 290;
        const int Radius = Kind == EKind::Wood ? 550 : 650;
        assert(Job.Front > Depth + 38 + 70);
        assert(Job.Lateral > 70 + 32);
        assert(std::hypot(Job.Lateral,Job.Front) + 70 + 32 < Radius);
        for (int Departure : {-1,1})
        {
            FSeats Booked;
            assert(Booked.Next() == -1);
            Booked.Reserve(-Departure*Job.Lateral);
            assert(Booked.Next() == Departure);
            Booked.Reserve(Departure*Job.Lateral);
            assert(Booked.Next() == 0 && Booked.Count() == Capacity);
        }

        for (int Dist=-1; Dist<=1200; ++Dist)
        {
            FSeats Here;
            assert(Here.Count() == 0);
            for (int Side : {-1, 1})
            {
                Here.Attend(Job,Side*Job.Lateral,Job.Front,Dist);
                Here.Attend(Job,Side*Job.Lateral,Job.Front,Dist);
                assert(Here.Count() == ((Dist >= 0 && Dist <= 140) ? (Side<0 ? 1 : 2) : 0));
            }
            const int Present = Dist >= 0 && Dist<=140 ? 2 : 0;
            assert(Here.Count()*Job.Food == (Kind==EKind::Farm ? Present*3 : 0));
            assert(Here.Count()*Job.Timber == (Kind==EKind::Wood ? Present*3 : 0));
            assert(Here.Count()*Job.Crowns == (Kind==EKind::Store ? Present : 0));
        }
        FSeats Invalid;
        Invalid.Attend(Job,0,Job.Front,0);
        Invalid.Attend(Job,Job.Lateral,Job.Front-100,0);
        Invalid.Attend(Contract(EKind::None),0,0,0);
        Invalid.Attend(Job,Job.Lateral,Job.Front,std::numeric_limits<double>::quiet_NaN());
        assert(Invalid.Count() == 0);
    }
    std::cout << "PASS: work posts, clearance, seat reuse, 3606 daily attendance scenarios and stale orders.\n";
}
