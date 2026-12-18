#include "Meridian.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Engine/World.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/PointLight.h"
#include "Engine/DirectionalLight.h"
#include "Components/PointLightComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Materials/MaterialInterface.h"
#include "Materials/MaterialInstanceDynamic.h"

AStaticMeshActor* AMeridianMode::Decor(const FString& Mesh,FVector Location,FVector Scale,FLinearColor Tint,FRotator Rotation){
    UStaticMesh* Shape=LoadObject<UStaticMesh>(nullptr,*FString::Printf(TEXT("/Engine/BasicShapes/%s.%s"),*Mesh,*Mesh));
    if(!Shape)return nullptr;
    auto* Piece=GetWorld()->SpawnActor<AStaticMeshActor>(Location,Rotation);
    if(!Piece)return nullptr;
    auto* Comp=Piece->GetStaticMeshComponent();Comp->SetMobility(EComponentMobility::Movable);Comp->SetStaticMesh(Shape);
    Piece->SetActorScale3D(Scale);Comp->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    if(auto* Mat=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Meridian/M_Lounge.M_Lounge"))){
        if(auto* Dynamic=UMaterialInstanceDynamic::Create(Mat,Piece)){Dynamic->SetVectorParameterValue(TEXT("Tint"),Tint);Comp->SetMaterial(0,Dynamic);}
    }
    return Piece;
}
void AMeridianMode::CreateLounge(){
    const FLinearColor Midnight(.025f,.045f,.055f), Brass(.78f,.46f,.14f), Walnut(.12f,.045f,.025f), Jade(.023f,.20f,.15f), Wine(.29f,.035f,.07f), Stone(.18f,.20f,.22f), Ivory(.88f,.78f,.55f);
    Decor(TEXT("Cube"),FVector(0,0,-20),FVector(34,28,.4),Midnight);
    // Inlaid stone floor, gold geometric border and carpet runner.
    for(int32 X=-1400;X<=1400;X+=200)for(int32 Y=-1100;Y<=1100;Y+=200)
        Decor(TEXT("Cube"),FVector(X,Y,2),FVector(1.94,1.94,.035),((X+Y)/200)%2?Stone:Midnight);
    Decor(TEXT("Cube"),FVector(0,0,7),FVector(4.0,24,.08),Wine);
    for(int32 Side:{-1,1}){
        Decor(TEXT("Cube"),FVector(Side*208,0,11),FVector(.09,24,.055),Brass);
        Decor(TEXT("Cube"),FVector(Side*1540,0,13),FVector(.08,25,.05),Brass);
        Decor(TEXT("Cube"),FVector(0,Side*1220,13),FVector(29,.09,.05),Brass);
    }
    // Open-front Art Deco interior, columns, wall panels, bar and stage.
    Decor(TEXT("Cube"),FVector(0,1300,360),FVector(34,.4,7.2),Midnight);
    Decor(TEXT("Cube"),FVector(-1660,0,360),FVector(.4,26,7.2),Midnight);
    for(int32 X=-1440;X<=1440;X+=480){
        Decor(TEXT("Cube"),FVector(X,1270,330),FVector(.42,.46,6.6),Walnut);
        Decor(TEXT("Cube"),FVector(X,1242,330),FVector(.08,.12,6.6),Brass);
        Decor(TEXT("Cube"),FVector(X,1270,70),FVector(.80,.78,1.4),Brass);
        Decor(TEXT("Cube"),FVector(X,1270,650),FVector(.95,.82,.35),Brass);
    }
    for(int32 X=-1200;X<=1200;X+=480){
        Decor(TEXT("Cube"),FVector(X,1275,422),FVector(3.80,.10,3.2),Walnut);
        Decor(TEXT("Cube"),FVector(X,1265,422),FVector(3.55,.08,2.94),Wine);
        Decor(TEXT("Cube"),FVector(X,1254,575),FVector(3.7,.08,.08),Brass);
    }
    Decor(TEXT("Cube"),FVector(-950,1000,55),FVector(9.6,4.4,1.1),Walnut);
    Decor(TEXT("Cube"),FVector(-950,1000,116),FVector(9.9,4.65,.15),Brass);
    for(int32 I=0;I<7;I++){
        Decor(TEXT("Cylinder"),FVector(-1350+I*126,1130,150),FVector(.32,.32,.65),I%2?Wine:Jade);
        Decor(TEXT("Cylinder"),FVector(-1350+I*126,1130,187),FVector(.19,.19,.15),Brass);
    }
    // Round tables, upholstered seats and discrete props. Real game state is represented by the HUD.
    for(int32 Table=0;Table<4;Table++){
        const FVector Center(Table%2?-820:820,Table<2?-450:450,0);
        const FLinearColor Felt=Table%2?Wine:Jade;
        Decor(TEXT("Cylinder"),Center+FVector(0,0,51),FVector(1.55,1.55,1.02),Walnut);
        Decor(TEXT("Cylinder"),Center+FVector(0,0,105),FVector(4.75,3.8,.26),Brass);
        Decor(TEXT("Cylinder"),Center+FVector(0,0,120),FVector(4.55,3.60,.14),Felt);
        for(int32 Seat=0;Seat<6;Seat++){
            const float A=FMath::DegreesToRadians(Seat*60.f);
            const FVector SeatPosition=Center+FVector(FMath::Cos(A)*305.f,FMath::Sin(A)*245.f,0);
            Decor(TEXT("Cylinder"),SeatPosition+FVector(0,0,30),FVector(.39,.39,.60),Brass);
            Decor(TEXT("Cylinder"),SeatPosition+FVector(0,0,63),FVector(.94,.94,.25),Wine);
            Decor(TEXT("Cube"),SeatPosition+FVector(FMath::Cos(A)*37.f,FMath::Sin(A)*37.f,105),FVector(.19,.80,.65),Wine,FRotator(0,Seat*60.f,0));
            for(int32 Chip=0;Chip<3;Chip++)Decor(TEXT("Cylinder"),Center+FVector(FMath::Cos(A)*128.f,FMath::Sin(A)*100.f,135+Chip*4),FVector(.19,.19,.04),Chip%2?Ivory:Brass);
        }
        if(Table==1){
            Decor(TEXT("Cylinder"),Center+FVector(0,0,142),FVector(2.2,2.2,.34),Walnut);
            for(int32 I=0;I<37;I++){float A=FMath::DegreesToRadians(I*360.f/37.f);Decor(TEXT("Cube"),Center+FVector(FMath::Cos(A)*88.f,FMath::Sin(A)*88.f,161),FVector(.33,.12,.06),I==0?Jade:I%2?Wine:Midnight,FRotator(0,I*360.f/37.f,0));}
            Decor(TEXT("Cylinder"),Center+FVector(0,0,172),FVector(.66,.66,.15),Brass);
        }else if(Table==2){
            for(int32 I=0;I<3;I++){Decor(TEXT("Cube"),Center+FVector(-85+I*85,0,168),FVector(.65,.9,.85),Midnight);Decor(TEXT("Cube"),Center+FVector(-85+I*85,-46,172),FVector(.49,.04,.51),Brass);}
        }else{
            for(int32 I=0;I<4;I++)Decor(TEXT("Cube"),Center+FVector(-75+I*50,0,131),FVector(.43,.66,.025),Ivory,FRotator(0,-12+I*8,0));
        }
    }
    // Warm pendants and fill light. No Lumen or ray tracing requirement.
    for(int32 X:{-1050,0,1050})for(int32 Y:{-700,450}){
        Decor(TEXT("Cylinder"),FVector(X,Y,570),FVector(1.65,1.65,.13),Brass);
        Decor(TEXT("Cylinder"),FVector(X,Y,550),FVector(1.28,1.28,.28),Ivory);
        if(auto* Fixture=GetWorld()->SpawnActor<APointLight>(FVector(X,Y,510),FRotator::ZeroRotator)){
            if(auto* Light=Fixture->FindComponentByClass<UPointLightComponent>()){Light->SetMobility(EComponentMobility::Movable);Light->SetIntensity(11000.f);Light->SetAttenuationRadius(1600.f);Light->SetLightColor(FLinearColor(1.f,.79f,.52f));}
        }
    }
    if(auto* Fill=GetWorld()->SpawnActor<ADirectionalLight>(FVector(0,0,800),FRotator(-52,-35,0)))
       if(auto* Light=Fill->FindComponentByClass<UDirectionalLightComponent>()){Light->SetMobility(EComponentMobility::Movable);Light->SetIntensity(2.5f);Light->SetLightColor(FLinearColor(.78f,.87f,1.f));}
    const FVector CameraLocation(2050,-2320,1760);
    LoungeCamera=GetWorld()->SpawnActor<ACameraActor>(CameraLocation,(FVector(0,210,110)-CameraLocation).Rotation());
    if(LoungeCamera)LoungeCamera->GetCameraComponent()->SetFieldOfView(64.f);
}
