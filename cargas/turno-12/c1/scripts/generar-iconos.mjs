/**
 * Genera los íconos PWA reales (PNG) sin dependencias externas.
 * Uso: npm run iconos
 *
 * Dibuja una huella blanca sobre un degradado esmeralda con antialiasing
 * por supermuestreo (4x4). Produce:
 *   public/icons/icon-192.png, icon-512.png, icon-maskable-512.png,
 *   apple-touch-icon.png (180), favicon-32.png e icon.svg
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const outDir = join(fileURLToPath(new URL("..", import.meta.url)), "public", "icons");
mkdirSync(outDir, { recursive: true });

// ---------- PNG encoder mínimo (RGBA 8 bits) ----------
const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(size, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- Geometría (coordenadas normalizadas 0..1) ----------
function inRoundedRect(x, y, r) {
  const dx = Math.max(Math.abs(x - 0.5) - (0.5 - r), 0);
  const dy = Math.max(Math.abs(y - 0.5) - (0.5 - r), 0);
  return dx * dx + dy * dy <= r * r;
}
function inEllipse(x, y, cx, cy, rx, ry, rot = 0) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const px = (x - cx) * c + (y - cy) * s;
  const py = -(x - cx) * s + (y - cy) * c;
  return (px * px) / (rx * rx) + (py * py) / (ry * ry) <= 1;
}
function inPaw(x, y, scale) {
  // Escala alrededor del centro para respetar la zona segura "maskable".
  const u = 0.5 + (x - 0.5) / scale;
  const v = 0.5 + (y - 0.5) / scale;
  return (
    inEllipse(u, v, 0.5, 0.64, 0.2, 0.165) ||
    inEllipse(u, v, 0.3, 0.42, 0.075, 0.1, -0.35) ||
    inEllipse(u, v, 0.43, 0.33, 0.078, 0.105, -0.1) ||
    inEllipse(u, v, 0.57, 0.33, 0.078, 0.105, 0.1) ||
    inEllipse(u, v, 0.7, 0.42, 0.075, 0.1, 0.35)
  );
}
function lerp(a, b, t) {
  return Math.round(a + (b - a) * t);
}

function render(size, { maskable }) {
  const SS = 4;
  const buf = Buffer.alloc(size * size * 4);
  const top = [16, 185, 129]; // #10b981
  const bottom = [6, 78, 59]; // #064e3b
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let bgHits = 0;
      let pawHits = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) / size;
          const y = (py + (sy + 0.5) / SS) / size;
          const inBg = maskable ? true : inRoundedRect(x, y, 0.22);
          if (!inBg) continue;
          bgHits++;
          if (inPaw(x, y, maskable ? 0.72 : 0.9)) pawHits++;
        }
      }
      const total = SS * SS;
      const t = (px + py) / (2 * size);
      const bg = [lerp(top[0], bottom[0], t), lerp(top[1], bottom[1], t), lerp(top[2], bottom[2], t)];
      const pawRatio = bgHits ? pawHits / bgHits : 0;
      const i = (py * size + px) * 4;
      buf[i] = lerp(bg[0], 255, pawRatio);
      buf[i + 1] = lerp(bg[1], 255, pawRatio);
      buf[i + 2] = lerp(bg[2], 255, pawRatio);
      buf[i + 3] = Math.round((bgHits / total) * 255);
    }
  }
  return encodePng(size, buf);
}

const targets = [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, true],
  ["favicon-32.png", 32, false],
];
for (const [name, size, maskable] of targets) {
  const png = render(size, { maskable });
  writeFileSync(join(outDir, name), png);
  console.log(`✔ ${name} (${size}x${size}, ${(png.length / 1024).toFixed(1)} KB)`);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#10b981"/><stop offset="1" stop-color="#064e3b"/></linearGradient></defs><rect width="100" height="100" rx="22" fill="url(#g)"/><g fill="#fff" transform="translate(50 50) scale(.9) translate(-50 -50)"><ellipse cx="50" cy="64" rx="20" ry="16.5"/><ellipse cx="30" cy="42" rx="7.5" ry="10" transform="rotate(-20 30 42)"/><ellipse cx="43" cy="33" rx="7.8" ry="10.5" transform="rotate(-6 43 33)"/><ellipse cx="57" cy="33" rx="7.8" ry="10.5" transform="rotate(6 57 33)"/><ellipse cx="70" cy="42" rx="7.5" ry="10" transform="rotate(20 70 42)"/></g></svg>`;
writeFileSync(join(outDir, "icon.svg"), svg);
console.log("✔ icon.svg");
