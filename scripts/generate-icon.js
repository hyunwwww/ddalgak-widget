// Generates build/icon.png (256x256 RGBA) with no external dependencies.
// Encodes a PNG manually (zlib for IDAT) so the build needs nothing extra.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const W = 256, H = 256;
const buf = Buffer.alloc(W * H * 4); // RGBA, premultiplied-over blending below

function px(x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  const i = (y * W + x) * 4;
  const sa = a / 255, da = buf[i + 3] / 255;
  const outA = sa + da * (1 - sa);
  if (outA <= 0) { buf[i] = buf[i + 1] = buf[i + 2] = buf[i + 3] = 0; return; }
  buf[i]     = Math.round((r * sa + buf[i]     * da * (1 - sa)) / outA);
  buf[i + 1] = Math.round((g * sa + buf[i + 1] * da * (1 - sa)) / outA);
  buf[i + 2] = Math.round((b * sa + buf[i + 2] * da * (1 - sa)) / outA);
  buf[i + 3] = Math.round(outA * 255);
}

function sdRoundRect(pxx, pyy, cx, cy, hw, hh, r) {
  const qx = Math.abs(pxx - cx) - (hw - r);
  const qy = Math.abs(pyy - cy) - (hh - r);
  const ax = Math.max(qx, 0), ay = Math.max(qy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(qx, qy), 0) - r;
}

function fillRoundRect(cx, cy, hw, hh, r, colorFn) {
  const x0 = Math.floor(cx - hw - 1), x1 = Math.ceil(cx + hw + 1);
  const y0 = Math.floor(cy - hh - 1), y1 = Math.ceil(cy + hh + 1);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const sd = sdRoundRect(x + 0.5, y + 0.5, cx, cy, hw, hh, r);
      const cov = Math.max(0, Math.min(1, 0.5 - sd));
      if (cov <= 0) continue;
      const c = colorFn(x, y);
      px(x, y, c[0], c[1], c[2], Math.round(c[3] * cov));
    }
  }
}

const lerp = (a, b, t) => Math.round(a + (b - a) * t);

// Background: vertical gradient rounded square (the brand blue)
fillRoundRect(128, 128, 124, 124, 54, (x, y) => {
  const t = y / H;
  return [lerp(58, 31, t), lerp(151, 111, t), lerp(255, 214, t), 255];
});

// Back card (the "copy" duplicate), translucent white
fillRoundRect(150, 104, 40, 52, 12, () => [255, 255, 255, 120]);

// Front card, solid white
fillRoundRect(112, 140, 44, 56, 13, () => [255, 255, 255, 255]);

// Text lines on the front card (accent blue bars)
const bar = (cy, hw) => fillRoundRect(112, cy, hw, 4, 4, () => [47, 143, 255, 235]);
bar(122, 30);
bar(140, 30);
bar(158, 22);

// ---- PNG encode ----
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

const stride = W * 4 + 1;
const raw = Buffer.alloc(stride * H);
for (let y = 0; y < H; y++) {
  raw[y * stride] = 0; // filter: none
  buf.copy(raw, y * stride + 1, y * W * 4, y * W * 4 + W * 4);
}
const idat = zlib.deflateSync(raw, { level: 9 });

const png = Buffer.concat([
  sig,
  chunk('IHDR', ihdr),
  chunk('IDAT', idat),
  chunk('IEND', Buffer.alloc(0))
]);

const outDir = path.join(__dirname, '..', 'build');
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, 'icon.png');
fs.writeFileSync(out, png);
console.log('Wrote', out, '(' + png.length + ' bytes)');
