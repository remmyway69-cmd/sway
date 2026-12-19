'use strict';
// Locally generated trees. The trunk, side branches and leaf clusters share
// a single hinge at the cut. Each crown flexes according to its height.
const woodland3=(()=>{
 const tau=2*Math.PI;
 // Separate shadow, half tone and new growth for each seasonal palette.
 const leaves=[
  [[0x375731,0x536d3d,0x778a55],[0x215238,0x416744,0x6f8758],[0x475523,0x6a7843,0x919b62],[0x654238,0x917268,0xb69e83]],
  [[0x244732,0x426730,0x799541],[0x234136,0x497745,0x8ca854],[0x435526,0x708332,0x9ea649],[0x2d4632,0x58804b,0x94a752]],
  [[0x73351c,0xc66728,0xe99c3a],[0x572423,0x9c3620,0xd66d2b],[0x725121,0xbf8c2e,0xedb841],[0x51452b,0x807333,0xaea044]],
  [[0x534c43,0x736b59,0xaba494],[0x42443d,0x616653,0xb6b7a0],[0x554138,0x856455,0xb6947c],[0x3f4440,0x726c5d,0xc3bdac]]
 ];
 const conifers=[
  [0x193d35,0x295943,0x498353],[0x193a34,0x275440,0x41744a],
  [0x183837,0x294b3d,0x536f42],[0x1b3438,0x29514d,0x6c8884]
 ];
 const rings=Array.from({length:11},(_,n)=>Array.from({length:n},(_,i)=>[Math.cos(tau*i/n),Math.sin(tau*i/n)]));
 function tree(o,z,detail,t,fall,dir){
  const pine=o.tree===14,seed=o.seed17===undefined?Math.imul(Math.round(o.x*31+o.y*131),2654435761)>>>0:o.seed17>>>0;
  const u=(seed&255)/255,v=((seed>>>8)&255)/255,w=((seed>>>16)&255)/255;
  const q=season(s),winter=q===3;
  // Species variation is deterministic, so a tree retains its identity
  // across camera LOD changes, seasons, reloads and multiplayer sessions.
  const tall=!pine&&(o.tree===16||w>.72),birch=tall&&u<.43;
  const fir=pine&&v>.57;
  const baseColors=pine?conifers[q]:leaves[q][u<.36?0:u<.69?1:u<.94?2:3];
  function tone(c,f,r,g,b){
   return (Math.min(255,Math.max(0,((c>>>16)&255)*f+r))|0)<<16 |
    (Math.min(255,Math.max(0,((c>>>8)&255)*f+g))|0)<<8 |
    (Math.min(255,Math.max(0,(c&255)*f+b))|0)
  }
  const colors=baseColors.map((c,i)=>tone(c,.93+.14*w,birch?7:(u-.5)*10,fir?1:(v-.5)*8,pine?5:(w-.5)*10));
  const hscale=tall?1.14:fir?1.11:.96+.095*w;
  const height=o.s*.67,spread=(pine?.214:tall?.223:.291)*(.81+.37*v)*(fir?.85:1),high=detail===2,ultra=detail===-2,far=detail<0;
  if(detail<0)detail=0;
  // Local X is aligned with the fall vector only when the tree is cut.
  M.base(o.x,o.y,z,fall?dir:0,height);
  const climate=typeof sky!=='undefined'&&typeof windAt==='function';
  const time=climate?sky.t:t,gust=climate?windAt(o.x,o.y):.67+.28*Math.sin(t*1.7+.02*o.x);
  const phase=w*tau,flutter=.007*Math.sin(time*3.1+phase),wind=.043*gust+flutter;
  const vx=climate?sky.dx:1,vy=climate?sky.dy:.23;
  const a=Math.max(0,Math.min(1,fall)),tilt=(pine?1.408:1.332)*a;
  const co=Math.cos(tilt),si=Math.sin(tilt);
  const bark=birch?0xa4a294:fir?0x635043:seed%3===0?0x6b4d35:seed%3===1?0x514136:0x675344;
  // Bend the rooted trunk smoothly, with a separate leaf-level flutter.
  function pt(x,y,h,leaf=false){
   const flex=h*h*(1-a),fl=leaf?(x*2+y+h)*flutter*(1-a):0;
   x+=flex*(wind*vx+(u-.5)*.082)+fl;
   y+=flex*(wind*vy+(w-.5)*.055)-fl*.65;
   h*=hscale;
   return [co*x+si*h,y,Math.max(-.016,h*co-x*si)]
  }
  const leafFace=(A,B,C,color)=>M.face(A,B,C,color,4);
  const barkRod=(A,B,r,c,end,n)=>M.rod(A,B,r,c,end,n,5);
  // A fluted skirt beneath each crown catches light along the treeline.
  function tier(x,y,h,r,top,bottom,shade,sides,spin,cap){
   const ring=rings[sides],c=Math.cos(spin),d=Math.sin(spin);
   const peak=pt(x+wind*h+(u-.5)*r*.17,y+(w-.5)*r*.16,h+top,true),under=pt(x,y,h-bottom,true);
   const snow=winter&&(pine||cap),highlight=snow?0xe1ecea:colors[shade],side=snow?0xb7d0d3:colors[Math.max(0,shade-1)];
   let prev,prevMid;
   for(let i=0;i<=sides;i++){
    const j=i%sides,cs=ring[j][0],sn=ring[j][1];
    const radial=r*(.69+.52*((j*43+seed)%31)/30);
    const lobe=(fir?.13:.29)*r*Math.sin(j*2.391+spin);
    const dx=radial*(cs*c-sn*d),dy=radial*(cs*d+sn*c);
    let p=pt(x+dx,y+dy,h+(j%2?.126:-.17)*r+lobe,true);
    let mid=pt(x+dx*.57,y+dy*.57,h+top*.45+(j%2?.12:-.05)*r,true);
    if(i){
     if(far)leafFace(prev,p,peak,(i+seed)%5?highlight:side);
     else {
      leafFace(prev,p,mid,(i+seed)%5?highlight:side);
      leafFace(prev,mid,prevMid,highlight);
      leafFace(prevMid,mid,peak,highlight)
     }
     leafFace(prev,under,p,colors[Math.max(0,shade-1)])
    }
    prev=p;prevMid=mid
   }
  }
  // Broadleaf crowns are rounded, overlapping shells rather than cones.
  // Five-point palettes and offset lobes suggest real foliage in silhouette.
  function shell(x,y,h,r,ry,rh,sides,spin,shade){
   const ring=rings[sides],c=Math.cos(spin),d=Math.sin(spin),rows=[];
   for(let level=0;level<3;level++){
    const f=[.54,1,.69][level],dz=[-.64,.04,.66][level];
    rows.push(ring.map(([cs,sn],i)=>{
     let variation=.74+.45*((i*37+seed+Math.floor(spin*50)+level*13)%53)/52;
     let a=cs*c-sn*d,b=cs*d+sn*c;
     return pt(x+a*r*f*variation,y+b*ry*f*variation,h+rh*(dz+.19*Math.sin(i*4.71+phase+level)),true)
    }))
   }
   const top=pt(x+wind*h,y,h+rh,true),under=pt(x,y,h-rh*.76,true);
   for(let i=0;i<sides;i++){
    const j=(i+1)%sides,q=(i*7+seed)%9;
    let lower=colors[0],middle=colors[q<2?0:shade],upper=colors[q<4?shade:2];
    leafFace(rows[0][j],rows[0][i],under,lower);
    leafFace(rows[0][i],rows[0][j],rows[1][j],lower);
    leafFace(rows[1][j],rows[1][i],rows[0][i],middle);
    leafFace(rows[1][i],rows[1][j],rows[2][j],middle);
    leafFace(rows[2][j],rows[2][i],rows[1][i],upper);
    leafFace(rows[2][i],rows[2][j],top,upper)
   }
  }
  // Leaf sprays are actual thin polygon leaves, not billboard sprites.
  function spray(x,y,h,angle,len,shade,needle=false){
   const ux=Math.cos(angle),uy=Math.sin(angle),vx=-uy,vy=ux;
   const rise=(needle?.18:.29)*len,wide=(needle?.095:.27)*len;
   for(let j=0;j<3;j++){
    const d=(j+1)*len/3,root=pt(x+ux*d*.59,y+uy*d*.59,h+rise*j*.25,true);
    const tip=pt(x+ux*d,y+uy*d,h+rise*(.65+j*.22),true);
    const side=pt(x+ux*d*.66+vx*wide*(1-j*.15),y+uy*d*.66+vy*wide*(1-j*.15),h+rise*.42,true);
    const side2=pt(x+ux*d*.67-vx*wide,y+uy*d*.67-vy*wide,h-rise*.13,true);
    leafFace(root,side,tip,colors[shade]);leafFace(root,tip,side2,colors[Math.max(0,shade-1)])
   }
  }
  let low=pt(0,0,-.019),lower=pt(.014*(u-.5),0,.218),fork=pt(0,0,pine?.57:.413);
  if(fall)barkRod([0,0,-.01],[0,0,.064],.047,bark,.036,5);
  if(!detail&&far)barkRod(low,fork,pine?.033:.044,bark,.023,4);
  else{
   barkRod(low,lower,pine?.037:.053,bark,pine?.030:.036,detail?7:5);
   barkRod(lower,fork,pine?.03:.036,bark,.023,detail?6:4)
  }
  if(high){
   // Detached branch scars and irregular, ring-like birch markings.
   // These are real geometry following the trunk bend rather than decals
   // that float as the camera rotates or a tree is cut.
   const rr=pine?.038:.05,n=birch?6:3;
   for(let i=0;i<n;i++){
    const h=.075+.073*i,a=phase+i*2.399+(seed%5)*.2,r=rr*(1-h*.95);
    const cx=Math.cos(a),cy=Math.sin(a);
    if(birch){
     const spread=.52+(i%3)*.30,band=.008+(i%2)*.006;
     let A=pt(Math.cos(a-spread)*r,Math.sin(a-spread)*r,h-band);
     let B=pt(cx*r*1.05,cy*r*1.05,h-band*.55);
     let C=pt(cx*r*1.05,cy*r*1.05,h+band);
     let D=pt(Math.cos(a-spread)*r,Math.sin(a-spread)*r,h+band*.35);
     M.face(A,B,C,0x45433b,5);M.face(A,C,D,0x59534b,5)
    }else{
     const root=pt(cx*r*.69,cy*r*.69,h),end=pt(cx*r*1.28,cy*r*1.28,h+.038);
     barkRod(root,end,.012,bark,.006,4);
     barkRod(end,pt(cx*r*1.30,cy*r*1.30,h+.039),.007,0x9c7858,.006,4)
    }
   }
  }
  if(winter&&!pine){
   // Leafless oak and beech show their branching structure in snowy months.
   const crown=pt(.018,0,.798);barkRod(fork,crown,.026,bark,.006,detail?5:3);
   for(let i=0;i<(detail===2?7:detail?5:3);i++){
    const a=phase+i*2.391,h=.51+.10*(i%4),r=spread*(.73+.28*((seed+i)%5)/4);
    let tip=pt(Math.cos(a)*r,Math.sin(a)*r,h+.16),elbow=pt(Math.cos(a)*r*.55,Math.sin(a)*r*.55,h);
    barkRod(pt(0,0,h-.24),elbow,.019,bark,.009,3);barkRod(elbow,tip,.011,bark,.003,3);
    if(detail)for(let j of [-1,1]){
     let crownTip=pt(Math.cos(a+j*.51)*r*1.09,Math.sin(a+j*.51)*r*1.09,h+.24+(i%3)*.026);
     barkRod(elbow,crownTip,.007,bark,.0017,3)
    }
    if(high&&i%2)barkRod(pt(Math.cos(a)*r*.31,Math.sin(a)*r*.31,h-.07),
      pt(Math.cos(a+.24)*r*.87,Math.sin(a+.24)*r*.87,h+.165),.005,0xc6c9be,.002,3)
   }
   return
  }
  if(!detail){
   if(pine){
    if(far){
     if(ultra){
      tier(0,0,.36,spread,.42,.09,1,5,phase,false);
      tier(0,0,.66,spread*.65,.34,.065,2,4,phase+.31,true)
     }else{
      // Long, drooping boughs with irregular gaps, not a stack of cones.
      for(let j=0;j<4;j++){
       const f=j/3,ang=phase+j*.92,k=spread*(1-f*.63);
       tier(Math.cos(ang)*spread*.105,Math.sin(ang)*spread*.105,.25+f*.54,k,.29-f*.09,.073,1+(j>1),j===0?8:6,ang,j===3);
       if(j<3)barkRod(pt(0,0,.29+f*.46),pt(Math.cos(ang)*k*.74,Math.sin(ang)*k*.74,.25+f*.54),.012,bark,.004,3)
      }
     }
    }else for(let i=0;i<4;i++){
     const f=i/3;
     tier(.011*Math.sin(phase+i),0,.27+.51*f,spread*(1-f*.49),.35-f*.13,.065,1+(i>1),7,phase+i*.60,i===3)
    }
   }else if(far){
    if(ultra){
     shell(0,0,.69,spread,spread*.92,.31,4,phase,1)
    }else{
     shell(0,0,.79,spread*.75,spread*.72,.26,6,phase,2);
     for(let i=0;i<4;i++){
      const a=phase+i*tau/4,rr=spread*(.52+.13*((seed+i)%3)),px=Math.cos(a)*rr,py=Math.sin(a)*rr,h=.55+.085*((seed+i*7)%3);
      barkRod(fork,pt(px*.91,py*.91,h),.017,bark,.005,3);
      shell(px,py,h,spread*.63,spread*.58,.19+.038*(i%3),5,a,i%2?1:2)
     }
    }
   }else{
    for(let i=0;i<3;i++){
     const d=phase+i*tau/3,x=Math.cos(d)*spread*.49,y=Math.sin(d)*spread*.49;
     shell(x,y,.61+(i%2)*.10,spread*.72,spread*.66,.229+.04*i,6,d,i%2?1:2)
    }
    shell(0,0,.83,spread*.68,spread*.61,.214,6,phase+.71,2)
   }
   return
  }
  if(high){
   for(let i=0;i<(pine?4:5);i++){
    let a=phase+i*tau/(pine?4:5);
    barkRod(pt(0,0,.121),pt(.102*Math.cos(a),.102*Math.sin(a),.003),.027,bark,.01,3)
   }
  }
  if(pine){
   // Stagger the cone layers, with the longest boughs near the ground.
   const layers=high?7:5;
   for(let i=0;i<layers;i++){
    const f=i/(layers-1),h=(fir?.245:.283)+.493*f,r=spread*(1-(fir?.63:.49)*f);
    const sp=phase+i*.61;
    tier(.013*Math.sin(sp),.008*Math.cos(sp),h,r,.367-.143*f,.067,1+(i>layers*.51),high?10:8,sp,i===layers-1);
    if(high&&!winter)for(let j=0;j<5;j++){
     const d=sp+j*tau/5+.15*(j%2),x=Math.cos(d)*r*.66,y=Math.sin(d)*r*.66;
     spray(x,y,h+.01,d,r*.45,1+(j%2),true)
    }
   }
   if(high)for(let j=0;j<4;j++){
    const a=phase+j*1.57,dx=Math.cos(a),dy=Math.sin(a);
    barkRod(fork,pt(spread*.84*dx,spread*.84*dy,.313),.011,bark,.003,3)
   }
  }else{
   barkRod(fork,pt(.02,0,.763),.024,bark,.014,4);
   const count=high?5:4;
   for(let i=0;i<count;i++){
    const a=phase+i*tau/count+.16*Math.sin(i*4.1+phase),da=spread*(.54+.22*((i+seed)%3)/2);
    const x=Math.cos(a)*da,y=Math.sin(a)*da,h=.54+.087*((seed+2*i)%3)+(tall?.044:0);
    const elbow=pt(x*.54,y*.54,h-.126),tip=pt(x,y,h);
    barkRod(fork,high?elbow:tip,.017,bark,high?.012:.006,3);
    if(high)barkRod(elbow,tip,.012,bark,.005,3);
    shell(x,y,h,spread*(tall?.55:.69),spread*.56,.19+.075*v,high?8:6,a,i%2?1:2);
    if(high){
     for(let j of [-1,1]){
      let ang=a+j*.76,tx=x+Math.cos(ang)*spread*.38,ty=y+Math.sin(ang)*spread*.38,th=h+.08-.035*j;
      barkRod(tip,pt(tx,ty,th),.005,bark,.002,3);
      shell(tx,ty,th,spread*.32,spread*.28,.095,5,ang,1+(i%2))
     }
     for(let j=0;j<3;j++){
      const d=a+(j-1)*.85,dx=x+Math.cos(d)*spread*.52,dy=y+Math.sin(d)*spread*.52;
      spray(dx,dy,h+.13+(j%2)*.06,d,spread*(.29+.08*((i*3+j+seed)%3)),1+(i%2));
     }
    }
   }
   shell(.01,0,.80,spread*.78,spread*.72,.216,high?9:7,phase+.87,2)
  }
 }
 return tree
})();
// Very distant trees keep their real mesh and season palette, but updating
// wind at a staggered four Hz is less costly than rebuilding each branch
// every display frame. Near foliage and all falling trees stay continuous.
const treeMeshes15=new Map();let treeMeshBytes15=0;
// Shared distant species models: real solid meshes, independent heights and
// rotation, seasonal colors. Near and falling trees retain their unique rig.
const speciesMeshes17=new Map();
function speciesTree17(o,z,detail,t){
 const hash=Math.imul(Math.round(o.x*31+o.y*131),2654435761)>>>0,variant=hash%12,q=season(s);
 const key=[q,o.tree,variant,detail].join('/');
 let mesh=speciesMeshes17.get(key);
 if(!mesh){
  const seed=(Math.imul(variant+31,0x9e3779b9)^Math.imul(o.tree,0x7feb352d))>>>0;
  mesh=M.template15(()=>woodland3({x:0,y:0,s:1/.67,tree:o.tree,seed17:seed},0,detail,0,0,0));
  if(speciesMeshes17.size>=216)speciesMeshes17.delete(speciesMeshes17.keys().next().value);
  speciesMeshes17.set(key,mesh)
 }
 M.instance15(mesh,o.x,o.y,z,((hash>>>12)%360)*Math.PI/180,o.s*.67)
}
function tree3D(o,z,detail,t,fall=0,dir=0){
 if(detail>1||fall||typeof view3==='undefined'||!view3.directLighting15)return woodland3(o,z,detail,t,fall,dir);
 if(detail<0&&view3.gpuInstances17)return speciesTree17(o,z,detail,t);
 const clock=typeof sky!=='undefined'?sky.t:t,rate=detail===-2?.65:detail<0?2:detail===0?8:12,phase=Math.floor(clock*rate+(Math.imul(o.x|0,12582917)&15)/16);
 let entry=treeMeshes15.get(o);
 if(!entry||entry.q!==season(s)||entry.clock!==phase||entry.z!==z||entry.detail!==detail){
  const mesh=M.template15(()=>woodland3(o,z,detail,t,0,dir));
  if(entry){treeMeshBytes15-=entry.mesh.byteLength;treeMeshes15.delete(o)}
  while(treeMeshes15.size&&(treeMeshBytes15+mesh.byteLength>24*1024*1024||treeMeshes15.size>=2500)){
   const victim=treeMeshes15.keys().next().value;treeMeshBytes15-=treeMeshes15.get(victim).mesh.byteLength;treeMeshes15.delete(victim)
  }
  entry={q:season(s),z,clock:phase,detail,mesh};treeMeshes15.set(o,entry);treeMeshBytes15+=mesh.byteLength
 }
 M.append15(entry.mesh)
}

