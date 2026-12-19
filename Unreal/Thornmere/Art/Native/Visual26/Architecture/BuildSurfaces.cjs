// Rebuild the original tileable Thornmere architecture maps with Node 18+.
// Run node BuildSurfaces.cjs. No image inputs, network or external packages.
// Color RGB is sRGB, A is linear roughness. Normal maps use DirectX green.
'use strict';
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const N = 512, tau = 2 * Math.PI;
const {floor, min, max, abs, exp, hypot, sin, sqrt, imul} = Math;
const unit = x => min(1, max(0, x));
const mix = (a,b,t) => a + (b-a)*t;
const frac = x => x-floor(x);
const ease = x => x*x*(3-2*x);
const smooth = (a,b,t) => ease(unit((t-a)/(b-a)));
const mod = (a,n) => (a%n+n)%n;
function hash(x,y,s) {
  let i = imul(x,0x2c1b3c6d) ^ imul(y,0x297a2d39) ^ imul(s,0x9e3779b9);
  i = imul(i ^ (i>>>16),0x7feb352d);
  i = imul(i ^ (i>>>15),0x846ca68b);
  return ((i ^ (i>>>16))>>>0)/4294967296;
}
// Periodic, independently seeded fields always meet on shared tile edges.
function noise(u,v,w,h=w,s=1) {
  const x = u*w, y = v*h, i = floor(x), j = floor(y);
  const p = ease(x-i), q = ease(y-j);
  const x0=mod(i,w), x1=mod(i+1,w), y0=mod(j,h), y1=mod(j+1,h);
  return mix(mix(hash(x0,y0,s),hash(x1,y0,s),p),
             mix(hash(x0,y1,s),hash(x1,y1,s),p),q)*2-1;
}
function pigment(r,g,b,brightness,warmth,roughness,height) {
  return [r*brightness+warmth,g*brightness,b*brightness-warmth,roughness,height];
}
function lime(u,v) {
  const a=u+.029*noise(u,v,4,5,41), b=v+.032*noise(u,v,5,4,22);
  const cloud=.56*noise(a,b,4)+.31*noise(a,b,11)+.17*noise(a,b,23);
  const plaster=noise(a,b,48,46,71), sand=noise(u,v,190,161,73);
  const fine=noise(u,v,493,509,8);
  const stipple=smooth(.5,.9,noise(u,v,218,251,21));
  const erosion=smooth(.40,.86,-cloud+.13*plaster+.07*sand);
  const light=1+.09*cloud+.033*plaster+.03*sand+.025*fine-.095*stipple-.19*erosion;
  return pigment(199,187,161,light,4*cloud+2*plaster,.83+.08*erosion+.04*sand,
                  cloud*1.05+plaster*.24+sand*.103+fine*.047-.23*stipple-.39*erosion);
}
function oak(u,v) {
  const x=u+.025*noise(u,v,3,11,56);
  let y=v+.007*noise(u,v,4,8,1)+.0025*noise(u,v,11,32,29);
  const i=floor(u*3), j=floor(v*5);
  const dx=(frac(u*3)-.5-.13*noise(i/3,j/5,3,5,91))*3.5;
  const dy=(frac(v*5)-.5-.18*noise(i/3,j/5,3,5,93))*5.1;
  const knot=hash(i,j,95)<.52?exp(-3.2*(dx*dx+dy*dy)):0;
  y+=dy*knot*.041;
  const growth=noise(x,y,3,37,31), fibers=noise(x,y,11,161,77);
  const streak=noise(x,y,18,288,83), scars=smooth(.50,.76,-streak+.1*fibers);
  const pore=smooth(.47,.9,noise(u,v,111,424,81));
  const splits=smooth(.67,.89,noise(u,y,5,340,82));
  const ash=noise(x,y,6,18,55), fine=noise(u,v,472,498,4);
  const knotline=knot*(1-.33*sin(38*hypot(dx,dy)));
  return pigment(125,90,59,1+.142*growth+.10*fibers+.102*streak+.07*fine+.104*ash
                 -.22*scars-.27*splits-.083*pore-.53*knotline,-5*ash+growth*3,
                 .73+.07*ash+.09*pore+.09*scars,.38*growth+.12*fibers+.09*streak+.037*fine
                 -.175*scars-.28*splits-.11*pore-.50*knotline);
}
function rubble(u,v) {
  const dust=noise(u,v,112,97,29), fine=noise(u,v,490,487,12);
  const flake=noise(u,v,62,56,85), patina=noise(u,v,8,8,43);
  // Stagger irregular lengths, ease the corners and erode the exposed edges.
  const yy=9*(v+.008*noise(u,v,8,6,51)+.003*noise(u,v,33,28,11)+.0015*dust);
  const row=mod(floor(yy),9), count=4+floor(hash(row,19,20)*3);
  const xx=count*(u+.005*noise(u,v,7,9,44)+.0025*flake+.0012*dust)+hash(row,15,36);
  const col=mod(floor(xx),count), k=hash(col,row,99), y=frac(yy), x=frac(xx);
  const a=min(x,1-x)*9/count, b=min(y,1-y), dist=min(a,b,(a+b-.048-.046*k)*.71);
  const fill=smooth(.022,.09,dist), bevel=smooth(.018,.15,dist);
  const grit=.073*dust+.096*fine+.095*flake;
  const lichen=smooth(.37,.79,patina+.26*dust+.16*flake);
  const rock=.79+.39*k+grit+.06*patina-.12*lichen;
  return pigment(144,137,122,mix(.60+grit,rock,fill),fill*(hash(col,row,47)*16-8)-4*lichen,
                  .91-.085*fill+.042*flake,1.8*bevel+.39*flake+.12*dust+.09*fine+.31*fill*k);
}
function shingles(u,v) {
  const fine=noise(u,v,459,496,26), moss=noise(u,v,6,9,28);
  const yy=8*(v+.003*noise(u,v,11,7,61)+.001*noise(u,v,42,21,74));
  const row=mod(floor(yy),8), y=frac(yy);
  const xx=12*u+(row%2)*.5+.17*noise(u,v,4,6,11)+.022*noise(u,v,12,10,74);
  const col=mod(floor(xx),12), x=frac(xx), k=hash(col,row,141);
  const w=min(x,1-x);
  const atLip=min(y,1-y);
  const edge=min(w,atLip,(w+atLip-.043*k)*.67);
  const face=smooth(.009,.042,edge);
  const grain=noise(u+.002*noise(u,v,17,15),v,233,21,13);
  const cut=smooth(.69,.87,noise(u,v,419,8,118));
  const decay=smooth(.26,.83,moss+.29*grain+.19*fine);
  const light=.57+.27*k+.26*smooth(0,.17,atLip)+.108*grain+.06*fine-.21*cut-.08*decay;
  return pigment(113,90,71,mix(.355,light,face),7*(hash(col,row,8)-.5)-5*decay,
                 .78+.06*grain+.035*decay+.07*(1-face),
                 1.32*smooth(.01,.065,edge)+.15*grain+.07*fine-.13*cut+.29*k*face);
}
function straw(u,v) {
  const clumps=noise(u,v,24,6,1);
  const a=u+.003*clumps+.001*noise(u,v,40,12,16);
  const straw=noise(a,v,371,14,34), reeds=noise(a,v,190,10,13);
  const fray=noise(u,v,508,181,27), t=noise(u,v,54,5,18);
  const v0=frac(v*5+.1*clumps+.05*t+.024*reeds+.03*fray);
  const seam=1-smooth(.01,.1,min(v0,1-v0));
  return pigment(172,139,85,1+.173*straw+.126*reeds+.108*clumps+.10*fray+.062*t-.20*seam,
                 4*clumps,.87+.055*clumps,.165*straw+.128*reeds+.52*clumps+.044*fray-.45*seam);
}
function uint(n) {
  const b=Buffer.alloc(4);
  b.writeUInt32BE(n>>>0);
  return b;
}
function chunk(name,data) {
  const bytes=Buffer.concat([Buffer.from(name),data]);
  let c=0xffffffff;
  for (const v of bytes) {
    c^=v;
    for(let i=0;i<8;i++) c=(c>>>1)^((c&1)?0xedb88320:0);
  }
  return Buffer.concat([uint(data.length),bytes,uint(~c)]);
}
function png(file,channels,bytes) {
  const width=N*channels, scan=Buffer.alloc((width+1)*N);
  for(let y=0;y<N;y++) {
    const dst=y*(width+1);
    scan[dst]=1;
    for(let i=0;i<width;i++) {
      const k=y*width+i;
      scan[dst+i+1]=bytes[k]-(i<channels?0:bytes[k-channels]);
    }
  }
  const ihdr=Buffer.concat([uint(N),uint(N),Buffer.from([8,channels===4?6:2,0,0,0])]);
  const data=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ihdr),
                            chunk('IDAT',zlib.deflateSync(scan,{level:9})),chunk('IEND',Buffer.alloc(0))]);
  fs.writeFileSync(path.join(__dirname,file+'.png'),data);
}
const clampByte = x => Math.round(min(255,max(x,0)));
for(const [type,fn] of Object.entries({Lime:lime, Oak:oak, Stone:rubble, Shingle:shingles, Straw:straw})) {
  const color=Buffer.alloc(N*N*4), normal=Buffer.alloc(N*N*3), relief=new Float32Array(N*N);
  for(let y=0;y<N;y++) for(let x=0;x<N;x++) {
    const k=y*N+x;
    const [r,g,b,rough,h]=fn((x+.5)/N,(y+.5)/N);
    color[4*k]=clampByte(r);
    color[4*k+1]=clampByte(g);
    color[4*k+2]=clampByte(b);
    color[4*k+3]=clampByte(255*rough);
    relief[k]=h;
  }
  const H=(x,y)=>relief[mod(y,N)*N+mod(x,N)];
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){
    const i=3*(y*N+x), dx=.5*(H(x-1,y)-H(x+1,y)), dy=.5*(H(x,y-1)-H(x,y+1));
    const length=sqrt(dx*dx+dy*dy+1);
    normal[i]=clampByte(127.5*(1+dx/length));
    normal[i+1]=clampByte(127.5*(1+dy/length));
    normal[i+2]=clampByte(127.5*(1+1/length));
  }
  png('T26_'+type+'_AR',4,color);
  png('T26_'+type+'_N',3,normal);
  console.log('Built',type);
}
