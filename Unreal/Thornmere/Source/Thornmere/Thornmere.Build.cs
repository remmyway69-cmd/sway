using UnrealBuildTool;
public class Thornmere : ModuleRules
{
    public Thornmere(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "InputCore", "AnimationCore", "ProceduralMeshComponent", "RenderCore", "RHI" });
        PrivateDependencyModuleNames.AddRange(new string[] { "Slate", "SlateCore", "WebBrowser" });
    }
}
