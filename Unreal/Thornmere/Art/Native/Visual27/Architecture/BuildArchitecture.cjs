// Rebuild the original tileable Thornmere architecture maps with Node 18+.
// Run node BuildArchitecture.cjs. No image inputs, network or external packages.
// Color RGB is sRGB, A is linear roughness. Normal maps use DirectX green.
'use strict';
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const tau = 2 * Math.PI;
const {floor, min, max, abs, exp, hypot, sin, sqrt, imul, cos} = Math;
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
function png(file,channels,bytes,W,H) {
  const width=W*channels, scan=Buffer.alloc((width+1)*H);
  for(let y=0;y<H;y++) {
    const dst=y*(width+1);
    scan[dst]=1;
    for(let i=0;i<width;i++) {
      const k=y*width+i;
      scan[dst+i+1]=bytes[k]-(i<channels?0:bytes[k-channels]);
    }
  }
  const ihdr=Buffer.concat([uint(W),uint(H),Buffer.from([8,channels===4?6:2,0,0,0])]);
  const data=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ihdr),
                            chunk('IDAT',zlib.deflateSync(scan,{level:9})),chunk('IEND',Buffer.alloc(0))]);
  fs.writeFileSync(path.join(__dirname,file+'.png'),data);
}
const clampByte = x => Math.round(min(255,max(x,0)));
// The same static meshes are used at both camera heights. Fine relief is baked
// directly into two regular texture samples, with no geometry or extra draws.
function timber(u,v,wall) {
  // 17 hand-hewn courses in a 3.4 m panel. Stagger joins by row, leave the
  // structural timbers continuous and reserve fastening patterns for siding.
  const y = wall ? 17*v+.043*noise(u,v,6,8,1)+.010*noise(u,v,32,11,7)
                     +.004*noise(u,v,138,19,123)+.063*sin(tau*4*v) : 0;
  const row=mod(floor(y),17), t=frac(y);
  const shift=wall?hash(row,5,17):0;
  const run=wall && hash(row,9,103)>.65?2:1;
  const x=run*(u+shift+.00089*noise(u,v,21,86,123));
  const board=mod(floor(x),run), s=frac(x);
  const shade=wall?hash(board,row,140)-.5:0;
  const ochre=wall?hash(board,row,18)-.5:0;
  const sun=noise(u,v,6,7,7), salt=noise(u,v,79,87,11);
  const grit=noise(u,v,832,wall?983:467,221);
  // Vary the phase of each plank. Growth lines bow around occasional knot eyes.
  const a=u+shift*.9;
  const b=v+(wall?hash(row,31,61):0);
  const cells=wall?17:6;
  const kx=wall?u*3+shift*3:u*2;
  const ky=wall?y:v*6;
  const ci=mod(floor(kx),wall?3:2),cj=mod(floor(ky),cells);
  const hasKnot=hash(ci,cj,67)<(wall?.42:.48);
  const knotX=(frac(kx)-.26-.48*hash(ci,cj,192))*(wall?11:9);
  const knotY=(frac(ky)-.37-.26*hash(ci,cj,122))*2.81;
  const r=hasKnot?hypot(knotX,knotY):20;
  const stretch=hasKnot?exp(-r*r*3.4):0;
  const warp=b+.005*noise(a,b,5,13,11)+.0027*noise(a,b,13,25,123)+.0009*noise(a,b,43,128,15)
             +knotY*stretch*(wall?.032:.069);
  const bands = wall?137:65;
  const latewood = pow4(.5+.5*cos(tau*(warp*bands+.16*noise(a,b,8,57,765))));
  const grain = noise(a,warp,15,wall?336:183,108);
  const fibers=noise(a,warp,43,wall?711:423,124);
  const weather=noise(a,b,18,wall?60:28,65);
  const hairline=smooth(.53,.86,-noise(a,warp,7,wall?478:269,688)+.14*grit);
  const pits=smooth(.46,.72,-noise(a,b,192,wall?670:393,74)-.24*salt);
  const knot = hasKnot ? exp(-r*r*21)*(.75+.38*cos(79*r+1.6*grit)) : 0;
  const ring = hasKnot ? exp(-r*r*6.3)*sin(57*r+2.3*salt) : 0;
  let grainColor=1.025+shade*.255+.058*grain+.048*fibers+.039*weather+.046*grit+
          .036*salt-.076*latewood-.171*hairline-.127*pits-.32*knot+.078*ring;
  const worn = smooth(-.32,.81,sun+.38*weather+.31*salt);
  let warm=ochre*9-6.5*worn+3*grain;
  let depth=.107*grain+.078*fibers+.056*grit-.052*latewood-.138*pits-.27*hairline-.34*knot+.072*ring;
  let rough=.78+.044*fibers+.036*weather+.052*hairline+.055*worn;
  if(wall) {
    const gap=min(t,1-t);
    const end=min(s,1-s)*4.6/run;
    const chip=smooth(.32,.79,weather+.23*salt+.3*grit);
    const dist=min(gap*0.20,end)-.0037*chip;
    const seam = 1-smooth(.0022,.0069,dist);
    const bevel = smooth(.001,.0105,dist);
    const lip = .117*exp(-pow2((t-.064)/.027));
    const stain = exp(-gap*15)+.67*exp(-end*27);
    const check = smooth(.54,.87,-noise(a,warp,7,476,52)+.15*grit)*exp(-end*4.8);
    grainColor=grainColor*(1-.17*stain-.62*seam+lip-.46*check);
    depth += 1.61*bevel+.18*t-.59*check-.08*chip;
    // Pairs of iron nail heads, tiny torn-out recesses, oxidation and washed
    // rust. Nails sit 4-6 cm from the end cut, never randomly in mid-grain.
    const joinX=end-(.041+.017*hash(row,board,55));
    const joinY=(gap-.249-.049*hash(row,board,99))*.20;
    const radius=hypot(joinX,joinY)+.00042*grit;
    const nail=1-smooth(.0063,.0098,radius);
    const scale=smooth(.003,.0075,radius);
    const rim=exp(-pow2((radius-.0103)/.0031));
    const mark=exp(-pow2(joinX/.015)-pow2(joinY/.028));
    grainColor=mix(grainColor*(1-.13*mark-.32*rim),.35+.17*scale+.067*grit,nail);
    warm += 9.3*mark-14*nail;
    depth += .74*nail-.41*rim-.1*mark;
    rough=mix(rough,.48+.11*grit,nail);
  }
  const rgb=wall?[151,116,82]:[118,82,56];
  return pigment(...rgb,grainColor,warm,rough,depth);
}
function pow2(a) { return a*a; }
function pow4(a) { return a*a*a*a; }

