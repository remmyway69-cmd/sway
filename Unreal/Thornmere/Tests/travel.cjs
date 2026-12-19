'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const files=['sim','traveller','archive'].map(k=>fs.readFileSync(path.join(__dirname,'../Content/Valley',k+'.js'),'utf8'));
vm.runInNewContext(files.join('\n')+'\n('+verify.toString()+')()', {console,assert});
function verify(){
 let env={weather:'Clear',sites:[],near:()=>[],roads:[]};
 const hero=(x,y,mounted=false)=>({...newTraveller(),x,y,mounted});
 function drive(h,n,x=0,y=0,fast=false){
  for(let i=0;i<n;i++)travelTick(h,{x,y,fast},env);
  return h
 }
 for(let y of ford)for(let direction of [-1,1])for(let riding of [false,true]){
  let x=river(y),h=hero(x-125*direction,y,riding);
  drive(h,riding?280:850,direction);
  assert((h.x-x)*direction>110,'Bridge '+y+' direction '+direction+' · '+h.x);
  assert.equal(h.y,y)
 }
 for(let dir of [-1,1])for(let y of [-1040,734,1850,3080]){
  let h=hero(river(y)-dir*160,y,true);
  for(let f=0;f<100;f++){
   if(f===30)vault(h);drive(h,1,dir,0,true);assert(!wet(h.x,h.y),'riverbank collision')
  }
 }
 let h=hero(0,0);drive(h,30,1);assert(h.x>0&&h.x<18.51);
 let x=h.x;drive(h,30);assert(h.x>x&&h.vx===0);
 let a=drive(hero(0,0),120,1),d=drive(hero(0,0),120,1,1);
 assert(Math.abs(a.x-Math.hypot(d.x,d.y))<.01);
 let start=drive(hero(-1000,0),120,1,0,true);assert(start.energy<100);
 let ice={...start};drive(start,120);env.weather='Frost';drive(ice,120);assert(ice.x>start.x&&ice.vx===0);
 env.weather='Clear';h=hero(0,0);assert(vault(h));assert(!vault(h));drive(h,36);assert(h.z>8);drive(h,58);assert.equal(h.z,0);
 env.near=spatial([{x:30,y:0,w:2,d:40,rail:true}]);
 h=drive(hero(0,0),120,1);assert(h.x<=23);h=drive(hero(-35,0),54,1,0,true);vault(h);drive(h,120,1,0,true);assert(h.x>40);
 env.near=spatial([{tree:14,s:100,x:50,y:0}]);assert(drive(hero(0,0),120,1).x<45);
 env.near=()=>[];env.sites=[{x:130,y:40,k:'hall',lv:1}];
 h=drive(hero(0,40,true),180,1);assert(h.x<=44.001);drive(h,36,1,1);assert(h.y>40&&h.x<=44.001);
 env.sites=[];assert(borderland.width>=5*W&&borderland.height>=5*H);
 for(const [x,y,dx,dy] of [[borderland.left+10,borderland.top+20,-1,-1],[borderland.left+10,borderland.bottom-20,-1,1],[borderland.right-10,borderland.top+20,1,-1],[borderland.right-10,borderland.bottom-20,1,1]]){
  h=drive(hero(x,y,true),180,dx,dy);assert(h.x>=borderland.left+8&&h.x<=borderland.right-8&&h.y>=borderland.top+8&&h.y<=borderland.bottom-8,'outer map collision');
  assert.equal(h.vx,0);assert.equal(h.vy,0)
 }
 h=drive(hero(-W-90,-H-100,true),180,-1,-1);assert(h.x<-W-140&&h.y<-H-150,'traversal beyond old border');
 console.log('PASS · mounted and foot crossings, banks, diagonal speed, braking, frost, jumps, rails, trunks, sliding and all four expanded map bounds');
 let g=startShire();g.hero=newTraveller();
 for(let o of farPosts){
  g.hero.x=o.x;g.hero.y=o.y+80;
  assert.equal(visitPost(g),'');const inventory=JSON.stringify(g.inv);
  assert(visitPost(g));assert.equal(JSON.stringify(g.inv),inventory)
 }
 assert.equal(g.hero.visited.length,farPosts.length);assert(g.awards.includes('Keeper of the roads'));
 assert.equal(build(g,'home',-2350,-1360),'');
 let imported=unpack(pack(g));assert.equal(imported.hero.visited.length,farPosts.length);assert.equal(imported.sites.at(-1).x,-2350);
 assert(!unpack(pack(startShire())).hero);
 console.log('PASS · waystations pay once, remote land construction, expanded bounds and original save import')
}
