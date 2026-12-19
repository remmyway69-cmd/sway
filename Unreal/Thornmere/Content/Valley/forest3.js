'use strict';
// Identical canonical models across near and instanced LODs. Their scale and
// yaw are per-world-tree, not per-frame. The cutout path keeps this identity
// even during the transition from a distant crown to individually shaped twigs.
function forestHash18(o){return Math.imul(Math.round(o.x*31+o.y*131),2654435761)>>>0}
function forestSeed18(variant,tree){return (Math.imul(variant+31,0x9e3779b9)^Math.imul(tree,0x7feb352d))>>>0}
function forestYaw18(hash){return ((hash>>>12)%360)*Math.PI/180}
// A compact set of anatomical forms is shared at every camera distance.
// Height, orientation and wind differ per stand, but the tree does not
// change species or abruptly lose an entire canopy when zooming out.
function forestVariant23(hash){return hash%6}
function forestSeason23(o,hash=forestHash18(o)){
 if(Number.isInteger(o.q23))return o.q23;
 if(typeof view3!=='undefined'&&view3.directLighting15&&typeof sky!=='undefined'){
  // Deciduous trees shed leaves at staggered thresholds during the smooth
  // seasonal transition, rather than retaining chunky green winter cores.
  // All variants are bare at deep winter; conifers keep their needles.
  if(o.tree!==14&&sky.season20?.[3]>(.44+.40*forestVariant23(hash)/5))return 3;
  return 0
 }
 return season(s)
}
function sharedWind23(detail,clock,variant){
 const count=detail===-2?1:detail===-1?4:detail===0?6:8,
       step=((Math.floor(clock*4)%count)+count)%count;
 const strength=typeof sky!=='undefined'?Math.max(0,Math.min(2,Math.round(sky.wind*2-0.1))):1;
 const a=step*2*Math.PI/count+variant*1.73;
 // The farthest forms are stationary below resolvable wind detail. Medium
 // groups cycle smoothly through shared small-amplitude local flex poses.
 return {step,strength,gust:(.29+.39*strength)*(.82+.18*Math.sin(a)),clock:a/3.1}
}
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
  const pine=o.tree===14,hash=forestHash18(o);
  const cutout=typeof view3!=='undefined'&&view3.cutout18&&typeof M.uvFace==='function';
  const seed=o.seed17===undefined?(cutout?forestSeed18(forestVariant23(hash),o.tree):hash):o.seed17>>>0;
  const u=(seed&255)/255,v=((seed>>>8)&255)/255,w=((seed>>>16)&255)/255;
  const q=forestSeason23(o,hash),winter=q===3;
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
  const hscale=tall?1.14+v*.08:fir?1.11:.91+.14*w;
  const height=o.s*.67,spread=(pine?.225:tall?.230:.315)*(.86+.32*v)*(fir?.83:1),high=detail===2,ultra=detail===-2,far=detail<0;
  if(detail<0)detail=0;
  // Local X is aligned with the fall vector only when the tree is cut.
  const naturalYaw=cutout&&o.seed17===undefined?forestYaw18(hash):0;
  const baseYaw=fall?dir:naturalYaw,deltaYaw=fall?naturalYaw-dir:0;
  const yawC=Math.cos(deltaYaw),yawS=Math.sin(deltaYaw);
  M.base(o.x,o.y,z,baseYaw,height);
  const climate=typeof sky!=='undefined'&&typeof windAt==='function';
  const time=o.pose23?.clock??(climate?sky.t:t),gust=o.pose23?.gust??(climate?windAt(o.x,o.y):.67+.28*Math.sin(t*1.7+.02*o.x));
  const phase=w*tau,flutter=.007*Math.sin(time*3.1+phase),wind=.043*gust+flutter;
  const wx=o.pose23?1:climate?sky.dx:1,wy=o.pose23 ? .23 : climate ? sky.dy : .23;
  const vx=cutout?wx*Math.cos(baseYaw)+wy*Math.sin(baseYaw):wx,
        vy=cutout?wy*Math.cos(baseYaw)-wx*Math.sin(baseYaw):wy;
  const a=Math.max(0,Math.min(1,fall)),tilt=(pine?1.408:1.332)*a;
  const co=Math.cos(tilt),si=Math.sin(tilt);
  const bark=birch?0xa4a294:fir?0x635043:seed%3===0?0x6b4d35:seed%3===1?0x514136:0x675344;
  // Bend the rooted trunk smoothly, with a separate leaf-level flutter.
  function pt(x,y,h,leaf=false){
   if(cutout&&fall){const px=x*yawC-y*yawS;y=x*yawS+y*yawC;x=px}
   const flex=Math.max(0,h)**2*(1-a),fl=leaf?(x*2+y+h)*flutter*(1-a):0;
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
  // Cutout sprays on arbitrarily oriented, model-space cards. The image
  // provides the tiny leaf/needle silhouette; the geometry provides genuine
  // parallax, shadows and movement. UV and seasonal shade use the existing
  // four-float vertex stream, so species instancing costs no extra bandwidth.
  const uv00=[0,0],uv10=[1,0],uv11=[1,1],uv01=[0,1];
  function variation18(i){let h=Math.imul(seed^(i*0x2c1b3c6d),0x297a2d39);h^=h>>>15;h=Math.imul(h,0x1b56c4e9);return ((h^(h>>>16))>>>0)/4294967295}
  function card18(x,y,h,angle,tilt,width,tall,brightness,flip){
   // Roll each spray within its local plane: repeated horizontal rectangle
   // edges otherwise produce a ladder silhouette in the distant pine LOD.
   const dx=Math.cos(angle),dy=Math.sin(angle),sinT=Math.sin(tilt),cosT=Math.cos(tilt);
   const roll=.36*Math.sin(angle*3.17+h*47.3+(seed%997)),rc=Math.cos(roll),rs=Math.sin(roll);
   const ux=(dx*rc-dy*sinT*rs)*width*.5,uy=(dy*rc+dx*sinT*rs)*width*.5,uz=cosT*rs*width*.5;
   const vx=(-dx*rs-dy*sinT*rc)*tall*.5,vy=(-dy*rs+dx*sinT*rc)*tall*.5,vz=cosT*rc*tall*.5;
   const A=pt(x-ux-vx,y-uy-vy,h-uz-vz,true),B=pt(x+ux-vx,y+uy-vy,h+uz-vz,true),
         C=pt(x+ux+vx,y+uy+vy,h+uz+vz,true),D=pt(x-ux+vx,y-uy+vy,h-uz+vz,true);
   const packed=q*64+Math.max(0,Math.min(63,Math.round(brightness)));
   const material=pine?17:16;
   M.uvFace(A,B,C,flip?uv10:uv00,flip?uv00:uv10,flip?uv01:uv11,packed,material);
   M.uvFace(C,D,A,flip?uv01:uv11,flip?uv11:uv01,flip?uv10:uv00,packed,material)
  }
  // Low-volume foliage cores under the cutout fronds. These supply a
  // physically dense canopy when tiny leaf cards are below pixel size. The
  // core profiles stay inside the leaf silhouette, unlike the old oversized
  // faceted foliage shells. They also soften abrupt density jumps across LOD.
  function innerLobe18(x,y,h,rx,ry,rh,n,spin,rich=false){
   // Ellipsoidal branch masses with overlapping lobes, true depth and a
   // naturally uneven leaf edge. Higher LODs split the same volume into
   // more smoothly contoured sections, not different spherical blobs.
   const rows=[],profile=rich?[[-.73,.47],[-.33,.89],[.12,1],[.54,.70]]:[[-.38,.84],[.34,.90]];
   for(let k=0;k<profile.length;k++)rows.push(Array.from({length:n},(_,i)=>{
    const a=spin+tau*i/n+.18*(k%2),p=profile[k],id=i*31+Math.round(spin*80);
    const hollow=.78+.30*variation18(id)+.08*Math.sin(a*3+spin);
    const ripple=rich?(.91+.18*variation18(id+k*17)):1.;
    return pt(x+Math.cos(a)*rx*p[1]*hollow*ripple+.13*rx*p[0]*Math.sin(spin),
     y+Math.sin(a)*ry*p[1]*hollow*ripple+.13*ry*p[0]*Math.cos(spin),
     h+rh*p[0]+(.08+.06*rich)*rh*Math.sin(a*2+spin+k*.7),true)
   }));
   const top=pt(x+rx*.13*Math.sin(spin),y+ry*.16*Math.cos(spin),h+rh,true),bottom=pt(x,y,h-rh*.92,true);
   for(let i=0;i<n;i++){
    const j=(i+1)%n,bias=.91+.18*variation18(i*59+Math.round(spin*79));
    const toneAt=(f,bright)=>tone(colors[f],bias+(bright?.045:0),0,0,0);
    leafFace(rows[0][j],rows[0][i],bottom,toneAt(0,false));
    for(let k=1;k<rows.length;k++){
     const shade=k===1?((i+seed)%4===0?0:1):k===rows.length-1?1:1;
     leafFace(rows[k-1][i],rows[k-1][j],rows[k][j],toneAt(shade,false));
     leafFace(rows[k][j],rows[k][i],rows[k-1][i],toneAt(shade,k>1))
    }
    leafFace(rows[rows.length-1][i],rows[rows.length-1][j],top,toneAt((i+seed)%3!==0?2:1,true))
   }
  }
  function pineCore18(lod){
   const n=lod===0?5:lod===1?6:lod===2?7:8,levels=lod===0?4:lod===1?5:lod===2?6:8,rows=[];
   // A connected, irregular tapered crown with sloping, drooping lateral
   // boughs. No stacked separated rings, no near-parallel flat slabs.
   const radius=spread*(lod<2?.83:.65);
   for(let k=0;k<levels;k++){
    const f=k/(levels-1),h=.224+.698*f;
    const r=radius*Math.pow(Math.max(.075,1.-f),fir?.94:.77)*(1.0+.10*Math.sin(k*2.7+phase));
    rows.push(Array.from({length:n},(_,j)=>{
     const a=phase+j*tau/n+k*.36;
     const rr=r*(.76+.46*variation18(j*41+k*13+781));
     const dz=(variation18(j*37+k*17+631)-.5)*.095*(1-f)+.024*Math.sin(a*2+k);
     return pt(Math.cos(a)*rr+.017*Math.sin(k*2.1+phase),Math.sin(a)*rr+.009*Math.cos(k+phase),h+dz,true)
    }))
   }
   const bottom=pt(0,0,.197),top=pt(.008,0,1.014,true);
   for(let j=0;j<n;j++){
    const jj=(j+1)%n;
    leafFace(rows[0][jj],rows[0][j],bottom,colors[0]);
    for(let k=1;k<levels;k++){
     const shade=k>levels*.60?2:(j+k)%4===0?0:1;
     leafFace(rows[k-1][j],rows[k-1][jj],rows[k][jj],colors[shade]);
     leafFace(rows[k][jj],rows[k][j],rows[k-1][j],colors[shade])
    }
    leafFace(rows[levels-1][j],rows[levels-1][jj],top,colors[2])
   }
  }
  function crown18(){
   // A small set of branch positions and tree proportions gets reused across
   // levels of detail. Near levels split sprays; distant levels enlarge the
   // survivors instead of replacing the tree with a smooth cone or sphere.
   const lod=ultra?0:far?1:detail===0?2:detail===1?3:4;
   const barkShade=birch?0xb5b0a2:bark;
   if(pine){
    pineCore18(lod);
    if(lod>=3)barkRod(fork,pt(.014,-.008,.923),.023,barkShade,.002,lod===4?5:3);
    const whorls=lod===0?5:lod===1?6:lod===2?7:lod===3?8:9;
    for(let i=0;i<whorls;i++){
     const f=i/(whorls-1),h=(fir?.232:.255)+f*.64;
     const rad=spread*Math.pow(Math.max(.12,1.-f*.88),fir?1.10:.83)*(.82+.28*variation18(i+713));
     const n=lod===0?2:lod===1?3:lod===2?4:lod===3?5:6;
     for(let j=0;j<n;j++){
      const id=i*19+j+200,az=phase+i*1.38+j*tau/n+(variation18(id)-.5)*.42;
      const dx=Math.cos(az),dy=Math.sin(az),r=rad*(.83+.32*variation18(id+327));
      const layerH=h+(variation18(id+50)-.5)*.091*(1-f*.45),sag=(fir?-.035:-.019)*(1-f*.65),tipH=layerH+sag+.017*variation18(id+84);
      // Low pendant branches, short ascending new leader near the crown,
      // visibly tapering limbs rather than stacked opaque foliage tiers.
      if(lod===4||lod===3&&i<4&&j%2===0||lod===2&&i<2&&j%2===0){
       const root=pt(.008,0,layerH+.02),joint=pt(dx*r*.48,dy*r*.48,layerH-.002),tip=pt(dx*r*.94,dy*r*.94,tipH);
       barkRod(root,lod===4?joint:tip,.013*(1-f*.67),barkShade,.004*(1-f*.6),3);
       if(lod===4)barkRod(joint,tip,.0058*(1-f*.6),barkShade,.0017,3)
      }
      const width=r*(lod<2?1.43:1.40)+.025,span=r*(fir?.79:.94)+.049;
      const centerX=dx*r*.54,centerY=dy*r*.54,brightness=31+20*variation18(id+6)+(5*f);
      // The upper frond is tilted off horizontal to reveal needle shape from
      // strategy views. The second, nearly vertical frond supplies silhouette
      // from street cameras. Their orientation is never camera-dependent.
      card18(centerX,centerY,layerH+.007,az,lod===0?.68+(variation18(id+12)-.5)*.8:1.08+(variation18(id+12)-.5)*.58,width,span,brightness,true);
      if(lod>=2||lod===1&&(i+j)%2===0||lod===0&&i<whorls-1)card18(dx*r*.69,dy*r*.69,tipH+.024,az+.30*(variation18(id+93)-.5),.31+(variation18(id+16)-.5)*.8,width*.85,span*.93,brightness-5,true);
      if(lod>=3){
       // Heavy lower needle bunches have shaded solid cores behind their
       // cutout tips: the longest boughs become pendant, rounded volumes.
       if((i+j)%2===0&&i<4)innerLobe18(dx*r*.59,dy*r*.59,layerH+.005,r*.37,r*.36,r*.20,5,az,lod===4);
       const sign=j%2?1:-1,turn=az+sign*.81,tw=r*.42;
       const tx=dx*r*.57+Math.cos(turn)*tw*.74,ty=dy*r*.57+Math.sin(turn)*tw*.74;
       if(lod===4&&j%2===0&&i<5)barkRod(pt(dx*r*.52,dy*r*.52,layerH),pt(tx,ty,layerH+.009),.0034,barkShade,.0015,3);
       card18(tx,ty,layerH+.027,turn,1.14-sign*.35,r*.80+.02,span*.65,brightness+6,j%2);
       if(lod===4)card18(dx*r*.82,dy*r*.82,tipH+.05,az-sign*.4,.64-sign*.24,r*.63+.025,span*.62,brightness+8,!(j%2))
      }
     }
    }
    // Crossed needle sprays on the fresh leader at the actual top. The top
    // stays narrow and asymmetrical, even in the farthest forest silhouette.
    const n=lod<2?2:3;
    for(let i=0;i<n;i++)card18(.008,0,.91,phase+i*Math.PI/n,.15+i*.34,spread*.6,.222,49+i*2,i%2);
    return
   }
   const leaderH=tall?.92:.86;
   barkRod(fork,pt(.025,-.013,lod<2?leaderH*.80:leaderH),.024,barkShade,.003,lod===4?5:3);
   for(let i=0;i<8;i++){
    const id=100+i*11;
    if(lod===0&&(i===5||i===6||i===7)||lod===1&&(i===6||i===7))continue;
    const az=phase+i*2.399963+(variation18(id)-.5)*.28;
    const dx=Math.cos(az),dy=Math.sin(az),r=spread*(.56+.49*variation18(id+1))*(tall?.84:1.);
    const rootH=.29+i*.052+variation18(id+2)*.07;
    const h=Math.min(.88,rootH+.19+.13*variation18(id+3));
    const ex=dx*r*.50,ey=dy*r*.50,tx=dx*r,ty=dy*r;
    const elbow=pt(ex,ey,(rootH+h)*.48+.03),tip=pt(tx,ty,h);
    if(lod>=2||i<3)barkRod(pt(0,0,rootH),lod>=3?elbow:tip,.018*(1-i*.055),barkShade,.0065,lod===4?4:3);
    if(lod>=3)barkRod(elbow,tip,.009,barkShade,.003,3);
    const length=(tall?.230:.285)+variation18(id+4)*.080;
    // A clustered solid interior for each broadleaf limb, while the leaves
    // remain individual cutout silhouettes at the crown perimeter.
    {
     const radius=length*(lod<2?.52:lod===2?.48:.43),vertical=length*(.39+.13*variation18(id+8));
     innerLobe18(tx*.92,ty*.92,h+.02,radius,radius*(tall?.79:.94),vertical,lod<2?5:lod===2?5:6,az,lod>=4);
     // Some broad limbs bifurcate into two neighboring elliptical masses.
     // At close and medium range their branch splits break the uniform
     // shape while the overlapping far crown still fills from all angles.
     if(lod>=3&&(lod===4?i%2===0:i%3===0)){
      for(const sign of (lod===4?[-1,1]:[1])){
       const k=az+sign*.89,rx=tx+Math.cos(k)*length*.53,ry=ty+Math.sin(k)*length*.53,rh=h+(.025+sign*.013);
       if(lod===4)barkRod(elbow,pt(rx*.91,ry*.91,rh-.018),.0075,barkShade,.002,4);
       innerLobe18(rx*.93,ry*.93,rh,length*.29,length*.25,length*.30,5,k,lod===4)
      }
     }
    }
    const n=lod===0?3:lod===1?4:lod===2?5:lod===3?7:13;
    for(let j=0;j<n;j++){
     const jj=id*17+j,turn=az+j*2.39996+variation18(jj)*.54;
     const rr=j===0?0:spread*(.13+.23*variation18(jj+4));
     const xx=tx+Math.cos(turn)*rr,yy=ty+Math.sin(turn)*rr,hh=h+.015+(variation18(jj+7)-.32)*.12;
     const wide=length*(lod===0?1.22:lod===1?1.10:lod>=4?.68:.95)*( .87+.26*variation18(jj+8));
     const tilt=j===0?1.20:j===1?.36: (variation18(jj+12)-.5)*2.91;
     const brightness=32+22*variation18(jj+9)+8*(hh-.58);
     if(lod===4&&j>1&&j%4===0)barkRod(tip,pt(xx,yy,hh-.012),.0034,barkShade,.0009,3);
     card18(xx,yy,hh,turn,tilt,wide,wide*(.80+.22*variation18(jj+18)),brightness,j%2)
    }
   }
   // A high central dome of leafy terminal branches joins the separate
   // branch lobes. Vary the density rather than hiding holes with solid balls.
   innerLobe18(0,0,leaderH-.095,spread*.72,spread*.67,.165,lod<2?5:7,phase+.71,lod>=4);
   const n=lod===0?5:lod===1?7:lod===2?9:lod===3?12:24;
   for(let i=0;i<n;i++){
    const az=phase+i*2.399963,r=spread*(.08+.39*variation18(i+1000)),h=leaderH-.055+(variation18(i+987)-.52)*.14;
    const x=Math.cos(az)*r,y=Math.sin(az)*r,size=(.23+.07*variation18(i+321))*(lod<2?1.17:lod>=4?.66:1.);
    const tilt=i%3===0?1.35:i%3===1?-.43:1.04;
    card18(x,y,h,az+.31,tilt,size,size*.84,39+21*variation18(i+117),i%2)
   }
  }
  // A continuous bark trunk follows a tapered, uneven cross-section and
  // merges into the branch fork. Buttress ridges taper away above the soil.
  function stem23(forkH){
   const levels=[[-.019,pine?.053:.069],[.071,pine?.041:.053],[.218,pine?.030:.036],[forkH-.06,.027],[forkH,.023]],n=9,rows=[];
   for(let k=0;k<levels.length;k++){
    const [h,r]=levels[k];
    rows.push(Array.from({length:n},(_,i)=>{
     const az=phase+i*tau/n,baseFlare=k<2?.19:0,
     rr=r*(.89+.22*variation18(i+127)+baseFlare*(.5+.5*Math.sin(i*3.1+phase)));
     return pt(Math.cos(az)*rr+.014*(u-.5)*Math.sin(h*tau),Math.sin(az)*rr,h)
    }))
   }
   for(let k=1;k<rows.length;k++)for(let i=0;i<n;i++){
    const j=(i+1)%n,c=tone(bark,.84+.26*variation18(i+90),0,0,0);
    M.face(rows[k-1][i],rows[k-1][j],rows[k][j],c,5);
    M.face(rows[k][j],rows[k][i],rows[k-1][i],c,5)
   }
  }
  let low=pt(0,0,-.019),lower=pt(.014*(u-.5),0,.218),fork=pt(0,0,pine?.57:.413);
  if(fall)barkRod([0,0,-.01],[0,0,.064],.047,bark,.036,5);
  if(high&&cutout)stem23(pine?.57:.413);
  else if(!detail&&far)barkRod(low,fork,pine?.033:.044,bark,.023,4);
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
  if(cutout){
   if(high){
    // Buttress roots fan into the terrain and blend with tree shadow.
    for(let i=0;i<(pine?4:6);i++){
     const az=phase+i*tau/(pine?4:6),r=.080+.04*variation18(i+531);
     barkRod(pt(0,0,.10),pt(Math.cos(az)*r,Math.sin(az)*r,-.008),.028,bark,.004,5)
    }
   }
   crown18();return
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
const speciesMeshes17=new Map();let speciesBytes23=0;
function speciesTree17(o,z,detail,t){
 const hash=forestHash18(o),variant=forestVariant23(hash),q=forestSeason23(o,hash),clock=typeof sky!=='undefined'?sky.t:t;
 const pose23=sharedWind23(detail,clock,variant),key=[q,o.tree,variant,detail,Boolean(view3.cutout18),pose23.step,pose23.strength].join('/');
 let mesh=speciesMeshes17.get(key);
 if(!mesh){
  const seed=forestSeed18(variant,o.tree);
  mesh=M.template15(()=>woodland3({x:0,y:0,s:1/.67,tree:o.tree,seed17:seed,q23:q,pose23},0,detail,t,0,0));
  while(speciesMeshes17.size&&(speciesBytes23+mesh.byteLength>24*1024*1024||speciesMeshes17.size>=640)){
   const victim=speciesMeshes17.keys().next().value;speciesBytes23-=speciesMeshes17.get(victim).byteLength;speciesMeshes17.delete(victim)
  }
  speciesMeshes17.set(key,mesh);speciesBytes23+=mesh.byteLength
 }else{speciesMeshes17.delete(key);speciesMeshes17.set(key,mesh)}
 M.instance15(mesh,o.x,o.y,z,forestYaw18(hash),o.s*.67)
}
function tree3D(o,z,detail,t,fall=0,dir=0){
 if(fall||typeof view3==='undefined'||!view3.directLighting15)return woodland3(o,z,detail,t,fall,dir);
 // All distant and medium trees now share the model stream. The highest
 // detail, falling trees and the immediately inspected canopy use the
 // unquantized world-wind deformation and unique geometry cache.
 if(detail<=1&&view3.gpuInstances17)return speciesTree17(o,z,detail,t);
 const clock=typeof sky!=='undefined'?sky.t:t,rate=detail===-2?.65:detail<0?2:detail===0?5:detail===1?8:18,phase=Math.floor(clock*rate+(Math.imul(o.x|0,12582917)&15)/16);
 let entry=treeMeshes15.get(o),q=forestSeason23(o);
 if(!entry||entry.q!==q||entry.clock!==phase||entry.z!==z||entry.detail!==detail||entry.cutout!==Boolean(view3.cutout18)){
  const mesh=M.template15(()=>woodland3(o,z,detail,t,0,dir));
  if(entry){treeMeshBytes15-=entry.mesh.byteLength;treeMeshes15.delete(o)}
  while(treeMeshes15.size&&(treeMeshBytes15+mesh.byteLength>16*1024*1024||treeMeshes15.size>=480)){
   const victim=treeMeshes15.keys().next().value;treeMeshBytes15-=treeMeshes15.get(victim).mesh.byteLength;treeMeshes15.delete(victim)
  }
  entry={q,z,clock:phase,detail,mesh,cutout:Boolean(view3.cutout18)};treeMeshes15.set(o,entry);treeMeshBytes15+=mesh.byteLength
 }
 M.append15(entry.mesh)
}

// Low hedges, saplings and undergrowth use the same real foliage silhouette
// as tree crowns, scaled down rather than rendered as opaque gems.
const shrubMeshes23=new Map();
function shrubGeometry23(o,z,detail,t,canonical=false){
 const size=o.s,hash=o.hash23??forestHash18(o),yaw=canonical?0:forestYaw18(hash),q=forestSeason23(o,hash);
 M.base(o.x,o.y,z,yaw,size);
 const n=detail>1?20:detail?12:8,wind=o.wind23??(typeof sky!=='undefined'&&typeof windAt==='function'?.012*windAt(o.x,o.y):0);
 const rnd=i=>((Math.imul((hash^(i*0x7feb352d)),0x9e3779b9)>>>16)&4095)/4095;
 const shade=[0x324d2d,0x4b6538,0x687b42],bark=0x6a5847;
 const bend=(x,y,h,i)=>[x+wind*Math.sin(t*2+i*.51)*h,y+wind*.4*Math.cos(t*2+i*.77)*h,h];
 function solid(x,y,h,r,ry,rh,id){
  const n=detail>0?6:5,A=[],B=[],a=rnd(id)*6.28,top=bend(x-.12*r,y,h+rh,id),base=bend(x,y,Math.max(.015,h-rh*.8),id);
  for(let i=0;i<n;i++){
   const q=a+i/n*Math.PI*2,rr=.79+.35*rnd(id+i*37);
   A.push(bend(x+Math.cos(q)*r*.84*rr,y+Math.sin(q)*ry*.84*rr,h-rh*.28,id));
   B.push(bend(x+Math.cos(q+.16)*r*rr,y+Math.sin(q+.16)*ry*rr,h+rh*.21,id))
  }
  for(let i=0;i<n;i++){
   const j=(i+1)%n;
   M.face(A[j],A[i],base,shade[0],4);
   M.face(A[i],A[j],B[j],shade[0],4);M.face(B[j],B[i],A[i],shade[1],4);
   M.face(B[i],B[j],top,shade[(i+id)%3===0?1:2],4)
  }
 }
 if(q!==3){
  // A low central sunlit mound and several lobed lateral shoots conceal
  // the card framework, while irregular gaps still expose real branches.
  solid(0,0,.17,.18,.16,.14,19);
  const lobes=detail>1?5:detail?4:3;
  for(let i=0;i<lobes;i++){
   const a=i*2.39996+rnd(i+871)*.39,r=.10+.08*rnd(i+151);
   solid(Math.cos(a)*r,Math.sin(a)*r,.13+.08*rnd(i+51),.125,.115,.09+.02*rnd(i+33),i+23)
  }
 }
 for(let i=0;i<n;i++){
  const d=i*2.399963,r=i===0?0:.09+.20*rnd(i+19),h=.13+.19*rnd(i+37);
  const [x,y]=bend(Math.cos(d)*r,Math.sin(d)*r,h,i);
  if(q===3){
   if(detail||i<5){
    const tip=[x,y,h],elbow=[x*.54,y*.54,h*.45];
    M.rod([0,0,-.01],elbow,.014,bark,.007,4,5);M.rod(elbow,tip,.007,bark,.002,3,5);
    if(detail)for(const sign of [-1,1])M.rod(elbow,[x+Math.cos(d+sign*.78)*.05,y+Math.sin(d+sign*.78)*.05,h+.04],.004,bark,.0013,3,5)
   }
   continue
  }
  if(detail&&i%3===0)M.rod([0,0,-.01],[x,y,h],.01,0x695640,.0025,3,5);
  const w=(.24+.16*rnd(i+2))*(detail>1?.74:1),v=w*(.70+.25*rnd(i+7)),a=d+.23,tilt=i%3===0?1.2:i%3===1?.31:-1.16;
  const ax=Math.cos(a)*w*.5,ay=Math.sin(a)*w*.5;
  const bx=-Math.sin(a)*Math.sin(tilt)*v*.5,by=Math.cos(a)*Math.sin(tilt)*v*.5,bz=Math.cos(tilt)*v*.5;
  const A=[x-ax-bx,y-ay-by,Math.max(.01,h-bz)],B=[x+ax-bx,y+ay-by,Math.max(.01,h-bz)];
  const C=[x+ax+bx,y+ay+by,h+bz],D=[x-ax+bx,y-ay+by,h+bz],shade=q*64+Math.floor(30+29*rnd(i+12));
  M.uvFace(A,B,C,[0,0],[1,0],[1,1],shade,16);
  M.uvFace(C,D,A,[1,1],[0,1],[0,0],shade,16)
 }
 return true
}
function shrub18(o,z,detail,t){
 if(typeof view3==='undefined'||!view3.cutout18||typeof M.uvFace!=='function')return false;
 if(detail>0||!view3.gpuInstances17||typeof M.template15!=='function')return shrubGeometry23(o,z,detail,t);
 const hash=forestHash18(o),variant=forestVariant23(hash)%3,q=forestSeason23(o,hash),clock=typeof sky!=='undefined'?sky.t:t,
       pose=sharedWind23(-1,clock,variant),key=q+'/'+variant+'/'+pose.step+'/'+pose.strength;
 let mesh=shrubMeshes23.get(key);
 if(!mesh){
  const hash23=forestSeed18(variant,15);
  mesh=M.template15(()=>shrubGeometry23({x:0,y:0,s:1,hash23,q23:q,wind23:pose.gust*.012},0,0,pose.clock,true));
  if(shrubMeshes23.size>=72)shrubMeshes23.delete(shrubMeshes23.keys().next().value);
  shrubMeshes23.set(key,mesh)
 }
 M.instance15(mesh,o.x,o.y,z,forestYaw18(hash),o.s);
 return true
}

// The deck meets the approach roads at Z=2. Four stone vaults below carry
// the roadway over the water, and leave a clear 36-pace lane for traffic.
function bridge3D(y,t){
 M.base(river(y),y,0);
 const stone=0xa59780,base=0x70685d,shadow=0x4b4641,cap=0xd5c7ab,deck=0xb9a586;
 const oak=0x593d26,iron=0x393738,brass=0xe6b24d;
 const winter=(typeof view3!=='undefined'&&view3.directLighting15&&typeof sky!=='undefined'?0:season(s))===3,finish=winter?0xe5eeec:cap;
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
