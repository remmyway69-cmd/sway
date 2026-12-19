#include "ThornmereNativeMode.h"
#include "TMNativeBuilding.h"
#include "TMNativeSettings.h"
#include "TMDaylight.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Materials/MaterialInstanceDynamic.h"

namespace TMLanterns
{
    // Door jamb / exterior beam in local UE centimetres (+Y faces the lane).
    static FVector Bracket(FName Kind)
    {
        if (Kind == TEXT("Hall")) return FVector(200.,473.,223.);
        if (Kind == TEXT("Farm")) return FVector(142.,271.,185.);
        if (Kind == TEXT("Wood")) return FVector(113.,215.,182.);
        if (Kind == TEXT("Store")) return FVector(144.,276.,211.);
        if (Kind == TEXT("Tower")) return FVector(142.,155.,263.);
        return FVector(94.,236.,185.);
    }

    static UPointLightComponent* Attach(ATMNativeBuilding& Site, UStaticMesh* Mesh,
                                         UMaterialInstanceDynamic* Dye)
    {
        UStaticMeshComponent* Fixture = NewObject<UStaticMeshComponent>(&Site);
        Fixture->SetupAttachment(Site.GetRootComponent());
        Fixture->SetStaticMesh(Mesh);
        Fixture->SetMaterial(0, Dye);
        Fixture->SetMobility(EComponentMobility::Movable);
        Fixture->SetRelativeLocation(Bracket(Site.Kind));
        Fixture->SetCastShadow(false);
        Fixture->SetGenerateOverlapEvents(false);
        Fixture->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Fixture->SetCanEverAffectNavigation(false);
        Site.AddInstanceComponent(Fixture);
        Fixture->RegisterComponent();

        UPointLightComponent* Glow = NewObject<UPointLightComponent>(&Site);
        Glow->SetupAttachment(Fixture);
        Glow->SetMobility(EComponentMobility::Movable);
        Glow->SetRelativeLocation(FVector(0.,58.,-6.));
        Glow->SetLightColor(FLinearColor(1.f,.44f,.14f));
        Glow->SetCastShadows(false);
        Glow->SetAttenuationRadius(515.f);
        Glow->SetIntensity(0.f);
        Glow->SetVisibility(false);
        Site.AddInstanceComponent(Glow);
        Glow->RegisterComponent();
        return Glow;
    }
}

void AThornmereNativeMode::UpdateLanterns(float Strength)
{
    if (!LanternMesh || !LanternDye) return;
    if (LastLampLevel != Strength)
    {
        LanternDye->SetScalarParameterValue(TEXT("Firelight"), 4.75f * Strength);
        LastLampLevel = Strength;
    }
    // All lamps share one glowing material. Only nearby ones cast local light.
    // Owned by the building, these disappear on destruction or campaign reload.
    const APlayerController* PC = GetWorld()->GetFirstPlayerController();
    const APawn* Pivot = PC ? PC->GetPawn() : nullptr;
    const FVector Focus = Pivot ? Pivot->GetActorLocation() : FVector::ZeroVector;
    struct FNearbyLamp { UPointLightComponent* Glow; double DistanceSq; };
    TArray<FNearbyLamp, TInlineAllocator<32>> Nearby;
    for (ATMNativeBuilding* Site : Buildings)
    {
        if (!IsValid(Site) || Site->Progress < 1.f || Site->Kind == TEXT("Well")) continue;
        UPointLightComponent* Glow = Site->FindComponentByClass<UPointLightComponent>();
        if (!Glow) Glow = TMLanterns::Attach(*Site, LanternMesh.Get(), LanternDye.Get());
        const double DistanceSq = FVector::DistSquared2D(Focus, Glow->GetComponentLocation());
        if (Strength > .001f && DistanceSq < 6000.*6000.)
            Nearby.Add(FNearbyLamp{Glow, DistanceSq});
        else if (Glow->IsVisible()) Glow->SetVisibility(false);
    }
    Nearby.Sort([](const FNearbyLamp& Left, const FNearbyLamp& Right)
    {
        return Left.DistanceSq < Right.DistanceSq;
    });
    const int32 Budget = TMDaylight::LampBudget(TMGetGraphicsPreset());
    for (int32 I = 0; I < Nearby.Num(); ++I)
    {
        UPointLightComponent* Glow = Nearby[I].Glow;
        const bool bLit = I < Budget;
        if (bLit)
        {
            const float Fade = 1.f - TMDaylight::Ramp(4050.f,6000.f,static_cast<float>(FMath::Sqrt(Nearby[I].DistanceSq)));
            Glow->SetIntensity(9.f * Strength * Fade);
        }
        if (Glow->IsVisible() != bLit) Glow->SetVisibility(bLit);
    }
}
