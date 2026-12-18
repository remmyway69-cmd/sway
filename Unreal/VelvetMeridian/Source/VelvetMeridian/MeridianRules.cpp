#include "Meridian.h"
#include "Camera/CameraActor.h"
#include "Engine/World.h"
#include "GameFramework/SpectatorPawn.h"
#include "Kismet/GameplayStatics.h"
#include "InputCoreTypes.h"

namespace {
const TCHAR* GMeridianSaveName=TEXT("VelvetMeridianProfileV1");
const int32 GMeridianStakes[]={10,20,50,100,200};
const int32 GMeridianWheelOrder[]={0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26};
}

AMeridianMode::AMeridianMode(){
    PrimaryActorTick.bCanEverTick=true;
    PlayerControllerClass=AMeridianController::StaticClass();
    HUDClass=AMeridianHUD::StaticClass();
    DefaultPawnClass=ASpectatorPawn::StaticClass();
}
void AMeridianMode::BeginPlay(){
    Super::BeginPlay();
    Profile=Cast<UMeridianSave>(UGameplayStatics::LoadGameFromSlot(GMeridianSaveName,0));
    if(!Profile)Profile=Cast<UMeridianSave>(UGameplayStatics::CreateSaveGameObject(UMeridianSave::StaticClass()));
    CreateLounge();
}
void AMeridianMode::SaveProfile(){
    if(Profile)UGameplayStatics::SaveGameToSlot(Profile,GMeridianSaveName,0);
}
void AMeridianMode::SelectTable(int32 NewTable){
    if(bRoundActive||NewTable<0||NewTable>3)return;
    TableIndex=NewTable;bResetArmed=false;Result=TEXT("Choose a wager to begin.");
    ResultDetail=TEXT("Play for fictional chips. No real money.");
}
void AMeridianMode::ChangeBet(int32 Amount){
    if(!bRoundActive){Bet=Amount;bResetArmed=false;}
}
FString AMeridianMode::TableTitle() const{
    switch(TableIndex){case 0:return TEXT("BLACKJACK");case 1:return TEXT("EUROPEAN ROULETTE");case 2:return TEXT("GEM REELS");default:return TEXT("HIGH / LOW DICE");}
}
bool AMeridianMode::BeginWager(){
    if(!Profile||bRoundActive)return false;
    bResetArmed=false;
    if(Profile->Bank<Bet){Result=TEXT("Not enough demo chips.");ResultDetail=TEXT("Choose a smaller stake or use Reset demo bank.");return false;}
    RoundStake=Bet;Profile->Bank-=Bet;bRoundActive=true;LastPayout=0;return true;
}
void AMeridianMode::FinishRound(int32 Returned,const FString& Detail){
    if(!Profile||!bRoundActive)return;
    const int32 Delta=Returned-RoundStake;
    Profile->Bank+=Returned;Profile->Net+=Delta;Profile->Rounds++;
    if(Delta>0)Profile->Wins++;
    else if(Delta==0)Profile->Pushes++;
    Profile->HighestBank=FMath::Max(Profile->HighestBank,Profile->Bank);
    Result=Delta>0?FString::Printf(TEXT("+%d CHIPS"),Delta):Delta<0?FString::Printf(TEXT("%d CHIPS"),Delta):TEXT("STAKE RETURNED");
    ResultDetail=Detail;LastPayout=Returned;bRoundActive=false;
    Profile->History.Insert(FString::Printf(TEXT("%s   %s%d"),*TableTitle(),Delta>0?TEXT("+"):TEXT(""),Delta),0);
    if(Profile->History.Num()>12)Profile->History.SetNum(12);
    SaveProfile();
}
void AMeridianMode::ResetDemo(){
    if(!Profile||bRoundActive)return;
    if(!bResetArmed){bResetArmed=true;Result=TEXT("Reset demo bank?");ResultDetail=TEXT("Click Reset again to restore 1,000 chips and clear stats.");return;}
    Profile->Bank=1000;Profile->Rounds=0;Profile->Wins=0;Profile->Pushes=0;Profile->Net=0;Profile->HighestBank=1000;Profile->History.Reset();
    bResetArmed=false;LastPayout=0;Result=TEXT("DEMO BANK RESET");ResultDetail=TEXT("1,000 fictional chips restored.");SaveProfile();
}
void AMeridianMode::Action(int32 Command){
    if(Command==311&&!bRoundActive){bLoungeView=!bLoungeView;return;}
    if(bLoungeView)return;
    if(Command>=100&&Command<=103){SelectTable(Command-100);return;}
    if(Command>=200&&Command<205){ChangeBet(GMeridianStakes[Command-200]);return;}
    if(Command==310){ResetDemo();return;}
    if(Command>=320&&Command<=325&&!bRoundActive){RouletteChoice=Command-320;bResetArmed=false;return;}
    if(Command>=340&&Command<=342&&!bRoundActive){DiceChoice=Command-340;bResetArmed=false;return;}
    if(Command>=400&&Command<=436&&!bRoundActive){StraightNumber=Command-400;RouletteChoice=5;bResetArmed=false;return;}
    if(Command==300){if(TableIndex==0)Deal();else if(TableIndex==1)SpinRoulette();else if(TableIndex==2)SpinReels();else RollDice();}
    if(TableIndex==0){if(Command==301)Hit();if(Command==302)Stand();if(Command==303)DoubleDown();}
}
int32 AMeridianMode::HandValue(const TArray<int32>& Cards)const{
    int32 Total=0;int32 Aces=0;for(int32 C:Cards){const int32 Rank=C%13+1;Total+=FMath::Min(Rank,10);if(Rank==1)Aces++;}
    while(Aces>0&&Total+10<=21){Total+=10;Aces--;}return Total;
}
FString AMeridianMode::RankText(int32 Card)const{
    const int32 Rank=Card%13+1;switch(Rank){case 1:return TEXT("A");case 11:return TEXT("J");case 12:return TEXT("Q");case 13:return TEXT("K");default:return FString::FromInt(Rank);}
}
FString AMeridianMode::SuitText(int32 Card)const{
    switch(Card/13){case 0:return TEXT("S");case 1:return TEXT("H");case 2:return TEXT("C");default:return TEXT("D");}
}
void AMeridianMode::DrawCard(TArray<int32>& Cards){
    if(Shoe.Num()>0)Cards.Add(Shoe.Pop());
}
void AMeridianMode::Deal(){
    if(TableIndex!=0||!BeginWager())return;
    Shoe.Reset();PlayerCards.Reset();DealerCards.Reset();bDealerRevealed=false;
    for(int32 C=0;C<52;C++)Shoe.Add(C);
    for(int32 I=51;I>0;I--)Shoe.Swap(I,FMath::RandRange(0,I));
    DrawCard(PlayerCards);DrawCard(DealerCards);DrawCard(PlayerCards);DrawCard(DealerCards);
    Result=TEXT("YOUR MOVE");ResultDetail=TEXT("Hit, stand, or double your original stake.");
    if(HandValue(PlayerCards)==21||HandValue(DealerCards)==21)SettleBlackjack(true);
}
void AMeridianMode::Hit(){
    if(TableIndex!=0||!bRoundActive)return;
    DrawCard(PlayerCards);
    if(HandValue(PlayerCards)>=21)SettleBlackjack();
}
void AMeridianMode::Stand(){
    if(TableIndex==0&&bRoundActive)SettleBlackjack();
}
void AMeridianMode::DoubleDown(){
    if(TableIndex!=0||!bRoundActive||PlayerCards.Num()!=2||!Profile||Profile->Bank<RoundStake)return;
    Profile->Bank-=RoundStake;RoundStake*=2;DrawCard(PlayerCards);SettleBlackjack();
}
void AMeridianMode::SettleBlackjack(bool bNatural){
    bDealerRevealed=true;
    const int32 P=HandValue(PlayerCards);
    if(bNatural){
        const bool PlayerNatural=P==21, DealerNatural=HandValue(DealerCards)==21;
        if(PlayerNatural&&DealerNatural){FinishRound(RoundStake,TEXT("Both have blackjack. Push."));return;}
        if(PlayerNatural){FinishRound(RoundStake*5/2,TEXT("Natural blackjack pays 3:2."));return;}
        FinishRound(0,TEXT("Dealer has blackjack."));return;
    }
    if(P>21){FinishRound(0,TEXT("Player busts."));return;}
    while(HandValue(DealerCards)<17&&Shoe.Num()>0)DrawCard(DealerCards);
    const int32 D=HandValue(DealerCards);
    if(D>21||P>D)FinishRound(2*RoundStake,D>21?TEXT("Dealer busts."):TEXT("Player beats dealer."));
    else if(P==D)FinishRound(RoundStake,TEXT("Equal values. Push."));
    else FinishRound(0,TEXT("Dealer wins."));
}
bool AMeridianMode::IsRed(int32 Number)const{
    switch(Number){case 1:case 3:case 5:case 7:case 9:case 12:case 14:case 16:case 18:case 19:case 21:case 23:case 25:case 27:case 30:case 32:case 34:case 36:return true;default:return false;}
}
FString AMeridianMode::RouletteBetName()const{
    switch(RouletteChoice){case 0:return TEXT("RED");case 1:return TEXT("BLACK");case 2:return TEXT("EVEN");case 3:return TEXT("ODD");case 4:return TEXT("GREEN 0");default:return FString::Printf(TEXT("STRAIGHT %d"),StraightNumber);}
}
void AMeridianMode::SpinRoulette(){
    if(TableIndex!=1||!BeginWager())return;
    PendingRoulette=FMath::RandRange(0,36);int32 PocketIndex=0;for(int32 I=0;I<37;I++)if(GMeridianWheelOrder[I]==PendingRoulette)PocketIndex=I;
    WheelStartAngle=FMath::Fmod(WheelAngle,360.f);if(WheelStartAngle<0.f)WheelStartAngle+=360.f;WheelEndAngle=1080.f-PocketIndex*(360.f/37.f);SpinRemaining=2.4f;SpinDuration=2.4f;DisplayClock=0.f;
    Result=TEXT("WHEEL IN MOTION");ResultDetail=TEXT("The result is a uniform draw from 0 through 36.");
}
void AMeridianMode::SettleRoulette(){
    RouletteResult=PendingRoulette;
    RouletteHistory.Insert(RouletteResult,0);if(RouletteHistory.Num()>12)RouletteHistory.SetNum(12);
    bool Win=false;int32 Multiplier=2;
    switch(RouletteChoice){case 0:Win=IsRed(RouletteResult);break;case 1:Win=RouletteResult!=0&&!IsRed(RouletteResult);break;case 2:Win=RouletteResult!=0&&RouletteResult%2==0;break;case 3:Win=RouletteResult%2==1;break;case 4:Win=RouletteResult==0;Multiplier=36;break;default:Win=RouletteResult==StraightNumber;Multiplier=36;break;}
    FinishRound(Win?RoundStake*Multiplier:0,FString::Printf(TEXT("%d %s | Bet: %s"),RouletteResult,RouletteResult==0?TEXT("GREEN"):IsRed(RouletteResult)?TEXT("RED"):TEXT("BLACK"),*RouletteBetName()));
}
FString AMeridianMode::ReelName(int32 Symbol)const{
    switch(Symbol){case 0:return TEXT("CROWN");case 1:return TEXT("RUBY");case 2:return TEXT("SAPPHIRE");case 3:return TEXT("EMERALD");case 4:return TEXT("AMBER");default:return TEXT("PEARL");}
}
void AMeridianMode::SpinReels(){
    if(TableIndex!=2||!BeginWager())return;
    for(int32 I=0;I<3;I++)PendingReels[I]=FMath::RandRange(0,5);
    SpinRemaining=1.75f;SpinDuration=1.75f;DisplayClock=0.f;Result=TEXT("REELS IN MOTION");ResultDetail=TEXT("Three independent reels. Each symbol has a 1-in-6 chance.");
}
void AMeridianMode::SettleReels(){
    for(int32 I=0;I<3;I++)Reels[I]=PendingReels[I];
    const bool Triple=Reels[0]==Reels[1]&&Reels[1]==Reels[2];
    const bool Pair=Reels[0]==Reels[1]||Reels[1]==Reels[2]||Reels[0]==Reels[2];
    const int32 Returns[]={10,7,5,4,3,3};
    const int32 Mult=Triple?Returns[Reels[0]]:Pair?2:0;
    FinishRound(RoundStake*Mult,Triple?TEXT("Three matching symbols."):Pair?TEXT("Two matching symbols."):TEXT("No matching symbols."));
}
FString AMeridianMode::DiceBetName()const{return DiceChoice==0?TEXT("LOW 2-6"):DiceChoice==1?TEXT("SEVEN"):TEXT("HIGH 8-12");}
void AMeridianMode::RollDice(){
    if(TableIndex!=3||!BeginWager())return;
    PendingOne=FMath::RandRange(1,6);PendingTwo=FMath::RandRange(1,6);
    SpinRemaining=1.2f;SpinDuration=1.2f;DisplayClock=0;Result=TEXT("DICE ROLLING");ResultDetail=TEXT("Two independent fair six-sided dice.");
}
void AMeridianMode::SettleDice(){
    DieOne=PendingOne;DieTwo=PendingTwo;const int32 Sum=DieOne+DieTwo;
    const bool Win=DiceChoice==0?Sum<7:DiceChoice==1?Sum==7:Sum>7;
    FinishRound(Win?RoundStake*(DiceChoice==1?5:2):0,FString::Printf(TEXT("Rolled %d + %d = %d | Bet: %s"),DieOne,DieTwo,Sum,*DiceBetName()));
}
void AMeridianMode::Tick(float DT){
    Super::Tick(DT);
    if(!bRoundActive||TableIndex==0)return;
    SpinRemaining=FMath::Max(0.f,SpinRemaining-DT);DisplayClock+=DT;
    if(TableIndex==1){const float Rest=SpinRemaining/SpinDuration;WheelAngle=FMath::Lerp(WheelStartAngle,WheelEndAngle,1.f-Rest*Rest*Rest);}
    if(DisplayClock>=.085f){
        DisplayClock=0.f;
        if(TableIndex==2)for(int32 I=0;I<3;I++){if(SpinRemaining>(2-I)*.2f)Reels[I]=FMath::RandRange(0,5);else Reels[I]=PendingReels[I];}
        if(TableIndex==3){DieOne=FMath::RandRange(1,6);DieTwo=FMath::RandRange(1,6);}
    }
    if(SpinRemaining<=0.f){if(TableIndex==1)SettleRoulette();else if(TableIndex==2)SettleReels();else SettleDice();}
}
AMeridianController::AMeridianController(){PrimaryActorTick.bCanEverTick=true;bAutoManageActiveCameraTarget=false;}
void AMeridianController::BeginPlay(){
    Super::BeginPlay();
    bShowMouseCursor=true;
    FInputModeGameAndUI UiInput;UiInput.SetHideCursorDuringCapture(false);UiInput.SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);SetInputMode(UiInput);
}
void AMeridianController::Tick(float DT){
    Super::Tick(DT);
    auto* G=GetWorld()->GetAuthGameMode<AMeridianMode>();if(!G)return;
    if(G->LoungeCamera&&GetViewTarget()!=G->LoungeCamera)SetViewTarget(G->LoungeCamera);
    if(WasInputKeyJustPressed(EKeys::LeftMouseButton))if(auto* Screen=Cast<AMeridianHUD>(GetHUD())){float MX,MY;if(GetMousePosition(MX,MY))Screen->ClickAt(MX,MY);}
    if(WasInputKeyJustPressed(EKeys::Tab))G->Action(311);
    if(WasInputKeyJustPressed(EKeys::One))G->Action(100);
    if(WasInputKeyJustPressed(EKeys::Two))G->Action(101);
    if(WasInputKeyJustPressed(EKeys::Three))G->Action(102);
    if(WasInputKeyJustPressed(EKeys::Four))G->Action(103);
    if(WasInputKeyJustPressed(EKeys::Enter))G->Action(300);
    if(WasInputKeyJustPressed(EKeys::H))G->Action(301);
    if(WasInputKeyJustPressed(EKeys::S))G->Action(302);
    if(WasInputKeyJustPressed(EKeys::D))G->Action(303);
}
