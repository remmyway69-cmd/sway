#include "TMNativeCitizen.h"
#include "TMNativeMotion.h"
#include "ThornmereNativeMode.h"
#include "TMNativeSettings.h"
#include "Components/SkeletalMeshComponent.h"
#include "PhysicsEngine/PhysicalAnimationComponent.h"
#include "PhysicsEngine/PhysicsAsset.h"
#include "Engine/World.h"

bool ATMNativeCitizen::HasImpactDrive() const
{
    return IsValid(Drive.Get());
}

void ATMNativeCitizen::BeginPhysicalHit(const FVector& Away, float Strength)
{
    // The capsule retains gameplay collision. Only a short upper-body window
    // allocates active Chaos motors, so distant units can use just the pose.
    USkeletalMeshComponent* BodyMesh = GetMesh();
    if (!BodyMesh || bFallbackBody || !GetWorld()) return;
    if (!Drive)
    {
        const UPhysicsAsset* BodyRig = BodyMesh->GetPhysicsAsset();
        if (!BodyRig || BodyRig->FindBodyIndex(TEXT("pelvis")) == INDEX_NONE) return;
        const FName Chest = BodyRig->FindBodyIndex(TEXT("spine_02")) != INDEX_NONE ?
            FName(TEXT("spine_02")) : FName(TEXT("spine_01"));
        if (BodyRig->FindBodyIndex(Chest) == INDEX_NONE) return;
        const AThornmereNativeMode* Game = GetWorld()->GetAuthGameMode<AThornmereNativeMode>();
        if (!Game || Game->Speed <= 0.f) return;
        const APlayerController* PC = GetWorld()->GetFirstPlayerController();
        const APawn* View = PC ? PC->GetPawn() : nullptr;
        if (!bManual && !Game->bSparring)
        {
            if (View && FVector::DistSquared2D(View->GetActorLocation(),GetActorLocation()) > 2500.*2500.) return;
            int32 Slots = TMGetGraphicsPreset()*2;
            for (ATMNativeCitizen* Other : Game->GetCitizens())
                if (IsValid(Other) && Other->HasImpactDrive() && --Slots <= 0) return;
        }

        BodyMesh->SetCollisionResponseToAllChannels(ECR_Ignore);
        BodyMesh->SetCollisionEnabled(ECollisionEnabled::PhysicsOnly);
        if (!BodyMesh->IsPhysicsStateCreated() || !BodyMesh->GetBodyInstance(Chest,false,INDEX_NONE))
        {
            BodyMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            return;
        }
        DrivenBone = Chest;
        Drive = NewObject<UPhysicalAnimationComponent>(this);
        Drive->RegisterComponent();
        Drive->SetSkeletalMeshComponent(BodyMesh);
        FPhysicalAnimationData Motors{};
        Motors.bIsLocalSimulation = true;
        Motors.OrientationStrength = 1050.f;
        Motors.AngularVelocityStrength = 100.f;
        Motors.MaxAngularForce = 0.f;
        Drive->ApplyPhysicalAnimationSettingsBelow(DrivenBone, Motors, true);
        BodyMesh->SetEnableGravity(false);
        BodyMesh->SetAllBodiesBelowSimulatePhysics(DrivenBone, true, true);
        if (!BodyMesh->IsSimulatingPhysics(DrivenBone))
        {
            EndPhysicalHit();
            return;
        }
        BodyMesh->SetAllBodiesBelowPhysicsBlendWeight(DrivenBone, .12f, false, true);
    }
    BodyMesh->WakeRigidBody(DrivenBone);
    BodyMesh->AddImpulse(Away * Strength, DrivenBone, true);
}

void ATMNativeCitizen::EndPhysicalHit()
{
    if (!Drive) return;
    USkeletalMeshComponent* BodyMesh = GetMesh();
    BodyMesh->SetAllBodiesBelowPhysicsBlendWeight(DrivenBone, 0.f, false, true);
    BodyMesh->SetAllBodiesBelowSimulatePhysics(DrivenBone, false, true);
    Drive->SetSkeletalMeshComponent(nullptr);
    Drive->DestroyComponent();
    Drive = nullptr;
    DrivenBone = NAME_None;
    BodyMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    BodyMesh->SetEnableGravity(true);
}

void ATMNativeCitizen::UpdateImpact(float Seconds)
{
    // A tactical pause stops game time but does not suspend the physics scene.
    // Release motors and leave the current additive pose held until resumption.
    if (Seconds <= 0.f) { EndPhysicalHit(); return; }
    Recoil.Step(Seconds);
    if (Drive)
    {
        if (!Recoil.Active || Recoil.Age >= .32f) EndPhysicalHit();
        else
        {
            const float Rise = FMath::Clamp(Recoil.Age/.042f,0.f,1.f);
            const float Release = FMath::Clamp((Recoil.Age-.042f)/.278f,0.f,1.f);
            const float Weight = (.12f + .28f*Rise)*(1.f-Release*Release*(3.f-2.f*Release));
            GetMesh()->SetAllBodiesBelowPhysicsBlendWeight(DrivenBone, Weight, false, true);
        }
    }
    if (UTMNativeMotionInstance* PoseDriver = Cast<UTMNativeMotionInstance>(GetMesh()->GetAnimInstance()))
        PoseDriver->SetHitResponse(Recoil.Back.Angle, Recoil.Side.Angle, Recoil.Yaw.Angle, Recoil.Flinch);
}
