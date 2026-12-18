#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/PlayerController.h"
#include "ThornmereMode.generated.h"

UCLASS()
class THORNMERE_API AThornmereMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    AThornmereMode();
};

UCLASS()
class THORNMERE_API AThornmereController : public APlayerController
{
    GENERATED_BODY()
public:
    virtual void BeginPlay() override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;
private:
    TSharedPtr<class SWidget> ValleySurface;
};
