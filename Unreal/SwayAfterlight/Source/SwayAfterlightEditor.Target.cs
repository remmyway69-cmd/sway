using UnrealBuildTool;
using System.Collections.Generic;
public class SwayAfterlightEditorTarget : TargetRules {
    public SwayAfterlightEditorTarget(TargetInfo Target) : base(Target) {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_4;
        ExtraModuleNames.Add("SwayAfterlight");
    }
}
