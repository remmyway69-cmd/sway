'use strict';
// Locally generated trees. The trunk, side branches and leaf clusters share
// a single hinge at the cut. Each crown flexes according to its height.
const woodland3=(()=>{
 const tau=2*Math.PI;
 // Separate shadow, half tone and new growth for each seasonal palette.
 const leaves=[
  [[0x375731,0x689340,0x98b84f],[0x215238,0x4e813e,0x89ab4b],[0x475523,0x8b9f39,0xbac75c],[0x654238,0xb77669,0xe1ae90]],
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
  const pine=o.tree===14,seed=Math.imul(Math.round(o.x*31+o.y*131),2654435761)>>>0;
  const u=(seed&255)/255,v=((seed>>>8)&255)/255,w=((seed>>>16)&255)/255;
  const q=season(s),winter=q===3;
  const colors=pine?conifers[q]:leaves[q][u<.36?0:u<.69?1:u<.94?2:3];
  const height=o.s*.67,spread=(pine?.19:.261)*(.84+.32*v),high=detail===2;
  // Local X is aligned with the fall vector only when the tree is cut.
  M.base(o.x,o.y,z,fall?dir:0,height);
  const phase=w*tau,wind=(.007+.005*v)*Math.sin(t*1.51+.013*o.x+phase)+.008*Math.sin(t*.78+.014*o.y);
  const a=Math.max(0,Math.min(1,fall)),tilt=(pine?1.408:1.332)*a;
  const co=Math.cos(tilt),si=Math.sin(tilt);
  const bark=seed%3===0?0x674330:seed%3===1?0x503428:0x654838;
  function pt(x,y,h){
   x+=h*h*(wind+(u-.5)*.082)*(1-a);
   return [co*x+si*h,y+(w-.5)*h*.055,Math.max(-.016,h*co-x*si)]
  }
  // A fluted skirt beneath each crown catches light along the treeline.
  function tier(x,y,h,r,top,bottom,shade,sides,spin,cap){
   const ring=rings[sides],c=Math.cos(spin),d=Math.sin(spin);
   const peak=pt(x+wind*h,y,h+top),under=pt(x,y,h-bottom);
   const snow=winter&&(pine||cap),highlight=snow?0xe1ecea:colors[shade],side=snow?0xb7d0d3:colors[Math.max(0,shade-1)];
   let prev;
   for(let i=0;i<=sides;i++){
    const j=i%sides,cs=ring[j][0],sn=ring[j][1];
    const radial=r*(.875+.19*((j*43+seed)%31)/30);
    const dx=radial*(cs*c-sn*d),dy=radial*(cs*d+sn*c);
    let p=pt(x+dx,y+dy,h+(j%2?.079:-.13)*r);
    if(i){
     M.face(prev,p,peak,(i+seed)%5?highlight:side);
     M.face(prev,under,p,colors[Math.max(0,shade-1)])
    }
    prev=p
   }
  }
  // Broadleaf crowns are rounded, overlapping shells rather than cones.
  // Five-point palettes and offset lobes suggest real foliage in silhouette.
  function shell(x,y,h,r,ry,rh,sides,spin,shade){
   const ring=rings[sides],c=Math.cos(spin),d=Math.sin(spin),rows=[];
   for(let level=0;level<3;level++){
    const f=[.54,1,.69][level],dz=[-.64,.04,.66][level];
    rows.push(ring.map(([cs,sn],i)=>{
     let variation=.84+.21*((i*37+seed+Math.floor(spin*50))%53)/52;
     let a=cs*c-sn*d,b=cs*d+sn*c;
     return pt(x+a*r*f*variation,y+b*ry*f*variation,h+rh*(dz+.14*Math.sin(i*4.71+phase)))
    }))
   }
   const top=pt(x+wind*h,y,h+rh),under=pt(x,y,h-rh*.76);
   for(let i=0;i<sides;i++){
    const j=(i+1)%sides,q=(i*7+seed)%9;
    let lower=colors[0],middle=colors[q<2?0:shade],upper=colors[q<4?shade:2];
    M.face(rows[0][j],rows[0][i],under,lower);
    M.face(rows[0][i],rows[0][j],rows[1][j],lower);
    M.face(rows[1][j],rows[1][i],rows[0][i],middle);
    M.face(rows[1][i],rows[1][j],rows[2][j],middle);
    M.face(rows[2][j],rows[2][i],rows[1][i],upper);
    M.face(rows[2][i],rows[2][j],top,upper)
   }
  }
  let low=pt(0,0,-.019),fork=pt(0,0,pine?.57:.413);
  if(fall)M.rod([0,0,-.01],[0,0,.064],.047,bark,.036,5);
  M.rod(low,fork,pine?.033:.044,bark,.023,detail?5:3);
  if(winter&&!pine){
   // Leafless oak and beech show their branching structure in snowy months.
   const crown=pt(.018,0,.798);M.rod(fork,crown,.026,bark,.006,detail?5:3);
   for(let i=0;i<(detail===2?7:detail?5:3);i++){
    const a=phase+i*2.391,h=.51+.10*(i%4),r=spread*(.73+.28*((seed+i)%5)/4);
    let tip=pt(Math.cos(a)*r,Math.sin(a)*r,h+.16),elbow=pt(Math.cos(a)*r*.55,Math.sin(a)*r*.55,h);
    M.rod(pt(0,0,h-.24),elbow,.019,bark,.009,3);M.rod(elbow,tip,.011,bark,.003,3);
    if(detail)for(let j of [-1,1]){
     let crownTip=pt(Math.cos(a+j*.51)*r*1.09,Math.sin(a+j*.51)*r*1.09,h+.24+(i%3)*.026);
     M.rod(elbow,crownTip,.007,bark,.0017,3)
    }
    if(high&&i%2)M.rod(pt(Math.cos(a)*r*.31,Math.sin(a)*r*.31,h-.07),
      pt(Math.cos(a+.24)*r*.87,Math.sin(a+.24)*r*.87,h+.165),.005,0xc6c9be,.002,3)
   }
   return
  }
  if(!detail){
   if(pine){
    tier(0,0,.31,spread,.491,.071,1,6,phase,false);
    tier(0,0,.577,spread*.77,.423,.076,2,5,phase+.3,true)
   }else{
    shell(0,0,.68,spread,spread*.91,.305,5,phase,1);
    tier(spread*.62,0,.603,spread*.57,.21,.10,1,4,phase,false)
   }
   return
  }
  if(high){
   for(let i=0;i<(pine?3:2);i++){
    let a=phase+i*tau/(pine?3:2);
    M.rod(pt(0,0,.121),pt(.102*Math.cos(a),.102*Math.sin(a),.003),.027,bark,.01,3)
   }
  }
  if(pine){
   // Stagger the cone layers, with the longest boughs near the ground.
   const layers=high?6:4;
   for(let i=0;i<layers;i++){
    const f=i/(layers-1),h=.283+.493*f,r=spread*(1-.49*f);
    tier(0,0,h,r,.367-.143*f,.067,1+(i>layers*.51),high?10:8,phase+i*.61,i===layers-1)
   }
   if(high)for(let j=0;j<4;j++){
    const a=phase+j*1.57,dx=Math.cos(a),dy=Math.sin(a);
    M.rod(fork,pt(spread*.84*dx,spread*.84*dy,.313),.011,bark,.003,3)
   }
  }else{
   M.rod(fork,pt(.02,0,.763),.024,bark,.014,4);
   const count=high?4:3;
   for(let i=0;i<count;i++){
    const a=phase+i*tau/count,da=spread*(.62+.155*((i+seed)%3)/2);
    const x=Math.cos(a)*da,y=Math.sin(a)*da,h=.563+.083*((seed+2*i)%3);
    const elbow=pt(x*.54,y*.54,h-.126),tip=pt(x,y,h);
    M.rod(fork,high?elbow:tip,.017,bark,high?.012:.006,3);
    if(high)M.rod(elbow,tip,.012,bark,.005,3);
    shell(x,y,h,spread*.70,spread*.59,.22+.045*v,high?6:5,a,i%2?1:2)
   }
   shell(.01,0,.80,spread*.78,spread*.72,.216,high?7:5,phase+.87,2)
  }
 }
 return tree
})();
function tree3D(o,z,detail,t,fall=0,dir=0){woodland3(o,z,detail,t,fall,dir)}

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
