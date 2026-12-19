'use strict';
// Orthographic camera, one metre-based model space, one Z-buffer. The software
// path consumes the same world triangles as WebGL, including on embedded hosts.
const view3={yaw:-.29,pitch:.827,z:0,sin:0,cos:1,up:1,back:0,software:false,directLighting15:false,gpuInstances17:false,cutout18:false,texture18:false,smoothActors18:false,renderWidth:0,renderHeight:0,street:false,firstPerson20:false,eyeReady20:false,cameraDt20:0,vista:false,eye:[0,0,0],focal:1};
function orient(){
 let v=view3;v.sin=Math.sin(v.yaw);v.cos=Math.cos(v.yaw);v.up=Math.sin(v.pitch);v.back=Math.cos(v.pitch);
 v.z=groundZ(cam.x,cam.y);if(v.street)streetCamera13();else if(v.vista)vistaCamera13()
}
// Street view uses a real perspective frustum, not a flattened zoom.
function streetCamera13(){
 const v=view3,h=s.hero,sep=h.mounted?94:77,head=h.mounted?57:41;
 const dt=clamp(v.cameraDt20||0,0,.12),room=typeof roomFor21==='function'&&roomFor21(s,h);
 if(room){
  const k=1-Math.exp(-dt*18),d=v.firstPerson20?0:18,local=roomLocal21(room,h.x+v.sin*d,h.y+v.cos*d);
  const p=roomWorld21(room,clamp(local.x,-room.w/2+2,room.w/2-2),clamp(local.y,-room.l/2+2,room.l/2-2));
  const z=room.z+(v.firstPerson20?29.5:38);
  if(!v.eyeReady20)v.eye=[p.x,p.y,z];else{v.eye[0]+=(p.x-v.eye[0])*k;v.eye[1]+=(p.y-v.eye[1])*k;v.eye[2]+=(z-v.eye[2])*k}
  v.eyeReady20=true;v.focal=sy*(v.firstPerson20?.72:.60);return
 }
 if(v.firstPerson20){
  const height=h.mounted?44:29.5,x=h.x-v.sin*1.1,y=h.y-v.cos*1.1;
  // Eye follows the collision body, never the head mesh. Small, bounded
  // gait motion preserves a stable horizon even while sprinting.
  const bob=h.stepping?Math.sin((h.phase||0)*Math.PI*4)*Math.min(.55,Math.hypot(h.vx||0,h.vy||0)*.007):0;
  const z=groundZ(h.x,h.y)+(h.z||0)+height+bob;
  if(!v.eyeReady20)v.eye=[x,y,z];
  else{
   const k=1-Math.exp(-dt*28),kz=1-Math.exp(-dt*13);
   v.eye[0]+=(x-v.eye[0])*k;v.eye[1]+=(y-v.eye[1])*k;v.eye[2]+=(z-v.eye[2])*kz;
   v.eye[2]=Math.max(v.eye[2],groundZ(v.eye[0],v.eye[1])+height*.76)
  }
  v.eyeReady20=true;v.focal=sy*.72;return
 }
 let bx=v.sin*sep,by=v.cos*sep,ez=groundZ(h.x,h.y)+h.z+head;
 // Contract the boom rather than push the viewpoint through a house or rock.
 for(let k=1;k<=12;k++){
  const f=k/12,x=h.x+bx*f,y=h.y+by*f;
  const roof=s.sites.some(b=>{
   const [w,d]=plotBounds13(b);
   return Math.abs(x-b.x)<w+3&&Math.abs(y-b.y)<d+3
  });
  const wall=(s.forts||[]).some(o=>!o.open&&!o.build&&wallGap({x,y},o)<4);
  if(roof||wall){const q=Math.max(.22,(k-2)/12);bx*=q;by*=q;break}
 }
 const x=h.x+bx,y=h.y+by;
 const targetZ=Math.max(ez,groundZ(x,y)+head*.8),length=Math.hypot(bx,by);
 // Pull inward immediately when obstructed; ease outward when the path clears.
 const previous=v.boom20??length;
 const boom=length<previous?length:previous+(length-previous)*(1-Math.exp(-dt*9));
 const f=length?boom/length:0,tx=h.x+bx*f,ty=h.y+by*f;
 if(!v.eyeReady20){v.eye=[tx,ty,targetZ];v.boom20=length}
 else{v.eye=[tx,ty,Math.max(groundZ(tx,ty)+head*.8,v.eye[2]+(targetZ-v.eye[2])*(1-Math.exp(-dt*12)))];v.boom20=boom}
 v.eyeReady20=true;v.focal=sy*.86*(cam.z/4.3)**.40;
}
function perspective13(){return view3.street||view3.vista}
function vistaCamera13(){
 const v=view3;v.focal=sy*.84;
 const depth=clamp(v.focal/Math.max(zoom,.23),360,2200);
 const x=cam.x+v.sin*v.back*depth,y=cam.y+v.cos*v.back*depth;
 v.eye=[x,y,Math.max(v.z+depth*v.up,groundZ(x,y)+30)]
}
function streetCoords13(x,y,z){
 const v=view3,dx=x-v.eye[0],dy=y-v.eye[1],dz=z-v.eye[2];
 const fy=dx*v.sin+dy*v.cos;
 return [dx*v.cos-dy*v.sin,fy*v.up-dz*v.back,-fy*v.back-dz*v.up]
}
function streetRange13(){return view3.vista?(view3.software?2600:4800):view3.software?1000:1450}
function project(x,y,z=groundZ(x,y)){
 if(perspective13()){const [a,b,d]=streetCoords13(x,y,z);if(d<2)return [a<0?-1e4:1e4,b<0?-1e4:1e4];return [sx*.5+a*view3.focal/d,sy*.5+b*view3.focal/d]}
 const v=view3,dx=x-cam.x,dy=y-cam.y;
 return [sx*.5+zoom*(dx*v.cos-dy*v.sin),sy*.5+zoom*((dx*v.sin+dy*v.cos)*v.up-(z-v.z)*v.back)]
}
// Invert the horizontal orthographic projection by intersecting the sloping
// ground instead of assuming an infinitely flat board. Steep ridges use a
// short ray-height search when the usual fixed-point iteration cannot converge.
function unproject(px,py){
 if(perspective13()){
  const v=view3,a=(px-sx*.5)/v.focal,b=(py-sy*.5)/v.focal;
  let dX=a*v.cos+(b*v.up-v.back)*v.sin,dY=-a*v.sin+(b*v.up-v.back)*v.cos,dZ=-v.up-b*v.back;
  const at=t=>({x:v.eye[0]+dX*t,y:v.eye[1]+dY*t});
  let last=2;
  for(let t=10;t<streetRange13();t+=Math.max(8,t*.07)){
   const p=at(t);
   if(groundZ(p.x,p.y)>=v.eye[2]+dZ*t){
    let l=last,r=t;for(let i=0;i<15;i++){let m=(l+r)*.5,q=at(m);if(groundZ(q.x,q.y)>v.eye[2]+dZ*m)r=m;else l=m}
    return at((l+r)*.5)
   }
   last=t
  }
  return at(Math.min(streetRange13(),400))
 }
 const v=view3,dx=(px-sx*.5)/zoom,dy=(py-sy*.5)/zoom;
 function at(z){
  const b=(dy+(z-v.z)*v.back)/v.up;
  return {x:cam.x+dx*v.cos+b*v.sin,y:cam.y-dx*v.sin+b*v.cos}
 }
 let z=v.z,p=at(z),h=groundZ(p.x,p.y);
 for(let i=0;i<10;i++){
  if(Math.abs(z-h)<.12)return p;
  z=h;p=at(z);h=groundZ(p.x,p.y)
 }
 let high=Math.max(z,h,v.z)+320,low=high-40;
 while(low>=-160){
  const q=at(low),f=groundZ(q.x,q.y)-low;
  if(f>=0){
   for(let i=0;i<18;i++){
    const m=(high+low)*.5,r=at(m);
    if(groundZ(r.x,r.y)>=m)low=m;else high=m
   }
   return at((high+low)*.5)
  }
  high=low;low-=40
 }
 return p
}
function onScene(x,y,r=100,z=undefined){
 if(perspective13()){
  const v=view3,dx=x-v.eye[0],dy=y-v.eye[1];
  if(Math.hypot(dx,dy)>streetRange13()+r)return false;
  // Cull in true camera space, including height and pitch. Horizontal
  // distance alone clips visible roofs and forest at steep aerial angles.
  const [lat,vertical,depth]=streetCoords13(x,y,z===undefined?groundZ(x,y)+r*.35:z);
  const hx=sx/(2*v.focal),hy=sy/(2*v.focal),radius=r+28;
  if(depth< -radius||Math.abs(lat)>depth*hx+radius*Math.hypot(1,hx)||
     Math.abs(vertical)>depth*hy+radius*Math.hypot(1,hy))return false;
  return true
 }
 const v=view3,dx=x-cam.x,dy=y-cam.y;
 if(Math.abs(dx*v.cos-dy*v.sin)>sx*.5/zoom+r)return false;
 const d=(dx*v.sin+dy*v.cos)*v.up,limit=sy*.5/zoom+r;
 if(z===undefined&&Math.abs(d)<limit*.84)return true;
 if(z===undefined)z=groundZ(x,y);
 return Math.abs(d-(z-v.z)*v.back)<limit
}
const M=(()=>{
 let tx=0,ty=0,tz=0,co=1,si=0,k=1,len=0;
 let buf=new Float32Array(1024*1024),colors=new Uint32Array(buf.buffer);
 const fixedSun=[-.567,.252,.784];
 const LUT=Array.from({length:33},(_,n)=>Array.from({length:n},(_,i)=>[Math.cos(2*Math.PI*i/n),Math.sin(2*Math.PI*i/n)]));
 function base(x=0,y=0,z=0,yaw=0,scale=1){
  tx=x;ty=y;tz=z;co=Math.cos(yaw)*scale;si=Math.sin(yaw)*scale;k=scale
 }
 function vertex(x,y,z,c){buf[len++]=x;buf[len++]=y;buf[len++]=z;colors[len++]=c}
 function tri(ax,ay,az,bx,by,bz,cx,cy,cz,color,material=0){
  if(len+12>=buf.length){let bigger=new Float32Array(buf.length*2);bigger.set(buf);buf=bigger;colors=new Uint32Array(buf.buffer)}
  if(view3.directLighting15){
   // GPU calculates true fragment normals from screen derivatives. Do not
   // relight every CPU-generated triangle a second time before uploading.
   const c=((color>>>16)&255)|(color&0xff00)|((color&255)<<16)|(material<<24);
   vertex(ax,ay,az,c);vertex(bx,by,bz,c);vertex(cx,cy,cz,c);return
  }
  let u=bx-ax,v=by-ay,w=bz-az,d=cx-ax,e=cy-ay,f=cz-az;
  let nx=v*f-w*e,ny=w*d-u*f,nz=u*e-v*d;
  let inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz+.00000001);
  // Winding-independent two-sided shading. The visible side faces the camera.
  if(perspective13()?(nx*(view3.eye[0]-ax)+ny*(view3.eye[1]-ay)+nz*(view3.eye[2]-az)<0):((nx*view3.sin+ny*view3.cos)*view3.back+nz*view3.up<0))inv=-inv;
  const l=typeof sky!=='undefined'&&sky.sun?sky.sun:fixedSun;
  let dot=(l[0]*nx+l[1]*ny+l[2]*nz)*inv;
  let q=material===2||material===3||material===15?1:.60+.13*Math.max(0,nz*inv)+.45*Math.max(0,dot)+.072*Math.min(0,dot);
  if(material===4||material===6)q=Math.max(.73,q);
  let c=(Math.min(255,((color>>>16)&255)*q)|0)|(Math.min(255,((color>>8)&255)*q)<<8)|(Math.min(255,(color&255)*q+5-4*dot)<<16)|(material<<24);
  vertex(ax,ay,az,c);vertex(bx,by,bz,c);vertex(cx,cy,cz,c)
 }
 function put(x,y,z){return [tx+x*co-y*si,ty+x*si+y*co,tz+z*k]}
 function local(a){return put(a[0],a[1],a[2])}
 function triangle(a,b,c,col,mat){tri(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2],col,mat)}
 function face(a,b,c,col,mat=0){triangle(local(a),local(b),local(c),col,mat)}
 // UVs for scanned foliage/mesh surfaces use R/G bytes; B carries seasonal
 // palette and brightness. No new vertex stride, and cached instances retain UVs.
 function uvFace(a,b,c,uvA,uvB,uvC,shade,mat){
  if(!view3.cutout18){face(a,b,c,0x435a2d,4);return}
  if(len+12>=buf.length){let bigger=new Float32Array(buf.length*2);bigger.set(buf);buf=bigger;colors=new Uint32Array(buf.buffer)}
  const emit=(p,uv)=>{const q=local(p),u=Math.round(Math.min(1,Math.max(0,uv[0]))*255),v=Math.round(Math.min(1,Math.max(0,uv[1]))*255);
   vertex(q[0],q[1],q[2],u|(v<<8)|((shade&255)<<16)|(mat<<24))};
  emit(a,uvA);emit(b,uvB);emit(c,uvC)
 }
 // Octahedrally quantised vertex normals in the previously unused material
 // tag ranges. All other assets use geometric normals as before.
 function smoothInk18(n,mat,C=co/k,S=si/k){
  const x=n[0]*C-n[1]*S,y=n[0]*S+n[1]*C,z=n[2];
  const l=Math.abs(x)+Math.abs(y)+Math.abs(z)||1;let u=x/l,v=y/l;
  if(z<0){const a=u;u=(1-Math.abs(v))*(a<0?-1:1);v=(1-Math.abs(a))*(v<0?-1:1)}
  const base=mat===8||mat===23?32:mat===9?96:mat===10?160:224,tall=mat===7?3:7;
  return base+Math.round((u*.5+.5)*7)+8*Math.round((v*.5+.5)*tall)
 }
 function smoothFace(a,b,c,na,nb,nc,col,mat){
  if(!view3.directLighting15||![7,8,9,10,23].includes(mat)){face(a,b,c,col,mat);return}
  if(len+12>=buf.length){let bigger=new Float32Array(buf.length*2);bigger.set(buf);buf=bigger;colors=new Uint32Array(buf.buffer)}
  let rgb=((col>>>16)&255)|(col&0xff00)|((col&255)<<16);
  // Wool/fur shares textile normal quantisation. One blue-channel LSB is
  // reserved to distinguish the two; all authored colour channels remain
  // accurate within 1/255 and the packed vertex size is unchanged.
  if(mat===8||mat===23)rgb=(rgb&~0x10000)|(mat===23?0x10000:0);
  const emit=(p,n)=>{const q=local(p);vertex(q[0],q[1],q[2],rgb|(smoothInk18(n,mat)<<24))};
  emit(a,na);emit(b,nb);emit(c,nc)
 }
 function rotateInk18(value,C,S){
  const tag=value>>>24;if(tag<32)return value;
  const base=tag<96?32:tag<160?96:tag<224?160:224,mat=base===32?8:base===96?9:base===160?10:7;
  const index=tag-base,tall=mat===7?3:7;let x=(index%8)*2/7-1,y=Math.floor(index/8)*2/tall-1,z=1-Math.abs(x)-Math.abs(y);
  if(z<0){const a=x;x=(1-Math.abs(y))*(a<0?-1:1);y=(1-Math.abs(a))*(y<0?-1:1)}
  return (value&0xffffff)|(smoothInk18([x,y,z],mat,C,S)<<24)
 }
 function quad(a,b,c,d,col,mat=0){triangle(a,b,c,col,mat);triangle(c,d,a,col,mat)}
 function box(x,y,z,w,d,h,col,angle=0,mat=0){
  let u=Math.cos(angle)*w*.5,v=Math.sin(angle)*w*.5,a=-Math.sin(angle)*d*.5,b=Math.cos(angle)*d*.5;
  let p=z-h*.5,l=z+h*.5;
  const A=put(x-u-a,y-v-b,p),B=put(x+u-a,y+v-b,p),C=put(x+u+a,y+v+b,p),D=put(x-u+a,y-v+b,p),
    E=put(x-u-a,y-v-b,l),F=put(x+u-a,y+v-b,l),G=put(x+u+a,y+v+b,l),H=put(x-u+a,y-v+b,l);
  quad(E,F,G,H,col,mat);quad(A,B,F,E,col,mat);quad(B,C,G,F,col,mat);quad(C,D,H,G,col,mat);quad(D,A,E,H,col,mat)
 }
 // Cut end grain is attached to the rod's own cross-section, not repeated
 // at arbitrary world coordinates. The extra UV data uses the same 16-byte
 // vertex layout as foliage; software lighting retains the ordinary colour.
 function woodCap23(a,b,c,uvA,uvB,col){
  if(len+12>=buf.length){let grow=new Float32Array(buf.length*2);grow.set(buf);buf=grow;colors=new Uint32Array(buf.buffer)}
  const shade=Math.max(45,Math.min(235,Math.round(((col>>>16)&255)*.87+((col>>>8)&255)*.13)));
  const emit=(p,uv)=>{const U=Math.round((uv[0]*.5+.5)*255),V=Math.round((uv[1]*.5+.5)*255);vertex(p[0],p[1],p[2],U|(V<<8)|(shade<<16)|(25<<24))};
  emit(a,uvA);emit(b,uvB);emit(c,[0,0])
 }
 function rod(a,b,r,col,end=r,n=5,mat=0){
  let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.sqrt(dx*dx+dy*dy+dz*dz);
  if(!l||l<1e-5)return;
  dx/=l;dy/=l;dz/=l;
  const v=Math.sqrt(dx*dx+dy*dy),ux=v?-dy/v:1,uy=v?dx/v:0;
  const A=local(a),B=local(b),endGrain=view3.directLighting15&&(mat===20||mat===21),sideMat=mat===21?20:mat;let p,q,lastUV;
  n=Math.max(3,Math.min(32,n|0));
  for(let i=0;i<=n;i++){
   const cs=LUT[n][i%n],u=cs[0],m=cs[1],x=u*ux-m*uy*dz,y=u*uy+m*ux*dz,z=m*v;
   const P=put(a[0]+x*r,a[1]+y*r,a[2]+z*r),Q=put(b[0]+x*end,b[1]+y*end,b[2]+z*end);
   if(i){
    triangle(p,P,Q,col,sideMat);
    if(end>0){triangle(Q,q,p,col,sideMat);if(endGrain)woodCap23(q,Q,B,lastUV,cs,col);else triangle(q,Q,B,col,mat)}
    if(dz<.999){if(endGrain)woodCap23(P,p,A,cs,lastUV,col);else triangle(P,p,A,col,mat)}
   }
   p=P;q=Q;lastUV=cs
  }
 }
 function gem(x,y,z,rx,ry,rz,col,n=6,mat=0){
  let top=put(x,y,z+rz),btm=put(x,y,z-rz),a,b;
  n=Math.max(3,Math.min(32,n|0));
  for(let i=0;i<=n;i++){
   const cs=LUT[n][i%n];
   let p=put(x+rx*cs[0],y+ry*cs[1],z+rz*.25),q=put(x+rx*(.71*cs[0]-.43*cs[1]),y+ry*(.71*cs[1]+.43*cs[0]),z-rz*.51);
   if(i){triangle(top,a,p,col,mat);quad(a,p,q,b,col,mat);triangle(btm,b,q,col,mat)}
   a=p;b=q
  }
 }
 // Capture an immutable, local-space, raw-color template once and return
 // to the previous stream end. The live model stream remains a single draw.
 function template15(draw){
  const start=len;draw();const src=buf.slice(start,len);len=start;return src
 }
 function append15(src){
  const need=len+src.length;
  if(need>buf.length){const bigger=new Float32Array(Math.max(need*2,buf.length*2));bigger.set(buf.subarray(0,len));buf=bigger;colors=new Uint32Array(buf.buffer)}
  buf.set(src,len);len=need
 }
 const batches17=new Map();let pendingTriangles17=0,groups17=[];
 function instance15(src,x,y,z,yaw,scale){
  if(view3.gpuInstances17){
   let batch=batches17.get(src);if(!batch)batches17.set(src,batch=[]);
   batch.push(x,y,z,scale,Math.cos(yaw)*scale,Math.sin(yaw)*scale);
   pendingTriangles17+=src.length/12;return
  }
  expand17(src,x,y,z,yaw,scale)
 }
 function expand17(src,x,y,z,yaw,scale){
  const need=len+src.length;
  if(need>buf.length){const bigger=new Float32Array(Math.max(need*2,buf.length*2));bigger.set(buf.subarray(0,len));buf=bigger;colors=new Uint32Array(buf.buffer)}
  const C=Math.cos(yaw)*scale,S=Math.sin(yaw)*scale,ink=new Uint32Array(src.buffer,src.byteOffset,src.length);
  for(let i=0;i<src.length;i+=4){
   const a=src[i],b=src[i+1];buf[len++]=x+a*C-b*S;buf[len++]=y+a*S+b*C;buf[len++]=z+src[i+2]*scale;colors[len++]=rotateInk18(ink[i+3],C/scale,S/scale)
  }
 }
 function finish17(){
  if(!batches17.size)return;
  // Reserve instancing for groups with at least 6 copies; all others go
  // down the ordinary fast streamed geometry path.
  for(const [mesh,v] of batches17){
   if(v.length>=36)groups17.push({mesh,transforms:new Float32Array(v)});
   else for(let i=0;i<v.length;i+=6)expand17(mesh,v[i],v[i+1],v[i+2],Math.atan2(v[i+5],v[i+4]),v[i+3])
  }
  batches17.clear();pendingTriangles17=0
 }
 return {base,box,rod,gem,face,uvFace,smoothFace,tri,template15,instance15,append15,begin(){base();len=0;batches17.clear();groups17=[];pendingTriangles17=0},
 data(){finish17();return buf.subarray(0,len)},groups17:()=>groups17,
 count:()=>len/12+pendingTriangles17+groups17.reduce((n,b)=>n+b.mesh.length/12*b.transforms.length/6,0)}

})();

