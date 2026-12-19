// Offline verification of the procedural surface functions and the PNGs shipped
// with the upgrade. No renderer or npm packages required.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const dir = path.join(__dirname, '../Art/Native/Visual27/Architecture');
const { patterns } = require(path.join(dir, 'BuildArchitecture.cjs'));

function decode(name, width, height, channels) {
  const file = fs.readFileSync(path.join(dir, name + '.png'));
  assert.equal(file.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(file.readUInt32BE(16), width);
  assert.equal(file.readUInt32BE(20), height);
  assert.equal(file[24], 8);
  assert.equal(file[25], channels === 4 ? 6 : 2);
  // The generator emits one IDAT and always uses PNG Sub filtering.
  assert.equal(file.subarray(37,41).toString(), 'IDAT');
  const scan = zlib.inflateSync(file.subarray(41, 41 + file.readUInt32BE(33)));
  const stride = width * channels;
  assert.equal(scan.length, height * (stride + 1));
  const data = Buffer.alloc(stride * height);
  for (let y = 0; y < height; ++y) {
    const i = y * (stride + 1);
    const j = y * stride;
    assert.equal(scan[i], 1);
    for (let x = 0; x < stride; ++x) {
      data[j + x] = scan[i + x + 1] + (x < channels ? 0 : data[j + x - channels]);
    }
  }
  return data;
}

assert.deepEqual(Object.keys(patterns).sort(), ['Cedar', 'Reed', 'Siding', 'Timber']);
for (const [name, [width, height, sample]] of Object.entries(patterns)) {
  const color = decode('T27_' + name + '_AR', width, height, 4);
  const normal = decode('T27_' + name + '_N', width, height, 3);
  let low = 255, high = 0, maxRelief = 0;
  for (let i = 0; i < width * height; ++i) {
    const x = normal[3*i] / 127.5 - 1;
    const y = normal[3*i + 1] / 127.5 - 1;
    const z = normal[3*i + 2] / 127.5 - 1;
    assert(z > 0 && Math.abs(x*x + y*y + z*z - 1) < .014);
    maxRelief = Math.max(maxRelief, 1 - z);
    low = Math.min(low, color[4*i + 3]);
    high = Math.max(high, color[4*i + 3]);
  }
  assert(high - low > 16 && low > 0 && high < 255);
  assert(maxRelief > .012);
  for (let i = 0; i < 1024; ++i) {
    const xi = (479*i) % width, yi = (293*i) % height;
    const u = (xi + .5) / width, v = (yi + .5) / height;
    const [r, g, b, a] = sample(u, v);
    const k = 4 * (yi*width + xi);
    assert.deepEqual([...color.subarray(k,k+4)], [r,g,b,255*a].map(value =>
      Math.round(Math.min(255, Math.max(0, value)))));
    const same = (first, second) => first.forEach((value, j) =>
      assert(Math.abs(value - second[j]) < 1e-6, name + ' seamless tile'));
    same(sample(0,v), sample(1,v));
    same(sample(u,0), sample(u,1));
    same(sample(u,v), sample(u + 1,v - 1));
  }
  console.log('PASS', name, width, height, 'periodic color, roughness and unit normals');
}
