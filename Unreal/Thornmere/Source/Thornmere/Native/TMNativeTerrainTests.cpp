#include "TMNativeTerrain.h"

#if WITH_DEV_AUTOMATION_TESTS
#include "Misc/AutomationTest.h"

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FTMNativeTerrainFieldTest,
    "Thornmere.Native.Terrain.SeededHeightAndRiver",
    EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)

bool FTMNativeTerrainFieldTest::RunTest(const FString& Parameters)
{
    constexpr int32 SeedA = 96143;
    constexpr int32 SeedB = -301274;
    TestEqual(TEXT("Settlement origin flat"), ATMNativeTerrain::HeightAt(0.0f, 0.0f, SeedA), 0.0f);
    TestEqual(TEXT("Settlement 40m wide"), ATMNativeTerrain::HeightAt(2000.0f, 0.0f, SeedB), 0.0f);
    TestFalse(TEXT("Start is on dry ground"), ATMNativeTerrain::IsWater(0.0f, 0.0f, SeedA));
    float Peak = -10000.0f, Deep = 10000.0f;
    int32 DifferentCount = 0, WetCount = 0;
    for (int32 J = -24000; J <= 24000; J += 600)
    {
        for (int32 I = -24000; I <= 24000; I += 600)
        {
            const float A = ATMNativeTerrain::HeightAt(I, J, SeedA);
            const float B = ATMNativeTerrain::HeightAt(I, J, SeedB);
            if (!TestTrue(TEXT("Bounded finite terrain"), FMath::IsFinite(A) && A > -200.0f && A < 11000.0f))
            {
                return false;
            }
            if (FMath::Abs(A - B) > 1.0f) { ++DifferentCount; }
            if (ATMNativeTerrain::IsWater(I, J, SeedA))
            {
                if (!TestTrue(TEXT("Water mask lower than the waterline"), A < ATMNativeTerrain::WaterLevel()))
                {
                    return false;
                }
                ++WetCount;
            }
            Peak = FMath::Max(Peak, A);
            Deep = FMath::Min(Deep, A);
        }
    }
    // Between mesh vertices the physical triangle is not the analytic noise
    // field. All submerged faces inside the river must match the water mask.
    for (int32 J = -24000; J < 24000; J += 617)
    {
        for (int32 I = 5500; I < 12300; I += 97)
        {
            const float PX = I + 13.25f, PY = J + 33.5f;
            const float Surface = ATMNativeTerrain::SurfaceAt(PX, PY, SeedA);
            if (!TestEqual(TEXT("Water mask follows physical surface"),
                ATMNativeTerrain::IsWater(PX, PY, SeedA), Surface < ATMNativeTerrain::WaterLevel()))
            {
                return false;
            }
        }
    }
    TestFalse(TEXT("Out-of-world coordinates are not water"), ATMNativeTerrain::IsWater(8900.0f, 100000.0f, SeedA));
    TestTrue(TEXT("Seed changes much of the landscape"), DifferentCount > 3000);
    TestTrue(TEXT("Distinct far highlands"), Peak > 1500.0f);
    TestTrue(TEXT("Seeded river contains an actual bed"), WetCount > 30 && Deep < ATMNativeTerrain::WaterLevel() - 25.0f);
    TestEqual(TEXT("Repeated sample is deterministic"),
        ATMNativeTerrain::HeightAt(18500.0f, -22400.0f, SeedA),
        ATMNativeTerrain::HeightAt(18500.0f, -22400.0f, SeedA));
    TestEqual(TEXT("Bounds clamped safely"),
        ATMNativeTerrain::HeightAt(99999.0f, -99999.0f, SeedB),
        ATMNativeTerrain::HeightAt(24000.0f, -24000.0f, SeedB));
    return true;
}
#endif
