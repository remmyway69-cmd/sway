#include "ThornmereMode.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"
#include "Misc/Paths.h"
#include "SWebBrowser.h"
#include "Widgets/Text/STextBlock.h"

AThornmereMode::AThornmereMode()
{
    DefaultPawnClass = nullptr;
    PlayerControllerClass = AThornmereController::StaticClass();
    HUDClass = nullptr;
}

void AThornmereController::BeginPlay()
{
    Super::BeginPlay();
    if (!IsLocalController()) return;
    UGameViewportClient* ValleyViewport = GetWorld()->GetGameViewport();
    if (!ValleyViewport) return;
    FString EntryPath = FPaths::ConvertRelativePathToFull(FPaths::ProjectContentDir() / TEXT("Valley/index.html"));
    FPaths::NormalizeFilename(EntryPath);
    if (FPaths::FileExists(EntryPath))
    {
        EntryPath.ReplaceInline(TEXT("%"), TEXT("%25"));
        EntryPath.ReplaceInline(TEXT("#"), TEXT("%23"));
        EntryPath.ReplaceInline(TEXT(" "), TEXT("%20"));
        const FString ValleyURL = FString(TEXT("file:///")) + EntryPath;
        ValleySurface = SNew(SWebBrowser)
            .InitialURL(ValleyURL)
            .ShowControls(false)
            .ShowAddressBar(false)
            .BrowserFrameRate(60);
    }
    else
    {
        ValleySurface = SNew(STextBlock).Text(FText::FromString(TEXT("Thornmere could not find Content/Valley/index.html. Extract the entire project first.")));
    }
    ValleyViewport->AddViewportWidgetContent(ValleySurface.ToSharedRef(), 10);
    bShowMouseCursor = true;
    FInputModeUIOnly ValleyInput;
    ValleyInput.SetWidgetToFocus(ValleySurface);
    ValleyInput.SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
    SetInputMode(ValleyInput);
}

void AThornmereController::EndPlay(const EEndPlayReason::Type Reason)
{
    if (ValleySurface.IsValid() && GetWorld())
    {
        if (UGameViewportClient* ValleyViewport = GetWorld()->GetGameViewport())
            ValleyViewport->RemoveViewportWidgetContent(ValleySurface.ToSharedRef());
        ValleySurface.Reset();
    }
    Super::EndPlay(Reason);
}
