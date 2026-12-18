#include "Meridian.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/World.h"

namespace {
const FLinearColor VMGold(.92f,.70f,.35f,1.f);
const FLinearColor VMInk(.91f,.94f,.90f,1.f);
const FLinearColor VMMuted(.53f,.63f,.64f,1.f);
const FLinearColor VMPanel(.025f,.045f,.056f,.94f);
const FLinearColor VMCard(.035f,.085f,.092f,.94f);
const FLinearColor VMTeal(.12f,.62f,.53f,1.f);
const FLinearColor VMRed(.74f,.18f,.24f,1.f);
const FLinearColor VMDark(.009f,.017f,.023f,1.f);
const int32 VMWheelNumbers[]={0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26};
const int32 VMBets[]={10,20,50,100,200};
const int32 VMGemReturns[]={10,7,5,4,3,3};
}

void AMeridianHUD::Rect(float X,float Y,float W,float H,FLinearColor Color){
    DrawRect(Color,OffsetX+X*UiScale,OffsetY+Y*UiScale,W*UiScale,H*UiScale);
}
void AMeridianHUD::Line(float X1,float Y1,float X2,float Y2,FLinearColor Color,float Thickness){
    DrawLine(OffsetX+X1*UiScale,OffsetY+Y1*UiScale,OffsetX+X2*UiScale,OffsetY+Y2*UiScale,Color,Thickness*UiScale);
}
void AMeridianHUD::Label(const FString& Text,float X,float Y,float Size,FLinearColor Ink){
    if(GEngine)DrawText(Text,Ink,OffsetX+X*UiScale,OffsetY+Y*UiScale,GEngine->GetMediumFont(),Size*UiScale,false);
}
void AMeridianHUD::Button(const FString& Text,float X,float Y,float W,float H,int32 Command,bool bSelected,bool bEnabled){
    float MouseX=-1000.f,MouseY=-1000.f;
    if(auto* PC=GetOwningPlayerController())PC->GetMousePosition(MouseX,MouseY);
    const float MX=(MouseX-OffsetX)/UiScale,MY=(MouseY-OffsetY)/UiScale;
    const bool Hover=bEnabled&&MX>=X&&MX<=X+W&&MY>=Y&&MY<=Y+H;
    const FLinearColor Fill=!bEnabled?FLinearColor(.06f,.07f,.08f,.65f):bSelected?FLinearColor(.28f,.21f,.10f,1.f):Hover?FLinearColor(.12f,.28f,.27f,1.f):FLinearColor(.055f,.12f,.14f,1.f);
    Rect(X,Y,W,H,Fill);Rect(X,Y,W,2,bSelected?VMGold:Hover?VMTeal:FLinearColor(.14f,.22f,.23f,1.f));
    if(bSelected)Rect(X,Y,3,H,VMGold);
    Label(Text,X+12,Y+H*.5f-11.f,.92f,bEnabled?(bSelected?VMGold:VMInk):VMMuted);
    if(bEnabled)Buttons.Add(FMeridianButton{FVector2D(X,Y),FVector2D(W,H),Command});
}
void AMeridianHUD::ClickAt(float ScreenX,float ScreenY){
    const FVector2D P((ScreenX-OffsetX)/UiScale,(ScreenY-OffsetY)/UiScale);
    if(auto* G=GetWorld()->GetAuthGameMode<AMeridianMode>())for(const auto& B:Buttons){
        if(P.X>=B.Origin.X&&P.X<=B.Origin.X+B.Size.X&&P.Y>=B.Origin.Y&&P.Y<=B.Origin.Y+B.Size.Y){G->Action(B.Command);return;}
    }
}
void AMeridianHUD::DrawPlayingCard(float X,float Y,int32 Value,bool bCardFaceDown){
    const auto* G=GetWorld()->GetAuthGameMode<AMeridianMode>();if(!G)return;
    Rect(X+5,Y+6,100,140,FLinearColor(0.f,0.f,0.f,.45f));
    Rect(X,Y,100,140,bCardFaceDown?FLinearColor(.055f,.19f,.18f,1.f):FLinearColor(.92f,.89f,.79f,1.f));
    Rect(X+4,Y+4,92,132,bCardFaceDown?FLinearColor(.075f,.25f,.23f,1.f):FLinearColor(.98f,.96f,.89f,1.f));
    if(bCardFaceDown){
        for(int32 I=0;I<6;I++){Line(X+9,Y+15+I*20,X+91,Y+35+I*15,VMGold,1.f);Line(X+9,Y+35+I*15,X+91,Y+15+I*20,VMGold,1.f);}
        Rect(X+23,Y+45,54,50,VMDark);Label(TEXT("VM"),X+30,Y+55,1.55f,VMGold);return;
    }
    const FLinearColor Ink=Value/13==1||Value/13==3?FLinearColor(.65f,.08f,.14f,1.f):FLinearColor(.035f,.06f,.08f,1.f);
    Label(G->RankText(Value),X+8,Y+7,1.15f,Ink);
    Label(G->SuitText(Value),X+8,Y+30,.95f,Ink);
    Label(G->RankText(Value),X+26,Y+45,2.65f,Ink);
    Label(G->SuitText(Value),X+42,Y+94,1.05f,Ink);
    Line(X+10,Y+122,X+90,Y+122,FLinearColor(.72f,.66f,.50f,1.f));
}
void AMeridianHUD::DrawDie(float X,float Y,int32 Value){
    Rect(X+8,Y+10,132,132,FLinearColor(0.f,0.f,0.f,.45f));
    Rect(X,Y,132,132,FLinearColor(.73f,.69f,.59f,1.f));
    Rect(X+4,Y+4,124,124,FLinearColor(.96f,.94f,.87f,1.f));
    auto Pip=[&](float PX,float PY){
        for(int32 J=-8;J<=8;J++){const float Half=FMath::Sqrt(FMath::Max(0.f,64.f-float(J*J)));Rect(X+PX-Half,Y+PY+J,2*Half+1,1.25f,VMDark);}
    };
    if(Value%2==1)Pip(66,66);
    if(Value>=2){Pip(34,34);Pip(98,98);}
    if(Value>=4){Pip(34,98);Pip(98,34);}
    if(Value==6){Pip(34,66);Pip(98,66);}
}
void AMeridianHUD::DrawGem(float X,float Y,int32 Symbol){
    const FLinearColor Colors[]={VMGold,VMRed,FLinearColor(.22f,.45f,.97f,1.f),VMTeal,FLinearColor(.95f,.40f,.13f,1.f),FLinearColor(.85f,.87f,.91f,1.f)};
    const FLinearColor Ink=Colors[FMath::Clamp(Symbol,0,5)];
    if(Symbol==0){
        Line(X-56,Y+34,X-50,Y-25,Ink,5);Line(X-50,Y-25,X-23,Y+4,Ink,5);Line(X-23,Y+4,X,Y-42,Ink,5);Line(X,Y-42,X+23,Y+4,Ink,5);Line(X+23,Y+4,X+50,Y-25,Ink,5);Line(X+50,Y-25,X+56,Y+34,Ink,5);Line(X-56,Y+34,X+56,Y+34,Ink,5);Rect(X-43,Y+43,86,7,Ink);return;
    }
    for(int32 J=-48;J<=48;J++){
        const float Width=J< -22?float(J+48)*1.8f+16.f:J<0?62.f:62.f*(48.f-J)/48.f;
        Rect(X-Width,Y+J,Width*2,1.3f,Ink);
    }
    const FLinearColor Highlight=FLinearColor(1.f,1.f,1.f,.5f);
    Line(X-62,Y-1,X+62,Y-1,Highlight,2);Line(X-32,Y-49,X-20,Y,Highlight,3);Line(X+32,Y-49,X+20,Y,Highlight,3);Line(X-20,Y,X,Y+48,Highlight,2);Line(X+20,Y,X,Y+48,Highlight,2);
}
void AMeridianHUD::DrawWheel(AMeridianMode* G,float CX,float CY,float Radius){
    for(int32 I=0;I<37;I++){
        const int32 Number=VMWheelNumbers[I];
        const float BaseAngle=-90.f+G->WheelAngle+I*(360.f/37.f);
        const FLinearColor Color=Number==0?VMTeal:G->IsRed(Number)?VMRed:FLinearColor(.035f,.06f,.075f,1.f);
        for(int32 J=-5;J<=5;J++){
            const float Angle=FMath::DegreesToRadians(BaseAngle+J*.88f);
            Line(CX+FMath::Cos(Angle)*Radius*.57f,CY+FMath::Sin(Angle)*Radius*.57f,CX+FMath::Cos(Angle)*Radius,CY+FMath::Sin(Angle)*Radius,Color,4.f);
        }
        const float Mid=FMath::DegreesToRadians(BaseAngle);
        Label(FString::FromInt(Number),CX+FMath::Cos(Mid)*Radius*.88f-7,CY+FMath::Sin(Mid)*Radius*.88f-7,.60f,VMInk);
        const float Edge=FMath::DegreesToRadians(BaseAngle+180.f/37.f);
        Line(CX+FMath::Cos(Edge)*Radius*.57f,CY+FMath::Sin(Edge)*Radius*.57f,CX+FMath::Cos(Edge)*Radius,CY+FMath::Sin(Edge)*Radius,VMGold,1.f);
    }
    for(int32 I=0;I<90;I++){
        const float A=FMath::DegreesToRadians(I*4.f),B=FMath::DegreesToRadians((I+1)*4.f);
        for(float R:{Radius+3.f,Radius*.56f})Line(CX+FMath::Cos(A)*R,CY+FMath::Sin(A)*R,CX+FMath::Cos(B)*R,CY+FMath::Sin(B)*R,VMGold,2.f);
    }
    Rect(CX-52,CY-40,104,80,VMCard);
    Label(G->bRoundActive?TEXT("..."):G->RouletteResult<0?TEXT("--"):FString::FromInt(G->RouletteResult),CX-25,CY-32,2.7f,VMGold);
    Line(CX-10,CY-Radius-18,CX,CY-Radius+8,VMGold,5);Line(CX+10,CY-Radius-18,CX,CY-Radius+8,VMGold,5);
}
void AMeridianHUD::DrawHUD(){
    Super::DrawHUD();Buttons.Reset();
    auto* G=GetWorld()->GetAuthGameMode<AMeridianMode>();if(!G||!G->Profile||!Canvas)return;
    const auto* P=G->Profile;
    UiScale=FMath::Max(.1f,FMath::Min(Canvas->SizeX/1600.f,Canvas->SizeY/900.f));
    OffsetX=(Canvas->SizeX-1600*UiScale)*.5f;OffsetY=(Canvas->SizeY-900*UiScale)*.5f;
    if(G->bLoungeView){Rect(18,18,1564,91,VMPanel);Label(TEXT("VELVET MERIDIAN / THE LOUNGE"),50,39,1.8f,VMGold);Button(TEXT("RETURN TO TABLES"),1190,35,360,56,311,true);Rect(520,790,560,66,VMPanel);Label(TEXT("Original procedural casino interior | Tab to return"),540,810,.96f,VMInk);return;}
    // A consistent 1600 x 900 logical canvas with real hit regions.
    Rect(18,18,1564,91,VMPanel);Rect(18,18,1564,2,VMGold);
    Rect(42,44,11,38,VMGold);Label(TEXT("VELVET MERIDIAN"),67,33,1.75f,VMInk);
    Label(TEXT("VIRTUAL CASINO"),68,68,.85f,VMGold);
    Button(TEXT("VIEW LOUNGE"),934,38,225,49,311,false,!G->bRoundActive);
    Label(TEXT("DEMO BANK"),1206,32,.8f,VMMuted);Label(FString::Printf(TEXT("%d  CHIPS"),P->Bank),1206,55,1.38f,VMGold);
    // Navigation and record panel.
    Rect(18,126,250,750,VMPanel);Label(TEXT("GAMES"),38,150,.85f,VMMuted);
    Button(TEXT("01   Blackjack"),36,184,214,60,100,G->TableIndex==0,!G->bRoundActive);
    Button(TEXT("02   Roulette"),36,254,214,60,101,G->TableIndex==1,!G->bRoundActive);
    Button(TEXT("03   Gem reels"),36,324,214,60,102,G->TableIndex==2,!G->bRoundActive);
    Button(TEXT("04   Dice"),36,394,214,60,103,G->TableIndex==3,!G->bRoundActive);
    Line(36,480,250,480,VMGold,1);Label(TEXT("SESSION RECORD"),38,500,.85f,VMMuted);
    Label(FString::Printf(TEXT("Rounds   %d"),P->Rounds),38,532,1.f,VMInk);
    Label(FString::Printf(TEXT("Wins   %d"),P->Wins),38,565,1.f,VMInk);
    Label(FString::Printf(TEXT("Pushes   %d"),P->Pushes),38,598,1.f,VMInk);
    Label(FString::Printf(TEXT("Net   %s%d"),P->Net>0?TEXT("+"):TEXT(""),P->Net),38,632,1.f,P->Net>0?VMTeal:VMInk);
    Label(FString::Printf(TEXT("Best bank   %d"),P->HighestBank),38,666,.93f,VMMuted);
    Button(G->bResetArmed?TEXT("CONFIRM RESET"):TEXT("Reset demo bank"),36,750,214,50,310,G->bResetArmed,!G->bRoundActive);
    Label(TEXT("No real money or cashouts."),38,824,.73f,VMMuted);
    // Table header and play surface.
    Rect(286,126,914,607,VMPanel);Rect(304,146,878,58,VMCard);
    Label(G->TableTitle(),322,161,1.43f,VMGold);
    Label(TEXT("FICTIONAL CHIPS"),984,170,.77f,VMMuted);
    if(G->TableIndex==0){
        Rect(320,222,846,415,FLinearColor(.03f,.16f,.135f,.87f));
        Label(TEXT("DEALER"),342,239,1.02f,VMGold);
        Label(G->bDealerRevealed?FString::Printf(TEXT("TOTAL  %d"),G->HandValue(G->DealerCards)):TEXT("TOTAL  --"),965,239,1.f,VMInk);
        if(G->DealerCards.Num()==0)for(int32 I=0;I<2;I++)DrawPlayingCard(578+I*111,278,0,true);
        else{const float Step=FMath::Min(111.f,660.f/FMath::Max(1,G->DealerCards.Num()));for(int32 I=0;I<G->DealerCards.Num();I++)DrawPlayingCard(350+I*Step,277,G->DealerCards[I],I==1&&!G->bDealerRevealed);}
        Line(342,432,1144,432,VMGold,1);
        Label(TEXT("YOUR HAND"),342,442,1.02f,VMGold);Label(G->PlayerCards.Num()?FString::Printf(TEXT("TOTAL  %d"),G->HandValue(G->PlayerCards)):TEXT("TOTAL  --"),965,442,1.f,VMInk);
        if(G->PlayerCards.Num()==0)for(int32 I=0;I<2;I++)DrawPlayingCard(578+I*111,482,0,true);
        else{const float Step=FMath::Min(111.f,660.f/FMath::Max(1,G->PlayerCards.Num()));for(int32 I=0;I<G->PlayerCards.Num();I++)DrawPlayingCard(350+I*Step,482,G->PlayerCards[I]);}
        Button(TEXT("DEAL"),322,655,190,57,300,false,!G->bRoundActive&&P->Bank>=G->Bet);
        Button(TEXT("HIT"),527,655,190,57,301,false,G->bRoundActive);
        Button(TEXT("STAND"),732,655,190,57,302,false,G->bRoundActive);
        Button(TEXT("DOUBLE"),937,655,227,57,303,false,G->bRoundActive&&G->PlayerCards.Num()==2&&P->Bank>=G->RoundStake);
    }else if(G->TableIndex==1){
        DrawWheel(G,513,431,174);
        Button(TEXT("RED"),735,227,132,43,320,G->RouletteChoice==0,!G->bRoundActive);
        Button(TEXT("BLACK"),879,227,132,43,321,G->RouletteChoice==1,!G->bRoundActive);
        Button(TEXT("GREEN 0"),1023,227,132,43,324,G->RouletteChoice==4,!G->bRoundActive);
        Button(TEXT("EVEN"),735,280,204,44,322,G->RouletteChoice==2,!G->bRoundActive);
        Button(TEXT("ODD"),951,280,204,44,323,G->RouletteChoice==3,!G->bRoundActive);
        Label(TEXT("STRAIGHT NUMBER"),735,339,.82f,VMMuted);
        for(int32 N=1;N<=36;N++){int32 R=(N-1)/6,C=(N-1)%6;float X=735+C*71.f,Y=369+R*38.f;Button(FString::FromInt(N),X,Y,63,33,400+N,G->RouletteChoice==5&&G->StraightNumber==N,!G->bRoundActive);Rect(X+55,Y+7,3,19,G->IsRed(N)?VMRed:VMDark);}
        Button(TEXT("0"),735,601,63,34,400,G->RouletteChoice==5&&G->StraightNumber==0,!G->bRoundActive);
        Label(TEXT("Bet: ")+G->RouletteBetName(),812,607,.9f,VMGold);
        Button(TEXT("SPIN WHEEL"),735,655,420,57,300,false,!G->bRoundActive&&P->Bank>=G->Bet);
    }else if(G->TableIndex==2){
        Rect(320,225,846,287,VMCard);Line(338,365,1149,365,VMGold,2);
        for(int32 I=0;I<3;I++){float X=338+I*271.f;Rect(X,249,245,240,VMDark);Rect(X+5,254,235,230,FLinearColor(.075f,.12f,.14f,1.f));DrawGem(X+122,355,G->Reels[I]);Label(G->ReelName(G->Reels[I]),X+68,433,1.15f,VMGold);}
        Label(TEXT("TOTAL RETURN MULTIPLIERS"),339,532,.85f,VMMuted);
        for(int32 I=0;I<6;I++)Label(FString::Printf(TEXT("%s x%d"),*G->ReelName(I),VMGemReturns[I]),339+(I%3)*271.f,560+(I/3)*30.f,.98f,VMInk);
        Label(TEXT("Any exact pair returns 2x. Other outcomes return 0."),339,622,.85f,VMMuted);
        Button(TEXT("SPIN REELS"),322,655,842,57,300,false,!G->bRoundActive&&P->Bank>=G->Bet);
    }else{
        Rect(320,225,846,286,FLinearColor(.03f,.16f,.135f,.88f));
        DrawDie(567,281,G->DieOne);DrawDie(788,281,G->DieTwo);
        Label(G->bRoundActive?TEXT("ROLLING"):FString::Printf(TEXT("SUM  %d"),G->DieOne+G->DieTwo),679,444,1.55f,VMGold);
        Button(TEXT("LOW 2-6 / 2x"),320,532,265,59,340,G->DiceChoice==0,!G->bRoundActive);
        Button(TEXT("SEVEN / 5x"),601,532,265,59,341,G->DiceChoice==1,!G->bRoundActive);
        Button(TEXT("HIGH 8-12 / 2x"),882,532,282,59,342,G->DiceChoice==2,!G->bRoundActive);
        Label(TEXT("Low and high each 15/36. Seven 6/36."),338,611,.95f,VMMuted);
        Button(TEXT("ROLL DICE"),322,655,842,57,300,false,!G->bRoundActive&&P->Bank>=G->Bet);
    }
    // Wager chips and rule summary.
    Rect(286,750,914,126,VMPanel);Label(TEXT("WAGER"),305,769,.86f,VMMuted);
    for(int32 I=0;I<5;I++){float X=305+I*116.f;Button(FString::Printf(TEXT("%d"),VMBets[I]),X,803,105,49,200+I,G->Bet==VMBets[I],!G->bRoundActive);Rect(X+75,818,17,17,G->Bet==VMBets[I]?VMGold:VMTeal);}
    Label(G->bRoundActive?FString::Printf(TEXT("IN PLAY  %d"),G->RoundStake):FString::Printf(TEXT("STAKE  %d"),G->Bet),910,806,1.15f,VMGold);
    // Results and recent record, clear distinction between return and net.
    Rect(1218,126,364,750,VMPanel);Label(TEXT("TABLE RESULT"),1240,150,.85f,VMMuted);
    Rect(1238,182,324,111,VMCard);Label(G->Result,1250,196,1.32f,VMGold);
    FString Detail=G->ResultDetail;
    if(Detail.Len()>41){int32 Cut=41;while(Cut>20&&Detail[Cut]!=' ')Cut--;Label(Detail.Left(Cut),1250,236,.78f,VMInk);Label(Detail.Mid(Cut).TrimStart(),1250,258,.78f,VMInk);}else Label(Detail,1250,238,.8f,VMInk);
    if(!G->bRoundActive&&P->Rounds>0)Label(FString::Printf(TEXT("Last return  %d chips"),G->LastPayout),1240,310,.92f,VMMuted);
    Line(1240,345,1560,345,VMGold,1);Label(TEXT("TABLE RULES"),1240,364,.85f,VMMuted);
    if(G->TableIndex==0){Label(TEXT("Blackjack 3:2"),1240,400,1.f,VMInk);Label(TEXT("Dealer stands on all 17s."),1240,432,.9f,VMInk);Label(TEXT("Double only on first two cards."),1240,462,.84f,VMInk);Label(TEXT("No splits or surrender."),1240,492,.84f,VMMuted);}
    else if(G->TableIndex==1){Label(TEXT("Single zero / 37 pockets"),1240,400,.92f,VMInk);Label(TEXT("Red / black / even / odd: 2x"),1240,432,.84f,VMInk);Label(TEXT("Straight number: 36x"),1240,462,.92f,VMInk);Label(TEXT("Zero loses outside bets."),1240,492,.84f,VMMuted);}
    else if(G->TableIndex==2){Label(TEXT("6 equal symbols per reel"),1240,400,.92f,VMInk);Label(TEXT("Exact pair: 2x return"),1240,432,.9f,VMInk);Label(TEXT("Triple: 3x to 10x return"),1240,462,.9f,VMInk);Label(TEXT("Theoretical return: 98.15%"),1240,492,.84f,VMMuted);}
    else{Label(TEXT("Two fair six-sided dice"),1240,400,.92f,VMInk);Label(TEXT("Low and high return 2x"),1240,432,.9f,VMInk);Label(TEXT("Seven returns 5x"),1240,462,.9f,VMInk);Label(TEXT("Returns include your stake."),1240,492,.84f,VMMuted);}
    Line(1240,532,1560,532,VMGold,1);Label(TEXT("RECENT ROUNDS"),1240,550,.85f,VMMuted);
    for(int32 I=0;I<FMath::Min(7,P->History.Num());I++)Label(P->History[I],1240,586+I*31,.8f,VMInk);
    if(P->History.Num()==0)Label(TEXT("No rounds played yet."),1240,590,.9f,VMMuted);
    Label(TEXT("1-4 tables  /  Enter play  /  H hit  /  S stand"),1240,833,.68f,VMMuted);
}
