using UnrealBuildTool;
public class ThornmereTarget : TargetRules
{
    public ThornmereTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("Thornmere");
    }
}
