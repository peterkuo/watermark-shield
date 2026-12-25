// Original shield + diagonal watermark lines icon for Watermark Shield.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function insideShield(nx, ny) {
  // Normalized coordinates [-1, 1], shield sits in y ∈ [-0.62, 0.66], max half-width ~0.50
  if (ny < -0.58 || ny > 0.66) return false;
  let hw;
  if (ny < -0.44) {
    // Slightly arched top crown
    const t = (ny + 0.58) / 0.14;
    hw = 0.50 * Math.sqrt(Math.min(1, t * 1.15 + 0.15));
    // Gentle dip curve at center top
    const arch = -0.58 + 0.08 * (nx / 0.50) ** 2;
    if (ny < arch) return false;
  } else if (ny < 0.05) {
    hw = 0.50 - 0.03 * ((ny + 0.44) / 0.49);
  } else {
    const t = (ny - 0.05) / 0.61;
    hw = 0.47 * Math.pow(Math.max(0, 1 - t), 0.72);
  }
  return Math.abs(nx) <= hw;
}

function insideInnerShield(nx, ny) {
  return insideShield(nx / 0.76, (ny - 0.01) / 0.76);
}

function renderIcon(size) {
  const bg = [0x22, 0x4a, 0x42];      // Deep cedar shield green
  const fg = [0xf4, 0xf2, 0xec];      // Warm washi off-white
  const stripe = [0x8f, 0xb8, 0xaa];  // Soft sage watermark lines
  const data = Buffer.alloc((size * 3 + 1) * size);
  const samples = 2; // 2x2 supersampling for crisp anti-aliased edges

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 3 + 1);
    data[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const px = x + (sx + 0.5) / samples;
          const py = y + (sy + 0.5) / samples;
          const nx = (px / size) * 2 - 1;
          const ny = (py / size) * 2 - 1;
          const outer = insideShield(nx, ny);
          const inner = insideInnerShield(nx, ny);
          let col = bg;
          if (outer && !inner) {
            col = fg;
          } else if (inner) {
            // Diagonal anti-theft watermark stripes inside shield
            const diag = ((nx + ny * 0.92 + 4) * 3.1) % 1;
            const stripeBand = diag < 0.24;
            // Subtle central horizontal card emblem notch
            const bar = Math.abs(ny - 0.02) < 0.06 && Math.abs(nx) < 0.24;
            if (stripeBand) col = stripe;
            if (bar) col = fg;
          }
          r += col[0];
          g += col[1];
          b += col[2];
        }
      }
      const div = samples * samples;
      const idx = rowStart + 1 + x * 3;
      data[idx] = Math.round(r / div);
      data[idx + 1] = Math.round(g / div);
      data[idx + 2] = Math.round(b / div);
    }
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(size), number(size), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  writeFileSync('icons/app-' + n + '.png', renderIcon(n));
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
