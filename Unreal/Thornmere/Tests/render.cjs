// Render actual 3D geometry and test depth ordering, high-DPI canvases and
// land projection. The Canvas mock is only a pixel sink, not a fake renderer.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const files=['archive','points','terrain12','towncentres12','upgrade12','escort12','roads12','sim','traveller','landscape','atlas','wilds','journey','wildlife12','progression12','weapons','motion','climate','terrain3','engine3','architecture','actors3d','npcorders','village','particles3','forest3','camps3','wildart12','world3'];
const src=files.map(k=>fs.readFileSync(__dirname+'/../Content/Valley/'+k+'.js','utf8')).join('\n');
function surface(w=32,h=32){
 let canvas={width:w,height:h,style:{},shot:null};
 const noop=()=>{};
 const ctx=new Proxy({
  createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
  getImageData(x,y,w,h){const img=this.createImageData(w,h);new Uint32Array(img.data.buffer).fill(0xff65906c);return img},
  putImageData(img){canvas.shot=img},
  createRadialGradient(){return{addColorStop:noop}},
  createLinearGradient(){return{addColorStop:noop}},
  measureText(text){return{width:text.length*7}}
 },{get(o,k){return k in o?o[k]:noop}});
 canvas.getContext=k=>k==='2d'?ctx:null;
 return canvas
}
const world=surface();
if(!process.env.BOOT_ONLY)vm.runInNewContext(src+'\n('+verify.toString()+')()',{
 assert,console,s:null,muted:false,paused:false,follow:null,buildKey:'',cursor:null,innerWidth:1920,innerHeight:1080,devicePixelRatio:1,performance,
 Image:class{},document:{getElementById:()=>world,createElement:()=>surface()},
 surface,note(){},refresh(){},save(){},chime(){},foley(){}
});
function verify(){
 s=pitchedBattle();s.hero=newTraveller();resetMotion();climateFrame(.1,Date.parse('2026-07-18T16:00:00Z'));
 // Even a smaller CSS viewport has an HD backing store, preserving aspect.
 for(let [w,h,dpr] of [[1920,1080,1],[1280,720,1],[1280,800,1],[1920,1080,2],[3440,1440,1],[1720,720,1]]){
  innerWidth=w;innerHeight=h;devicePixelRatio=dpr;resize();
  assert(canvas.width>=1920&&canvas.height>=1080);
  assert(Math.abs(canvas.width/canvas.height-w/h)<.005);
  assert(renderSize().w===canvas.width);if(w/h>=2.15){assert.equal(canvas.width,3440);assert.equal(canvas.height,1440)}
 }
 innerWidth=1920;innerHeight=1080;devicePixelRatio=1;resize();
 // Flat/walkable ground, variable yaw and pitch.
 for(let yaw of [-2,-.29,.3,1.65])for(let pitch of [.488,.827,1.234]){
  view3.yaw=yaw;view3.pitch=pitch;orient();
  for(let dx of [-150,-10,200])for(let dy of [-180,0,170]){
   let p={x:cam.x+dx,y:cam.y+dy},[X,Y]=project(p.x,p.y),q=unproject(X,Y);
   assert(Math.hypot(q.x-p.x,q.y-p.y)<1,'camera inverse must land on the visible terrain');
  }
 }
 // The camera cannot leave the enlarged map even after a rotation.
 for(let [x,y] of [[borderland.left-100,borderland.top-100],[borderland.right+100,borderland.bottom+100]]){
  cam.x=x;cam.y=y;confine();assert(cam.x>borderland.left&&cam.x<borderland.right&&cam.y>borderland.top&&cam.y<borderland.bottom)
 }
 cam.x=1450;cam.y=940;cam.z=1;view3.pitch=.827;view3.yaw=-.29;confine();orient();
 const raster=surface(),tex=surface(8,8),render=softRenderer(raster);
 // The top triangle must win regardless of submission order.
 view3.pitch=Math.PI*.5;view3.yaw=0;orient();
 function frame(reverse){
  M.begin();
  for(let z of reverse?[35,0]:[0,35]){
   M.tri(cam.x-200,cam.y-140,z,cam.x+200,cam.y-140,z,cam.x,cam.y+280,z,z===0?0xe21a17:0x17b037)
  }
  render(M.data(),tex,1);
  const idx=(Math.floor(raster.height/2)*raster.width+Math.floor(raster.width/2))*4;
  return Array.from(raster.shot.data.slice(idx,idx+4))
 }
 const front=frame(false),reverse=frame(true);
 assert.deepEqual(front,reverse);assert(front[1]>front[0]*1.8,'front green triangle should occlude red');
 console.log('PASS · camera zoom and all map bounds; 1080p+ logical GPU/HUD backing size; actual software depth pass independent of draw order ('+raster.width+' × '+raster.height+')');
 // Assemble the real starting battle, including terrain triangles, buildings,
 // foliage, villagers, moving formations, and hero. All scripts use the same
 // scene3 path as the browser. A uniform texture suffices for geometry checks.
 view3.pitch=.827;view3.yaw=-.29;orient();terrain=season(s);
 seedWilds();indexWilds();refreshLand();
 for(let i=0;i<20;i++){step(s,.05,combatFX);animate(.05);liveVillage(.05)}
 let tri=0,materials=new Set(),pixels=0;
 render3=(data,land,rev)=>{
  tri=data.length/12;
  const colors=new Uint32Array(data.buffer);
  for(let i=0;i<data.length;i+=4){
   assert(Number.isFinite(data[i]+data[i+1]+data[i+2]),'finite world geometry');
   materials.add(colors[i+3]>>>24)
  }
  render(data,tex,rev+1);
  const ar=new Uint32Array(raster.shot.data.buffer),unique=new Set();
  for(let i=0;i<ar.length;i+=59)unique.add(ar[i]);
  pixels=unique.size;
 };
 scene3(.05);assert(tri>10000&&materials.size>=2&&pixels>15,'actual scene must contain shaded world and objects');
 console.log('PASS · battle scene: '+tri+' real triangles, '+materials.size+' material classes, '+pixels+' sampled shaded pixel colors');
 // Teleport test camera to a new outer raid location (not gameplay teleport).
 s=startShire();s.hero=newTraveller();resetMotion();indexWilds();refreshLand();
 const camps=raidCamps(s);let remote=camps.find(o=>o.x<-W||o.y<-H||o.x>2*W||o.y>2*H);
 assert(remote,'raid targets exist beyond old border');
 cam.x=remote.x;cam.y=remote.y;cam.z=1.8;confine();orient();
 scene3(.05);assert(tri>1000&&materials.size>=2&&pixels>10);
 console.log('PASS · remote raider camp scene ('+Math.round(remote.x)+','+Math.round(remote.y)+') rasterizes '+tri+' triangles and '+pixels+' sampled colors');
}

