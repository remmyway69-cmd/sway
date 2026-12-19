'use strict';
// Only player-built roads are surfaced. Ancient bridges remain traversable
// terrain crossings, but no road network or automatic plot lanes are painted.
const roads=[],segments=[];
const oldRoadCount=0;
let features=[],plantations=[],treeQuery=()=>[],propQuery=()=>[],allTerrain=()=>[],roadIndex=new Map();
const districts=['Gloaming Ridge','The Pale Fells','Beacon Heights','Hartwood','Thornmere','The Wool Coast','Low Chapel','Willow Vale','Stonebreak',
 'Frostgate','Glacier Watch','King’s Divide','Wolf North','Dawnspine','Windward March','Copper Downs','The Amber Steppe',
 'Sunfall Reach','Blackstone Pass','Raven Ford','The Salt Wash','Southmoor','Hollow Crown','The Ashwood','Westwatch'];
const district=(x,y)=>typeof regionId==='function'?regionId(x,y):clamp(Math.floor(x/W)+1,0,2)+clamp(Math.floor(y/H)+1,0,2)*3;
function buildRoadIndex(){
 roadIndex.clear();
 for(let o of segments){
  let i=Math.floor((Math.min(o.x,o.x+o.dx)-120)/240),I=Math.floor((Math.max(o.x,o.x+o.dx)+120)/240),
      j=Math.floor((Math.min(o.y,o.y+o.dy)-120)/240),J=Math.floor((Math.max(o.y,o.y+o.dy)+120)/240);
  for(let yy=j;yy<=J;yy++)for(let xx=i;xx<=I;xx++){
   const key=xx+yy*256;
   if(!roadIndex.has(key))roadIndex.set(key,[]);
   roadIndex.get(key).push(o)
  }
 }
}
function roadNear(x,y,d=18){return onPath(x,y,roadIndex.get(Math.floor(x/240)+Math.floor(y/240)*256)||[],d)}
function buildFrontierRoads(camps){roads.length=0;segments.length=0;buildRoadIndex()}
function lotLanes(){return []}
function seedWilds(){
 const map=typeof mapProfile22==='function'&&mapProfile22(s);
 let R=rng(map?map.seed+401:s.realm?province(s.realm.i).seed+401:8821);
 features=[];plantations=[];
 const camps=typeof raidCamps==='function'?raidCamps(s):[];
 buildFrontierRoads(camps);
 const campQuery=spatial(camps);
 function clear(x,y,d=50){
  return Math.abs(x-river(y))>92&&x>borderland.left+20&&x<borderland.right-20&&y>borderland.top+20&&y<borderland.bottom-20&&!roadNear(x,y,d*.53)&&!farPosts.some(o=>Math.hypot(o.x-x,o.y-y)<d+78)&&!campQuery(x,y,d+130,d+130).some(o=>Math.hypot(o.x-x,o.y-y)<d+120)
 }
 // Peripheral shelterbelts and woodland clusters belong to the same
 // physical tree index as existing forests. Leave the settlement and
 // approach corridors clear; built plots and roads clear them as usual.
 const groveR=rng((map?map.seed:s.realm?province(s.realm.i).seed:8821)+1616);
 for(let k=0;k<34;k++){
  const cx=170+groveR()*(W-340),cy=160+groveR()*(H-320);
  if(Math.hypot(cx-keep.x,cy-keep.y)<735)continue;
  for(let n=0;n<17;n++){
   const a=groveR()*Math.PI*2,r=Math.sqrt(groveR())*192;
   const x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r*.73;
   if(x<45||x>W-45||y<45||y>H-45||Math.hypot(x-keep.x,y-keep.y)<650||!clear(x,y,58))continue;
   grove.push({x,y,s:70+groveR()*90,tree:groveR()<.35?14:groveR()<.6?15:16})
  }
 }
 const minX=Math.floor(borderland.left/W),maxX=Math.ceil(borderland.right/W)-1,minY=Math.floor(borderland.top/H),maxY=Math.ceil(borderland.bottom/H)-1;
 for(let j=minY;j<=maxY;j++)for(let i=minX;i<=maxX;i++){
  const core=!i&&!j,n=district(i*W+300,j*H+300),front=Math.abs(i)>1||Math.abs(j)>1;
  if(!core){
   let density=front?[31,26,35,38,39,29,23,34][n%8]:[59,34,37,125,0,40,64,44,35][n];
   for(let k=0;k<density;k++){
    const ox=W*(i+R()),oy=H*(j+R()),radius=front?430:394;
    for(let v=0;v<(front?19:22);v++){
     let x=ox+R()*radius-radius*.5,y=oy+R()*302-151;
     if(!clear(x,y,60))continue;
     let pine=j<0?.87:(front?.55:.35);
     grove.push({x,y,s:77+R()*(front?115:95),tree:R()<pine?14:15+(R()>.5?1:0)})
    }
   }
   for(let k=0;k<(j<0?42:front?19:13);k++){
    let x=W*(i+R()),y=H*(j+R());
    for(let m=0;m<4;m++){
     let X=x+m*67-90,Y=y+R()*50;
     if(clear(X,Y,155))features.push({pic:12,x:X,y:Y,s:56+R()*(front?102:74)})
    }
   }
  }
  for(let k=0;k<(core?38:front?110:145);k++){
   let x=W*(i+R()),y=H*(j+R());
   if(clear(x,y)&&(!core||dist({x,y},keep)>600))features.push({x,y,pic:13,s:13+R()*29})
  }
  for(let k=0;k<(core?38:j<0?6:front?12:21);k++){
   let x=W*(i+R()),y=H*(j+R());
   if(!clear(x,y,136)||dist({x,y},keep)<590)continue;
   plantations.push({x,y,z:.45+R()*.57,i:k+n*100})
  }
 }
 for(let p of woods.slice(originalWoods))for(let k=0;k<25;k++){
  let x=p.x+R()*180-90,y=p.y+R()*140-70;
  if(clear(x,y))grove.push({x,y,tree:R()<.5?14:16,s:78+68*R()})
 }
 for(let o of farPosts){
  features.push({...o,s:o.pic===8?67:o.pic===10?134:100,post:true});features.push({x:o.x+95,y:o.y+37,pic:14,s:40});
  for(let sign of [-1,1]){
   if(clear(o.x+sign*142,o.y-30))grove.push({x:o.x+sign*142,y:o.y-30,s:122,tree:15});
   features.push({x:o.x+sign*90,y:o.y-32,pic:13,s:30})
  }
  if([9,11].includes(o.pic))plantations.push({x:o.x-175,y:o.y-79,z:.83,i:o.id})
 }
 for(let j=minY;j<=maxY;j++)if(j!==0)for(let k=0;k<255;k++){
  let y=(j+R())*H,x=river(y)+(R()<.5?1:-1)*(76+R()*58);
  if(!bridge(y)&&!roadNear(x,y,25))grove.push({x,y,tree:R()<.62?15:16,s:27+R()*67})
 }
 for(let z of [[1107,1121],[1560,882],[1811,1005],[1293,904],[782,987],[2260,998],[868,1407],[1598,1256]])features.push({x:z[0],y:z[1],pic:14,s:32});
 for(let point of [[1706,1100],[1696,1100],[1686,1100],[1676,1100],[1666,1100],[1656,1100]])features.push({rail:true,x:point[0],y:point[1],w:5,d:1});
 for(let [x,y,z] of [[880,918,.88],[1019,1114,.94],[1115,1179,.73],[836,807,.67],[1842,778,.7],[2219,1186,1.25],[2380,1098,.8],[1574,1231,.6],[1318,674,.66]])plantations.push({x,y,z,i:x})
}
function indexWilds(){
 const camps=typeof raidCamps==='function'?raidCamps(s):[],sites=spatial(s.sites),campIndex=spatial(camps),localRoad=buildRoadSegments(lotLanes());
 const hidden=o=>sites(o.x,o.y,150,120).some(b=>Math.hypot(o.x-b.x,(o.y-b.y)*1.45)<(b.k==='hall'||b.k==='towncentre'?144:b.k==='shrine'?123:b.k==='farm'?124:102))||
 campIndex(o.x,o.y,145,145).some(b=>dist(o,b)<144)||(s.remains||[]).some(b=>dist(o,b)<92)||onPath(o.x,o.y,localRoad,20)||typeof roadClear12==='function'&&roadClear12(s,o.x,o.y,5);
 const trees=[],trunks=new Set(),plots=spatial(plantations);
 for(let o of grove){
  if(o.x<borderland.left||o.x>borderland.right||o.y<borderland.top||o.y>borderland.bottom)continue;
  if(s.scars?.some(p=>dist(o,p)<79)||s.forts?.some(f=>wallGap(o,f)<16))continue;
  if(s.battle&&o.x>1610&&o.x<2700&&Math.abs(o.y-960)<225)continue;
  if(bridge(o.y)&&Math.abs(o.x-river(o.y))<146)continue;
  if(hidden(o)||roadNear(o.x,o.y,40)||farPosts.some(p=>dist(o,p)<(p.id>=12?116:112)))continue;
  if(plots(o.x,o.y,138,114).some(p=>Math.abs(o.x-p.x)/123+Math.abs(o.y-p.y)/94<p.z))continue;
  let id=Math.floor(o.x/36)+1024*Math.floor(o.y/36);
  if(trunks.has(id))continue;
  trees.push(o);trunks.add(id)
 }
 const stand=spatial(trees),kept=new Set();
 for(let tree of trees){
  if(!stand(tree.x,tree.y,36,36).some(other=>kept.has(other)&&dist(tree,other)<35))kept.add(tree)
 }
 const visible=[...kept];
 const props=features.filter(o=>o.post||!hidden(o));
 const raw=spatial(visible);
 if(typeof forestryRaw22!=='undefined')forestryRaw22=raw;
 treeQuery=(x,y,w,h)=>{const items=raw(x,y,w,h),f=typeof forestryState22==='function'&&forestryState22(s);return f?items.filter(o=>forestryAlive22(s,o,f)):items};
 propQuery=spatial(props);const nearTerrain=spatial([...visible,...props]);allTerrain=(x,y,w,h)=>{const f=typeof forestryState22==='function'&&forestryState22(s);return nearTerrain(x,y,w,h).filter(o=>(!o.tree||!f||forestryAlive22(s,o,f))&&!(typeof roadClear12==='function'&&roadClear12(s,o.x,o.y,o.tree?7:3)))}
}
