// Original, tileable material microstructure. Run with Node.js, no packages.
// Output RGB PNGs represent a centered linear value in sRGB encoding.
'use strict';
const fs=require('node:fs'), zlib=require('node:zlib'), path=require('node:path');
const N=512, tau=2*Math.PI;
function hash(x,y,s) {
  let a=(Math.imul(x,1597334677)^Math.imul(y,3812015801)^Math.imul(s,2834547289))>>>0;
  a=Math.imul(a^(a>>>16),0x7feb352d);
  a=Math.imul(a^(a>>>15),0x846ca68b);
  return ((a^(a>>>16))>>>0)/4294967296-.5;
}
const mix=(a,b,t)=>a+t*(b-a), ease=t=>t*t*(3-2*t);
function noise(u,v,w,h,seed) {
  let x=u*w, y=v*h, i=Math.floor(x), j=Math.floor(y);
  x=ease(x-i); y=ease(y-j);
  i=(i%w+w)%w; j=(j%h+h)%h;
  const ii=(i+1)%w, jj=(j+1)%h;
  return mix(mix(hash(i,j,seed),hash(ii,j,seed),x),mix(hash(i,jj,seed),hash(ii,jj,seed),x),y);
}
function cell(u,v,k,seed) {
  const x=u*k,y=v*k, i=Math.floor(x),j=Math.floor(y);
  let a=8,b=8,c=0;
  for(let r=j-1;r<=j+1;r++) for(let t=i-1;t<=i+1;t++) {
    const s=(t%k+k)%k,z=(r%k+k)%k;
    const d=(x-t-.5-hash(s,z,seed)*.91)**2+(y-r-.5-hash(s,z,seed+1)*.91)**2;
    if(d<a){b=a; a=d; c=hash(s,z,seed+2)}else if(d<b)b=d;
  }
  return [Math.sqrt(a),Math.sqrt(b)-Math.sqrt(a),c];
}
function linen(u,v,grain) {
  const warp=u*84+.29*noise(u,v,17,8,1), weft=v*84+.29*noise(u,v,8,17,2);
  const thread=(Math.floor(warp)+Math.floor(weft))%2===0 ? warp:weft;
  return .10*Math.cos(tau*thread+Math.PI)+.055*Math.sin(warp*Math.PI)*Math.sin(weft*Math.PI)
       +.14*noise(u,v,66,6,3)+.13*noise(u,v,7,74,4)+.18*grain+.15*noise(u,v,6,6,31);
}
function metal(u,v,grain) {
  const [d,b,c]=cell(u+.008*noise(u,v,8,11,5),v+.009*noise(u,v,9,7,6),22,7);
  const stria=noise(u,v+.021*Math.sin(u*tau),7,320,9);
  return .21*c+.19*(d-.43)+.078*Math.exp(-b*18)-.36*Math.max(0,-stria-.17)+.11*grain+.16*noise(u,v,7,7,8);
}
function leather(u,v,grain) {
  const [d,b,c]=cell(u+.008*noise(u,v,36,40,17),v+.005*noise(u,v,29,32,19),54,11);
  const crease=cell(u+.014*noise(u,v,13,13,9),v,9,24)[1];
  return .14*c+.24*(.47-d)-.14*Math.exp(-b*13)+.14*grain+.19*noise(u,v,9,9,15)-.14*Math.exp(-crease*29)+.028;
}
function fur(u,v,grain) {
  const a=u+.046*noise(u,v,5,4,21)+.017*noise(u,v,11,9,22);
  return .33*noise(a,v,231,18,26)+.27*noise(a+.005*noise(u,v,8,16,25),v,142,8,27)
       +.18*noise(a,v,51,7,28)+.19*noise(u,v,9,5,29)+.14*grain;
}
function uint(v){const b=Buffer.alloc(4);b.writeUInt32BE(v>>>0);return b}
function chunk(tag,data) {
  const raw=Buffer.concat([Buffer.from(tag),data]);let crc=-1;
  for(const byte of raw) { crc^=byte;for(let b=0;b<8;b++) crc=(crc>>>1)^((crc&1)?0xedb88320:0) }
  return Buffer.concat([uint(data.length),raw,uint(~crc)]);
}
for (const [name,fn] of Object.entries({Weave:linen,Hammer:metal,Leather:leather,Fur:fur})) {
  const raw=Buffer.alloc(N*(1+3*N));let p=0;const values=[];let mean=0;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++) {
    const g=fn((x+.5)/N,(y+.5)/N,hash(x,y,37));
    values.push(g);mean+=g/(N*N);
  }
  for(let y=0;y<N;y++){
    raw[p++]=0;
    for(let x=0;x<N;x++){
      const value=Math.max(.035,Math.min(.965,.5+values[y*N+x]-mean));
      const byte=Math.round(255*(1.055*Math.pow(value,1/2.4)-.055));
      raw[p++]=byte;raw[p++]=byte;raw[p++]=byte;
    }
  }
  const header=Buffer.concat([uint(N),uint(N),Buffer.from([8,2,0,0,0])]);
  fs.writeFileSync(path.join(__dirname,'T26_'+name+'.png'),Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),
    chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]));
}
