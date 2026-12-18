using UnrealBuildTool;
using System.Collections.Generic;
public class SwayAfterlightTarget : TargetRules {
    public SwayAfterlightTarget(TargetInfo Target) : base(Target) {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_4;
        ExtraModuleNames.Add("SwayAfterlight");
    }
}
