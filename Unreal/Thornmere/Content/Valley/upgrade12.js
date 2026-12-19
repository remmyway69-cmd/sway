// Building progression is data-driven so both solo and host-authoritative
// multiplayer use exactly the same prices, requirements and tooltips.
'use strict';
const tierNames12={
 home:['Cottage','Timber townhouse','Burgage manor'],
 wood:['Woodcutter','Lumber yard','Royal timberworks'],
 farm:['Wheat farm','Threshing farmstead','Estate granary farm'],
 mill:['Mill & oven','Stone tower mill','Chartered mill'],
 pit:['Quarry','Masons’ yard','Royal quarryworks'],
 forge:['Smithy','Guild forge','Master foundry'],
 store:['Granary','Raised granary','Guild storehouse'],
 market:['Market','Covered merchants’ market','Market hall'],
 shrine:['Abbey','Collegiate abbey','Great abbey'],
 tower:['Watchtower','Stone watchtower','Crenellated keep'],
 barracks:['Garrison','Levy barracks','Royal barracks'],
 well:['Stone well','Water court','Guild cistern'],
 inn:['Wayfarer inn','Coaching inn','Chartered guesthouse'],
 workshop:['Fletcher workshop','Bowyers’ workshop','Master armoury'],
 towncentre:['Town centre','Fortified borough','Regional citadel'],
 hall:['High hall','High hall','High hall']
};
const tier3Prices12={
 home:{wood:24,stone:20,gold:28},wood:{wood:26,stone:14,gold:20},
 farm:{wood:30,stone:12,gold:26},mill:{wood:30,stone:26,gold:38},
 pit:{wood:24,stone:20,gold:28},forge:{wood:28,stone:30,gold:44},
 store:{wood:30,stone:18,gold:26},market:{wood:32,stone:22,gold:40},
 shrine:{wood:30,stone:44,gold:50},tower:{wood:24,stone:38,gold:42},
 barracks:{wood:36,stone:32,gold:48},well:{wood:18,stone:22,gold:24},
 inn:{wood:32,stone:22,gold:36},workshop:{wood:28,stone:22,gold:32},
 towncentre:{wood:180,stone:140,gold:650}
};
function tier12Roman(n){return ['','I','II','III'][n]||String(n)}
function buildingTierName(k,lv){return tierNames12[k]?.[Math.max(0,Math.min(2,(lv||1)-1))]||k}
function towerRange(b){return 285+35*((b?.lv||1)-1)}
function towerReload(b){return Math.round((1.6-.15*((b?.lv||1)-1))*100)/100}
function buildingTierBenefit(b,lv=b?.lv||1){
 let k=typeof b==='string'?b:b?.k,l=Math.max(1,Math.min(3,lv));
 return ({
  home:()=>6*l+' beds',
  wood:()=>6*l+' timber/day · '+9*l+' near woodland',
  farm:()=>6*l+' / '+9*l+' / '+12*l+' grain in spring / summer / autumn',
  mill:()=>6*l+' grain → '+12*l+' food per day',
  pit:()=>4*l+'–'+6*l+' stone + '+2*l+' iron per day',
  forge:()=>2*l+' iron and '+2*l+' timber → '+3*l+' arms per day',
  store:()=>'+ '+120*l+' capacity for each resource stockpile',
  market:()=>5*l+' crowns per day · trading post',
  shrine:()=>'+ '+2*l+' loyalty potential · estate support (shared cap)',
  tower:()=>19*l+' base damage · '+towerRange({lv:l})+' reach · '+towerReload({lv:l})+'s reload',
  barracks:()=>'+ '+2*l+' company capacity (hall cap 8) · archers unlocked',
  well:()=> 'Prevents up to '+2*l+' spoiled food · +'+l+' loyalty potential',
  inn:()=>2*l+' food → '+8*l+' crowns/day · +'+2*l+' loyalty potential',
  workshop:()=>2*l+' timber → '+l+' arms and '+3*l+' crowns per day',
  towncentre:()=>36*l+' beds · '+60*l+' stock capacity · '+[9,12,15][l-1]+' companies of '+[24,30,36][l-1]+' soldiers · +'+2*l+' immigrant settlers per arrival (if staffed)'
 }[k]||(()=> 'Seat of the realm'))()
}
function buildingUpgradeQuote(s,b){
 let next=(b?.lv||0)+1,price=null,error='';
 if(!b||!s?.sites?.includes(b)||b.k==='hall'||!Object.prototype.hasOwnProperty.call(tier3Prices12,b.k)||!Number.isInteger(b.lv)||b.lv<1||b.lv>=3)
  return {next,price,error:'This building is already at its upgrade limit.',name:b?buildingTierName(b.k,b.lv):'',benefit:''};
 price=b.lv===1?(b.k==='towncentre'?{wood:110,stone:85,gold:300}:{wood:14,stone:8,gold:12}):{...tier3Prices12[b.k]};
 const staffed=k=>s.sites.filter(o=>o.k===k&&!o.build&&!o.breaking&&o.open&&o.staff===({market:2,barracks:3}[k])).reduce((n,b)=>n+b.lv,0);
 if(b.build||b.breaking)error='Finish construction before upgrading.';
 else if(b.k==='towncentre'&&(!b.open||b.staff!==4))error='Staff the regional seat before promoting it.';
 else if(b.k==='towncentre'&&s.pop<(next===2?60:120))error='This charter requires '+(next===2?60:120)+' townspeople.';
 else if(b.k==='towncentre'&&staffed('market')<next-1)error='This charter needs '+(next-1)+' staffed market tier'+(next===3?'s':'')+'.';
 else if(b.k==='towncentre'&&next===3&&staffed('barracks')<2)error='Citadels need two staffed garrison tiers.';
 else if(next===3&&s.pop<48)error='Tier III unlocks at 48 townspeople.';
 else if(!Object.entries(price).every(([k,v])=>Number.isFinite(s.inv?.[k])&&s.inv[k]>=v))
  error='Need '+price.wood+' timber, '+price.stone+' stone, '+price.gold+' crowns.';
 return {next,price,error,name:buildingTierName(b.k,next),benefit:buildingTierBenefit(b,next)};
}
if(typeof module!=='undefined')module.exports={tier12Roman,buildingTierName,towerRange,towerReload,buildingTierBenefit,buildingUpgradeQuote};
