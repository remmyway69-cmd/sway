'use strict';
// Original Blender exports; decode once on demand. Positions are millimetres,
// palette IDs and smooth normals shared by each indexed part.
const decodedAssets21=new Map(),worldAssetCache21=new Map();
function bytes21(s){
 if(typeof atob==='function')return Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',out=new Uint8Array(Math.floor(s.length*3/4)-(s.endsWith('==')?2:s.endsWith('=')?1:0));
 let x=0,bits=0,j=0;
 for(const c of s){if(c==='=')break;const d=alphabet.indexOf(c);if(d<0)continue;x=(x<<6)|d;bits+=6;if(bits>=8){bits-=8;out[j++]=(x>>bits)&255}}
 return out
}
function modelAsset21(name){
 if(decodedAssets21.has(name))return decodedAssets21.get(name);
 const catalogs=[
  [typeof blenderAssets21!=='undefined'?blenderAssets21:null,typeof blenderPalette21!=='undefined'?blenderPalette21:null],
  [typeof blenderProps23!=='undefined'?blenderProps23:null,typeof blenderPropsPalette23!=='undefined'?blenderPropsPalette23:null],
  [typeof blenderFauna23!=='undefined'?blenderFauna23:null,typeof blenderFaunaPalette23!=='undefined'?blenderFaunaPalette23:null]
 ];let raw=null,palette=null;
 for(const [catalog,colors] of catalogs)if(catalog&&catalog[name]){raw=catalog[name];palette=colors;break}
 if(!raw||!palette)return null;
 const vb=bytes21(raw.vertices),tb=bytes21(raw.triangles),V=new DataView(vb.buffer),T=new DataView(tb.buffer),pts=[],norm=[],faces=[];
 for(let i=0;i<vb.length;i+=6){pts.push([V.getInt16(i,true)/1000,V.getInt16(i+2,true)/1000,V.getInt16(i+4,true)/1000]);norm.push([0,0,0])}
 for(let i=0;i<tb.length;i+=8){
  const a=T.getUint16(i,true),b=T.getUint16(i+2,true),c=T.getUint16(i+4,true),m=palette[T.getUint8(i+6)],smooth=!!T.getUint8(i+7);
  if(!pts[a]||!pts[b]||!pts[c]||!m)throw Error('Invalid Blender asset '+name);
  const u=pts[b].map((x,k)=>x-pts[a][k]),v=pts[c].map((x,k)=>x-pts[a][k]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  if(Math.hypot(...n)<1e-9)continue;
  if(smooth)for(const id of [a,b,c])for(let j=0;j<3;j++)norm[id][j]+=n[j];
  faces.push([a,b,c,m[0],m[1],smooth])
 }
 for(const n of norm){const l=Math.hypot(...n)||1;for(let k=0;k<3;k++)n[k]/=l}
 const result={pts,norm,faces,bounds:raw.bounds.map(p=>p.map(q=>q/1000)),category:raw.category};
 decodedAssets21.set(name,result);return result
}
function assetLocal21(name,transform,flat,smooth,col=x=>x){
 const m=modelAsset21(name);if(!m)return false;
 const pts=m.pts.map(transform),origin=transform([0,0,0]);let normals=null;const inks=new Map();
 if(smooth)normals=m.norm.map(n=>{const p=transform(n).map((x,k)=>x-origin[k]),l=Math.hypot(...p)||1;return p.map(x=>x/l)});
 for(const [a,b,c,ink,mat,soft] of m.faces){
  const key=ink*32+mat;let color=inks.get(key);if(color===undefined){color=col(ink,mat);inks.set(key,color)}
  if(soft&&smooth&&((mat>=7&&mat<=10)||mat===23))smooth(pts[a],pts[b],pts[c],normals[a],normals[b],normals[c],color,mat);
  else flat(pts[a],pts[b],pts[c],color,mat)
 }
 return true
}
function assetWorld21(name,x,y,z,yaw=0,scale=1){
 if(name==='coal'||name==='goldore'){
  M.base(x,y,z,yaw,scale);
  const gold=name==='goldore',stone=gold?0x756a54:0x333838,slug=gold?0xb99b57:0x161a1a;
  M.gem(0,0,.14,.22,.20,.16,stone,5);
  M.gem(.16,.1,.1,.14,.13,.13,slug,5);
  M.gem(-.14,-.04,.11,.15,.13,.12,stone,5);
  for(let j=0;j<3;j++)M.gem(Math.sin(j*2.3)*.15,Math.cos(j*2.3)*.13,.19,.055,.05,.05,slug,4);
  return true
 }
 if(!modelAsset21(name))return false;
 if(typeof M.template15==='function'&&typeof M.instance15==='function'){
  const key=name+':'+Number(view3.directLighting15);let mesh=worldAssetCache21.get(key);
  // Templates are produced using neutral local coordinates and reused.
  if(!mesh){M.base();mesh=M.template15(()=>assetLocal21(name,p=>p,M.face,M.smoothFace));worldAssetCache21.set(key,mesh)}
  M.instance15(mesh,x,y,z,yaw,scale);
 }else{M.base(x,y,z,yaw,scale);assetLocal21(name,p=>p,M.face,M.smoothFace)}
 return true
}
function assetTint21(c,master,tint){
 const ch=sh=>Math.max(0,Math.min(255,Math.round(((c>>sh)&255)*((tint>>sh)&255)/Math.max(1,(master>>sh)&255))));
 return ch(16)*65536+ch(8)*256+ch(0)
}
// Give each resource its own bounded slot. Distinct food, grain, iron,
// equipment, and coin models do not share the same crate or mesh.
function stockSlots21(goods,rich=true){
 const names=['wood','food','grain','stone','iron','gear','gold','coal','goldore'].filter(k=>goods[k]>0),rows=Math.ceil(names.length/3);
 return names.map((name,i)=>{
  const row=Math.floor(i/3),n=Math.min(3,names.length-row*3),scale=rich?11+Math.min(3,Math.log2(1+goods[name]/10)):10;
  return {name,x:(i%3-(n-1)/2)*15,y:(row-(rows-1)/2)*15,scale:name==='gold'?scale*1.22:scale,quantity:goods[name]}
 })
}
