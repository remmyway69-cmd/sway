// g++ -std=c++17 -Wall -Wextra -Werror Tests/native26_charter.cpp -o /tmp/charter && /tmp/charter
// Exercise the same campaign rules compiled into the native game.
#include "../Source/Thornmere/Native/TMCharterRules.h"
#include <cassert>
#include <iostream>

namespace
{
    using namespace TMCharter;

    void TestCampaign()
    {
        Status village{0, 2, 0, 0, 0, 8, 28, 1};
        int chapter = 0;
        int crowns = 24, timber = 40, stone = 12;
        auto advance = [&]()
        {
            if (!Ready(chapter, village)) return false;
            const Reward gift = Grant(chapter++);
            crowns += gift.Crowns;
            timber += gift.Timber;
            stone += gift.Stone;
            return true;
        };
        assert(!advance());
        village.Farms = 1;
        timber -= 12;
        assert(advance() && chapter == 1 && crowns == 32 && timber == 34);
        assert(!advance()); // No double collection.
        village.Cottages = 3;
        timber -= 8;
        assert(!advance());
        for (int i = 0; i < 2; ++i)
        {
            assert(crowns >= 8 && village.Food >= 5);
            ++village.Guards;
            crowns -= 8;
            village.Food -= 5;
        }
        village.Cottages = 2;
        assert(!advance());
        village.Cottages = 3;
        assert(advance() && chapter == 2 && stone == 18 && crowns == 26);
        assert(timber >= 14 && stone >= 8);
        timber -= 14; stone -= 8;
        village.Towers = 1;
        assert(!advance());
        village.Defences = 1;
        village.Towers = 0;
        assert(!advance());
        village.Towers = 1;
        assert(advance() && chapter == 3 && timber == 22 && crowns == 41);
        village.People = 10;
        assert(!advance());
        village.Defences = VictoryWaves;
        village.People = 9;
        assert(!advance());
        village.People = 10;
        village.Food = 11;
        assert(!advance());
        village.Food = 12;
        village.Halls = 0;
        for (int i = 0; i < FinalStage; ++i) assert(!Ready(i, village));
        village.Halls = 1;
        assert(advance() && chapter == FinalStage && crowns == 71);
        village.Defences += 100;
        assert(!advance() && !Ready(-1, village));
        for (int i : {-1, FinalStage, FinalStage + 1})
        {
            const Reward invalid = Grant(i);
            assert(!invalid.Crowns && !invalid.Timber && !invalid.Stone);
        }
    }

    void TestWaves()
    {
        assert(FirstRaid == 4 && RaidInterval == 3 && VictoryWaves == 2);
        assert(!RaidDue(0) && !RaidDue(3) && RaidDue(4) && RaidDue(7));
        assert(NextRaidDay(1) == 4 && NextRaidDay(4) == 7 && NextRaidDay(7) == 10);
        int waves = 0, expected = 4;
        for (int day = 1; day <= 10000; ++day)
        {
            assert(RaidDue(day) == (day == expected));
            if (RaidDue(day))
            {
                ++waves;
                expected += 3;
            }
            assert(NextRaidDay(day) == expected);
            assert(NextRaidDay(day) > day);
        }
        assert(waves == 3333);
    }

    void TestTrading()
    {
        // Cover exact cost, exact capacity, insufficient funds, full storage,
        // invalid deals, and starting above capacity after losing a storehouse.
        for (int funds = 0; funds <= 32; ++funds)
        for (int stock = 0; stock <= 90; ++stock)
        for (int cost : {-1, 0, 1, 3, 4, 5, 6, 8, 10, 12, 20, 24, 32})
        for (int gain : {-1, 0, 1, 2, 3, 4, 6, 8, 10, 12, 20, 80, 81})
        {
            int balance = funds, inventory = stock;
            const bool accepted = Exchange(balance, cost, inventory, gain, 80);
            const bool expected = cost > 0 && gain > 0 && funds >= cost && stock + gain <= 80;
            assert(accepted == expected);
            assert(balance == (expected ? funds - cost : funds));
            assert(inventory == (expected ? stock + gain : stock));
        }

        // A complete round trip even with the extra two timber per purchase
        // must cost money. The trading post cannot mint crowns indefinitely.
        int crowns = 100, timber = 0, food = 0, stone = 74;
        for (int i = 0; i < 5; ++i) assert(Exchange(crowns, 6, timber, 12, 80));
        for (int i = 0; i < 6; ++i) assert(Exchange(timber, 10, crowns, 3, 100000000));
        assert(timber == 0 && crowns == 88);
        assert(Exchange(crowns, 4, food, 10, 80));
        assert(Exchange(food, 10, crowns, 3, 100000000));
        assert(food == 0 && crowns == 87);
        assert(Exchange(crowns, 5, stone, 6, 80));
        assert(stone == 80 && crowns == 82);
        assert(!Exchange(crowns, 5, stone, 6, 80));
        assert(stone == 80 && crowns == 82);
    }
}

int main()
{
    TestCampaign();
    TestWaves();
    TestTrading();
    std::cout << "PASS: four charter stages, reward gates, 10,000 days of raids, 507,507 trade cases.\n";
}
