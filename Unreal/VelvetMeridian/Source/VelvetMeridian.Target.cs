using UnrealBuildTool;
public class VelvetMeridianTarget : TargetRules {
    public VelvetMeridianTarget(TargetInfo Target) : base(Target) {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("VelvetMeridian");
    }
}
