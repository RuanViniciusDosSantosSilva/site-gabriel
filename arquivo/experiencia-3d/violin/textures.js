/*
 * Texturas procedurais (canvas 2D) para o violino: abeto, bordo flamado, ébano,
 * pau-rosa e bordo do cavalete. Geram mapa de cor (sRGB) e mapa normal.
 * Usadas pelo gerador do modelo (ferramenta de exportação GLB) e como fallback em tempo real.
 */
import * as THREE from 'three';
import { BODY, halfWidth, fullOutline, fHolePolygon, PLATE_UV, plateU, plateV } from './shape.js';

/* ---------- ruído ---------- */
function hash(ix, iy, seed) {
  let h = (ix * 374761393 + iy * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h & 0xffffff) / 0xffffff;
}
function vnoise(x, y, seed = 1) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, seed);
  const b = hash(ix + 1, iy, seed);
  const c = hash(ix, iy + 1, seed);
  const d = hash(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(x, y, oct = 4, seed = 1) {
  let s = 0;
  let a = 0.5;
  let f = 1;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x * f, y * f, seed + i * 17);
    n += a;
    a *= 0.5;
    f *= 2.03;
  }
  return s / n;
}
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function makeCanvas(w, h) {
  // canvas DOM (o GLTFExporter precisa de toBlob/drawImage)
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/* Converte mapa de altura (Float32) em mapa normal (canvas) */
function normalFromHeight(hgt, w, h, strength, wrap = false) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const at = (x, y) => {
    if (wrap) {
      x = (x + w) % w;
      y = (y + h) % h;
    } else {
      x = x < 0 ? 0 : x >= w ? w - 1 : x;
      y = y < 0 ? 0 : y >= h ? h - 1 : y;
    }
    return hgt[y * w + x];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      // canvas: y para baixo; normal map OpenGL: +Y para cima
      let nx = -dx;
      let ny = dy;
      let nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l;
      ny /= l;
      nz /= l;
      const i = (y * w + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255;
      d[i + 1] = (ny * 0.5 + 0.5) * 255;
      d[i + 2] = (nz * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function heightFromCanvas(c) {
  const ctx = c.getContext('2d');
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  const out = new Float32Array(c.width * c.height);
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4] / 255;
  return out;
}

function tex(canvas, { srgb = false, repeat = false, mime = 'image/webp' } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.mimeType = mime;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

/* Cor do verniz: transmitância por camada (âmbar-dourado) */
export const VARNISH = { T: [1.0, 0.665, 0.035], wood: { early: [222, 192, 150], late: [160, 106, 58] } };

/* ---------- Tampos (abeto / bordo) ---------- */
function plateTextures(kind, scale) {
  const W = Math.round(1216 * scale);
  const H = Math.round(2048 * scale);
  const ppu = W / (PLATE_UV.x1 - PLATE_UV.x0);
  const col = makeCanvas(W, H);
  const raw = makeCanvas(W, H);
  const cctx = col.getContext('2d');
  const rctx = raw.getContext('2d');
  const img = cctx.createImageData(W, H);
  const rimg = rctx.createImageData(W, H);
  const d = img.data;
  const rd = rimg.data;
  const hgt = new Float32Array(W * H);
  const T = VARNISH.T;
  const isTop = kind === 'top';
  for (let py = 0; py < H; py++) {
    const y = PLATE_UV.y1 - (py / H) * (PLATE_UV.y1 - PLATE_UV.y0);
    const hw = Math.max(0.02, halfWidth(y));
    const tl = Math.min(1, Math.abs((y + 0.01) / 1.79));
    for (let px = 0; px < W; px++) {
      const x = PLATE_UV.x0 + (px / W) * (PLATE_UV.x1 - PLATE_UV.x0);
      const ax = Math.abs(x);
      let er, eg, eb, hv;
      if (isTop) {
        // abeto: veios retos, mais finos no centro (junta), mais largos nas bordas
        const warp = 0.9 * (fbm(x * 2.2, y * 0.45, 3, 3) - 0.5) + 0.12 * (vnoise(x * 18, y * 2.5, 9) - 0.5);
        const phase = Math.log(1 + 1.45 * ax) / (0.0105 * 1.45) + warp * 6 + (x < 0 ? 0.37 : 0);
        const p = phase - Math.floor(phase);
        const late = sstep(0.68, 0.86, p) * (1 - sstep(0.9, 1.0, p));
        const silk = sstep(0.72, 0.9, vnoise(x * 34, y * 460, 21)) * 0.35;
        const tone = 0.92 + 0.12 * fbm(x * 1.5, y * 0.3, 2, 5);
        const k = late * 0.55 * (0.75 + 0.25 * vnoise(x * 6, y * 0.8, 7));
        er = (VARNISH.wood.early[0] * (1 - k) + VARNISH.wood.late[0] * k) * tone + silk * 14;
        eg = (VARNISH.wood.early[1] * (1 - k) + VARNISH.wood.late[1] * k) * tone + silk * 12;
        eb = (VARNISH.wood.early[2] * (1 - k) + VARNISH.wood.late[2] * k) * tone + silk * 8;
        hv = 0.5 + late * 0.35 - silk * 0.1;
      } else {
        // bordo flamado (fundo em duas peças espelhadas)
        const g = Math.sin((ax * 240 + 9 * fbm(x * 3, y * 0.5, 3, 31)) ) * 0.5 + 0.5;
        const flamePhase = (y + ax * (0.5 + 0.25 * fbm(ax, y * 0.5, 2, 43))) * (11 + 4 * fbm(ax * 0.8, y * 0.4, 2, 47)) + 3.2 * fbm(ax * 2.4, y * 1.6, 4, 41);
        const fl = Math.sin(flamePhase * Math.PI * 2);
        const strength = 0.55 + 0.45 * sstep(0.25, 0.75, fbm(ax * 1.3, y * 0.7, 3, 51));
        const flame = fl * strength * (0.75 + 0.25 * (1 - ax));
        const tone = 0.93 + 0.1 * fbm(x * 1.2, y * 0.4, 2, 61);
        const b = (1 + 0.13 * flame) * tone * (0.97 + 0.03 * g);
        er = 230 * b;
        eg = 200 * b;
        eb = 158 * b;
        hv = 0.5 + 0.08 * flame + 0.04 * g;
      }
      // densidade do verniz: mais escuro junto às bordas e pontas, mais claro (gasto) no centro
      const s = Math.min(1.2, ax / hw);
      const wear = Math.exp(-((x * x) / 0.22 + Math.pow(y + 0.78, 2) / 0.32)) * 0.55 + Math.exp(-((x * x) / 0.14 + Math.pow(y - 0.95, 2) / 0.16)) * 0.3;
      let dens = 0.95 + 1.35 * Math.pow(sstep(0.35, 1.0, s), 1.3) + 0.9 * sstep(0.65, 1.0, tl) + 0.4 * (fbm(x * 2.5, y * 2.0, 3, 77) - 0.5) - wear * 0.55;
      if (!isTop) dens += 0.15;
      dens = Math.max(0.55, dens);
      const i = (py * W + px) * 4;
      const shade = 1 - 0.22 * sstep(0.5, 1.05, s) - 0.12 * sstep(0.75, 1.0, tl);
      d[i] = clamp01((er * shade * Math.pow(T[0], dens)) / 255) * 255;
      d[i + 1] = clamp01((eg * shade * Math.pow(T[1], dens)) / 255) * 255;
      d[i + 2] = clamp01((eb * shade * Math.pow(T[2], dens)) / 255) * 255;
      d[i + 3] = 255;
      // madeira crua (face interna)
      rd[i] = Math.min(255, er * 0.98 + 6);
      rd[i + 1] = Math.min(255, eg * 0.95 + 4);
      rd[i + 2] = Math.min(255, eb * 0.9);
      rd[i + 3] = 255;
      hgt[py * W + px] = hv;
    }
  }
  cctx.putImageData(img, 0, 0);
  rctx.putImageData(rimg, 0, 0);

  // canvas de altura para receber filete e bordas dos f
  const hc = makeCanvas(W, H);
  const hctx = hc.getContext('2d');
  const himg = hctx.createImageData(W, H);
  for (let i = 0; i < hgt.length; i++) {
    const v = hgt[i] * 255;
    himg.data[i * 4] = himg.data[i * 4 + 1] = himg.data[i * 4 + 2] = v;
    himg.data[i * 4 + 3] = 255;
  }
  hctx.putImageData(himg, 0, 0);

  const toPx = ([x, y]) => [plateU(x) * W, (1 - plateV(y)) * H];
  const outlinePath = () => {
    const p = new Path2D();
    const pts = fullOutline(2).map(toPx);
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
    p.closePath();
    return p;
  };
  const outline = outlinePath();
  const band = (d0, d1, color) => {
    const m = makeCanvas(W, H);
    const mctx = m.getContext('2d');
    mctx.save();
    mctx.clip(outline);
    mctx.lineJoin = 'round';
    mctx.strokeStyle = '#fff';
    mctx.lineWidth = 2 * d1 * ppu;
    mctx.stroke(outline);
    mctx.globalCompositeOperation = 'destination-out';
    mctx.lineWidth = 2 * d0 * ppu;
    mctx.stroke(outline);
    mctx.restore();
    mctx.globalCompositeOperation = 'source-in';
    mctx.fillStyle = color;
    mctx.fillRect(0, 0, W, H);
    return m;
  };
  // filete: preto / branco / preto
  cctx.drawImage(band(0.036, 0.0485, 'rgb(22,12,6)'), 0, 0);
  cctx.drawImage(band(0.0405, 0.0442, 'rgb(205,170,110)'), 0, 0);
  hctx.drawImage(band(0.033, 0.052, 'rgb(70,70,70)'), 0, 0);
  // borda externa ligeiramente mais escura (desgaste do verniz)
  const rim = band(0.0, 0.012, 'rgba(60,22,6,0.45)');
  cctx.drawImage(rim, 0, 0);
  // fora do contorno: cor da borda (evita sangramento no mip)
  cctx.save();
  cctx.globalCompositeOperation = 'destination-over';
  cctx.fillStyle = 'rgb(120,52,14)';
  cctx.fillRect(0, 0, W, H);
  cctx.restore();

  if (isTop) {
    for (const side of [1, -1]) {
      const pts = fHolePolygon(side).map(toPx);
      const p = new Path2D();
      p.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
      p.closePath();
      // madeira de topo escurecida em volta do corte
      cctx.save();
      cctx.lineJoin = 'round';
      cctx.strokeStyle = 'rgba(70,28,8,0.85)';
      cctx.lineWidth = 0.006 * ppu;
      cctx.stroke(p);
      cctx.restore();
      rctx.save();
      rctx.strokeStyle = 'rgba(120,80,40,0.8)';
      rctx.lineWidth = 0.005 * ppu;
      rctx.stroke(p);
      rctx.restore();
      hctx.save();
      hctx.strokeStyle = 'rgb(40,40,40)';
      hctx.lineWidth = 0.008 * ppu;
      hctx.stroke(p);
      hctx.restore();
      // recorte (alfa = 0)
      for (const ctx of [cctx, rctx]) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = '#000';
        ctx.fill(p);
        ctx.restore();
      }
    }
  }
  const nrm = normalFromHeight(heightFromCanvas(hc), W, H, isTop ? 2.2 : 1.6);
  return {
    map: tex(col, { srgb: true }),
    rawMap: tex(raw, { srgb: true }),
    normalMap: tex(nrm, { mime: 'image/webp' }),
  };
}

/* ---------- Faixas (bordo flamado ao longo do perímetro) ---------- */
function ribTexture(scale, perimeter) {
  const W = Math.round(2048 * scale);
  const H = Math.round(128 * scale);
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const hgt = new Float32Array(W * H);
  const T = VARNISH.T;
  for (let py = 0; py < H; py++) {
    const v = py / H;
    for (let px = 0; px < W; px++) {
      const u = (px / W) * perimeter;
      const ph = u * 12 + v * 0.6 + 2.0 * fbm(u * 0.8, v * 2, 3, 91);
      const fl = Math.sin(ph * Math.PI * 2) * (0.6 + 0.4 * fbm(u * 0.5, v, 2, 93));
      const tone = 0.93 + 0.08 * fbm(u * 0.6, v * 3, 2, 95);
      const b = (1 + 0.2 * fl) * tone;
      const edge = sstep(0.0, 0.12, v) * sstep(1.0, 0.88, v);
      const dens = 1.75 - 0.15 * edge + 0.35 * (fbm(u * 1.5, v * 4, 3, 97) - 0.5);
      const i = (py * W + px) * 4;
      d[i] = clamp01((228 * b * Math.pow(T[0], dens)) / 255) * 255;
      d[i + 1] = clamp01((198 * b * Math.pow(T[1], dens)) / 255) * 255;
      d[i + 2] = clamp01((156 * b * Math.pow(T[2], dens)) / 255) * 255;
      d[i + 3] = 255;
      hgt[py * W + px] = 0.5 + 0.06 * fl;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c, { srgb: true, repeat: true }), normalMap: tex(normalFromHeight(hgt, W, H, 1.2, true), { repeat: true }) };
}

/* ---------- Bordo genérico (braço, cravelheiro, voluta) ---------- */
function mapleTile(scale) {
  const S = Math.round(1024 * scale);
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const d = img.data;
  const hgt = new Float32Array(S * S);
  const T = VARNISH.T;
  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      const u = px / S;
      const v = py / S;
      const ph = v * 26 + 1.8 * fbm(u * 3, v * 4, 3, 101) + u * 1.2;
      const fl = Math.sin(ph * Math.PI * 2) * (0.25 + 0.4 * fbm(u * 2, v * 2, 2, 103));
      const grain = Math.sin(u * 300 + 6 * fbm(u * 2, v * 8, 2, 105)) * 0.5 + 0.5;
      const b = (1 + 0.18 * fl) * (0.96 + 0.04 * grain) * (0.94 + 0.08 * fbm(u * 2, v * 2, 2, 107));
      const dens = 1.45 + 0.3 * (fbm(u * 3, v * 3, 3, 109) - 0.5);
      const i = (py * S + px) * 4;
      d[i] = clamp01((230 * b * Math.pow(T[0], dens)) / 255) * 255;
      d[i + 1] = clamp01((200 * b * Math.pow(T[1], dens)) / 255) * 255;
      d[i + 2] = clamp01((158 * b * Math.pow(T[2], dens)) / 255) * 255;
      d[i + 3] = 255;
      hgt[py * S + px] = 0.5 + 0.05 * fl + 0.02 * grain;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c, { srgb: true, repeat: true }), normalMap: tex(normalFromHeight(hgt, S, S, 1.0, true), { repeat: true }) };
}

/* ---------- Madeiras escuras ---------- */
function darkWood(scale, kind) {
  const S = Math.round(512 * scale);
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const d = img.data;
  const hgt = new Float32Array(S * S);
  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      const u = px / S;
      const v = py / S;
      const streak = fbm(u * 26 + 3 * fbm(u * 2, v * 3, 2, 201), v * 2.5, 4, 203);
      const pore = vnoise(u * 180, v * 24, 205) > 0.86 ? 1 : 0;
      let r, g, b;
      if (kind === 'ebony') {
        const k = 0.75 + 0.5 * streak;
        r = 20 * k;
        g = 16 * k;
        b = 13 * k;
      } else if (kind === 'rosewood') {
        const k = 0.5 + 0.7 * streak;
        r = 92 * k + 8;
        g = 36 * k + 5;
        b = 20 * k + 3;
        if (pore) {
          r *= 0.6;
          g *= 0.6;
          b *= 0.6;
        }
      } else {
        // bordo do cavalete: claro, com "raios" (manchas)
        const fleck = sstep(0.62, 0.8, vnoise(u * 60, v * 9, 207)) * 0.5;
        const k = 0.9 + 0.12 * streak - fleck * 0.25;
        r = 232 * k;
        g = 208 * k;
        b = 166 * k;
      }
      const i = (py * S + px) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
      hgt[py * S + px] = 0.5 + 0.12 * streak - pore * 0.06;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c, { srgb: true, repeat: true }), normalMap: tex(normalFromHeight(hgt, S, S, 0.8, true), { repeat: true }) };
}

export function createTextures({ scale = 1, perimeter = 8 } = {}) {
  return {
    top: plateTextures('top', scale),
    back: plateTextures('back', scale),
    ribs: ribTexture(scale, perimeter),
    maple: mapleTile(scale),
    ebony: darkWood(scale, 'ebony'),
    rosewood: darkWood(scale, 'rosewood'),
    bridge: darkWood(scale, 'bridge'),
  };
}

export { BODY };
