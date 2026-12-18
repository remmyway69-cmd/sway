using UnrealBuildTool;
public class VelvetMeridianEditorTarget : TargetRules {
    public VelvetMeridianEditorTarget(TargetInfo Target) : base(Target) {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("VelvetMeridian");
    }
}
