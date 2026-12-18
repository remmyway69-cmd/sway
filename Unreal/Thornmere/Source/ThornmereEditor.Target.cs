using UnrealBuildTool;
public class ThornmereEditorTarget : TargetRules
{
    public ThornmereEditorTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("Thornmere");
    }
}
