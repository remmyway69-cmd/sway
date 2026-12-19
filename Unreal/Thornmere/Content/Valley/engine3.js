'use strict';
// Orthographic camera, one metre-based model space, one Z-buffer. The software
// path consumes the same world triangles as WebGL, including on embedded hosts.
const view3={yaw:-.29,pitch:.827,z:0,sin:0,cos:1,up:1,back:0,software:false,directLighting15:false,gpuInstances17:false,renderWidth:0,renderHeight:0,street:false,vista:false,eye:[0,0,0],focal:1};
function orient(){
 let v=view3;v.sin=Math.sin(v.yaw);v.cos=Math.cos(v.yaw);v.up=Math.sin(v.pitch);v.back=Math.cos(v.pitch);
 v.z=groundZ(cam.x,cam.y);if(v.street)streetCamera13();else if(v.vista)vistaCamera13()
}
// Street view uses a real perspective frustum, not a flattened zoom.
function streetCamera13(){
 const v=view3,h=s.hero,sep=h.mounted?94:77,head=h.mounted?57:41;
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
 v.eye=[x,y,Math.max(ez,groundZ(x,y)+head*.8)];v.focal=sy*.86*(cam.z/4.3)**.40;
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
 function quad(a,b,c,d,col,mat=0){triangle(a,b,c,col,mat);triangle(c,d,a,col,mat)}
 function box(x,y,z,w,d,h,col,angle=0,mat=0){
  let u=Math.cos(angle)*w*.5,v=Math.sin(angle)*w*.5,a=-Math.sin(angle)*d*.5,b=Math.cos(angle)*d*.5;
  let p=z-h*.5,l=z+h*.5;
  const A=put(x-u-a,y-v-b,p),B=put(x+u-a,y+v-b,p),C=put(x+u+a,y+v+b,p),D=put(x-u+a,y-v+b,p),
    E=put(x-u-a,y-v-b,l),F=put(x+u-a,y+v-b,l),G=put(x+u+a,y+v+b,l),H=put(x-u+a,y-v+b,l);
  quad(E,F,G,H,col,mat);quad(A,B,F,E,col,mat);quad(B,C,G,F,col,mat);quad(C,D,H,G,col,mat);quad(D,A,E,H,col,mat)
 }
 function rod(a,b,r,col,end=r,n=5,mat=0){
  let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.sqrt(dx*dx+dy*dy+dz*dz);
  if(!l||l<1e-5)return;
  dx/=l;dy/=l;dz/=l;
  const v=Math.sqrt(dx*dx+dy*dy),ux=v?-dy/v:1,uy=v?dx/v:0;
  const A=local(a),B=local(b);let p,q;
  n=Math.max(3,Math.min(32,n|0));
  for(let i=0;i<=n;i++){
   const cs=LUT[n][i%n],u=cs[0],m=cs[1],x=u*ux-m*uy*dz,y=u*uy+m*ux*dz,z=m*v;
   const P=put(a[0]+x*r,a[1]+y*r,a[2]+z*r),Q=put(b[0]+x*end,b[1]+y*end,b[2]+z*end);
   if(i){triangle(p,P,Q,col,mat);if(end>0){triangle(Q,q,p,col,mat);triangle(q,Q,B,col,mat)}if(dz<.999)triangle(P,p,A,col,mat)}
   p=P;q=Q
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
   const a=src[i],b=src[i+1];buf[len++]=x+a*C-b*S;buf[len++]=y+a*S+b*C;buf[len++]=z+src[i+2]*scale;colors[len++]=ink[i+3]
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
 return {base,box,rod,gem,face,tri,template15,instance15,append15,begin(){base();len=0;batches17.clear();groups17=[];pendingTriangles17=0},
 data(){finish17();return buf.subarray(0,len)},groups17:()=>groups17,
 count:()=>len/12+pendingTriangles17+groups17.reduce((n,b)=>n+b.mesh.length/12*b.transforms.length/6,0)}

})();

// Material byte: 0 mesh, 1 terrain, 2 emissive, 3 water, 4 foliage, 5 bark, 6 grass,
// 7 metal, 8 textile, 9 leather, 10 skin.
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
 flat out vec4 tint;out vec3 sun;out vec3 pos;out float distanceY;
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
  tint=col;pos=p;sun=.5+.5*sc;distanceY=fy*scale.y;
 }`);
 shader(gl.FRAGMENT_SHADER,`
 flat in vec4 tint;in vec3 sun;in vec3 pos;in float distanceY;
 uniform float stamp;uniform float mist;uniform float wetness;uniform float shadowPower;
 uniform sampler2D earth;uniform highp sampler2DShadow depthMap;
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
  if(lit>.02&&lit<.98){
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
  float material=floor(tint.a*255.+.5);
  vec3 rgb=tint.rgb;
  vec3 eye=street.w>.5?normalize(street.xyz-pos):normalize(vec3(-camera.y*camera.w,camera.x*camera.w,camera.z));
  vec3 cp=cross(dFdx(pos),dFdy(pos));
  vec3 normal=cp/max(length(cp),.000001);
  if(dot(normal,eye)<0.)normal=-normal;
  vec3 light=normalize(vec3(-sunLean,1.));
  float rough=.88,specular=.012,translucent=0.;
  float footprint=max(length(dFdx(pos)),length(dFdy(pos)));
  float microMask=1.-smoothstep(.35,1.45,footprint);
  if(material==15.){
   vec3 ray=normalize(pos-street.xyz);
   float up=clamp(ray.z,0.,1.);
   vec3 zenith=vec3(.26,.48,.71),horizon=vec3(.73,.81,.83);
   vec3 sk=mix(horizon,zenith,pow(up,.48));
   vec2 p=ray.xy/(.19+max(ray.z,0.))*1.55+vec2(stamp*.006,0.);
   float cloud=noise2(p)*.52+noise2(p*2.4)*.27+noise2(p*5.3)*.14+noise2(p*10.7)*.07;
   float coverage=smoothstep(.49-wetness*.21,.69-wetness*.12,cloud)*smoothstep(.015,.16,up);
   sk=mix(sk,mix(vec3(.96,.96,.93),vec3(.53,.59,.64),wetness),coverage*.89);
   float glint=pow(max(dot(ray,light),0.),90.);
   sk+=vec3(.32,.23,.12)*glint;
   result=vec4(sk*daylight,1.);return;
  }
  if(material==1.){
   vec2 uv=(pos.xy-bounds.xy)/bounds.zw;
   rgb*=texture(earth,uv).rgb;
   // Stable world-space microtexture survives rotation and zoom. Octaves whose
   // footprint exceeds the current pixel fade to avoid distant shimmering.
   vec2 fp=fwidth(pos.xy);float span=max(fp.x,fp.y);
   float coarse=(noise2(pos.xy*.13)-.5)*.16;
   float turf=(noise2(pos.xy*.72)-.5)*.13*(1.-smoothstep(.7,2.3,span));
   float fine=(noise2(pos.xy*2.2)-.5)*.105*(1.-smoothstep(.24,.68,span));
   // Visible at landscape scale instead of vanishing with grass microdetail.
   float vegetation=smoothstep(-.018,.062,rgb.g-rgb.r);
   float macro=(noise2(pos.xy*.021)-.5)*.16+(noise2(pos.xy*.007)-.5)*.20;
   rgb*=1.+coarse+turf+fine+macro*(.38+.62*vegetation);
   // Pebbles and worn mineral grains at street scale, in world coordinates.
   float dirt=1.-smoothstep(-.025,.07,rgb.g-rgb.r);
   vec2 groundUV=pos.xy*1.9;float grit=noise2(groundUV);
   float coarseSoil=noise2(pos.xy*.28);
   float pebble=smoothstep(.72,.91,grit)*microMask;
   rgb*=1.+dirt*((coarseSoil-.5)*.29+(grit-.5)*.20*microMask);
   rgb=mix(rgb,rgb*1.32,pebble*dirt*.64);
   float soil=noise2(pos.xy*.50);
   rgb+=vec3(.021,.018,.012)*soil*(1.-smoothstep(.7,2.1,span));
   // Shallow, irregular saturated soil patches and sky reflections in rain.
   float puddle=smoothstep(.51,.79,noise2(pos.xy*.075))*wetness;
   rgb*=1.-.23*wetness-.10*puddle;
   rgb=mix(rgb,vec3(.38,.47,.49),puddle*.20);
   rough=.85-.64*puddle;specular=.012+.16*puddle;
   // Low amplitude height-field relief is derived in metres, not screen space.
   vec2 bump=vec2(noise2(pos.xy*.5+vec2(.28,0.))-soil,noise2(pos.xy*.5+vec2(0.,.28))-soil);
   normal=normalize(normal+vec3(bump*.22*microMask,0.));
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
   rgb+=vec3(.022,.03,.014)*smoothstep(.64,.86,knots);
   rough=.9-wetness*.32;specular=.012+wetness*.03;
  }else if(material==6.){
   rgb*=.86+.24*noise2(pos.xy*.36+pos.z*.19);
   rgb+=vec3(.022,.034,.013)*wetness;
   rough=.79-wetness*.4;specular=.021+wetness*.07;translucent=.08;
  }else if(material==3.){
   float wa=sin(pos.y*.255+stamp*1.75+sin(pos.x*.081)*1.8);
   float wb=cos(pos.x*.19-stamp*.88+sin(pos.y*.112));
   float ripples=pow(max(wa*wb,0.),7.);
   float rippleMask=1.-smoothstep(2.,6.,max(length(dFdx(pos.xy)),length(dFdy(pos.xy))));
   float flow=noise2(pos.xy*.029+vec2(0.,stamp*.11));
   rgb*=.87+.25*flow;
   rgb+=vec3(.35,.48,.46)*ripples*rippleMask;
   rgb+=vec3(.065,.085,.1)*wetness*noise2(pos.xy*.5+stamp*.8);
   rgb=mix(rgb,vec3(.40,.58,.63),.12+.10*flow);
   normal=normalize(vec3(wa*.11,wb*.065,1.));
   // Fresnel reflection rises at the grazing angle.
   float fresnel=.035+.85*pow(1.-max(dot(normal,eye),0.),5.);
   rgb=mix(rgb,vec3(.46,.62,.69),fresnel*.63);
   rough=.28+.15*wetness;specular=.26;
  }else if(material==7.){
   float hammered=noise2(vec2(pos.x+pos.y*.6,pos.z)*1.28);
   rgb*=mix(1.,.84+.32*hammered,microMask);
   rough=.3;specular=.28;
  }else if(material==8.){
   vec2 uv=vec2(pos.x+pos.y*.64,pos.z-pos.x*.39);
   float weave=.5+.5*sin(uv.x*7.6)*sin(uv.y*9.1);
   rgb*=1.+.14*(weave-.5)*microMask;
   rough=.93;specular=.009;
  }else if(material==9.){
   float grain=noise2(vec2(pos.x+pos.y*.42,pos.z)*2.2);
   rgb*=1.+.19*(grain-.5)*microMask;
   rough=.63-.20*wetness;specular=.038;
  }else if(material==10.){
   rough=.72;specular=.033;translucent=.025;
  }else if(material>=11.&&material<=14.){
   // World-space material relief. Use the dominant face plane; no projected
   // texture slides as buildings or the camera move.
   vec2 uv=abs(normal.z)>.83?pos.xy:vec2(abs(normal.x)>abs(normal.y)?pos.y:pos.x,pos.z);
   float n=noise2(uv*.22),f=noise2(uv*1.85);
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
    rgb*=mix(1.,mix(.65,.82+.30*key,edge),visible)*(.91+.14*n+(f-.5)*.16*microMask);
    rough=.94;
   }else{
    vec2 slope=length(normal.xy)>.01?normalize(normal.xy):vec2(0.,1.);
    vec2 ridge=vec2(slope.y,-slope.x);
    vec2 roof=vec2(dot(pos.xy,ridge)/3.8,(pos.z+.16*dot(pos.xy,slope))/2.65);
    float row=floor(roof.y),u=fract(roof.x+mod(row,2.)*.5),v=fract(roof.y);
    float edge= smoothstep(.0,.08,min(u,1.-u))*smoothstep(.0,.17,v);
    float key=hash2(vec2(floor(roof.x+mod(row,2.)*.5),row));
    float show=1.-smoothstep(1.,2.9,footprint);
    rgb*=mix(1.,(.63+.38*key)*(.62+.38*edge),show)*(.71+.38*n+(f-.5)*.09*microMask);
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
   float skyAccess=.69+.31*max(normal.z,0.);
   // Evaluate illumination in approximate linear light, then convert back
   // to display RGB. Cool hemispherical bounce plus warm directional sun
   // gives exposed masonry depth rather than multiplying a baked grey tint.
   vec3 ambient=vec3(.20,.275,.36)*skyAccess;
   vec3 direct=vec3(1.04,.955,.82)*(.22+diffuse*.75)*mix(1.,lit,shadowPower);
   vec3 lightEnergy=ambient+direct*shadowPower;
   // Preserve ambient night readability while keeping specular energy low.
   lightEnergy+=vec3(.16)*(1.-shadowPower);
   vec3 halfway=normalize(eye+light);
   float highlight=pow(max(0.,dot(normal,halfway)),mix(60.,10.,rough));
   vec3 linear=max(vec3(0.),rgb*rgb)*lightEnergy;
   linear+=vec3(1.,.91,.76)*highlight*specular*diffuse*lit*shadowPower;
   // Thin leaves transmit a little warm light at oblique/backlit angles.
   linear+=rgb*rgb*vec3(.93,1.04,.32)*translucent*(1.-diffuse)*lit*shadowPower;
   rgb=sqrt(max(vec3(0.),linear))*daylight;
   if(material==0.)rgb*=1.-.11*wetness;
  }
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
  rgb=rgb*vec3(1.02,1.,.96)+.010*(grain-.5);
  float haze=street.w>.5?clamp(1.-exp(-length(pos-street.xyz)*(.000068+.00027*mist)),0.,.78):clamp((.14-.12*distanceY)*mist,0.,.62);
  rgb=mix(rgb,vec3(.73,.80,.83)*(.75+.25*daylight),haze);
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
 uniform vec3 center;uniform float extent;uniform vec2 sunLean;flat out float material;
 void main(){
  vec3 p=instancePosition17();vec3 d=p-center;
  gl_Position=vec4((d.xy+sunLean*d.z)/extent,-d.z/2048.,1.);
  material=floor(col.a*255.+.5);
 }`,shadowProgram);
 shader(gl.FRAGMENT_SHADER,`
 flat in float material;
 void main(){if(material==2.||material==3.||material==6.||material==15.)discard;}
 `,shadowProgram);
 gl.linkProgram(shadowProgram);if(!gl.getProgramParameter(shadowProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(shadowProgram));
 const shadowCenter=gl.getUniformLocation(shadowProgram,'center'),shadowSpan=gl.getUniformLocation(shadowProgram,'extent'),shadowLean=gl.getUniformLocation(shadowProgram,'sunLean');
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
 const uniform=k=>gl.getUniformLocation(program,k),vbo=gl.createBuffer(),loc={};
 for(let key of ['camera','center','scale','extent','stamp','mist','daylight','bounds','sunLean','wetness','shadowPower','street','lens'])loc[key]=uniform(key);
 gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);
 gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,16,12);
 const map=gl.createTexture(),depth=gl.createTexture(),fb=gl.createFramebuffer();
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
 // Geometry templates are stored in GPU buffers once; only six floats per
 // visible soldier/tree update each frame. A memory/entry cap bounds residency.
 const instanceVbo17=gl.createBuffer(),resident17=new Map();let residentBytes17=0;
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
 function drawGroups17(groups,target){
  if(!groups.length)return;
  gl.uniform1i(target,1);gl.enableVertexAttribArray(2);gl.enableVertexAttribArray(3);
  gl.vertexAttribDivisor(2,1);gl.vertexAttribDivisor(3,1);
  for(const b of groups){
   basePointers17(meshBuffer17(b.mesh).buffer);
   gl.bindBuffer(gl.ARRAY_BUFFER,instanceVbo17);gl.bufferData(gl.ARRAY_BUFFER,b.transforms,gl.STREAM_DRAW);
   gl.vertexAttribPointer(2,4,gl.FLOAT,false,24,0);gl.vertexAttribPointer(3,2,gl.FLOAT,false,24,16);
   gl.drawArraysInstanced(gl.TRIANGLES,0,b.mesh.length/4,b.transforms.length/6)
  }
  gl.vertexAttribDivisor(2,0);gl.vertexAttribDivisor(3,0);gl.disableVertexAttribArray(2);gl.disableVertexAttribArray(3);gl.uniform1i(target,0)
 }
 const mobile=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
 const profile=typeof location!=='undefined'?new URLSearchParams(location.search).get('quality'):null;
 const fullQuality=profile==='high',lowQuality=profile==='performance',limitQuality=lowQuality?.76:mobile?.86:1;
 let last=-1,fit=null,quality=fullQuality?1:lowQuality?.70:mobile?.72:1,lastFrame=0,slow=0,fast=0,bufferIndex=0;
 const slots=[{vbo,allocated:0},{vbo:gl.createBuffer(),allocated:0}];
 view3.directLighting15=true;view3.gpuInstances17=true;
 return function render(data,land,version){
  const stamp=performance.now(),interval=lastFrame?stamp-lastFrame:16.7;lastFrame=stamp;
  // Native HD is preferred; sustained slow frame delivery chooses a stable
  // lower render target, leaving the HUD sharp at its original resolution.
  // Sampled over many frames so a single build or tab-switch can't trigger it.
  if(!fullQuality&&interval>37&&interval<600){slow++;fast=0;if(slow>=28&&quality>.58){quality=Math.max(.58,quality*.86);slow=0}}
  else if(!fullQuality&&interval<21){fast++;slow=0;if(fast>=180&&quality<limitQuality){quality=Math.min(limitQuality,quality/.86);fast=0}}
  else {slow=Math.max(0,slow-1);fast=0}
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
  const slot=slots[bufferIndex=1-bufferIndex];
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
  const sun=shadowVector(),wet=typeof sky!=='undefined'?sky.wetness||sky.rain:s.weather==='Rain'?1:0;
  gl.uniform1f(loc.stamp,typeof sky!=='undefined'?sky.t:animClock);
  gl.uniform1f(loc.mist,s.weather==='Mist'?1.44:.19+.50*wet);
  gl.uniform1f(loc.wetness,wet);
  gl.uniform1f(loc.shadowPower,shadowStrength());
  gl.uniform2f(loc.sunLean,...sun);
  gl.uniform3f(loc.daylight,...lightTint());
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth);
  const wantedShadow=Math.min(cap,!fullQuality&&(quality<.74||mobile)?1024:2048);
  if(wantedShadow!==S){
   S=wantedShadow;gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,S,S,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
  }
  gl.bindTexture(gl.TEXTURE_2D,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,S,S);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(shadowProgram);gl.uniform3f(shadowCenter,cam.x,cam.y,v.z);gl.uniform1f(shadowSpan,shadowExtent());gl.uniform2f(shadowLean,...sun);
  const first=Math.min(data.length/4,view3.shadowFirst15||0);
  const groups17=M.groups17();
  gl.uniform1i(groupShadow17,0);gl.drawArrays(gl.TRIANGLES,first,data.length/4-first);
  drawGroups17(groups17,groupShadow17);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,depth);
  gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.clearColor(.52,.62,.61,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(program);gl.uniform1i(groupLit17,0);basePointers17(slot.vbo);
  gl.drawArrays(gl.TRIANGLES,0,data.length/4);drawGroups17(groups17,groupLit17)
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
 let quality=1,avg=0,frames=0;
 const S=1024,shadowZ=new Float32Array(S*S);
 return function render(data,land,version){
  const start=performance.now();
  let full=renderSize(Math.min(1,1920/canvas.width,1080/canvas.height)*quality),u=full.w/sx,size=full.w,height=full.h;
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
  const wet=typeof sky!=='undefined'?sky.wetness||sky.rain:s.weather==='Rain'?1:0;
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
 if(!render3){surface.remove();surface=make();render3=softRenderer(surface);view3.software=true;view3.directLighting15=false;view3.gpuInstances17=false}
 else surface.addEventListener('webglcontextlost',e=>{e.preventDefault();surface.remove();render3=softRenderer(make());view3.software=true;view3.directLighting15=false;view3.gpuInstances17=false})
}
