using UnrealBuildTool;
using System.Collections.Generic;
public class SwayAfterlightEditorTarget : TargetRules {
    public SwayAfterlightEditorTarget(TargetInfo Target) : base(Target) {
        Type = TargetType.Editor;
        // Use the current defaults of the installed Unreal Engine version.
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("SwayAfterlight");
    }
}