// The deck meets the approach roads at Z=2. Four stone vaults below carry
// the roadway over the water, and leave a clear 36-pace lane for traffic.
function bridge3D(y,t){
 M.base(river(y),y,0);
 const stone=0xa59780,base=0x70685d,shadow=0x4b4641,cap=0xd5c7ab,deck=0xb9a586;
 const oak=0x593d26,iron=0x393738,brass=0xe6b24d;
 const winter=season(s)===3,finish=winter?0xe5eeec:cap;
 function slab(a,b,c,d,k){M.face(a,b,c,k);M.face(c,d,a,k)}
 M.box(0,0,2.24,144,40,1.5,winter?0xd2d5c8:deck);
 for(let i=-5;i<=5;i++){
  const a=i*12;
  M.box(a,0,2.952,11.75,36,.15,winter?0xdce4df:i%2?0xbcac96:0xb7a78d)
 }
 for(let side of [-1,1]){
  // Low abutments taper down to the riverbanks.
  const at=side*72,end=side*94;
  slab([at,-20,3],[at,20,3],[end,20,2],[end,-20,2],deck);
  for(let dy of [-20,20])slab([at,dy,3],[end,dy,2],[end,dy,-6],[at,dy,-6],stone);
  M.box(side*64,0,-3.44,16,40,9.89,base);
  M.box(0,20*side,1.79,147,2.25,1.45,cap);
  M.box(0,19.23*side,4.74,149,2.37,3.61,stone);
  M.box(0,19.23*side,6.812,150,2.9,.646,finish);
  for(let i=-2;i<=2;i++){
   const x=i*28;
   M.box(x,19*side,4.74,4.61,4.4,5.39,base);
   M.box(x,19*side,7.75,5.74,5.38,.964,finish)
  }
 }
 for(let i=-2;i<=2;i++){
  const x=i*28;
  M.box(x,0,-3.78,5.03,39.92,10.62,base);
  for(let j of [-1,1]){
   M.rod([x,j*19.8,-7],[x,j*19.8,.64],4.4,base,3.09,5);
   M.rod([x,j*19.8,.65],[x,j*19.8,1.18],3.32,cap,3.22,5)
  }
 }
 // Voussoirs are split into facets, preserving an open arch underneath.
 for(let i=-2;i<2;i++){
  const cx=i*28+14;
  let left,right;
  for(let j=0;j<=7;j++){
   const a=j*Math.PI/7,x=cx+Math.cos(a)*11.5,z=-5.75+Math.sin(a)*6.56;
   const p=[x,-20,z],q=[x,20,z];
   if(j){
    for(const [last,now] of [[left,p],[right,q]]){
     slab(last,[last[0],last[1],1.54],[x,now[1],1.54],now,j===4?cap:j%2?stone:0x918572)
    }
    slab(left,p,q,right,shadow)
   }
   left=p;right=q
  }
 }
 for(let j of [-1,1])for(let sign of [-1,1]){
  const a=j*76,b=sign*19;
  M.box(a,b,5.32,5.9,6.4,6.4,stone);
  M.box(a,b,8.76,6.9,7.3,1.12,finish);
  M.rod([a,b,9.1],[a,b,22],.586,oak,.483,5);
  M.gem(a,b,22.17,1.06,1.06,1.38,brass,5);
  const flutter=Math.sin(4*t+j+sign)*1.86;
  const u=[a,b,21],v=[a,b,15],w=[a+4.6,b+.76*flutter,20.51],q=[a+4.6,b+.76*flutter,14.94];
  slab(u,v,q,w,0x17616b);
  M.face(w,q,[a+10.39,b+flutter,17.27],0xe0b040);
  M.box(a,b,10.75,1.9,1.88,2.62,iron);
  M.box(a,b,11,2,1.98,1.39,0xffc760)
 }
}
