// C++17. No engine, no save slots. Exercise the production phase selector.
#include "../Source/Thornmere/Native/TMFirstWatch.h"
#include <cassert>
#include <cmath>

int main()
{
    using TMFirstWatch::Phase;
    using P = TMFirstWatch::EPhase;
    assert(Phase(false,0,false,1,.40f,0) == P::Prepare);
    assert(std::abs(TMFirstWatch::SecondsToRaid(1,.40f)-468.f) < .01f);
    assert(Phase(false,0,false,3,.749f,0) == P::Prepare);
    assert(Phase(false,0,false,3,.75f,0) == P::Warning);
    assert(TMFirstWatch::SecondsToRaid(3,.75f) == 45.f);
    assert(Phase(false,0,true,4,0,0) == P::Battle);
    assert(Phase(false,0,true,5,.2f,0) == P::Battle);
    assert(Phase(false,1,false,4,.2f,20) == P::Held);
    assert(Phase(false,1,false,4,.2f,0) == P::Hidden);
    assert(Phase(false,1,true,7,0,20) == P::Hidden);
    assert(Phase(true,0,true,4,.1f,0) == P::Hidden);
    assert(Phase(true,1,false,4,.1f,20) == P::Hidden);
    assert(Phase(false,2,false,7,0,20) == P::Hidden);
    assert(TMCharter::NextRaidDay(4)==7);

    // A hall can survive a raid before a tower is built, independently
    // of the later Watchfire grant. Low population does not undo stage 2.
    TMCharter::Status S{1,3,0,0,1,4,25,1};
    assert(!TMCharter::Ready(2,S));
    S.Towers=1;
    assert(TMCharter::Ready(2,S));
    const auto Award = TMCharter::Grant(2);
    assert(Award.Crowns==15 && Award.Timber==10 && Award.Stone==0);
    assert(!TMCharter::Ready(3,S));
    S.People=10;
    assert(!TMCharter::Ready(3,S));
    S.Defences=2;
    assert(TMCharter::Ready(3,S));
    S.Halls=0;
    assert(!TMCharter::Ready(3,S));
    assert(!TMCharter::Ready(TMCharter::FinalStage,S));
}
