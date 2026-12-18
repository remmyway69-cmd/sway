using UnrealBuildTool;
public class SwayAfterlight : ModuleRules {
    public SwayAfterlight(ReadOnlyTargetRules Target) : base(Target) {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new string[] {"Core","CoreUObject","Engine","InputCore","GameplayTasks","AIModule","NavigationSystem","Niagara"});
    }
}
