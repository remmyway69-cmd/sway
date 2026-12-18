using UnrealBuildTool;
using System.Collections.Generic;
public class SwayAfterlightTarget : TargetRules {
    public SwayAfterlightTarget(TargetInfo Target) : base(Target) {
        Type = TargetType.Game;
        // Use the current defaults of the installed Unreal Engine version.
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("SwayAfterlight");
    }
}
