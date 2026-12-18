#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/HUD.h"
#include "GameFramework/SaveGame.h"
#include "Meridian.generated.h"

class ACameraActor;
class AStaticMeshActor;

UCLASS()
class VELVETMERIDIAN_API UMeridianSave : public USaveGame {
    GENERATED_BODY()
public:
    UPROPERTY() int32 Bank=1000;
    UPROPERTY() int32 Rounds=0;
    UPROPERTY() int32 Wins=0;
    UPROPERTY() int32 Pushes=0;
    UPROPERTY() int32 Net=0;
    UPROPERTY() int32 HighestBank=1000;
    UPROPERTY() TArray<FString> History;
};

UCLASS()
class VELVETMERIDIAN_API AMeridianMode : public AGameModeBase {
    GENERATED_BODY()
public:
    AMeridianMode();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    UPROPERTY() UMeridianSave* Profile=nullptr;
    UPROPERTY() ACameraActor* LoungeCamera=nullptr;
    // 0 blackjack, 1 roulette, 2 reels, 3 dice
    int32 TableIndex=0;
    int32 Bet=20;
    int32 RoundStake=0;
    bool bRoundActive=false;
    bool bResetArmed=false;
    bool bLoungeView=false;
    FString Result=TEXT("Choose a wager to begin.");
    FString ResultDetail=TEXT("Fictional chips only. No purchases or cashouts.");
    TArray<int32> Shoe, PlayerCards, DealerCards;
    bool bDealerRevealed=false;
    int32 RouletteChoice=0; // red, black, even, odd, green, straight
    int32 StraightNumber=17;
    int32 RouletteResult=-1;
    int32 PendingRoulette=0;
    TArray<int32> RouletteHistory;
    int32 Reels[3]={0,1,2};
    int32 PendingReels[3]={0,0,0};
    int32 DiceChoice=0; // low / seven / high
    int32 DieOne=3, DieTwo=4;
    int32 PendingOne=1, PendingTwo=1;
    float SpinRemaining=0.f, SpinDuration=1.8f, DisplayClock=0.f;
    float WheelAngle=0.f, WheelStartAngle=0.f, WheelEndAngle=0.f;
    int32 LastPayout=0;
    void SelectTable(int32 NewTable);
    void ChangeBet(int32 Amount);
    void Action(int32 Command);
    void Deal();
    void Hit();
    void Stand();
    void DoubleDown();
    void SpinRoulette();
    void SpinReels();
    void RollDice();
    void ResetDemo();
    int32 HandValue(const TArray<int32>& Cards) const;
    bool IsRed(int32 Number) const;
    FString TableTitle() const;
    FString RankText(int32 Card) const;
    FString SuitText(int32 Card) const;
    FString ReelName(int32 Symbol) const;
    FString RouletteBetName() const;
    FString DiceBetName() const;
private:
    bool BeginWager();
    void FinishRound(int32 Returned,const FString& Detail);
    void SaveProfile();
    void DrawCard(TArray<int32>& Cards);
    void SettleBlackjack(bool bNatural=false);
    void SettleRoulette();
    void SettleReels();
    void SettleDice();
    void CreateLounge();
    AStaticMeshActor* Decor(const FString& Mesh,FVector Location,FVector Scale,FLinearColor Tint,FRotator Rotation=FRotator::ZeroRotator);
};

UCLASS()
class VELVETMERIDIAN_API AMeridianController : public APlayerController {
    GENERATED_BODY()
public:
    AMeridianController();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
};

struct FMeridianButton {
    FVector2D Origin, Size;
    int32 Command=0;
};

UCLASS()
class VELVETMERIDIAN_API AMeridianHUD : public AHUD {
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
    void ClickAt(float ScreenX,float ScreenY);
private:
    TArray<FMeridianButton> Buttons;
    float UiScale=1.f, OffsetX=0.f, OffsetY=0.f;
    void Rect(float X,float Y,float W,float H,FLinearColor Color);
    void Line(float X1,float Y1,float X2,float Y2,FLinearColor Color,float Thickness=1.f);
    void Label(const FString& Text,float X,float Y,float Size,FLinearColor Ink);
    void Button(const FString& Text,float X,float Y,float W,float H,int32 Command,bool bSelected=false,bool bEnabled=true);
    void DrawPlayingCard(float X,float Y,int32 Value,bool bCardFaceDown=false);
    void DrawDie(float X,float Y,int32 Value);
    void DrawGem(float X,float Y,int32 Symbol);
    void DrawWheel(AMeridianMode* G,float CX,float CY,float Radius);
};
