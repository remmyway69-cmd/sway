using UnrealBuildTool;
public class VelvetMeridian : ModuleRules {
    public VelvetMeridian(ReadOnlyTargetRules Target) : base(Target) {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new string[] {"Core","CoreUObject","Engine","InputCore"});
    }
}
