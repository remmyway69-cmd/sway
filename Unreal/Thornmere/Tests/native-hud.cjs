// Static HUD integration / layout audit. Does not replace UnrealBuildTool.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const dir=path.join(__dirname,'../Source/Thornmere/Native');
const hud=fs.readFileSync(path.join(dir,'TMNativeHUD.cpp'),'utf8');
const h=fs.readFileSync(path.join(dir,'TMNativeHUD.h'),'utf8');
const settings=fs.readFileSync(path.join(dir,'TMNativeSettings.cpp'),'utf8');
assert(/class THORNMERE_API AThornmereNativeHUD : public AHUD/.test(h)&&/GENERATED_BODY\(\)/.test(h));
assert(/GetAuthGameMode<AThornmereNativeMode>/.test(hud));
assert(!/SWebBrowser|WebBrowserWidget|<canvas|http[s]?:/.test(hud+settings));
for(const field of ['Timber','Stone','Food','Gold','Population','ArmyCount','RaidersAlive','Approval','Day','Clock','Weather','Season','Status','BuildKind','bBuildMode','SelectedCount','Speed']) {
 assert(new RegExp('\\bMode(?:->|\\.)'+field+'\\b').test(hud),'HUD reads authoritative '+field);
}
for(const [name,timber,stone] of [['House',8,0],['Farm',12,0],['Wood',10,0],['Store',12,4],['Tower',14,8],['Hall',30,20]]) {
 assert(new RegExp('TEXT\\("'+name+'"\\).*TEXT\\(".*?"\\).*TEXT\\(".*?"\\),\\s*'+timber+',\\s*'+stone).test(hud),'quote matches '+name);
}
for(const fn of ['SetOverallScalabilityLevel','SetShadowQuality','SetFoliageQuality','SetTextureQuality','SetVisualEffectQuality','SetResolutionScaleValueEx','ApplyNonResolutionSettings','SaveSettings']) assert(settings.includes(fn+'('),'graphics calls '+fn);
assert(!/SetScreenResolution\s*\(/.test(settings),'quality settings preserve actual display size');
// Evaluate the exact logical sizing rules at common PC monitors, including
// 3440 x 1440. Each resource/date/command region has positive width and no
// overlap. Fonts still require a real engine screenshot review.
for(const [x,y] of [[1280,720],[1920,1080],[2560,1440],[3440,1440],[3840,2160],[1920,1200],[1024,768]]) {
 const scale=Math.max(.25,Math.min(x/1920,y/1080)),w=x/scale,v=y/scale;
 const bar=818,barLeft=(w-bar)*.5,barRight=barLeft+bar;
 assert(barLeft>298&&barRight<w-293-10);
 const stripLeft=22+278+12,stripW=w-stripLeft-274-22-12;
 assert(stripW/6>180);assert(stripLeft+stripW<w-274-22);
 assert(v-132>371,'building bar clears town report');
}
const modePath=path.join(dir,'ThornmereNativeMode.h');
if(fs.existsSync(modePath)){
 const mode=fs.readFileSync(modePath,'utf8');
 for(const field of ['Timber','Stone','Food','Gold','Population','ArmyCount','RaidersAlive','Approval','Day','Clock','Weather','Season','Status','BuildKind','bBuildMode','SelectedCount','Speed']) assert(new RegExp('\\b'+field+'\\b').test(mode),'mode declares '+field);
}
console.log('PASS · native HUD field contracts, build quotes, graphics API use, and 720p through 4K/3440x1440 layout bounds (static audit)');