function cedar(u,v) {
  const dust=noise(u,v,740,836,33), m=noise(u,v,3,5,70);
  const fleck=noise(u,v,192,218,11);
  const y=12*v+.036*noise(u,v,17,13,16)+.014*noise(u,v,78,35,29);
  const row=mod(floor(y),12),count=17+floor(4*hash(row,5,28));
  const x=u*count+hash(row,81,98)+.19*noise(u,v,6,4,15)+.021*noise(u,v,49,37,4);
  const col=mod(floor(x),count),cell=hash(row,col,71);
  const a=frac(x), b=frac(y);
  const edge=min(a,1-a);
  const split=smooth(.62,.83,noise(u+.003*noise(u,v,12,13,13),v,621,13,62));
  const d=min(edge*.68,b,1-b,(edge+min(b,1-b)-.088*cell)*.66)-.009*fleck-.019*split;
  const coat=smooth(.01,.039,d);
  const growth=noise(u+.0018*noise(u,v,23,29,11),v,421,46,27);
  const char=smooth(.23,.78,m+.36*fleck+.15*dust+.16*cell);
  const tone=.85+.32*cell+.058*growth+.055*dust+.034*fleck-.21*split-.07*char;
  const val=mix(.29,tone,coat)*(.71+.27*smooth(.01,.26,b)+.072*smooth(.83,.94,b));
  const warm=(hash(row,col,61)-.5)*13-6*char;
  return pigment(116,88,67,val,warm,.78+.06*char+.05*dust,1.15*smooth(.003,.06,d)+b*.52+.13*growth+.08*dust-.16*split+.24*cell*coat);
}

function thatch(u,v) {
  const clump=noise(u,v,18,5,92);
  const reed=u+.0041*clump+.0021*noise(u,v,38,9,113);
  const fiber=noise(reed,v,536,14,17);
  const reedLight=noise(reed,v,244,13,82);
  const tip=noise(u,v,744,336,36);
  const haze=noise(u,v,4,3,69);
  const w=frac(v*5+.085*clump+.055*reedLight+.035*fiber+.026*tip+.022*haze);
  const shadow=1-smooth(.0,.21,w),lip=smooth(.88,.995,w);
  const cluster=noise(reed,v,69,10,297);
  const moss=smooth(.31,.89,-haze+.21*tip-.17*cluster);
  return pigment(162,125,74,1+.124*fiber+.074*reedLight+.069*cluster+.046*clump+.051*tip+.055*haze
      -.31*shadow+.082*lip-.06*moss,-4*moss+3.5*cluster,.86+.041*cluster+.046*tip,
      .19*fiber+.11*reedLight+.23*cluster+.17*clump+.032*tip-.55*shadow+.21*lip);
}
const patterns = {
  Siding:[1024,1024,(u,v)=>timber(u,v,true)],
  Timber:[1024,512,(u,v)=>timber(u,v,false)],
  Cedar:[1024,1024,cedar],
  Reed:[1024,512,thatch],
};
function build() {
  for (const [name,[W,H,surface]] of Object.entries(patterns)) {
    const color=Buffer.alloc(W*H*4), normal=Buffer.alloc(W*H*3), relief=new Float32Array(W*H);
    for(let y=0;y<H;y++) for(let x=0;x<W;x++) {
      const k=y*W+x;
      const [r,g,b,rough,h]=surface((x+.5)/W,(y+.5)/H);
      color[4*k]=clampByte(r);
      color[4*k+1]=clampByte(g);
      color[4*k+2]=clampByte(b);
      color[4*k+3]=clampByte(255*rough);
      relief[k]=h;
    }
    const read=(x,y)=>relief[mod(y,H)*W+mod(x,W)];
    for(let y=0;y<H;y++) for(let x=0;x<W;x++) {
      const k=3*(y*W+x), dx=.5*(read(x-1,y)-read(x+1,y)), dy=.5*(read(x,y-1)-read(x,y+1));
      const length=sqrt(dx*dx+dy*dy+1);
      normal[k]=clampByte(127.5*(1+dx/length));
      normal[k+1]=clampByte(127.5*(1+dy/length));
      normal[k+2]=clampByte(127.5*(1+1/length));
    }
    png('T27_'+name+'_AR',4,color,W,H);
    png('T27_'+name+'_N',3,normal,W,H);
    console.log('Built',name,W,H);
  }
}
if(require.main===module)build();
module.exports={patterns};