// Load scripts in their actual index.html order and drive the first frame plus
// the important view changes. UI nodes are lightweight stubs; this catches
// missing symbols and script-order regressions even without a browser binary.
const index=fs.readFileSync(__dirname+'/../Content/Valley/index.html','utf8');
const pageSrc=[...index.matchAll(/<script src="([^"?]+)\?[^"]*"><\/script>/g)].map(m=>fs.readFileSync(__dirname+'/../Content/Valley/'+m[1],'utf8')).join('\n');
async function pageHarness(mode){
 const elems=new Map(),storage=new Map(),noop=()=>{};
 function element(){
  const e=surface(1280,720),classes=new Set();
  Object.assign(e,{dataset:{},textContent:'',innerHTML:'',hidden:false,scrollTop:0,
   parentNode:{classList:{toggle:noop}},classList:{
    add:(k)=>classes.add(k),remove:(k)=>classes.delete(k),contains:(k)=>classes.has(k),toggle(k,b){if(b??!classes.has(k)){classes.add(k);return true}classes.delete(k);return false}
   },
   setAttribute:noop,insertAdjacentHTML:noop,append:noop,appendChild:noop,
   addEventListener:noop,remove:noop,before:noop,matches:()=>false,
   querySelector:()=>element(),querySelectorAll:()=>[],open:false,showModal(){this.open=true},close(){this.open=false},
   getBoundingClientRect:()=>({left:0,top:0,width:1280,height:720})
  });
  return e
 }
 const ctx={assert,console,performance,URLSearchParams,innerWidth:1280,innerHeight:720,devicePixelRatio:1,Path2D:class{},Image:class{},
  location:{search:'?mode='+mode,protocol:'http:',href:'',hash:''},window:{addEventListener:noop},
  document:{hidden:false,body:element(),createElement:()=>element(),querySelectorAll:()=>[],addEventListener:noop,getElementById(id){if(!elems.has(id))elems.set(id,element());return elems.get(id)}},
  requestAnimationFrame:f=>{if(f.name!=='frame')queueMicrotask(()=>f(0))},setTimeout:()=>0,clearTimeout:noop,
  localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}
 };
 await vm.runInNewContext(pageSrc+`
 (async()=>{const actualPaint=paint;paint=()=>{};await atlas.onload();paint=actualPaint;assert(el('loading16').hidden&&el('loadProgress16').value===100);
 // Material rasterization has its own test above. Keep boot smoke focused on
 // script wiring and actual scene assembly; skip expensive 2D base texture.
 terrain=season(s);render3=()=>{};
 frame(16);assert(s.hero&&M.count()>1000);assert(inventory19.valid(s,borderland));
 issue('inventory19');assert(el('panel').innerHTML.includes('Lord’s pack')&&el('panel').innerHTML.includes('Storage locations'));
 const source=s.sites[0];s.hero.x=source.x;s.hero.y=source.y+62;
 const drop=inventory19.pile(s,s.hero,{wood:9,food:4});issue('inv19hero:collect:'+drop.id);assert.equal(inventory19.sum(inventory19.cargo(s,'host')),13);
 issue('inv19hero:deposit:'+source.id);assert(inventory19.sum(inventory19.cargo(s,'host'))<13);
 issue('back');const before=heroWeaponLabel(s.hero);issue('weapon');assert.notEqual(heroWeaponLabel(s.hero),before);assert((s.battle||raidCamps(s).length===40)&&farPosts.length===38);const live=liveSky;issue('skyToggle');assert.notEqual(liveSky,live);
 issue('graphics20');assert(el('graphicsDialog20').open);assert(el('graphicsDialog20').innerHTML.includes('Shadow resolution'));el('graphicsDialog20').close();
 setGraphics20(graphicsPresets20.low);assert.equal(graphics20.fps,30);assert.equal(canvas.height,720);setGraphics20(graphicsPresets20.high);
 innerWidth=3440;innerHeight=1440;resize();assert.equal(canvas.width,3440);assert.equal(canvas.height,1440);
 innerWidth=1280;innerHeight=720;resize();
 issue('main13');assert.equal(location.href,'menu.html?v=23');
 issue('character13');assert.equal(modal,'character13');el('army13').value='Vale Wardens';el('crest13').value='2';issue('identitySave13');
 assert(s.identity13.army==='Vale Wardens'&&s.identity13.crest===2);assert(el('armyName13').textContent==='Vale Wardens');assert(!has('manual'));
 issue('resume');assert(!modal);
 issue('multiplayer');assert(el('netDialog').innerHTML.includes('Host co-op campaign')&&!el('netDialog').innerHTML.includes('Host PvP match'));netClose();
 issue('duelLobby12');assert(el('netDialog').innerHTML.includes('Host PvP match')&&!el('netDialog').innerHTML.includes('Host co-op campaign'));netClose();
 if(battleLink){
  assert(s.battle&&paused);issue('pause');frame(70);assert(animClock>0);
  issue('fortify');assert(panel==='build'&&buildTab==='forts');assert(works.ballista&&works.stonewall&&works.stakes&&plans.inn&&plans.well&&plans.workshop);
 }else{
  assert(s.realm&&raidCamps(s).length>=25);
  issue('eventboard15');assert.equal(panel,'contracts15');assert(el('panel').innerHTML.includes('A hearth in the wild'));
  issue('event15:homes');assert.equal(s.events15.state,'active');
  issue('ledger');issue('view:treasury');assert(el('panel').innerHTML.includes('Cargo ledger'));
  issue('reliquary15');assert.equal(panel,'reliquary15');assert(el('panel').innerHTML.includes('WAR RELIQUARY'));
  issue('army');assert(el('panel').innerHTML.includes('Muster'));
  issue('raids');assert(panel==='raids');
  const c=raidCamps(s).find(o=>o.x<-W);issue('raidFocus:'+c.id);
  assert(dist(cam,c)<10);frame(72);assert(M.count()>1000);
  issue('home');issue('wander');assert(exploring&&!view3.street,'selection starts overhead');
  const hall=s.sites.find(b=>b.k==='hall'),room=roomSpec21(s,hall);Object.assign(s.hero,roomWorld21(room,room.door,room.out));
  issue('interior21');assert.equal(s.hero.room21,room.token);frame(110);
  issue('interior21');assert(!s.hero.room21);
  view3.eyeReady20=false;

  issue('pitch');assert(view3.street&&!view3.firstPerson20);issue('pitch');assert(view3.street&&view3.firstPerson20);
  const eye=view3.eye.slice();assert(eye.every(Number.isFinite));assert(Math.hypot(eye[0]-s.hero.x,eye[1]-s.hero.y)<5);
  issue('pitch');assert(!view3.street&&!view3.firstPerson20);issue('wander');assert(!exploring);
 }
 issue('build');if(panel!=='build')issue('build');issue('buildTab:roads');issue('place:track');issue('layoutMode14:curve');const oldRoads=roadArray12(s).length;
 assert(layoutInput14({x:1000,y:1250},false,false));assert(layoutDraft14.a&&!layoutDraft14.b);
 assert(layoutInput14({x:1170,y:1410},false,false));assert(layoutDraft14.b);assert.equal(roadArray12(s).length,oldRoads);
 layoutInput14({x:1000,y:1250},true,false);assert(!layoutDraft14);
 console.log('PASS · '+realmLink+' index.html script-order boot, separate loading screen, scene frame and command wiring');
 })()
 `,ctx)
}
pageHarness('battle').then(()=>pageHarness('realm')).catch(e=>{console.error(e);process.exitCode=1});