// Material byte: 0 mesh, 1 terrain, 2 emissive, 3 water, 4 foliage, 5 bark, 6 grass,
// 7 metal, 8 textile, 9 leather, 10 skin, 11 timber, 12 plaster, 13 stone,
// 14 tile, 15 sky, 16/17 leaves/needles, 18 rock, 19 thatch,
// 20 horizontal timber, 21 sawn timber, 22 cedar, 23 wool/fur, 24 petals,
// 25 packed end-grain UV + shade. Tags 32+ encode smooth vertex normals.
// A normalized byte attribute preserves true RGB color in WebGL. The shader
// expands only the fourth component back to its integer material identifier.
function gpuRenderer(surface){
 const gl=surface.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:false,depth:true,stencil:false,powerPreference:'high-performance'});
 if(!gl)return null;
 const program=gl.createProgram();
 function shader(type,src,target=program){
  let sh=gl.createShader(type);
  gl.shaderSource(sh,'#version 300 es\nprecision highp float;\n'+src);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(target,sh);gl.deleteShader(sh)
 }
 shader(gl.VERTEX_SHADER,`
 layout(location=0) in vec3 vertex;layout(location=1) in vec4 col;
 layout(location=2) in vec4 instancePose;layout(location=3) in vec2 instanceTurn;
 uniform bool grouped17;
 vec3 instancePosition17(){
  if(!grouped17)return vertex;
  return vec3(instancePose.x+vertex.x*instanceTurn.x-vertex.y*instanceTurn.y,
    instancePose.y+vertex.x*instanceTurn.y+vertex.y*instanceTurn.x,instancePose.z+vertex.z*instancePose.w);
 }
 uniform vec3 center;uniform vec4 camera;uniform vec2 scale;uniform float extent;uniform vec2 sunLean;uniform vec4 street;uniform vec2 lens;
 flat out vec4 tint;out vec3 sun;out vec3 pos;out float distanceY;out vec2 leafUV18;out vec3 smoothNormal18;flat out float mat18;
 void main(){
  vec3 p=instancePosition17();vec3 d=p-center;
  float fx=dot(d.xy,camera.xy),fy=dot(d.xy,vec2(-camera.y,camera.x));
  gl_Position=vec4(fx*scale.x,(d.z*camera.w-fy*camera.z)*scale.y,-(fy*camera.w+d.z*camera.z)/16384.,1.);
  if(street.w>.5){
   vec3 e=p-street.xyz;
   float a=dot(e.xy,camera.xy),b=dot(e.xy,vec2(-camera.y,camera.x));
   float dist=-(b*camera.w+e.z*camera.z);
   gl_Position=vec4(a*lens.x,(e.z*camera.w-b*camera.z)*lens.y,dist*1.00040008-4.00080016,dist);
  }
  vec3 sc=vec3((d.xy+sunLean*d.z)/extent,-d.z/2048.);
  tint=col;leafUV18=col.rg;pos=p;
  float ntag=floor(col.a*255.+.5);mat18=ntag;smoothNormal18=vec3(0.);
  if(ntag>=32.){
   float base=ntag<96.?32.:ntag<160.?96.:ntag<224.?160.:224.;
   mat18=base==32.?(mod(floor(col.b*255.+.5),2.)>.5?23.:8.):base==96.?9.:base==160.?10.:7.;
   float idx=ntag-base,divisor=base==224.?3.:7.;
   vec2 oct=vec2(mod(idx,8.)/7.,floor(idx/8.)/divisor)*2.-1.;
   vec3 n=vec3(oct,1.-abs(oct.x)-abs(oct.y));
   if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
   if(grouped17)n.xy=vec2(n.x*instanceTurn.x-n.y*instanceTurn.y,n.x*instanceTurn.y+n.y*instanceTurn.x)/max(.0001,instancePose.w);
   smoothNormal18=normalize(n);
  }
  sun=.5+.5*sc;distanceY=fy*scale.y;
 }`);
 shader(gl.FRAGMENT_SHADER,`
 flat in vec4 tint;in vec3 sun;in vec3 pos;in float distanceY;in vec2 leafUV18;in vec3 smoothNormal18;flat in float mat18;
 uniform float stamp;uniform float mist;uniform float wetness;uniform float shadowPower;
 uniform sampler2D earth;uniform highp sampler2DShadow depthMap;
 uniform sampler2D materialAtlas18;uniform bool textured18;
 uniform float textureQuality20;uniform vec4 atmosphere18;uniform vec4 season20;uniform vec3 actualSun18,horizon18,zenith18;uniform float skyFill18;
 uniform vec4 bounds;uniform vec3 daylight;uniform vec4 camera;uniform vec2 sunLean;uniform vec4 street;
 out vec4 result;
 float hash2(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
 }
 float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),mix(hash2(i+vec2(0.,1.)),hash2(i+1.),f.x),f.y);
 }
 // Original scanned material sheet: 3x3 tiles, each 512 texels with
 // wrap-padded eight pixel edges. Mirror repeating ground textures to
 // avoid abrupt seams; gradients are from the unwrapped world position.
 vec2 tileOrigin18(float id){return vec2(mod(id,3.),floor(id/3.));}
 vec2 atlasCoord18(float id,vec2 uv){return (tileOrigin18(id)+(.015625+uv*.96875))/3.;}
 vec4 tile18(float id,vec2 uv){
  vec2 p=1.-abs(fract(uv*.5)*2.-1.);
  float low=1./1536.;
  return textureGrad(materialAtlas18,atlasCoord18(id,p),
    dFdx(uv)*.294*max(1.,textureQuality20),
    dFdy(uv)*.294*max(1.,textureQuality20));
 }
 vec4 foliage18(float id,vec2 uv){return texture(materialAtlas18,atlasCoord18(id,uv));}
 float alphaCut18(vec2 uv){
  float footprint=max(length(dFdx(uv)),length(dFdy(uv)));
  return mix(.36,.24,smoothstep(.018,.14,footprint));
 }
 vec3 texMod18(vec3 a,vec3 average,float influence){
  // Preserve painting, seasonal colour and variations without adding a
  // second harsh lighting effect to diffuse photographic colour.
  return mix(vec3(1.),clamp(a/max(average,vec3(.05)),vec3(.27),vec3(2.05)),influence);
 }
 float shadowFactor(){
  if(any(lessThan(sun,vec3(.001)))||any(greaterThan(sun,vec3(.999))))return 1.;
  // The depth texture uses linear filtering on comparison results. Four
  // bilinear samples form a soft PCF kernel with stable detail at close zoom.
  vec2 unit=1./vec2(textureSize(depthMap,0));
  float dz=abs(dFdx(sun.z))+abs(dFdy(sun.z));
  float bias=clamp(.00042+dz*1.45,.00042,.0018);
  vec3 q=vec3(sun.xy,sun.z-bias);
  float lit=.25*(texture(depthMap,q+vec3(unit*vec2(-.88,-.88),0.))+
    texture(depthMap,q+vec3(unit*vec2(.88,-.88),0.))+
    texture(depthMap,q+vec3(unit*vec2(-.88,.88),0.))+
    texture(depthMap,q+vec3(unit*vec2(.88,.88),0.)));
  // Only mixed-depth penumbras need the additional wide taps.
  if(textureQuality20<1.8&&lit>.02&&lit<.98){
   float wide=.25*(texture(depthMap,q+vec3(2.1*unit.x,0.,0.))+
    texture(depthMap,q+vec3(-2.1*unit.x,0.,0.))+
    texture(depthMap,q+vec3(0.,2.1*unit.y,0.))+
    texture(depthMap,q+vec3(0.,-2.1*unit.y,0.)));
   lit=mix(lit,wide,.28);
  }
  vec2 edge=min(sun.xy,1.-sun.xy);
  return mix(1.,lit,smoothstep(.005,.034,min(edge.x,edge.y)));
 }
 void main(){
  float material=mat18;
  vec3 rgb=tint.rgb;
  vec3 eye=street.w>.5?normalize(street.xyz-pos):normalize(vec3(-camera.y*camera.w,camera.x*camera.w,camera.z));
  vec3 cp=cross(dFdx(pos),dFdy(pos));
  vec3 normal=length(smoothNormal18)>.1?normalize(smoothNormal18):cp/max(length(cp),.000001);
  if(dot(normal,eye)<0.)normal=-normal;
  vec3 light=normalize(vec3(-sunLean,1.));
  float rough=.88,specular=.012,translucent=0.;
  float footprint=max(length(dFdx(pos)),length(dFdy(pos)));
  float microMask=1.-smoothstep(.35,1.45,footprint);
  // Actual solar elevation is separate from the capped shadow camera.
  vec3 realSun=length(actualSun18)>.1?normalize(actualSun18):light;
  float cloudCover=atmosphere18.x,groundFog=atmosphere18.y;
  if(material==15.){
   vec3 ray=normalize(pos-street.xyz);
   float up=clamp(ray.z,0.,1.);
   vec3 zenith=length(zenith18)>.01?zenith18:vec3(.24,.43,.65),
        horizon=length(horizon18)>.01?horizon18:vec3(.73,.80,.84);
   vec3 sk=mix(horizon,zenith,pow(up,.55));
   // Two layers of advected cloud, with longer wavelengths at the horizon.
   vec2 p=ray.xy/(.12+max(ray.z,0.))*2.0+vec2(stamp*.0043,stamp*.0012);
   float c=noise2(p)*.54+noise2(p*2.31)*.27+noise2(p*5.15)*.13+noise2(p*11.6)*.06;
   float low= .56-cloudCover*.27, coverage=smoothstep(low,low+.17,c)*smoothstep(.0,.10,up);
   float detailCloud=noise2(p*3.5+vec2(.17,-.31));
   float litCloud=clamp(.65+.30*detailCloud+.20*dot(ray,realSun),0.,1.);
   vec3 cloudColor=mix(vec3(.99,.98,.94),vec3(.52,.58,.63),clamp(cloudCover*.86+wetness*.22,0.,1.))*(.86+.14*detailCloud);
   sk=mix(sk,cloudColor,coverage*.94);
   float facing=max(dot(ray,realSun),0.);
   float sunDisk=smoothstep(.99972,.9999,facing)*smoothstep(-.04,.08,realSun.z);
   float aureole=pow(facing,22.)*.09+pow(facing,300.)*.18;
   sk+=vec3(1.,.79,.46)*(sunDisk*1.8+aureole)*atmosphere18.w*(1.-coverage*.85);
   result=vec4(clamp(sk,0.,1.),1.);return;
  }
  if(material==16.||material==17.){
   vec4 a=foliage18(material==16.?7.:8.,leafUV18);
   if(!textured18||a.a<alphaCut18(leafUV18)+(material==16.?season20.w*.54:0.))discard;
   float seasonInk18=floor(tint.b*255.+.5),season=floor(seasonInk18/64.),shade=mod(seasonInk18,64.)/63.;
   rgb=a.rgb*(.72+.73*shade);
   rgb*=mix(vec3(1.03,1.10,.89),vec3(1.08,.96,.78),season20.y);
   if(material==16.)rgb=mix(rgb,vec3(rgb.g*1.56,rgb.g*.82,rgb.b*.54),season20.z*.88);
   rgb=mix(rgb,vec3(.59,.64,.61),season20.w*(material==16.?.40:.23));
   rgb*=1.-.13*wetness;
   // Thin leaves transmit a fraction of incident light. Turn crossed
   // foliage plane normals upward a little instead of making dark cards.
   normal=normalize(normal+vec3(0.,0.,.38));
   rough=.64-.24*wetness;specular=.025+.055*wetness;translucent=.19;
  }else if(material==1.){
   vec2 uv=(pos.xy-bounds.xy)/bounds.zw;
   rgb*=texture(earth,uv).rgb;
   // Stable world-space microtexture survives rotation and zoom. Octaves whose
   // footprint exceeds the current pixel fade to avoid distant shimmering.
   vec2 fp=fwidth(pos.xy);float span=max(fp.x,fp.y);
   float coarse=(noise2(pos.xy*.13)-.5)*.16;
   float turf=0.,fine=0.;
   // Derivative gating avoids evaluating detail octaves that contribute
   // exactly zero at RTS distances; filtering is unchanged when visible.
   if(span<2.3)turf=(noise2(pos.xy*.72)-.5)*.13*(1.-smoothstep(.7,2.3,span));
   if(span<.68)fine=(noise2(pos.xy*2.2)-.5)*.105*(1.-smoothstep(.24,.68,span));
   // Visible at landscape scale instead of vanishing with grass microdetail.
   float vegetation=smoothstep(-.018,.062,rgb.g-rgb.r);
   if(textured18){
    vec3 grass=tile18(0.,pos.xy/32.).rgb;
    vec3 soilTex=tile18(1.,pos.xy/27.).rgb;
    vec3 grassMacro=tile18(0.,pos.xy/148.+vec2(.37,.13)).rgb;
    vec3 fineGrass=texMod18(grass,vec3(.2706,.2824,.1451),.68);
    vec3 coarseGrass=texMod18(grassMacro,vec3(.2706,.2824,.1451),.32);
    vec3 dirtTex=texMod18(soilTex,vec3(.459,.392,.325),.86);
    rgb*=mix(dirtTex,fineGrass*coarseGrass,vegetation);
    // More neutral naturally worn soil and cooler shade greens.
    rgb=mix(rgb,rgb*vec3(.88,.92,.97),vegetation*.24);
   }
   float macro=(noise2(pos.xy*.021)-.5)*.16+(noise2(pos.xy*.007)-.5)*.20;
   rgb*=1.+coarse+turf+fine+macro*(.38+.62*vegetation);
   // Pebbles and worn mineral grains at street scale, in world coordinates.
   float dirt=1.-smoothstep(-.025,.07,rgb.g-rgb.r);
   vec2 groundUV=pos.xy*1.9;float grit=microMask>.001?noise2(groundUV):.5;
   float coarseSoil=noise2(pos.xy*.28);
   float pebble=smoothstep(.72,.91,grit)*microMask;
   rgb*=1.+dirt*((coarseSoil-.5)*.29+(grit-.5)*.20*microMask);
   rgb=mix(rgb,rgb*1.32,pebble*dirt*.64);
   float soil=(span<2.1||microMask>.001)?noise2(pos.xy*.50):.5;
   if(span<2.1)rgb+=vec3(.021,.018,.012)*soil*(1.-smoothstep(.7,2.1,span));
   rgb*=mix(vec3(1.),vec3(1.13,.94,.73),season20.y*vegetation*.7);
   rgb=mix(rgb,rgb*vec3(1.45,.94,.52),season20.z*vegetation*.78);
   if(season20.w>.06){
    float snowCover=smoothstep(.18,.79,season20.w+.22*(noise2(pos.xy*.06)-.5));
    rgb=mix(rgb,vec3(.81,.856,.86)*(.83+.17*noise2(pos.xy*.26)),snowCover*(.58+.33*vegetation));
   }
   // Shallow, irregular saturated soil patches and sky reflections in rain.
   float puddle=wetness>.001?smoothstep(.51,.79,noise2(pos.xy*.075))*wetness:0.;
   rgb*=1.-.23*wetness-.10*puddle;
   rgb=mix(rgb,vec3(.38,.47,.49),puddle*.20);
   rough=.85-.64*puddle;specular=.012+.16*puddle;
   // Low amplitude height-field relief is derived in metres, not screen space.
   if(microMask>.001){
    vec2 bump=vec2(noise2(pos.xy*.5+vec2(.28,0.))-soil,noise2(pos.xy*.5+vec2(0.,.28))-soil);
    normal=normalize(normal+vec3(bump*.22*microMask,0.));
   }
  }else if(material==4.){
   // Layered mottled foliage with individual leaflet-shaped flecks. The grain
   // follows the world rather than the camera, and fades in distant canopies.
   vec2 uv=vec2(pos.x+pos.z*.63,pos.y-pos.z*.31);
   float span=max(length(dFdx(uv)),length(dFdy(uv)));
   float cluster=noise2(uv*.225);
   float leaves=noise2(uv*vec2(1.08,.74));
   float leafmask=1.-smoothstep(.7,2.4,span);
   float fleck=smoothstep(.46,.80,leaves)*leafmask;
   float broad=noise2(uv*.071);
   // Broad, dark cavities between clusters plus sunlit leaves. Keep
   // the canopy texture readable as mip-scale detail fades.
   rgb*=.51+.51*cluster+.25*fleck+.26*broad;
   rgb=mix(rgb,rgb*vec3(.64,.77,.71),(1.-smoothstep(.15,.42,cluster))*.60);
   rgb=mix(rgb,rgb*vec3(1.12,1.01,.82),smoothstep(.46,.86,broad)*.3);
   rgb+=vec3(.034,.052,.012)*fleck*(1.+wetness*.45);
   rgb*=1.-.12*wetness;
   rough=.72-wetness*.31;specular=.035+.055*wetness;
   translucent=.075+.07*leafmask;
   rgb=mix(rgb,rgb*vec3(1.48,.88,.49),season20.z*.70);
   rgb=mix(rgb,vec3(.59,.64,.60),season20.w*.36);
  }else if(material==5.){
   // Weathered longitudinal bark ridges and fine breaks in the grooves.
   vec2 uv=vec2(pos.x*.8+pos.y*.76,pos.z);
   float span=max(length(dFdx(uv)),length(dFdy(uv)));
   float groove=noise2(uv*vec2(1.2,.071));
   float crack=smoothstep(.27,.61,groove);
   float ridges=mix(.93,.73+.37*crack,1.-smoothstep(.85,3.2,span));
   float knots=noise2(uv*vec2(.21,.085));
   float splits=smoothstep(.17,.34,groove)*smoothstep(.23,.46,knots);
   rgb*=ridges*(1.-.18*wetness)*mix(.79,1.09,splits);
   if(textured18)rgb*=texMod18(tile18(6.,uv/vec2(16.,38.)).rgb,vec3(.349,.294,.231),.84);
   rgb+=vec3(.022,.03,.014)*smoothstep(.64,.86,knots);
   rough=.9-wetness*.32;specular=.012+wetness*.03;
  }else if(material==6.){
   rgb*=.78+.36*noise2(pos.xy*.36+pos.z*.19);
   rgb*=mix(vec3(1.),vec3(1.39,.87,.54),season20.z*.85+season20.y*.18);
   rgb=mix(rgb,vec3(.65,.69,.62),season20.w*.78);
   rgb+=vec3(.022,.034,.013)*wetness;
   rough=.79-wetness*.4;specular=.021+wetness*.07;translucent=.08;
  }else if(material==3.){
   vec2 p=pos.xy;
   float waveA=sin(dot(p,vec2(.152,.237))+stamp*1.25+noise2(p*.022)*5.);
   float waveB=sin(dot(p,vec2(-.081,.355))-stamp*.93+noise2(p*.031)*3.);
   float waveC=sin(dot(p,vec2(.52,-.259))+stamp*1.91);
   float rippleMask=1.-smoothstep(1.8,8.,footprint);
   normal=normalize(vec3((waveA*.065+waveC*.026*rippleMask),(waveB*.076+waveC*.031*rippleMask),1.));
   float flow=noise2(p*.024+vec2(0.,stamp*.035));
   vec3 deep=vec3(.095,.185,.169),shallow=vec3(.28,.33,.225);
   vec3 water=mix(deep,shallow,smoothstep(.24,.79,flow)*.34);
   water=mix(water,rgb*.62,.30);
   float fresnel=.025+.94*pow(1.-max(dot(normal,eye),0.),5.);
   vec3 reflected=mix(horizon18,zenith18,clamp(normal.z*.32,0.,1.));
   rgb=mix(water,reflected,fresnel*.84);
   rough=.19+.26*wetness;specular=.43;
  }else if(material==7.){
   float hammered=noise2(vec2(pos.x+pos.y*.6,pos.z)*1.28);
   rgb*=mix(1.,.84+.32*hammered,microMask);
   rough=.3;specular=.28;
  }else if(material==8.){
   vec2 uv=vec2(pos.x+pos.y*.64,pos.z-pos.x*.39);
   float weave=.5+.5*sin(uv.x*19.6)*sin(uv.y*23.1);float threadVis=1.-smoothstep(.055,.21,footprint);
   float fibres=noise2(uv*vec2(12.,4.5)),slub=noise2(uv*.92);
   rgb*=1.+(.10*(weave-.5)*threadVis+.10*(fibres-.5))*microMask+.10*(slub-.5);
   normal=normalize(normal+vec3(.026*(fibres-.5)*microMask,.016*(weave-.5)*microMask,0.));
   rough=.93;specular=.009;
  }else if(material==9.){
   float grain=noise2(vec2(pos.x+pos.y*.42,pos.z)*2.2);
   rgb*=1.+.19*(grain-.5)*microMask;
   rough=.63-.20*wetness;specular=.038;
  }else if(material==10.){
   float pores=noise2(vec2(pos.x+pos.y*.73,pos.z)*6.);
   float tone=noise2(pos.xy*.55+pos.z*.84);
   rgb*=1.+.068*(pores-.5)*microMask+.055*(tone-.5);
   rough=.72;specular=.033;translucent=.035;
  }else if(material>=11.&&material<=14.){
   // World-space material relief. Use the dominant face plane; no projected
   // texture slides as buildings or the camera move.
   vec2 uv=abs(normal.z)>.83?pos.xy:vec2(abs(normal.x)>abs(normal.y)?pos.y:pos.x,pos.z);
   float n=noise2(uv*.22),f=noise2(uv*1.85);
   if(textured18){
    if(material==11.)rgb*=texMod18(tile18(4.,uv/vec2(26.,68.)).rgb,vec3(.439,.361,.282),.81);
    else if(material==12.)rgb*=texMod18(tile18(5.,uv/vec2(44.,44.)).rgb,vec3(.753,.686,.580),.73);
    else if(material==13.)rgb*=texMod18(tile18(2.,uv/vec2(39.,34.)).rgb,vec3(.514,.475,.416),.88);
    else{
     vec3 rn=normal.z<0.?-normal:normal;
     vec2 dir=length(rn.xy)>.01?normalize(rn.xy):vec2(0.,1.);
     vec2 roofUV=vec2(dot(pos.xy,vec2(dir.y,-dir.x)),dot(pos.xy,dir)*rn.z-pos.z*length(rn.xy));
     rgb*=texMod18(tile18(3.,roofUV/vec2(25.,21.)).rgb,vec3(.408,.325,.275),.91);
    }
   }
   if(material==11.){
    float grain=noise2(uv*vec2(.81,.075)+vec2(noise2(uv*.045)*2.,0.));
    float grain2=noise2(uv*vec2(2.6,.15));
    float split=smoothstep(.14,.26,grain);
    rgb*=mix(.81,1.14,grain)*mix(.79,1.06,split)*(1.+(grain2-.5)*.26*microMask);
    rough=.88;
   }else if(material==12.){
    float pits=smoothstep(.62,.86,f)*microMask;
    float stucco=noise2(uv*.46);
    rgb*=.76+.25*n+.13*stucco-.16*pits;
    rgb=mix(rgb,rgb*vec3(.72,.76,.67),smoothstep(.73,.92,noise2(uv*.065))*.45);
    rough=.98;
   }else if(material==13.){
    // Staggered ashlar courses, imperfect joints and granular relief.
    float row=floor(uv.y/4.8),v=fract(uv.y/4.8+noise2(uv*.19)*.037);
    float u=fract(uv.x/9.2+mod(row,2.)*.5+noise2(uv*.15)*.058);
    float key=hash2(vec2(floor(uv.x/9.2+mod(row,2.)*.5),row));
    float mortar=min(min(u,1.-u)*1.8,min(v,1.-v));
    float edge=smoothstep(.035,.095,mortar);
    float visible=1.-smoothstep(1.4,4.,footprint);
    rgb*=mix(1.,mix(.65,.82+.30*key,edge),visible*(textured18?.24:1.))*(.91+.14*n+(f-.5)*.16*microMask);
    rough=.94;
   }else{
    vec2 slope=length(normal.xy)>.01?normalize(normal.xy):vec2(0.,1.);
    vec2 ridge=vec2(slope.y,-slope.x);
    vec2 roof=vec2(dot(pos.xy,ridge)/3.8,(dot(pos.xy,slope)*abs(normal.z)-pos.z*length(normal.xy))/2.65);
    float row=floor(roof.y),u=fract(roof.x+mod(row,2.)*.5),v=fract(roof.y);
    float edge= smoothstep(.0,.08,min(u,1.-u))*smoothstep(.0,.17,v);
    float key=hash2(vec2(floor(roof.x+mod(row,2.)*.5),row));
    float show=1.-smoothstep(1.,2.9,footprint);
    rgb*=mix(1.,(.63+.38*key)*(.62+.38*edge),show*(textured18?.20:1.))*(.71+.38*n+(f-.5)*.09*microMask);
    rough=.82-.25*wetness;
   }
   // Bump perturbation for exposed micro-relief at near camera distances.
   if(microMask>.015){
    float height=noise2(uv*.9);
    vec2 bump=vec2(noise2(uv*.9+vec2(.14,0.))-height,noise2(uv*.9+vec2(0.,.14))-height);
    vec3 tangent=abs(normal.z)>.83?vec3(1.,0.,0.):abs(normal.x)>abs(normal.y)?vec3(0.,1.,0.):vec3(1.,0.,0.);
    vec3 bitangent=abs(normal.z)>.83?vec3(0.,1.,0.):vec3(0.,0.,1.);
    float relief=material==11.?1.12:material==13.?1.3:.82;
    normal=normalize(normal+(tangent*bump.x+bitangent*bump.y)*relief*microMask);
   }
   rgb*=1.-wetness*.12;
  }else if(material==18.){
   vec2 uv=abs(normal.z)>.6?pos.xy:vec2(abs(normal.x)>abs(normal.y)?pos.y:pos.x,pos.z);
   float fractal=noise2(uv*.10)*.6+noise2(uv*.62)*.3+noise2(uv*2.)*.1;
   // Reuse irregular mineral detail only at high frequency; no artificial
   // masonry courses on geological outcrops.
   if(textured18)rgb*=texMod18(tile18(1.,uv/vec2(12.,19.)).rgb,vec3(.459,.392,.325),.40);
   rgb*=.76+.46*fractal;
   float moss=smoothstep(.45,.78,noise2(pos.xy*.052+pos.z*.047))*smoothstep(.2,.85,normal.z);
   rgb=mix(rgb,rgb*vec3(.83,1.03,.68),moss*.7);
   rough=.94-.27*wetness;specular=.018+.03*wetness;
  }else if(material==19.){
   vec2 slope=length(normal.xy)>.01?normalize(normal.xy):vec2(0.,1.);
   vec2 roof=vec2(dot(pos.xy,vec2(slope.y,-slope.x)),dot(pos.xy,slope)*abs(normal.z)-pos.z*length(normal.xy));
   float reed=noise2(roof*vec2(1.8,.052)),surfacePatch18=noise2(roof*.075);
   rgb*=.69+.37*reed+.25*surfacePatch18;
   if(textured18)rgb*=texMod18(tile18(4.,roof/vec2(29.,72.)).rgb,vec3(.439,.361,.282),.40);
   rough=.94-.17*wetness;
  }else if(material==20.){
   // The photographic board grain runs vertically within the atlas tile;
   // map that axis along the horizontal wood fibres of logs and lintels.
   vec2 side=length(normal.xy)>.055?normalize(normal.xy):vec2(0.,1.);
   vec2 axis=vec2(side.y,-side.x);axis=axis.x<-.001||abs(axis.x)<.001&&axis.y<0.?-axis:axis;
   vec2 uv=vec2(pos.z+dot(pos.xy,side)*.28,dot(pos.xy,axis));
   float warp=noise2(uv*vec2(.075,.026))-.5;
   float ridge=noise2(vec2(uv.x*.68+warp*1.25,uv.y*.041));
   float split=smoothstep(.13,.32,ridge);
   float knots=noise2(uv*vec2(.12,.036));
   if(textured18)rgb*=texMod18(tile18(4.,uv/vec2(16.,64.)).rgb,vec3(.439,.361,.282),.79);
   rgb*=mix(.70,1.11,split)*(.87+.22*knots)*(1.-.18*wetness);
   if(microMask>.015){
    float fine=noise2(vec2(uv.x*1.8+warp*2.4,uv.y*.10));
    rgb*=1.+(fine-.5)*.31*microMask;
    normal=normalize(normal+vec3(side*(ridge-.5)*.065,(fine-.5)*.23)*microMask);
   }
   rough=.92-.24*wetness;specular=.012+.025*wetness;
  }else if(material==21.||material==25.){
   // For rod end caps the stored UV carries true radial coordinates centered
   // on the individual log. Other sawn faces retain procedural wood grain.
   vec2 uv=abs(normal.z)>.83?pos.xy:vec2(abs(normal.x)>abs(normal.y)?pos.y:pos.x,pos.z);
   vec2 p=material==25.?leafUV18*2.-1.:vec2(uv.x*.12,uv.y*.14);
   float radial=length(p*vec2(1.,.93)+vec2(.055,-.035)),distortion=noise2(p*4.0);
   if(material==25.)rgb=vec3(.77,.56,.34)*(.78+.58*tint.b);
   float cycles=material==25.?15.:.84;
   float phase=radial*cycles+distortion*.55+sin(radial*12.)*.46;
   float ring=smoothstep(.058,.30,fract(phase))*(1.-smoothstep(.63,.91,fract(phase)));
   float show=material==25.?1.-smoothstep(.13,.38,max(length(fwidth(p)),.0001)):microMask*.27;
   if(material==21.&&textured18)rgb*=texMod18(tile18(4.,uv/vec2(36.,43.)).rgb,vec3(.439,.361,.282),.30);
   float growth=noise2(p*2.6),weather=noise2(uv*.11);
   rgb*=.94+.13*growth;
   rgb*=mix(1.,.85+.16*ring,show)*(.94+.14*weather);
   float sapwood=material==25.?smoothstep(.66,.91,radial):.0;
   rgb=mix(rgb*mix(vec3(1.03,.94,.84),vec3(1.),smoothstep(.18,.75,radial)),rgb*vec3(1.14,1.07,.87),sapwood*.66);
   // Fine radial checks remain in place when a log rolls or is stacked.
   if(material==25.&&show>.03){
    float ray=atan(p.y,p.x+.0001);
    float crack=smoothstep(.76,.91,noise2(vec2(ray*9.,1.1)))*smoothstep(.27,.85,radial);
    rgb*=1.-.25*crack*show;
   }
   rgb*=1.-.14*wetness;rough=.89-.22*wetness;specular=.015+.015*wetness;
  }else if(material==22.){
   // Narrow hand-split cedar shingles: actual wood atlas grain with irregular
   // staggered courses, weather streaks, dark joints and exposed split ends.
   vec3 n=normal.z<0.?-normal:normal;
   vec2 slope=length(n.xy)>.001?normalize(n.xy):vec2(0.,1.);
   vec2 across=vec2(slope.y,-slope.x);
   vec2 uv=vec2(dot(pos.xy,across),dot(pos.xy,slope)*n.z-pos.z*length(n.xy));
   float row=floor(uv.y/3.15),rowOffset=mod(row,2.)*.5;
   vec2 card=vec2(uv.x/4.45+rowOffset,uv.y/3.15);
   vec2 id=floor(card),f=fract(card);
   float shake=hash2(id),fibre=noise2(uv*vec2(.93,.07)),moss=noise2(uv*.076);
   float joint=smoothstep(.018,.07,min(f.x,1.-f.x))*smoothstep(.015,.15,f.y);
   float visible=1.-smoothstep(1.1,3.5,footprint);
   if(textured18)rgb*=texMod18(tile18(4.,uv/vec2(19.,48.)).rgb,vec3(.439,.361,.282),.66);
   rgb*=.82+.27*shake+.19*fibre;
   rgb*=mix(1.,.48+.52*joint,visible);
   float weathered=smoothstep(.52,.88,moss);
   float green=smoothstep(.75,.90,moss);
   rgb=mix(rgb,rgb*vec3(.81,.91,1.03),weathered*.38);
   rgb=mix(rgb,rgb*vec3(.66,.80,.55),green*.39);
   rgb*=1.-.19*wetness;
   if(microMask>.015)normal=normalize(normal+vec3(across*(fibre-.5)*.27*microMask,0.));
   rough=.94-.33*wetness;specular=.014+.035*wetness;
  }else if(material==23.){
   // Layered wool and animal guard hair. Widely spaced under-fleece noise
   // survives far LOD; individual threads blend away below pixel size.
   vec2 uv=vec2(pos.x+pos.y*.73,pos.z+pos.x*.12);
   float coat=noise2(uv*.35),tuft=noise2(uv*vec2(.87,.20));
   rgb*=.83+.21*coat+.11*tuft;
   if(microMask>.02){
    float hairs=noise2(uv*vec2(9.,2.3));
    rgb*=1.+(hairs-.5)*.27*microMask;
    normal=normalize(normal+vec3(.11*(tuft-.5),.04*(coat-.5),.07*(hairs-.5))*microMask);
   }
   float sheen=pow(1.-max(dot(normal,eye),0.),3.1);
   rgb+=rgb*(.10*sheen)*(1.-.63*wetness);
   rough=.97-.20*wetness;specular=.014+.02*wetness;translucent=.065;
  }else if(material==24.){
   // Petal pigment is not a luminous sprite. Veins and thin tissue pick up
   // sunlight while the base hue persists under shade and during storms.
   float tone=noise2(vec2(pos.x+pos.z*.83,pos.y-pos.z*.39)*.76);
   rgb*=.89+.21*tone;
   if(microMask>.03)rgb*=.96+.10*noise2(pos.xy*3.+pos.z)*microMask;
   rough=.83-.30*wetness;specular=.026+.035*wetness;translucent=.18;
  }else if(material==0.){
   // Subtle general mesh patina. Do not wash flat-dyed geometry with high
   // contrast noise; material tags provide more specific surface treatments.
   float patina=noise2(vec2(pos.x+pos.y*.61,pos.z+pos.y*.17)*.41);
   rgb*=.94+.12*patina;
   rough=.82-.24*wetness;specular=.016+.018*wetness;
  }
  if(material!=2.){
   float lit=shadowFactor();
   float diffuse=max(0.,dot(normal,light));
   float skyAccess=.45+.55*max(normal.z,0.);
   skyAccess*=1.-.22*max(-normal.z,0.);
   float skyEnergy=skyFill18>.01?skyFill18:.38;
   float solar=atmosphere18.w>0.?atmosphere18.w:shadowPower;
   vec3 ambient=mix(vec3(.76,.87,1.0),vec3(.94,.95,.98),cloudCover)*skyEnergy*skyAccess;
   // Ground bounce is warm and diffuse, but leaves overhangs and eaves
   // darker than open upward-facing surfaces (no uniform grey fill).
   ambient+=vec3(.107,.088,.061)*(1.-max(normal.z,0.))*(.48+.52*solar);
   float sunlight=solar*mix(1.,lit,clamp(shadowPower*.98,0.,1.));
   if(cloudCover>.025)sunlight*=mix(1.,.78+.22*smoothstep(.34,.70,noise2(pos.xy*.002+vec2(stamp*.001,stamp*.0004))),cloudCover);
   float warm=1.-smoothstep(.08,.6,realSun.z);
   vec3 directTint=mix(vec3(1.13,1.06,.91),vec3(1.30,.84,.54),warm);
   vec3 direct=directTint*(.038+diffuse*1.075)*sunlight;
   vec3 halfway=normalize(eye+light);
   float highlight=pow(max(0.,dot(normal,halfway)),mix(86.,9.,rough));
   vec3 linear=max(vec3(0.),rgb*rgb)*(ambient+direct);
   linear+=directTint*highlight*specular*diffuse*lit*solar;
   linear+=rgb*rgb*vec3(.92,1.05,.43)*translucent*(1.-diffuse)*lit*solar;
   // Soft film shoulder protects the highlights, keeping material colour
   // under changing daylight rather than clipping all bright white walls.
   linear=linear/(1.+max(vec3(0.),linear-.65)*.29);
   rgb=sqrt(max(vec3(0.),linear));
   rgb*=mix(vec3(1.),daylight,.30);
   if(material==0.)rgb*=1.-.11*wetness;
  }
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
  rgb=rgb*vec3(1.015,1.,.978)+.004*(grain-.5);
  float dist=street.w>.5?length(pos-street.xyz):max(0.,350.-distanceY*270.);
  float aerosol=atmosphere18.z>.000001?atmosphere18.z:.00012+.00025*mist;
  float airDensity=.45+.55*exp(-max(pos.z,0.)*.0055);
  float haze=clamp(1.-exp(-dist*aerosol*airDensity),0.,.90);
  if(street.w<.5)haze*=.28+.32*groundFog;
  vec3 fogColor=length(horizon18)>.01?horizon18:vec3(.68,.77,.82)*(.72+.28*daylight);
  rgb=sqrt(mix(max(vec3(0.),rgb*rgb),fogColor*fogColor,haze));
  result=vec4(clamp(rgb,0.,1.),1.);
 }`);
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 // Dedicated depth program prevents sampling the texture attached to the
 // shadow framebuffer. This also avoids expensive color shader work.
 const shadowProgram=gl.createProgram();
 shader(gl.VERTEX_SHADER,`
 layout(location=0) in vec3 vertex;layout(location=1) in vec4 col;
 layout(location=2) in vec4 instancePose;layout(location=3) in vec2 instanceTurn;
 uniform bool grouped17;
 vec3 instancePosition17(){
  if(!grouped17)return vertex;
  return vec3(instancePose.x+vertex.x*instanceTurn.x-vertex.y*instanceTurn.y,
    instancePose.y+vertex.x*instanceTurn.y+vertex.y*instanceTurn.x,instancePose.z+vertex.z*instancePose.w);
 }
 uniform vec3 center;uniform float extent;uniform vec2 sunLean;flat out float material;out vec2 leafUV18;
 void main(){
  vec3 p=instancePosition17();vec3 d=p-center;
  gl_Position=vec4((d.xy+sunLean*d.z)/extent,-d.z/2048.,1.);
  material=floor(col.a*255.+.5);leafUV18=col.rg;
 }`,shadowProgram);
 shader(gl.FRAGMENT_SHADER,`
 flat in float material;in vec2 leafUV18;
 uniform sampler2D materialAtlas18;uniform bool textured18;uniform vec4 season20;
 void main(){
  if(material==2.||material==3.||material==6.||material==15.)discard;
  if(material==16.||material==17.){
   float id=material==16.?7.:8.;
   vec2 uv=(vec2(mod(id,3.),floor(id/3.))+.015625+leafUV18*.96875)/3.;
   float span=max(length(dFdx(leafUV18)),length(dFdy(leafUV18)));
   if(!textured18||texture(materialAtlas18,uv).a<mix(.36,.24,smoothstep(.018,.14,span))+(material==16.?season20.w*.54:0.))discard;
  }
 }
 `,shadowProgram);
 gl.linkProgram(shadowProgram);if(!gl.getProgramParameter(shadowProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(shadowProgram));
 const shadowCenter=gl.getUniformLocation(shadowProgram,'center'),shadowSpan=gl.getUniformLocation(shadowProgram,'extent'),shadowLean=gl.getUniformLocation(shadowProgram,'sunLean');
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
 const uniform=k=>gl.getUniformLocation(program,k),vbo=gl.createBuffer(),loc={};
 for(let key of ['camera','center','scale','extent','stamp','mist','daylight','bounds','sunLean','wetness','shadowPower','street','lens','atmosphere18','season20','textureQuality20','actualSun18','horizon18','zenith18','skyFill18','textured18'])loc[key]=uniform(key);
 gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);
 gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,16,12);
 const map=gl.createTexture(),depth=gl.createTexture(),materials18=gl.createTexture(),fb=gl.createFramebuffer();
 const cap=gl.getParameter(gl.MAX_TEXTURE_SIZE),rb=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
 let S=Math.min(2048,cap);
 function tex(t,filter){
  gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter)
 }
 tex(depth,gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,S,S,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow buffer unavailable');
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 gl.uniform1i(uniform('depthMap'),1);gl.uniform1i(uniform('earth'),0);
 tex(map,gl.LINEAR);
 gl.uniform1i(uniform('materialAtlas18'),2);
 gl.useProgram(shadowProgram);gl.uniform1i(gl.getUniformLocation(shadowProgram,'materialAtlas18'),2);
 const shadowTex18=gl.getUniformLocation(shadowProgram,'textured18'),shadowSeason20=gl.getUniformLocation(shadowProgram,'season20');
 gl.useProgram(program);
 // Atlas is local and optional. If decoding fails the original shaders
 // and solid crown meshes are retained instead of leaving holes in trees.
 let textureReady18=false,decoded18=null;
 if(typeof Image==='function'){
  const image=new Image();image.onload=()=>{if(image.width===1536&&image.height===1536)decoded18=image};
  image.src='material18.webp?v=18';
 }
 gl.activeTexture(gl.TEXTURE2);tex(materials18,gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([120,120,120,255]));
 gl.activeTexture(gl.TEXTURE0);
 // Geometry templates are stored in GPU buffers once; only six floats per
 // visible soldier/tree update each frame. A memory/entry cap bounds residency.
 const resident17=new Map();let residentBytes17=0;
 const instanceSlots20=Array.from({length:3},()=>({vbo:gl.createBuffer(),allocated:0}));
 let instanceIndex20=0,instanceScratch20=new Float32Array(1024);
 function packGroups20(groups){
  let total=0;for(const b of groups){b.offset20=total*4;total+=b.transforms.length}
  if(total>instanceScratch20.length)instanceScratch20=new Float32Array(2**Math.ceil(Math.log2(total)));
  for(const b of groups)instanceScratch20.set(b.transforms,b.offset20/4);
  const slot=instanceSlots20[instanceIndex20=(instanceIndex20+1)%3];
  gl.bindBuffer(gl.ARRAY_BUFFER,slot.vbo);
  if(total*4>slot.allocated){slot.allocated=Math.max(4096,instanceScratch20.byteLength);gl.bufferData(gl.ARRAY_BUFFER,slot.allocated,gl.STREAM_DRAW)}
  if(total)gl.bufferSubData(gl.ARRAY_BUFFER,0,instanceScratch20.subarray(0,total));
  return slot.vbo
 }
 const groupLit17=uniform('grouped17'),groupShadow17=gl.getUniformLocation(shadowProgram,'grouped17');
 function meshBuffer17(mesh){
  let item=resident17.get(mesh);if(item){resident17.delete(mesh);resident17.set(mesh,item);return item}
  while(resident17.size&&(resident17.size>=384||residentBytes17+mesh.byteLength>32*1024*1024)){
   const old=resident17.keys().next().value,b=resident17.get(old);gl.deleteBuffer(b.buffer);residentBytes17-=old.byteLength;resident17.delete(old)
  }
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
  item={buffer};resident17.set(mesh,item);residentBytes17+=mesh.byteLength;return item
 }
 function basePointers17(buffer){
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,16,12)
 }
 function drawGroups17(groups,target,instanceVbo17){
  if(!groups.length)return;
  gl.uniform1i(target,1);gl.enableVertexAttribArray(2);gl.enableVertexAttribArray(3);
  gl.vertexAttribDivisor(2,1);gl.vertexAttribDivisor(3,1);
  for(const b of groups){
   basePointers17(meshBuffer17(b.mesh).buffer);
   gl.bindBuffer(gl.ARRAY_BUFFER,instanceVbo17);
   gl.vertexAttribPointer(2,4,gl.FLOAT,false,24,b.offset20);gl.vertexAttribPointer(3,2,gl.FLOAT,false,24,b.offset20+16);
   gl.drawArraysInstanced(gl.TRIANGLES,0,b.mesh.length/4,b.transforms.length/6)
  }
  gl.vertexAttribDivisor(2,0);gl.vertexAttribDivisor(3,0);gl.disableVertexAttribArray(2);gl.disableVertexAttribArray(3);gl.uniform1i(target,0)
 }
 const mobile=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
 const profile=typeof location!=='undefined'?new URLSearchParams(location.search).get('quality'):null;
 let fullQuality=profile==='high',lowQuality=profile==='performance',limitQuality=lowQuality?.76:mobile?.86:1;
 let appliedGraphics20=-1;
 let last=-1,fit=null,quality=fullQuality?1:lowQuality?.70:mobile?.72:1,lastFrame=0,slow=0,fast=0,bufferIndex=0;
 const slots=[{vbo,allocated:0},{vbo:gl.createBuffer(),allocated:0},{vbo:gl.createBuffer(),allocated:0}];
 let average20=16.7,changed20=0;
 view3.directLighting15=true;view3.gpuInstances17=true;view3.smoothActors18=true;
 return function render(data,land,version){
  if(decoded18&&!textureReady18){
   gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,materials18);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,decoded18);gl.generateMipmap(gl.TEXTURE_2D);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,4);
   const ext=gl.getExtension('EXT_texture_filter_anisotropic');
   if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(16,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
   textureReady18=true;appliedGraphics20=-1;view3.cutout18=true;view3.texture18=true;decoded18=null;
  }
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,materials18);
  gl.useProgram(program);gl.uniform1i(loc.textured18,textureReady18?1:0);
  const stamp=performance.now(),interval=lastFrame?stamp-lastFrame:16.7;lastFrame=stamp;
  const prefs=typeof graphics20!=='undefined'?graphics20:null,target=1000/(prefs?.fps||60);
  if(prefs&&appliedGraphics20!==graphicsRevision20){
   appliedGraphics20=graphicsRevision20;fullQuality=!prefs.adaptive;limitQuality=prefs.scale/100;quality=limitQuality;slow=fast=0;average20=target;
   const ext=gl.getExtension('EXT_texture_filter_anisotropic');
   if(ext&&textureReady18)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min([0,2,8,16][prefs.texture],gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
  }
  gl.uniform1f(loc.textureQuality20,prefs?.texture===1?1.9:prefs?.texture===2?1.22:1);
  // Native HD is preferred; sustained slow frame delivery chooses a stable
  // lower render target, leaving the HUD sharp at its original resolution.
  // Sampled over many frames so a single build or tab-switch can't trigger it.
  if(interval>3&&interval<250){
   average20+=(interval-average20)*.07;
   if(average20>target*1.32){slow+=interval;fast=0}
   else if(average20<target*1.10){fast+=interval;slow=0}
   else{slow=Math.max(0,slow-interval);fast=0}
   if(!fullQuality&&stamp-changed20>850&&slow>500&&quality>Math.min(.58,limitQuality)){
    quality=Math.max(Math.min(.58,limitQuality),Math.round((quality-.10)*100)/100);slow=0;changed20=stamp
   }else if(!fullQuality&&stamp-changed20>4000&&fast>5200&&quality<limitQuality){
    quality=Math.min(limitQuality,Math.round((quality+.10)*100)/100);fast=0;changed20=stamp
   }
  }
  view3.frameMs20=average20;view3.detailBudget20=(prefs?[.46,.72,1,1.3][prefs.actors]:1)*(fullQuality?1:clamp(quality,.58,1));
  view3.renderScale15=quality;
  const size=renderSize(Math.min(quality,rb/Math.max(canvas.width,canvas.height)));
  if(surface.width!==size.w||surface.height!==size.h){surface.width=size.w;surface.height=size.h}
  view3.renderWidth=gl.drawingBufferWidth;view3.renderHeight=gl.drawingBufferHeight;
  const v=view3;
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,map);
  if(last!==version){
   // Low-memory graphics devices may expose a 4096px texture cap.
   let image=land;
   if(land.width>cap||land.height>cap){
    const f=cap/Math.max(land.width,land.height);
    fit=fit||document.createElement('canvas');
    fit.width=Math.floor(land.width*f);fit.height=Math.floor(land.height*f);
    fit.getContext('2d').drawImage(land,0,0,fit.width,fit.height);image=fit
   }
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.generateMipmap(gl.TEXTURE_2D);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);last=version
  }
  // Alternate between two streaming buffers so CPU uploads don't wait
  // on the most recently submitted draw using that same memory.
  const slot=slots[bufferIndex=(bufferIndex+1)%slots.length];
  gl.bindBuffer(gl.ARRAY_BUFFER,slot.vbo);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,16,12);
  if(data.byteLength>slot.allocated){
   slot.allocated=Math.max(1<<20,2**Math.ceil(Math.log2(Math.max(1,data.byteLength))));
   gl.bufferData(gl.ARRAY_BUFFER,slot.allocated,gl.STREAM_DRAW)
  }
  if(data.byteLength)gl.bufferSubData(gl.ARRAY_BUFFER,0,data);
  gl.uniform4f(loc.camera,v.cos,-v.sin,v.up,v.back);
  gl.uniform3f(loc.center,cam.x,cam.y,v.z);
  gl.uniform2f(loc.scale,2*zoom/sx,2*zoom/sy);
  gl.uniform4f(loc.street,...v.eye,perspective13()?1:0);gl.uniform2f(loc.lens,2*v.focal/sx,2*v.focal/sy);
  gl.uniform1f(loc.extent,shadowExtent());
  gl.uniform4f(loc.bounds,borderland.left,borderland.top,borderland.width,borderland.height);
  const sun=shadowVector(),wet=typeof sky!=='undefined'?sky.wetness??sky.rain:s.weather==='Rain'?1:0;
  gl.uniform1f(loc.stamp,typeof sky!=='undefined'?sky.t:animClock);
  gl.uniform1f(loc.mist,typeof sky!=='undefined'?.19+1.25*sky.fog:.19+.50*wet);
  gl.uniform1f(loc.wetness,wet);
  gl.uniform1f(loc.shadowPower,shadowStrength());
  gl.uniform2f(loc.sunLean,...sun);
  gl.uniform3f(loc.daylight,...lightTint());
  const atmosphere=typeof sky!=='undefined'?sky:{};
  gl.uniform4f(loc.season20,...(atmosphere.season20||[1,0,0,0]));
  gl.uniform4f(loc.atmosphere18,atmosphere.cloud??.22,atmosphere.fog??0,atmosphere.aerosol??.00014,atmosphere.direct??shadowStrength());
  gl.uniform3f(loc.actualSun18,...(atmosphere.actualSun||[-sun[0],-sun[1],1]));
  gl.uniform3f(loc.horizon18,...(atmosphere.horizon||[.70,.79,.85]));
  gl.uniform3f(loc.zenith18,...(atmosphere.zenith||[.27,.47,.70]));
  gl.uniform1f(loc.skyFill18,atmosphere.skyFill??.39);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth);
  const wantedShadow=Math.min(cap,prefs?Math.min(prefs.shadows,!fullQuality&&quality<.70?1024:prefs.shadows):!fullQuality&&(quality<.74||mobile)?1024:2048);
  if(wantedShadow!==S){
   S=wantedShadow;gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,S,S,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
  }
  gl.bindTexture(gl.TEXTURE_2D,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,S,S);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(shadowProgram);gl.uniform4f(shadowSeason20,...(atmosphere.season20||[1,0,0,0]));gl.uniform1i(shadowTex18,textureReady18?1:0);gl.uniform3f(shadowCenter,cam.x,cam.y,v.z);gl.uniform1f(shadowSpan,shadowExtent());gl.uniform2f(shadowLean,...sun);
  const first=Math.min(data.length/4,view3.shadowFirst15||0);
  const groups17=M.groups17();
  const packed20=packGroups20(groups17);basePointers17(slot.vbo);
  gl.uniform1i(groupShadow17,0);gl.drawArrays(gl.TRIANGLES,first,data.length/4-first);
  drawGroups17(groups17,groupShadow17,packed20);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,depth);
  gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.clearColor(.52,.62,.61,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(program);gl.uniform1i(groupLit17,0);basePointers17(slot.vbo);
  gl.drawArrays(gl.TRIANGLES,0,data.length/4);drawGroups17(groups17,groupLit17,packed20)
 }
}
function shadowExtent(){
 return view3.vista?1800:view3.street?800:Math.max(300,Math.hypot(sx,sy/view3.up)/zoom*.56+210)
}
function shadowVector(){return typeof sky!=='undefined'&&sky.lean?sky.lean:[.724,-.322]}
function shadowStrength(){return typeof sky!=='undefined'?.35+.65*sky.light*(1-(sky.rain||0)*.58):1}
function lightTint(){
 if(typeof skyTint==='function')return skyTint();
 let p=((s.clock||0)%10)/10,dawn=Math.pow(Math.cos(Math.PI*p),6);
 if(s.weather==='Mist'||s.weather==='Rain')return [.91,.96,1.04];
 return [1.06+.06*dawn,1.01-.03*dawn,.94-.08*dawn]
}
function renderSize(factor=1){
 return {w:Math.max(1,Math.round(canvas.width*factor)),h:Math.max(1,Math.round(canvas.height*factor))}
}
// Scan-convert the same triangle stream if hardware acceleration is disabled.
// The depth pass also builds a directional shadow map, even when offline.
function softRenderer(surface){
 const c=surface.getContext('2d',{alpha:false});
 let last=-1,tex,iw,ih,img,pixels,depth,materials,w,h;
 let quality=1,avg=0,frames=0,lastFrame20=0;
 const S=1024,shadowZ=new Float32Array(S*S);
 return function render(data,land,version){
  const start=performance.now(),frameTime=lastFrame20?start-lastFrame20:16.7;lastFrame20=start;
  if(frameTime>0&&frameTime<1000)view3.frameMs20=(view3.frameMs20||frameTime)*.90+frameTime*.10;
  const requested=typeof graphics20!=='undefined'?graphics20.scale/100:1;view3.renderScale15=Math.min(quality,requested);
  let full=renderSize(Math.min(1,1920/canvas.width,1080/canvas.height)*Math.min(quality,requested)),u=full.w/sx,size=full.w,height=full.h;
  view3.renderWidth=size;view3.renderHeight=height;
  if(w!==size||h!==height){
   surface.width=w=size;surface.height=h=height;
   img=c.createImageData(w,h);pixels=new Uint32Array(img.data.buffer);depth=new Float32Array(w*h);materials=new Uint8Array(w*h)
  }
  if(version!==last){
   iw=land.width;ih=land.height;
   tex=new Uint32Array(land.getContext('2d').getImageData(0,0,iw,ih).data.buffer);last=version
  }
  const v=view3,perspective=perspective13(),focal=v.focal*u,A=v.cos,B=v.sin,U=v.up,T=v.back,offX=cam.x-borderland.left,offY=cam.y-borderland.top,Z=v.z,
   tsX=iw/borderland.width,tsY=ih/borderland.height;
  const shadowScale=S/(2*shadowExtent()),scale=zoom*u,sun=shadowVector(),power=shadowStrength();
  const wet=typeof sky!=='undefined'?sky.wetness??sky.rain:s.weather==='Rain'?1:0;
  const stamp=typeof sky!=='undefined'?sky.t:animClock;
  const colors=new Uint32Array(data.buffer);
  pixels.fill(0xffa39a97);
  if(perspective)for(let yy=0;yy<h;yy++){
   const f=clamp((yy/h)*1.3,0,1),night=typeof sky==='undefined'?1:.48+.52*sky.light;
   const r=(84+98*f)*night,g=(126+73*f)*night,b=(182+31*f)*(.75+.25*night);
   pixels.fill(0xff000000|(r|0)|((g|0)<<8)|((b|0)<<16),yy*w,(yy+1)*w)
  }
  shadowZ.fill(-8192);depth.fill(-10000);materials.fill(2);
  for(let pass=0;pass<2;pass++){
   const Wd=pass?w:S,Ht=pass?h:S,zbuf=pass?depth:shadowZ,sc=pass?scale:shadowScale;
   const px=pass?A:1,py=pass?-B:0,pz=pass?0:sun[0];
   const qx=pass?B*U:0,qy=pass?A*U:1,qz=pass?-T:sun[1];
   const dx=pass?B*T:0,dy=pass?A*T:0,dz=pass?U:1;
   function raster(a,b,d,e,f,g,j,k,l,col,mat){

    if(b>f){let m=a;a=e;e=m;m=b;b=f;f=m;m=d;d=g;g=m}
    if(f>k){let m=j;j=e;e=m;m=k;k=f;f=m;m=l;l=g;g=m}
    if(b>f){let m=a;a=e;e=m;m=b;b=f;f=m;m=d;d=g;g=m}
    const bottom=Math.min(Ht,Math.ceil(k));let y0=Math.max(0,Math.ceil(b));
    if(y0>=bottom||Math.max(a,e,j)<0||Math.min(a,e,j)>=Wd)return;
    const slope=(j-a)/(k-b),gz=(l-d)/(k-b),div=e-a-(f-b)*slope;
    if(Math.abs(div)<.006)return;
    const zx=(g-d-(f-b)*gz)/div,p=(e-a)/(f-b),q=(j-e)/(k-f);
    for(let yy=y0;yy<bottom;yy++){
     let xa=a+(yy-b)*slope,xb=yy<f?a+(yy-b)*p:e+(yy-f)*q;
     const from=Math.max(0,Math.ceil(Math.min(xa,xb))),to=Math.min(Wd,Math.ceil(Math.max(xa,xb)));
     let at=Wd*yy+from,D=d+(yy-b)*gz+(from-xa)*zx;
     for(let xx=from;xx<to;xx++,at++,D+=zx){
      if(D<=zbuf[at])continue;
      zbuf[at]=D;
      if(pass){
       materials[at]=mat;
       pixels[at]=col|0xff000000
      }
     }
    }
   }
   for(let i=0;i<data.length;i+=12){
    const col=colors[i+3],mat=col>>>24;
    if(mat===15||!pass&&(mat===2||mat===3||mat===6))continue;
    if(pass&&perspective){
     const a=streetCoords13(data[i],data[i+1],data[i+2]),b=streetCoords13(data[i+4],data[i+5],data[i+6]),c=streetCoords13(data[i+8],data[i+9],data[i+10]);
     if(Math.max(a[2],b[2],c[2])<2||Math.min(a[2],b[2],c[2])>(v.vista?4500:2100))continue;
     let poly=[a,b,c];
     if(Math.min(a[2],b[2],c[2])<2){
      let clipped=[];for(let k=0;k<3;k++){
       const A=poly[k],B=poly[(k+1)%3],inside=A[2]>=2,next=B[2]>=2;
       if(inside)clipped.push(A);
       if(inside!==next){const q=(2-A[2])/(B[2]-A[2]);clipped.push([A[0]+(B[0]-A[0])*q,A[1]+(B[1]-A[1])*q,2])}
      }poly=clipped
     }
     const proj=p=>[Wd*.5+focal*p[0]/p[2],Ht*.5+focal*p[1]/p[2],1/p[2]];
     const A=proj(poly[0]);for(let k=1;k<poly.length-1;k++){
      const B=proj(poly[k]),C=proj(poly[k+1]);raster(...A,...B,...C,col,mat)
     }
     continue
    }
    let x=data[i]-cam.x,y=data[i+1]-cam.y,z=data[i+2]-Z,
     a=Wd*.5+sc*(x*px+y*py+z*pz),b=Ht*.5+sc*(x*qx+y*qy+z*qz),d=x*dx+y*dy+z*dz;
    x=data[i+4]-cam.x;y=data[i+5]-cam.y;z=data[i+6]-Z;
    let e=Wd*.5+sc*(x*px+y*py+z*pz),f=Ht*.5+sc*(x*qx+y*qy+z*qz),g=x*dx+y*dy+z*dz;
    x=data[i+8]-cam.x;y=data[i+9]-cam.y;z=data[i+10]-Z;
    let j=Wd*.5+sc*(x*px+y*py+z*pz),k=Ht*.5+sc*(x*qx+y*qy+z*qz),l=x*dx+y*dy+z*dz;
    raster(a,b,d,e,f,g,j,k,l,col,mat)
   }
  }
  const tint=lightTint(),invScale=1/scale;
  const fineTexture=scale>Math.min(tsX,tsY)*.72;
  const capX=iw-1.001,capY=ih-1.001;
  // Packed-channel bilinear sampling uses 16 integer weights. It avoids
  // visible texture squares at close zoom without allocating per-pixel objects.
  function filtered(tx,ty){
   tx=Math.min(capX,Math.max(0,tx-.5));ty=Math.min(capY,Math.max(0,ty-.5));
   const x=tx|0,y=ty|0,fx=(tx-x)*16|0,fy=(ty-y)*16|0,i=y*iw+x;
   const a=(16-fx)*(16-fy),b=fx*(16-fy),c=(16-fx)*fy,d=fx*fy;
   const A=tex[i],B=tex[i+1],C=tex[i+iw],D=tex[i+iw+1];
   return ((((A&0xff00ff)*a+(B&0xff00ff)*b+(C&0xff00ff)*c+(D&0xff00ff)*d)>>>8)&0xff00ff)|
    ((((A&0xff00)*a+(B&0xff00)*b+(C&0xff00)*c+(D&0xff00)*d)>>>8)&0xff00)
  }
  // Paint on the real depth result. All packed colors stay opaque (ABGR).
  for(let j=0;j<h;j++){
   const dy=(j-h*.5)*invScale,wx=dy*U;
   for(let i=0;i<w;i++){
    let idx=j*w+i,z=depth[idx],mat=materials[idx];
    if(mat===2)continue;
    const rx=(i-w*.5)*invScale,ry=wx+z*T,z0=z*U-dy*T;
    let px=rx*A+ry*B,py=ry*A-rx*B,Z0=z0;
    if(perspective){
     const d=1/z,a=(i-w*.5)*d/focal,b=(j-h*.5)*d/focal,fy=b*U-d*T;
     px=v.eye[0]-cam.x+a*A+fy*B;py=v.eye[1]-cam.y-a*B+fy*A;Z0=v.eye[2]-Z-b*T-d*U
    }
    let X=(S*.5+(px+Z0*sun[0])*shadowScale)|0,Y=(S*.5+(py+Z0*sun[1])*shadowScale)|0;
    let lit=1;
    if(X>0&&X<S-1&&Y>0&&Y<S-1){
     let at=X+Y*S;
     let limit=Z0+2.75;
     lit=1-.25*((shadowZ[at]>limit)+(shadowZ[at+1]>limit)+(shadowZ[at+S]>limit)+(shadowZ[at+S+1]>limit))
    }
    const m=pixels[idx],shadow=(1-lit)*power;
    let r=(m&255),g=(m>>8)&255,b=(m>>16)&255;
    if(mat===1){
     let tx=(offX+px)*tsX,ty=(offY+py)*tsY;
     const t=fineTexture?filtered(tx,ty):tex[Math.max(0,Math.min(ih-1,ty|0))*iw+Math.max(0,Math.min(iw-1,tx|0))];
     r*= (t&255)/255;g*=((t>>8)&255)/255;b*=((t>>16)&255)/255;
     const damp=1-.23*wet;r*=damp;g*=damp;b*=damp
    }else if(mat===4||mat===5||mat===6){
     // Integer grain on the same world positions keeps fallback foliage
     // textured as it passes through the view without per-pixel trig.
     const a=mat===5?((px+py)*1.55)|0:((px+z0*.63)*.72)|0;
     const b0=mat===5?(z0*.18)|0:((py-z0*.31)*.73)|0;
     const hash=(Math.imul(a+511,374761393)^Math.imul(b0+733,668265263))>>>0;
     const mottled=.82+(hash%211)/620,shade=mottled*(1-wet*(mat===5?.18:.10));
     r*=shade;g*=shade;b*=shade
    }else if(mat===3){
     const wa=Math.sin((cam.y+py)*.255+stamp*1.75)*Math.cos((cam.x+px)*.19-stamp*.88);
     const shine=wa>.61?(wa-.61)*(wa-.61)*180:0;
     r+=shine*.8;g+=shine;b+=shine*.92
    }else if(mat>=7&&mat<=10){
     // Preserve actor material separation on the software path with stable
     // world-position grain. Metals and skin are intentionally smoother.
     const x=((cam.x+px)*2.2)|0,y=((cam.y+py+z0)*2.1)|0;
     const seed=(Math.imul(x+397,374761393)^Math.imul(y+719,668265263))>>>0;
     const m=(seed%101)/100-.5;
     const grain=mat===7?.06:mat===8?.16:mat===9?.18:.025;
     const q=(1+m*grain)*(1-.09*wet);
     r*=q;g*=q;b*=q
    }else if(mat>=11&&mat<=14){
     const wx=cam.x+px,wy=cam.y+py,wz=Z+Z0;
     const hash=(Math.imul(Math.floor((wx+wy)*1.75),374761393)^Math.imul(Math.floor(wz*1.2),668265263))>>>0;
     let shade=.84+(hash%151)/740;
     if(mat===13||mat===14){const unit=mat===13?4.8:2.65,frac=((wz%unit)+unit)%unit;shade*=frac<.25?.71:1}
     r*=shade;g*=shade;b*=shade
    }else if(wet){r*=1-.11*wet;g*=1-.11*wet;b*=1-.11*wet}
    if(perspective){const haze=clamp(1-Math.exp(-1/z*.0006),0,.68);r=r*(1-haze)+183*haze;g=g*(1-haze)+199*haze;b=b*(1-haze)+207*haze}
    pixels[idx]=0xff000000|(Math.min(255,r*tint[0]*(1-.47*shadow))|0)|((Math.min(255,g*tint[1]*(1-.40*shadow))|0)<<8)|((Math.min(255,b*tint[2]*(1-.28*shadow))|0)<<16)
   }
  }
  c.putImageData(img,0,0);
  const cost=performance.now()-start;avg=frames?avg*.85+cost*.15:cost;
  if(++frames%6===0&&avg>60&&quality>.5)quality=Math.max(.5,quality*Math.max(.72,Math.sqrt(38/avg)));
  else if(frames%60===0&&avg<24&&quality<1)quality=Math.min(1,quality*1.08)
 }
}
let render3=null;
function initRenderer(){
 let make=()=>{const node=document.createElement('canvas');node.id='landscape3D';node.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none';canvas.before(node);return node};
 let surface=make();
 try{render3=gpuRenderer(surface)}catch(e){console.warn('Graphics fallback',e)}
 if(!render3){surface.remove();surface=make();render3=softRenderer(surface);view3.software=true;view3.directLighting15=false;view3.gpuInstances17=false;view3.cutout18=false;view3.texture18=false;view3.smoothActors18=false}
 else surface.addEventListener('webglcontextlost',e=>{e.preventDefault();surface.remove();render3=softRenderer(make());view3.software=true;view3.directLighting15=false;view3.gpuInstances17=false;view3.cutout18=false;view3.texture18=false;view3.smoothActors18=false})
}
