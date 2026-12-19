'use strict';
// Orthographic camera, one metre-based model space, one Z-buffer. The software
// path consumes the same world triangles as WebGL, including on embedded hosts.
const view3={yaw:-.29,pitch:.827,z:0,sin:0,cos:1,up:1,back:0,software:false,renderWidth:0,renderHeight:0};
function orient(){
 let v=view3;v.sin=Math.sin(v.yaw);v.cos=Math.cos(v.yaw);v.up=Math.sin(v.pitch);v.back=Math.cos(v.pitch);
 v.z=groundZ(cam.x,cam.y)
}
function project(x,y,z=groundZ(x,y)){
 const v=view3,dx=x-cam.x,dy=y-cam.y;
 return [sx*.5+zoom*(dx*v.cos-dy*v.sin),sy*.5+zoom*((dx*v.sin+dy*v.cos)*v.up-(z-v.z)*v.back)]
}
// Invert the horizontal orthographic projection by intersecting the sloping
// ground instead of assuming an infinitely flat board. Steep ridges use a
// short ray-height search when the usual fixed-point iteration cannot converge.
function unproject(px,py){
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
  let u=bx-ax,v=by-ay,w=bz-az,d=cx-ax,e=cy-ay,f=cz-az;
  let nx=v*f-w*e,ny=w*d-u*f,nz=u*e-v*d;
  let inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz+.00000001);
  // Winding-independent two-sided shading. The visible side faces the camera.
  if((nx*view3.sin+ny*view3.cos)*view3.back+nz*view3.up<0)inv=-inv;
  const l=typeof sky!=='undefined'&&sky.sun?sky.sun:fixedSun;
  let dot=(l[0]*nx+l[1]*ny+l[2]*nz)*inv;
  let q=material===2||material===3?1:.60+.13*Math.max(0,nz*inv)+.45*Math.max(0,dot)+.072*Math.min(0,dot);
  if(material===4||material===6)q=Math.max(.73,q);
  let c=(Math.min(255,((color>>>16)&255)*q)|0)|(Math.min(255,((color>>8)&255)*q)<<8)|(Math.min(255,(color&255)*q+5-4*dot)<<16)|(material<<24);
  vertex(ax,ay,az,c);vertex(bx,by,bz,c);vertex(cx,cy,cz,c)
 }
 function put(x,y,z){return [tx+x*co-y*si,ty+x*si+y*co,tz+z*k]}
 function local(a){return put(a[0],a[1],a[2])}
 function triangle(a,b,c,col,mat){tri(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2],col,mat)}
 function face(a,b,c,col,mat=0){triangle(local(a),local(b),local(c),col,mat)}
 function quad(a,b,c,d,col,mat=0){triangle(a,b,c,col,mat);triangle(c,d,a,col,mat)}
 function box(x,y,z,w,d,h,col,angle=0){
  let u=Math.cos(angle)*w*.5,v=Math.sin(angle)*w*.5,a=-Math.sin(angle)*d*.5,b=Math.cos(angle)*d*.5;
  let p=z-h*.5,l=z+h*.5;
  const A=put(x-u-a,y-v-b,p),B=put(x+u-a,y+v-b,p),C=put(x+u+a,y+v+b,p),D=put(x-u+a,y-v+b,p),
    E=put(x-u-a,y-v-b,l),F=put(x+u-a,y+v-b,l),G=put(x+u+a,y+v+b,l),H=put(x-u+a,y-v+b,l);
  quad(E,F,G,H,col);quad(A,B,F,E,col);quad(B,C,G,F,col);quad(C,D,H,G,col);quad(D,A,E,H,col)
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
 return {base,box,rod,gem,face,tri,begin(){base();len=0},data:()=>buf.subarray(0,len),count:()=>len/12}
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
 layout(location=0) in vec3 p;layout(location=1) in vec4 col;
 uniform vec3 center;uniform vec4 camera;uniform vec2 scale;uniform float extent;uniform vec2 sunLean;
 flat out vec4 tint;out vec3 sun;out vec3 pos;out float distanceY;
 void main(){
  vec3 d=p-center;
  float fx=dot(d.xy,camera.xy),fy=dot(d.xy,vec2(-camera.y,camera.x));
  gl_Position=vec4(fx*scale.x,(d.z*camera.w-fy*camera.z)*scale.y,-(fy*camera.w+d.z*camera.z)/16384.,1.);
  vec3 sc=vec3((d.xy+sunLean*d.z)/extent,-d.z/2048.);
  tint=col;pos=p;sun=.5+.5*sc;distanceY=fy*scale.y;
 }`);
 shader(gl.FRAGMENT_SHADER,`
 flat in vec4 tint;in vec3 sun;in vec3 pos;in float distanceY;
 uniform float stamp;uniform float mist;uniform float wetness;uniform float shadowPower;
 uniform sampler2D earth;uniform highp sampler2DShadow depthMap;
 uniform vec4 bounds;uniform vec3 daylight;uniform vec4 camera;uniform vec2 sunLean;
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
  vec3 eye=normalize(vec3(-camera.y*camera.w,camera.x*camera.w,camera.z));
  vec3 cp=cross(dFdx(pos),dFdy(pos));
  vec3 normal=cp/max(length(cp),.000001);
  if(dot(normal,eye)<0.)normal=-normal;
  vec3 light=normalize(vec3(-sunLean,1.));
  float rough=.88,specular=.012,translucent=0.;
  float footprint=max(length(dFdx(pos)),length(dFdy(pos)));
  float microMask=1.-smoothstep(.35,1.45,footprint);
  if(material==1.){
   vec2 uv=(pos.xy-bounds.xy)/bounds.zw;
   rgb*=texture(earth,uv).rgb;
   // Stable world-space microtexture survives rotation and zoom. Octaves whose
   // footprint exceeds the current pixel fade to avoid distant shimmering.
   vec2 fp=fwidth(pos.xy);float span=max(fp.x,fp.y);
   float coarse=(noise2(pos.xy*.13)-.5)*.16;
   float turf=(noise2(pos.xy*.72)-.5)*.13*(1.-smoothstep(.7,2.3,span));
   float fine=(noise2(pos.xy*2.2)-.5)*.105*(1.-smoothstep(.24,.68,span));
   rgb*=1.+coarse+turf+fine;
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
   rgb*=.73+.31*cluster+.29*fleck+.24*broad;
   rgb=mix(rgb,rgb*vec3(1.12,1.01,.82),smoothstep(.46,.86,broad)*.3);
   rgb+=vec3(.045,.056,.013)*fleck*(1.+wetness*.45);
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
   float skyAccess=.86+.14*max(normal.z,0.);
   vec3 ambient=vec3(.48,.59,.71)*skyAccess;
   rgb*=mix(mix(vec3(1.),ambient,shadowPower),vec3(1.),lit);
   vec3 halfway=normalize(eye+light);
   float highlight=pow(max(0.,dot(normal,halfway)),mix(58.,9.,rough));
   rgb+=vec3(1.,.88,.69)*highlight*specular*diffuse*lit*shadowPower;
   // Thin leaves transmit a little warm light at oblique/backlit angles.
   rgb+=rgb*vec3(.93,1.04,.32)*translucent*(1.-diffuse)*lit*shadowPower;
   rgb*=daylight;
   if(material==0.)rgb*=1.-.11*wetness;
  }
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
  rgb=rgb*vec3(1.02,1.,.96)+.010*(grain-.5);
  float haze=clamp((.14-.12*distanceY)*mist,0.,.62);
  rgb=mix(rgb,vec3(.77,.84,.85),haze);
  result=vec4(clamp(rgb,0.,1.),1.);
 }`);
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 // Dedicated depth program prevents sampling the texture attached to the
 // shadow framebuffer. This also avoids expensive color shader work.
 const shadowProgram=gl.createProgram();
 shader(gl.VERTEX_SHADER,`
 layout(location=0) in vec3 p;layout(location=1) in vec4 col;
 uniform vec3 center;uniform float extent;uniform vec2 sunLean;flat out float material;
 void main(){
  vec3 d=p-center;
  gl_Position=vec4((d.xy+sunLean*d.z)/extent,-d.z/2048.,1.);
  material=floor(col.a*255.+.5);
 }`,shadowProgram);
 shader(gl.FRAGMENT_SHADER,`
 flat in float material;
 void main(){if(material==2.||material==3.||material==6.)discard;}
 `,shadowProgram);
 gl.linkProgram(shadowProgram);if(!gl.getProgramParameter(shadowProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(shadowProgram));
 const shadowCenter=gl.getUniformLocation(shadowProgram,'center'),shadowSpan=gl.getUniformLocation(shadowProgram,'extent'),shadowLean=gl.getUniformLocation(shadowProgram,'sunLean');
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
 const uniform=k=>gl.getUniformLocation(program,k),vbo=gl.createBuffer(),loc={};
 for(let key of ['camera','center','scale','extent','stamp','mist','daylight','bounds','sunLean','wetness','shadowPower'])loc[key]=uniform(key);
 gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);
 gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,16,12);
 const map=gl.createTexture(),depth=gl.createTexture(),fb=gl.createFramebuffer();
 const cap=gl.getParameter(gl.MAX_TEXTURE_SIZE),rb=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
 const S=Math.min(2048,cap);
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
 let last=-1,fit=null;
 return function render(data,land,version){
  const size=renderSize(Math.min(1,rb/Math.max(canvas.width,canvas.height)));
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
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);
  gl.uniform4f(loc.camera,v.cos,-v.sin,v.up,v.back);
  gl.uniform3f(loc.center,cam.x,cam.y,v.z);
  gl.uniform2f(loc.scale,2*zoom/sx,2*zoom/sy);
  gl.uniform1f(loc.extent,shadowExtent());
  gl.uniform4f(loc.bounds,borderland.left,borderland.top,borderland.width,borderland.height);
  const sun=shadowVector(),wet=typeof sky!=='undefined'?sky.wetness||sky.rain:s.weather==='Rain'?1:0;
  gl.uniform1f(loc.stamp,typeof sky!=='undefined'?sky.t:animClock);
  gl.uniform1f(loc.mist,s.weather==='Mist'?1.44:.19+.50*wet);
  gl.uniform1f(loc.wetness,wet);
  gl.uniform1f(loc.shadowPower,shadowStrength());
  gl.uniform2f(loc.sunLean,...sun);
  gl.uniform3f(loc.daylight,...lightTint());
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,S,S);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(shadowProgram);gl.uniform3f(shadowCenter,cam.x,cam.y,v.z);gl.uniform1f(shadowSpan,shadowExtent());gl.uniform2f(shadowLean,...sun);
  gl.drawArrays(gl.TRIANGLES,0,data.length/4);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,depth);
  gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.clearColor(.52,.62,.61,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(program);gl.drawArrays(gl.TRIANGLES,0,data.length/4)
 }
}
function shadowExtent(){
 return Math.max(300,Math.hypot(sx,sy/view3.up)/zoom*.56+210)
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
  const v=view3,A=v.cos,B=v.sin,U=v.up,T=v.back,offX=cam.x-borderland.left,offY=cam.y-borderland.top,Z=v.z,
   tsX=iw/borderland.width,tsY=ih/borderland.height;
  const shadowScale=S/(2*shadowExtent()),scale=zoom*u,sun=shadowVector(),power=shadowStrength();
  const wet=typeof sky!=='undefined'?sky.wetness||sky.rain:s.weather==='Rain'?1:0;
  const stamp=typeof sky!=='undefined'?sky.t:animClock;
  const colors=new Uint32Array(data.buffer);
  pixels.fill(0xffa39a97);shadowZ.fill(-8192);depth.fill(-10000);materials.fill(2);
  for(let pass=0;pass<2;pass++){
   const Wd=pass?w:S,Ht=pass?h:S,zbuf=pass?depth:shadowZ,sc=pass?scale:shadowScale;
   const px=pass?A:1,py=pass?-B:0,pz=pass?0:sun[0];
   const qx=pass?B*U:0,qy=pass?A*U:1,qz=pass?-T:sun[1];
   const dx=pass?B*T:0,dy=pass?A*T:0,dz=pass?U:1;
   for(let i=0;i<data.length;i+=12){
    const col=colors[i+3],mat=col>>>24;if(!pass&&(mat===2||mat===3||mat===6))continue;
    let x=data[i]-cam.x,y=data[i+1]-cam.y,z=data[i+2]-Z,
     a=Wd*.5+sc*(x*px+y*py+z*pz),b=Ht*.5+sc*(x*qx+y*qy+z*qz),d=x*dx+y*dy+z*dz;
    x=data[i+4]-cam.x;y=data[i+5]-cam.y;z=data[i+6]-Z;
    let e=Wd*.5+sc*(x*px+y*py+z*pz),f=Ht*.5+sc*(x*qx+y*qy+z*qz),g=x*dx+y*dy+z*dz;
    x=data[i+8]-cam.x;y=data[i+9]-cam.y;z=data[i+10]-Z;
    let j=Wd*.5+sc*(x*px+y*py+z*pz),k=Ht*.5+sc*(x*qx+y*qy+z*qz),l=x*dx+y*dy+z*dz;
    if(b>f){let m=a;a=e;e=m;m=b;b=f;f=m;m=d;d=g;g=m}
    if(f>k){let m=j;j=e;e=m;m=k;k=f;f=m;m=l;l=g;g=m}
    if(b>f){let m=a;a=e;e=m;m=b;b=f;f=m;m=d;d=g;g=m}
    const bottom=Math.min(Ht,Math.ceil(k));let y0=Math.max(0,Math.ceil(b));
    if(y0>=bottom||Math.max(a,e,j)<0||Math.min(a,e,j)>=Wd)continue;
    const slope=(j-a)/(k-b),gz=(l-d)/(k-b),div=e-a-(f-b)*slope;
    if(Math.abs(div)<.006)continue;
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
    const px=rx*A+ry*B,py=ry*A-rx*B;
    let X=(S*.5+(px+z0*sun[0])*shadowScale)|0,Y=(S*.5+(py+z0*sun[1])*shadowScale)|0;
    let lit=1;
    if(X>0&&X<S-1&&Y>0&&Y<S-1){
     let at=X+Y*S;
     let limit=z0+2.75;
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
    }else if(wet){r*=1-.11*wet;g*=1-.11*wet;b*=1-.11*wet}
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
 if(!render3){surface.remove();surface=make();render3=softRenderer(surface);view3.software=true}
 else surface.addEventListener('webglcontextlost',e=>{e.preventDefault();surface.remove();render3=softRenderer(make());view3.software=true})
}
