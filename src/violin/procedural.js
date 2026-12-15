/*
 * Violino procedural com geometria 3D real e peças independentes.
 * Cada peça é um THREE.Mesh nomeado (o mesmo contrato de nomes usado pelo GLB):
 *   tampo, fundo, faixas, barra_harmonica, alma, braco_voluta, espelho, pestana,
 *   cravelha_mi, cravelha_re, cravelha_la, cravelha_sol, cavalete, estandarte,
 *   microafinador, cordao, rastilho, botao, queixeira, corda_sol, corda_re, corda_la, corda_mi
 * Pontos de referência (para o alinhamento com a fotografia): lm_* (Object3D vazios).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  BODY, halfWidth, fullOutline, offsetOutline, fHolePolygon, plateThickness,
  topOuter, topInner, backOuter, backInner, plateU, plateV,
} from './shape.js';
import { createTextures } from './textures.js';

const V3 = THREE.Vector3;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const sstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/* ---------- utilitários de malha ---------- */
function buildGeo(positions, uvs, indices) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/* Superfície em grade: fn(i, j) => { p:[x,y,z], uv:[u,v] } ; flip inverte a face */
function grid(nu, nv, fn, flip = false) {
  const P = [];
  const U = [];
  const I = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const { p, uv } = fn(i, j);
      P.push(p[0], p[1], p[2]);
      U.push(uv[0], uv[1]);
    }
  const row = nu + 1;
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * row + i;
      const b = a + 1;
      const c = a + row + 1;
      const d = a + row;
      if (flip) I.push(a, b, c, a, c, d);
      else I.push(a, c, b, a, d, c);
    }
  return buildGeo(P, U, I);
}

/* Loft de seções fechadas (mesmo número de pontos). sections: [{pts:[[x,y,z]], v}] */
function loft(sections, { flip = false, capStart = false, capEnd = false, uScale = 1, vScale = 1 } = {}) {
  const M = sections[0].pts.length;
  const P = [];
  const U = [];
  const I = [];
  for (const s of sections) {
    // u pelo comprimento do perfil
    let acc = 0;
    const lens = [0];
    for (let i = 1; i <= M; i++) {
      const a = s.pts[i - 1];
      const b = s.pts[i % M];
      acc += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      lens.push(acc);
    }
    for (let i = 0; i <= M; i++) {
      const p = s.pts[i % M];
      P.push(p[0], p[1], p[2]);
      U.push((lens[i] / acc) * uScale, s.v * vScale);
    }
  }
  const row = M + 1;
  for (let k = 0; k < sections.length - 1; k++)
    for (let i = 0; i < M; i++) {
      const a = k * row + i;
      const b = a + 1;
      const c = a + row + 1;
      const d = a + row;
      if (flip) I.push(a, c, b, a, d, c);
      else I.push(a, b, c, a, c, d);
    }
  const geos = [buildGeo(P, U, I)];
  const cap = (s, reverse) => {
    const c = s.pts.reduce((acc, p) => [acc[0] + p[0] / M, acc[1] + p[1] / M, acc[2] + p[2] / M], [0, 0, 0]);
    const cp = [...c];
    const cu = [0.5, 0.5];
    const ps = [...cp];
    const us = [...cu];
    const idx = [];
    for (let i = 0; i < M; i++) {
      ps.push(...s.pts[i]);
      us.push(0.5 + 0.5 * Math.cos((i / M) * Math.PI * 2), 0.5 + 0.5 * Math.sin((i / M) * Math.PI * 2));
      const a = 1 + i;
      const b = 1 + ((i + 1) % M);
      if (reverse) idx.push(0, b, a);
      else idx.push(0, a, b);
    }
    geos.push(buildGeo(ps, us, idx));
  };
  if (capStart) cap(sections[0], !flip);
  if (capEnd) cap(sections[sections.length - 1], flip);
  return geos.length > 1 ? mergeGeometries(geos.map(stripForMerge)) : geos[0];
}

function stripForMerge(g) {
  const out = g.index ? g : g;
  for (const k of Object.keys(out.attributes)) if (!['position', 'normal', 'uv'].includes(k)) out.deleteAttribute(k);
  return out;
}

/* Une geometrias com grupos de material (uma por item) */
function multi(geos) {
  return mergeGeometries(geos.map((g) => stripForMerge(g.index ? g : g)), true);
}
function mergeSame(geos) {
  const ng = geos.map((g) => {
    const x = g.index ? g.toNonIndexed() : g;
    return stripForMerge(x);
  });
  return mergeGeometries(ng, false);
}

function cylinderBetween(a, b, r, seg = 8, r2 = r) {
  const dir = new V3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r2, r, len, seg, 1, false);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir.normalize());
  g.applyQuaternion(q);
  g.translate(a.x, a.y, a.z);
  return g;
}

/* ---------- materiais ---------- */
export function createMaterials(T) {
  const phys = (o) => new THREE.MeshPhysicalMaterial(o);
  const m = {
    tampo_verniz: phys({ name: 'tampo_verniz', map: T.top.map, normalMap: T.top.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.45, clearcoat: 1, clearcoatRoughness: 0.12, alphaTest: 0.5 }),
    tampo_cru: phys({ name: 'tampo_cru', envMapIntensity: 0.3, map: T.top.rawMap, normalMap: T.top.normalMap, roughness: 0.82, alphaTest: 0.5 }),
    fundo_verniz: phys({ name: 'fundo_verniz', map: T.back.map, normalMap: T.back.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.1 }),
    fundo_cru: phys({ name: 'fundo_cru', envMapIntensity: 0.3, map: T.back.rawMap, normalMap: T.back.normalMap, roughness: 0.82 }),
    faixas_verniz: phys({ name: 'faixas_verniz', map: T.ribs.map, normalMap: T.ribs.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.12 }),
    madeira_crua: phys({ name: 'madeira_crua', envMapIntensity: 0.3, color: new THREE.Color().setRGB(0.86, 0.74, 0.55, THREE.SRGBColorSpace), roughness: 0.85 }),
    bordo_verniz: phys({ name: 'bordo_verniz', map: T.maple.map, normalMap: T.maple.normalMap, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.4, clearcoat: 0.9, clearcoatRoughness: 0.13 }),
    ebano: phys({ name: 'ebano', map: T.ebony.map, normalMap: T.ebony.normalMap, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.32, clearcoat: 0.35, clearcoatRoughness: 0.28 }),
    ebano_brilho: phys({ name: 'ebano_brilho', map: T.ebony.map, normalMap: T.ebony.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
    pau_rosa: phys({ name: 'pau_rosa', map: T.rosewood.map, normalMap: T.rosewood.normalMap, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.22 }),
    cavalete: phys({ name: 'cavalete', map: T.bridge.map, normalMap: T.bridge.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.72 }),
    madeira_topo: phys({ name: 'madeira_topo', color: new THREE.Color().setRGB(0.22, 0.1, 0.04, THREE.SRGBColorSpace), roughness: 0.8 }),
    niquel: phys({ name: 'niquel', color: 0xd9d5cc, metalness: 1, roughness: 0.2 }),
    corda_prata: phys({ name: 'corda_prata', color: 0xdedede, metalness: 1, roughness: 0.3 }),
    corda_aluminio: phys({ name: 'corda_aluminio', color: 0xc9c9cd, metalness: 1, roughness: 0.34 }),
    corda_aco: phys({ name: 'corda_aco', color: 0xeeeeee, metalness: 1, roughness: 0.16 }),
    seda_sol: phys({ name: 'seda_sol', color: 0x5b2a7a, roughness: 0.6 }),
    seda_re: phys({ name: 'seda_re', color: 0x284a85, roughness: 0.6 }),
    seda_la: phys({ name: 'seda_la', color: 0xa8302b, roughness: 0.6 }),
    seda_mi: phys({ name: 'seda_mi', color: 0x2a2622, roughness: 0.6 }),
    osso: phys({ name: 'osso', color: 0xeae2cf, roughness: 0.4, clearcoat: 0.4 }),
    cortica: phys({ name: 'cortica', color: 0x8a6a48, roughness: 0.95 }),
    nylon: phys({ name: 'nylon', color: 0x111111, roughness: 0.55 }),
  };
  return m;
}

/* ---------- peças ---------- */
const NR = 230;
const NC = 56;
const rowY = (j) => {
  const u = j / NR;
  const lin = u;
  const cos = (1 - Math.cos(Math.PI * u)) / 2;
  return BODY.yTop - (BODY.yTop - BODY.yBot) * (0.45 * lin + 0.55 * cos);
};
const colS = (i) => Math.sin((Math.PI / 2) * ((i / NC) * 2 - 1));

function plate(kind) {
  const isTop = kind === 'top';
  const zo = isTop ? topOuter : backOuter;
  const zi = isTop ? topInner : backInner;
  const at = (i, j, zf) => {
    const y = rowY(j);
    const x = colS(i) * halfWidth(y);
    return { p: [x, y, zf(x, y)], uv: [plateU(x), plateV(y)] };
  };
  const outer = grid(NC, NR, (i, j) => at(i, j, zo), !isTop);
  const inner = grid(NC, NR, (i, j) => at(i, j, zi), isTop);
  // borda (perímetro): lado direito e esquerdo
  const rimSide = (side) =>
    grid(1, NR, (i, j) => {
      const y = rowY(j);
      const x = side * halfWidth(y);
      const z = i === 0 ? zo(x, y) : zi(x, y);
      return { p: [x, y, z], uv: [plateU(x), plateV(y)] };
    }, (side > 0) !== isTop);
  const rim = mergeGeometries([rimSide(1), rimSide(-1)].map(stripForMerge));
  const parts = [outer, inner, rim];
  if (isTop) {
    const walls = [];
    for (const side of [1, -1]) {
      const poly = fHolePolygon(side);
      const P = [];
      const U = [];
      const I = [];
      const n = poly.length;
      for (let k = 0; k <= n; k++) {
        const [x, y] = poly[k % n];
        P.push(x, y, zo(x, y) + 0.0005, x, y, zi(x, y) - 0.0005);
        U.push(k / n, 0, k / n, 1);
      }
      for (let k = 0; k < n; k++) {
        const A = k * 2;
        const D = A + 1;
        const B = A + 2;
        const C = A + 3;
        I.push(A, B, C, A, C, D);
      }
      walls.push(buildGeo(P, U, I));
    }
    parts.push(mergeGeometries(walls.map(stripForMerge)));
  }
  return multi(parts);
}

function ribs() {
  const outerPts = offsetOutline(BODY.overhang, 3);
  const innerPts = offsetOutline(BODY.overhang + 0.012, 3);
  const n = outerPts.length;
  const z0 = -0.003;
  const z1 = BODY.ribH + 0.003;
  let per = 0;
  const cum = [0];
  for (let i = 1; i <= n; i++) {
    const a = outerPts[i - 1];
    const b = outerPts[i % n];
    per += Math.hypot(b[0] - a[0], b[1] - a[1]);
    cum.push(per);
  }
  const wall = (pts, outward) => {
    const P = [];
    const U = [];
    const I = [];
    for (let k = 0; k <= n; k++) {
      const [x, y] = pts[k % n];
      P.push(x, y, z0, x, y, z1);
      U.push(cum[k] / 8, 0, cum[k] / 8, 1);
    }
    for (let k = 0; k < n; k++) {
      const A = k * 2;
      const D = A + 1;
      const B = A + 2;
      const C = A + 3;
      // contorno em sentido horário (visto de +z): "esquerda" = fora
      if (outward) I.push(A, C, B, A, D, C);
      else I.push(A, B, C, A, C, D);
    }
    return buildGeo(P, U, I);
  };
  const edge = (z, up) => {
    const P = [];
    const U = [];
    const I = [];
    for (let k = 0; k <= n; k++) {
      const a = outerPts[k % n];
      const b = innerPts[k % n];
      P.push(a[0], a[1], z, b[0], b[1], z);
      U.push(cum[k] / 8, 0, cum[k] / 8, 0.05);
    }
    for (let k = 0; k < n; k++) {
      const A = k * 2;
      const B = A + 1;
      const C = A + 3;
      const D = A + 2;
      if (up) I.push(A, B, C, A, C, D);
      else I.push(A, C, B, A, D, C);
    }
    return buildGeo(P, U, I);
  };
  // blocos internos (superior, inferior e cantos)
  const blocks = [];
  const box = (w, h, x, y, rot = 0) => {
    const g = new THREE.BoxGeometry(w, h, BODY.ribH - 0.004);
    g.rotateZ(rot);
    g.translate(x, y, BODY.ribH / 2);
    blocks.push(g);
  };
  box(0.42, 0.12, 0, 1.675);
  box(0.46, 0.11, 0, -1.69);
  for (const sx of [1, -1]) {
    box(0.08, 0.055, sx * 0.585, 0.5, sx * 0.6);
    box(0.08, 0.055, sx * 0.655, -0.235, -sx * 0.5);
  }
  const outer = wall(outerPts, true);
  const raw = mergeGeometries([wall(innerPts, false), edge(z0, false), edge(z1, true), ...blocks.map((b) => b.toNonIndexed())].map((g) => stripForMerge(g.index ? g.toNonIndexed() : g)));
  return { geo: multi([outer.toNonIndexed(), raw]), perimeter: per };
}

function bassBar() {
  const x0 = -0.17;
  const yA = 1.08;
  const yB = -1.12;
  const N = 80;
  const secs = [];
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const y = lerp(yA, yB, t);
    const x = x0 + 0.02 * (t - 0.5);
    const h = 0.012 + 0.105 * Math.pow(Math.max(0, 1 - Math.pow((t - 0.5) * 2, 2)), 1.25);
    const w = 0.028;
    const ztL = topInner(x - w, y) + 0.003;
    const ztR = topInner(x + w, y) + 0.003;
    secs.push({ pts: [[x - w, y, ztL], [x - w, y, ztL - h], [x + w, y, ztR - h], [x + w, y, ztR]], v: t * 2 });
  }
  return loft(secs, { capStart: true, capEnd: true });
}

function soundPost() {
  const x = 0.16;
  const y = BODY.bridgeY - 0.04;
  const zb = backInner(x, y) - 0.002;
  const zt = topInner(x, y) + 0.002;
  return cylinderBetween(new V3(x, y, zb), new V3(x, y, zt), 0.03, 20);
}

/* ---------- braço, cravelheiro e voluta (no referencial do braço) ---------- */
const NECK = {
  angle: (6.2 * Math.PI) / 180, // inclinação para trás
  originZ: BODY.ribH + BODY.edge + 0.075, // altura da face de colagem do espelho junto ao corpo
  nutY: 1.3,
  fbEndY: -1.4,
  E: [2.15, -0.05], // centro (olho) da voluta (y, z)
  R0: 0.235,
  k: 0.12,
  phi0: -0.45,
  phi1: Math.PI * 2 * 2.3,
};
NECK.matrix = new THREE.Matrix4();
function setNeckAngle(a) {
  NECK.angle = a;
  NECK.matrix.compose(new V3(0, BODY.yTop, NECK.originZ), new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), -a), new V3(1, 1, 1));
}
setNeckAngle(NECK.angle);
const neckToBody = (x, y, z) => new V3(x, y, z).applyMatrix4(NECK.matrix);

function superD(w, d, n = 2.4, M = 30) {
  // perfil "D": topo plano (z=0) e fundo arredondado (até z=-d)
  const pts = [];
  const top = 6;
  for (let i = 0; i < top; i++) pts.push([w / 2 - (w * i) / top, 0]);
  for (let i = 0; i < M; i++) {
    const th = Math.PI + (Math.PI * i) / M;
    const c = Math.cos(th);
    const s = Math.sin(th);
    pts.push([(w / 2) * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), d * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)]);
  }
  return pts; // sentido: topo da direita p/ esquerda, depois fundo da esquerda p/ direita
}

function neckGeo() {
  const secs = [];
  const N = 70;
  const heelDepth = NECK.originZ + BODY.edge + 0.004;
  for (let k = 0; k <= N; k++) {
    const y = lerp(-0.03, NECK.nutY + 0.03, k / N);
    const t = clamp01(y / NECK.nutY);
    const w = lerp(0.3, 0.238, t);
    const dn = lerp(0.168, 0.15, t);
    const heel = Math.pow(sstep(0.4, -0.03, y), 1.35);
    const d = dn + (heelDepth - dn) * heel;
    const n = 2.4 + 1.2 * heel;
    const prof = superD(w * (1 - 0.12 * heel), d, n);
    secs.push({ pts: prof.map(([x, z]) => [x, y, z]), v: y * 0.35 });
  }
  return loft(secs, { capStart: true, capEnd: true, uScale: 0.6, flip: true });
}

function pegboxGeo() {
  const secs = [];
  const N = 40;
  const y0 = NECK.nutY - 0.02;
  const y1 = 2.06;
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const y = lerp(y0, y1, t);
    const W = lerp(0.238, 0.206, t);
    const D = 0.2 + 0.08 * Math.pow(t, 1.4);
    const tw = 0.042;
    const tf = 0.05;
    const r = 0.05;
    const pts = [];
    // contorno externo (direita topo -> fundo -> esquerda topo)
    pts.push([W / 2, 0]);
    pts.push([W / 2, -D + r]);
    for (let i = 1; i < 6; i++) {
      const a = (i / 6) * (Math.PI / 2);
      pts.push([W / 2 - r + r * Math.cos(a), -D + r - r * Math.sin(a)]);
    }
    pts.push([-W / 2 + r, -D]);
    for (let i = 1; i < 6; i++) {
      const a = Math.PI / 2 + (i / 6) * (Math.PI / 2);
      pts.push([-W / 2 + r + r * Math.cos(a), -D + r - r * Math.sin(a)]);
    }
    pts.push([-W / 2, -D + r]);
    pts.push([-W / 2, 0]);
    // borda das paredes e interior
    pts.push([-W / 2 + tw, 0]);
    pts.push([-W / 2 + tw, -D + tf]);
    pts.push([W / 2 - tw, -D + tf]);
    pts.push([W / 2 - tw, 0]);
    secs.push({ pts: pts.map(([x, z]) => [x, y, z]), v: y * 0.35 });
  }
  return loft(secs, { capEnd: false, uScale: 0.8 });
}

function scrollGeo() {
  const { E, R0, k, phi0, phi1 } = NECK;
  const ro = (p) => R0 * Math.exp(-k * p);
  const N = 260;
  const secs = [];
  for (let s = 0; s <= N; s++) {
    const phi = lerp(phi0, phi1, s / N);
    const rO = ro(phi);
    const rI = ro(phi + Math.PI * 2);
    const Wmax = 0.385;
    const grow = sstep(phi0, phi0 + 1.4, phi);
    const shrink = clamp01((phi - 0.9) / (phi1 - 0.9));
    const W = lerp(0.206, Wmax, grow) - (Wmax - 0.21) * Math.pow(shrink, 0.85) * grow;
    const groove = 0.018 * sstep(phi0, phi0 + 0.6, phi) * (1 - sstep(Math.PI * 2 - 0.2, Math.PI * 2 + 1.2, phi));
    const c = Math.min(0.014, (rO - rI) * 0.25);
    const dy = Math.sin(phi);
    const dz = -Math.cos(phi);
    const prof = [];
    // face externa (com canal central e frisos laterais)
    const No = 14;
    for (let i = 0; i <= No; i++) {
      const u = lerp(W / 2 - c, -W / 2 + c, i / No);
      const un = Math.abs(u) / (W / 2);
      const g = groove * (un < 0.62 ? Math.pow(Math.cos((un / 0.62) * Math.PI * 0.5), 1.2) : 0) - groove * 0.25 * Math.exp(-Math.pow((un - 0.72) / 0.06, 2));
      prof.push([u, rO - g]);
    }
    prof.push([-W / 2, rO - c]);
    prof.push([-W / 2, rI + c]);
    for (let i = 0; i <= 6; i++) prof.push([lerp(-W / 2 + c, W / 2 - c, i / 6), rI]);
    prof.push([W / 2, rI + c]);
    prof.push([W / 2, rO - c]);
    secs.push({ pts: prof.map(([u, r]) => [u, E[0] + r * dy, E[1] + r * dz]), v: phi * 0.12 });
  }
  const body = loft(secs, { capStart: true, capEnd: true, uScale: 0.5 });
  // olho
  const rEye = ro(phi1) * 1.08;
  const eye = new THREE.CylinderGeometry(rEye, rEye, 0.24, 28, 1, false);
  eye.rotateZ(Math.PI / 2);
  eye.translate(0, E[0], E[1]);
  return mergeGeometries([body, eye].map((g) => stripForMerge(g.index ? g.toNonIndexed() : g)));
}

/* espelho: topo com raio de 42 mm */
const FB = {
  width: (y) => lerp(0.42, 0.24, (y - NECK.fbEndY) / (NECK.nutY - NECK.fbEndY)),
  edge: (y) => lerp(0.068, 0.052, (y - NECK.fbEndY) / (NECK.nutY - NECK.fbEndY)),
  R: 0.42,
};
FB.top = (x, y) => {
  const w = FB.width(y);
  const sag = FB.R - Math.sqrt(FB.R * FB.R - x * x);
  const sagEdge = FB.R - Math.sqrt(FB.R * FB.R - (w / 2) * (w / 2));
  return FB.edge(y) + sagEdge - sag;
};

function fingerboardGeo() {
  const secs = [];
  const N = 40;
  for (let k = 0; k <= N; k++) {
    const y = lerp(NECK.fbEndY, NECK.nutY, k / N);
    const w = FB.width(y);
    const pts = [];
    pts.push([w / 2, 0.004]);
    pts.push([-w / 2, 0.004]);
    const A = 18;
    for (let i = 0; i <= A; i++) {
      const x = lerp(-w / 2, w / 2, i / A);
      pts.push([x, FB.top(x, y)]);
    }
    secs.push({ pts: pts.map(([x, z]) => [x, y, z]), v: y * 0.5 });
  }
  return loft(secs, { capStart: true, capEnd: true, uScale: 0.5 });
}

function nutGeo() {
  const s = new THREE.Shape();
  const zt = FB.top(0, NECK.nutY) + 0.008;
  s.moveTo(0, 0);
  s.lineTo(0.065, 0);
  s.lineTo(0.065, zt - 0.03);
  s.quadraticCurveTo(0.06, zt, 0.025, zt);
  s.quadraticCurveTo(0.004, zt, 0, zt - 0.015);
  s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.238, bevelEnabled: false, curveSegments: 8 });
  // shape (comprimento, altura) extrudado na largura (x)
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const sx = pos.getX(i);
    const sy = pos.getY(i);
    const sz = pos.getZ(i);
    pos.setXYZ(i, sz - 0.119, NECK.nutY + sx, sy);
  }
  g.computeVertexNormals();
  return g;
}

/* ---------- cordas ---------- */
const STR = {
  names: ['sol', 're', 'la', 'mi'],
  nutX: [-0.0825, -0.0275, 0.0275, 0.0825],
  bridgeX: [-0.17, -0.057, 0.057, 0.17],
  tailX: [-0.15, -0.05, 0.05, 0.15],
  clearance: [0.056, 0.049, 0.043, 0.035],
  radius: [0.0042, 0.0036, 0.0031, 0.0021],
  pegY: [1.9, 1.58, 1.74, 1.42], // sol, ré, lá, mi
  pegSide: [-1, -1, 1, 1],
};

function stringLine(i) {
  const nut = neckToBody(STR.nutX[i], NECK.nutY, FB.top(STR.nutX[i], NECK.nutY) + 0.006);
  const t = 0.5;
  const xFb = lerp(STR.nutX[i], STR.bridgeX[i], (NECK.nutY - NECK.fbEndY) / (NECK.nutY - NECK.fbEndY + 1.95) );
  const fbEnd = neckToBody(xFb, NECK.fbEndY, FB.top(xFb, NECK.fbEndY) + STR.clearance[i]);
  // estende a reta até a linha do cavalete
  const dir = new V3().subVectors(fbEnd, nut);
  const s = (BODY.bridgeY - nut.y) / dir.y;
  const atBridge = nut.clone().addScaledVector(dir, s);
  atBridge.x = STR.bridgeX[i];
  void t;
  return { nut, bridge: atBridge };
}

/* ângulo do braço para um cavalete de ~33 mm (alturas reais de corda) */
function solveNeckAngle() {
  const target = topOuter(0, BODY.bridgeY) + 0.33;
  let lo = 0.0;
  let hi = 0.3;
  for (let it = 0; it < 40; it++) {
    const mid = (lo + hi) / 2;
    setNeckAngle(mid);
    const z = (stringLine(1).bridge.z + stringLine(2).bridge.z) / 2;
    // ângulo maior => braço mais inclinado para trás => cordas mais altas no cavalete
    if (z < target) lo = mid;
    else hi = mid;
  }
  setNeckAngle((lo + hi) / 2);
}
solveNeckAngle();

/* ---------- montagem ---------- */
export function buildProceduralViolin({ textureScale = 1 } = {}) {
  const ribData = ribs();
  const T = createTextures({ scale: textureScale, perimeter: ribData.perimeter });
  const M = createMaterials(T);
  const root = new THREE.Group();
  root.name = 'violino';
  const add = (name, geo, mats, label) => {
    const mesh = new THREE.Mesh(geo, mats);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.label = label || name;
    root.add(mesh);
    return mesh;
  };

  add('tampo', plate('top'), [M.tampo_verniz, M.tampo_cru, M.tampo_verniz, M.madeira_topo], 'Tampo');
  add('fundo', plate('back'), [M.fundo_verniz, M.fundo_cru, M.fundo_verniz], 'Fundo');
  add('faixas', ribData.geo, [M.faixas_verniz, M.madeira_crua], 'Faixas');
  add('barra_harmonica', bassBar(), M.madeira_crua, 'Barra harmônica');
  add('alma', soundPost(), M.madeira_crua, 'Alma');

  // braço + voluta (uma peça), no referencial do braço
  const neckAll = mergeGeometries([neckGeo(), pegboxGeo(), scrollGeo()].map((g) => stripForMerge(g.index ? g.toNonIndexed() : g)));
  neckAll.applyMatrix4(NECK.matrix);
  add('braco_voluta', neckAll, M.bordo_verniz, 'Braço e voluta');

  const fb = fingerboardGeo();
  fb.applyMatrix4(NECK.matrix);
  add('espelho', fb, M.ebano, 'Espelho');
  const nut = nutGeo();
  nut.applyMatrix4(NECK.matrix);
  add('pestana', nut, M.ebano, 'Pestana');

  // cravelhas
  for (let i = 0; i < 4; i++) {
    const peg = pegGeo();
    const side = STR.pegSide[i];
    const W = lerp(0.238, 0.206, (STR.pegY[i] - (NECK.nutY - 0.02)) / (2.06 - NECK.nutY + 0.02));
    const local = new THREE.Matrix4();
    const qSpin = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), 0.35 + i * 0.9);
    const qAxis = new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), side > 0 ? -Math.PI / 2 : Math.PI / 2);
    local.compose(new V3(-side * (0.305 - W / 2 - 0.012), STR.pegY[i], -0.115), qAxis.multiply(qSpin), new V3(1, 1, 1));
    peg.geo.applyMatrix4(local);
    peg.geo.applyMatrix4(NECK.matrix);
    add('cravelha_' + STR.names[i], peg.geo, [M.pau_rosa, M.osso], 'Cravelha ' + STR.names[i].toUpperCase());
  }

  // cordas
  const lines = STR.names.map((_, i) => stringLine(i));
  const bridgeGeo = bridge(lines);
  add('cavalete', bridgeGeo, M.cavalete, 'Cavalete');

  const tp = tailpiece();
  add('estandarte', tp.geo, M.pau_rosa, 'Estandarte');
  add('microafinador', fineTuner(tp), M.niquel, 'Microafinador');
  add('cordao', tailgut(tp), M.nylon, 'Cordão');
  add('rastilho', saddle(), M.ebano, 'Rastilho');
  add('botao', endpin(), [M.ebano, M.osso], 'Botão');
  add('queixeira', chinrest(), [M.ebano_brilho, M.niquel, M.cortica], 'Queixeira');

  const strMats = [M.corda_prata, M.corda_aluminio, M.corda_prata, M.corda_aco];
  const silk = [M.seda_sol, M.seda_re, M.seda_la, M.seda_mi];
  for (let i = 0; i < 4; i++) {
    const g = stringGeo(i, lines[i], tp);
    add('corda_' + STR.names[i], g, [strMats[i], silk[i]], 'Corda ' + STR.names[i].toUpperCase());
  }

  // pivôs no centro de cada peça
  root.children.forEach((m) => {
    if (!m.isMesh) return;
    m.geometry.computeBoundingBox();
    const c = m.geometry.boundingBox.getCenter(new V3());
    m.geometry.translate(-c.x, -c.y, -c.z);
    m.position.copy(c);
  });

  // marcos para o alinhamento com a foto
  const lm = (name, p) => {
    const o = new THREE.Object3D();
    o.name = 'lm_' + name;
    o.position.copy(p);
    root.add(o);
  };
  lm('scrollTop', neckToBody(0, NECK.E[0] + NECK.R0 * Math.exp(-NECK.k * Math.PI / 2), NECK.E[1]));
  lm('nut', neckToBody(0, NECK.nutY, FB.top(0, NECK.nutY)));
  lm('fbEnd', neckToBody(0, NECK.fbEndY, FB.top(0, NECK.fbEndY)));
  lm('bodyTop', new V3(0, BODY.yTop, BODY.ribH + BODY.edge));
  lm('upperL', new V3(-0.845, 1.17, BODY.ribH * 0.6));
  lm('upperR', new V3(0.845, 1.17, BODY.ribH * 0.6));
  lm('lowerL', new V3(-1.036, -0.95, BODY.ribH * 0.6));
  lm('lowerR', new V3(1.036, -0.95, BODY.ribH * 0.6));
  lm('bridge', new V3(0, BODY.bridgeY, (lines[1].bridge.z + lines[2].bridge.z) / 2));
  lm('tailTop', new V3(0, tp.yTop, tp.zTop));
  lm('bodyBottom', new V3(0, BODY.yBot, BODY.ribH + BODY.edge));
  lm('center', new V3(0, 0, BODY.ribH / 2));
  return root;
}

function pegGeo() {
  // perfil ao longo de Y (0 = ponta)
  const prof = [
    [0.0001, 0], [0.021, 0.0], [0.022, 0.01], [0.034, 0.3], [0.05, 0.305], [0.052, 0.318], [0.04, 0.325], [0.042, 0.345],
    [0.05, 0.36], [0.07, 0.385], [0.092, 0.42], [0.102, 0.465], [0.098, 0.51], [0.082, 0.55], [0.055, 0.583], [0.025, 0.6], [0.0001, 0.603],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(prof, 28);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const f = lerp(1, 0.36, sstep(0.345, 0.4, y));
    pos.setZ(i, pos.getZ(i) * f);
  }
  g.computeVertexNormals();
  const pips = [];
  for (const sz of [1, -1]) {
    const s = new THREE.SphereGeometry(0.017, 14, 10);
    s.scale(1, 1, 0.5);
    s.translate(0, 0.468, sz * 0.102 * 0.36);
    pips.push(s);
  }
  return { geo: multi([g.toNonIndexed(), mergeSame(pips)]) };
}

function bridge(lines) {
  const yb = BODY.bridgeY;
  const foot = (x) => topOuter(x, yb) - 0.0015;
  const zc = topOuter(0, yb);
  // arco superior pelas alturas das cordas (+ extremidades)
  const xs = lines.map((l) => l.bridge.x);
  const zs = lines.map((l) => l.bridge.z - 0.006);
  const topZ = (x) => {
    // interpolação quadrática pelos quatro pontos (mínimos quadrados)
    let A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    let b = [0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const r = [1, xs[i], xs[i] * xs[i]];
      for (let a = 0; a < 3; a++) {
        b[a] += r[a] * zs[i];
        for (let c = 0; c < 3; c++) A[a][c] += r[a] * r[c];
      }
    }
    const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(A);
    const co = [0, 1, 2].map((k) => det(A.map((row, i) => row.map((v, j) => (j === k ? b[i] : v)))) / D);
    return co[0] + co[1] * x + co[2] * x * x;
  };
  const s = new THREE.Shape();
  const P = (x, z) => [x, z];
  const pts = [];
  for (let i = 0; i <= 6; i++) {
    const x = lerp(-0.205, -0.1, i / 6);
    pts.push(P(x, foot(x)));
  }
  const fz = foot(0.1);
  pts.push(P(-0.088, fz + 0.03), P(-0.06, zc + 0.052), P(-0.03, zc + 0.062), P(0, zc + 0.065), P(0.03, zc + 0.062), P(0.06, zc + 0.052), P(0.088, fz + 0.03));
  for (let i = 0; i <= 6; i++) {
    const x = lerp(0.1, 0.205, i / 6);
    pts.push(P(x, foot(x)));
  }
  const side = (sx) => {
    const r = [];
    const zt = topZ(sx * 0.19);
    r.push(P(sx * 0.203, foot(0.205) + 0.014), P(sx * 0.188, zc + 0.04), P(sx * 0.163, zc + 0.08), P(sx * 0.148, zc + 0.12), P(sx * 0.15, zc + 0.155),
      P(sx * 0.163, zt - 0.075), P(sx * 0.152, zt - 0.06), P(sx * 0.156, zt - 0.045), P(sx * 0.178, zt - 0.03), P(sx * 0.19, zt - 0.012));
    return r;
  };
  pts.push(...side(1));
  for (let i = 0; i <= 30; i++) {
    const x = lerp(0.19, -0.19, i / 30);
    pts.push(P(x, topZ(x)));
  }
  pts.push(...side(-1).reverse());
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  // coração
  const hc = zc + 0.15;
  const heart = new THREE.Path();
  heart.moveTo(0, hc - 0.03);
  heart.bezierCurveTo(0.012, hc - 0.012, 0.03, hc - 0.002, 0.03, hc + 0.014);
  heart.bezierCurveTo(0.03, hc + 0.032, 0.008, hc + 0.034, 0, hc + 0.02);
  heart.bezierCurveTo(-0.008, hc + 0.034, -0.03, hc + 0.032, -0.03, hc + 0.014);
  heart.bezierCurveTo(-0.03, hc - 0.002, -0.012, hc - 0.012, 0, hc - 0.03);
  s.holes.push(heart);
  // rins
  for (const sx of [1, -1]) {
    const k = new THREE.Path();
    k.absellipse(sx * 0.088, zc + 0.175, 0.03, 0.011, 0, Math.PI * 2, sx > 0, sx * 0.75);
    s.holes.push(k);
  }
  const depth = 0.042;
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 18 });
  g.translate(0, 0, -depth / 2);
  const pos = g.attributes.position;
  const ztop = topZ(0);
  for (let i = 0; i < pos.count; i++) {
    const h = clamp01((pos.getY(i) - zc) / (ztop - zc));
    pos.setZ(i, pos.getZ(i) * lerp(1, 0.32, Math.pow(h, 0.9)));
  }
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.2, uv.getY(i) * 2.2);
  g.rotateX(Math.PI / 2);
  g.translate(0, yb, 0);
  g.computeVertexNormals();
  return g;
}

function tailpiece() {
  const yTop = -0.62;
  const yBot = -1.71;
  const L = yTop - yBot;
  const s = new THREE.Shape();
  const pts = [];
  const half = (t) => lerp(0.198, 0.085, Math.pow(t, 0.9)) - 0.018 * Math.sin(Math.PI * t);
  const N = 30;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    pts.push([half(t), yTop - t * L]);
  }
  // fundo arredondado
  for (let i = 1; i < 12; i++) {
    const a = (i / 12) * Math.PI;
    pts.push([0.085 * Math.cos(a), yBot - 0.03 * Math.sin(a)]);
  }
  for (let i = N; i >= 0; i--) {
    const t = i / N;
    pts.push([-half(t), yTop - t * L]);
  }
  // topo em arco
  for (let i = 1; i < 14; i++) {
    const x = lerp(-0.198, 0.198, i / 14);
    pts.push([x, yTop + 0.03 * (1 - Math.pow(x / 0.198, 2))]);
  }
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  const th = 0.06;
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 3, curveSegments: 12 });
  const zTopEnd = topOuter(0, yTop) + 0.075;
  const zBotEnd = topOuter(0, yBot) + 0.085;
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = clamp01((yTop - y) / L);
    const hw = Math.max(0.06, half(t));
    const crown = z > th * 0.5 ? 0.028 * (1 - Math.pow(Math.min(1, Math.abs(x) / hw), 2)) : 0;
    pos.setZ(i, lerp(zTopEnd, zBotEnd, t) + z + crown);
  }
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * 1.5);
  g.computeVertexNormals();
  return { geo: g, yTop, yBot, zTop: zTopEnd + th + 0.028 + 0.012, zBot: zBotEnd, holeZ: (x) => zTopEnd + th + 0.012 + 0.028 * (1 - Math.pow(x / 0.198, 2)) };
}

function fineTuner(tp) {
  const x = 0.15;
  const y = tp.yTop - 0.09;
  const z = tp.holeZ(x);
  const parts = [];
  const body = new THREE.BoxGeometry(0.045, 0.11, 0.035);
  body.translate(x, y, z + 0.016);
  parts.push(body);
  const screw = new THREE.CylinderGeometry(0.014, 0.014, 0.07, 16);
  screw.rotateX(Math.PI / 2);
  screw.translate(x, y + 0.03, z + 0.06);
  parts.push(screw);
  const head = new THREE.CylinderGeometry(0.024, 0.024, 0.014, 20);
  head.rotateX(Math.PI / 2);
  head.translate(x, y + 0.03, z + 0.098);
  parts.push(head);
  const lever = new THREE.BoxGeometry(0.02, 0.15, 0.012);
  lever.translate(x, y - 0.02, z - 0.025);
  parts.push(lever);
  return mergeSame(parts);
}

function tailgut(tp) {
  const strands = [];
  for (const sx of [-1, 1]) {
    const pts = [
      new V3(sx * 0.035, tp.yBot + 0.05, tp.zBot + 0.02),
      new V3(sx * 0.04, tp.yBot - 0.02, tp.zBot - 0.005),
      new V3(sx * 0.045, BODY.yBot + 0.03, BODY.ribH + BODY.edge + 0.058),
      new V3(sx * 0.045, BODY.yBot - 0.025, BODY.ribH + BODY.edge + 0.03),
      new V3(sx * 0.04, BODY.yBot - 0.05, BODY.ribH * 0.5 + 0.03),
      new V3(sx * 0.01, BODY.yBot - 0.06, BODY.ribH * 0.5),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    strands.push(new THREE.TubeGeometry(curve, 40, 0.011, 8, false));
  }
  return mergeSame(strands);
}

function saddle() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.085, 0);
  s.lineTo(0.085, 0.035);
  s.quadraticCurveTo(0.08, 0.06, 0.05, 0.06);
  s.lineTo(0.03, 0.06);
  s.quadraticCurveTo(0, 0.06, 0, 0.03);
  s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 });
  const pos = g.attributes.position;
  const z0 = BODY.ribH + BODY.edge - 0.004;
  for (let i = 0; i < pos.count; i++) {
    const sx = pos.getX(i);
    const sy = pos.getY(i);
    const sz = pos.getZ(i);
    pos.setXYZ(i, sz - 0.17, BODY.yBot - 0.005 + sx, z0 + sy);
  }
  g.computeVertexNormals();
  return g;
}

function endpin() {
  const prof = [[0.0001, 0], [0.03, 0], [0.03, 0.04], [0.052, 0.045], [0.056, 0.06], [0.05, 0.072], [0.06, 0.09], [0.066, 0.115], [0.058, 0.14], [0.035, 0.16], [0.0001, 0.165]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(prof, 28);
  const pip = new THREE.SphereGeometry(0.018, 12, 8);
  pip.translate(0, 0.164, 0);
  const geo = multi([g.toNonIndexed(), pip.toNonIndexed()]);
  geo.rotateX(Math.PI);
  geo.translate(0, BODY.yBot + 0.03, BODY.ribH * 0.5);
  return geo;
}

function chinrest() {
  const cx = -0.52;
  const cy = -1.45;
  const rx = 0.44;
  const ry = 0.31;
  const rot = 0.22;
  // base acima do tampo em toda a área
  let zMax = 0;
  for (let a = 0; a < 24; a++)
    for (let r = 0; r <= 1; r += 0.25) {
      const x = cx + Math.cos(a / 3.82) * rx * r;
      const y = cy + Math.sin(a / 3.82) * ry * r;
      if (Math.abs(x) < halfWidth(y)) zMax = Math.max(zMax, topOuter(x, y));
    }
  const z0 = zMax + 0.012;
  const prof = [
    [0.0, 0.13], [0.3, 0.128], [0.55, 0.138], [0.72, 0.158], [0.82, 0.172], [0.9, 0.17], [0.96, 0.15], [1.0, 0.11], [1.0, 0.06], [0.97, 0.03], [0.9, 0.02], [0.6, 0.02], [0.0, 0.02],
  ];
  const Nt = 72;
  const P = [];
  const U = [];
  const I = [];
  const outline = (th) => {
    // elipse com leve reentrância do lado do estandarte
    const kid = 1 - 0.13 * Math.exp(-Math.pow((((th - 0.15) + Math.PI) % (Math.PI * 2)) - Math.PI, 2) / 0.35);
    const ex = Math.cos(th) * rx * kid;
    const ey = Math.sin(th) * ry * kid;
    return [ex * Math.cos(rot) - ey * Math.sin(rot), ex * Math.sin(rot) + ey * Math.cos(rot)];
  };
  for (let t = 0; t <= Nt; t++) {
    const th = (t / Nt) * Math.PI * 2;
    const [ox, oy] = outline(th);
    prof.forEach(([r, h], k) => {
      P.push(cx + ox * r, cy + oy * r, z0 + h);
      U.push((ox * r + h * 0.3) * 1.6, (oy * r) * 1.6);
    });
  }
  const row = prof.length;
  for (let t = 0; t < Nt; t++)
    for (let k = 0; k < row - 1; k++) {
      const a = t * row + k;
      const b = a + 1;
      const c = a + row + 1;
      const d = a + row;
      I.push(a, b, c, a, c, d);
    }
  const cup = buildGeo(P, U, I);
  // garras metálicas (presas às faixas) e cortiças
  const metal = [];
  const cork = [];
  for (const yy of [-1.24, -1.56]) {
    const xe = -halfWidth(yy) - 0.005;
    metal.push(cylinderBetween(new V3(xe, yy, -0.07), new V3(xe, yy, z0 + 0.03), 0.014, 14));
    metal.push(cylinderBetween(new V3(xe, yy, -0.07), new V3(xe + 0.1, yy, -0.07), 0.012, 10));
    metal.push(cylinderBetween(new V3(xe, yy, z0 + 0.03), new V3(xe + 0.09, yy, z0 + 0.03), 0.012, 10));
    const xc = xe + 0.08;
    cork.push(cylinderBetween(new V3(xc, yy, topOuter(xc, yy) - 0.004), new V3(xc, yy, z0 + 0.025), 0.035, 16));
  }
  return multi([cup.toNonIndexed(), mergeSame(metal), mergeSame(cork)]);
}

function stringGeo(i, line, tp) {
  const r = STR.radius[i];
  const segs = [];
  const silks = [];
  const tail = new V3(STR.tailX[i], tp.yTop - 0.025, tp.holeZ(STR.tailX[i]) - 0.004);
  const peg = neckToBody(STR.nutX[i] * 0.6, STR.pegY[i], -0.09);
  const nutIn = neckToBody(STR.nutX[i], NECK.nutY + 0.04, FB.top(STR.nutX[i], NECK.nutY) + 0.004);
  segs.push(cylinderBetween(line.nut, line.bridge, r, 8));
  segs.push(cylinderBetween(line.bridge, tail, r, 8));
  segs.push(cylinderBetween(nutIn, line.nut, r, 8));
  segs.push(cylinderBetween(peg, nutIn, r, 8));
  // seda colorida nas pontas
  const dirT = new V3().subVectors(line.bridge, tail).normalize();
  silks.push(cylinderBetween(tail, tail.clone().addScaledVector(dirT, 0.12), r * 1.6, 8));
  const dirP = new V3().subVectors(nutIn, peg).normalize();
  silks.push(cylinderBetween(peg, peg.clone().addScaledVector(dirP, 0.1), r * 1.6, 8));
  return multi([mergeSame(segs), mergeSame(silks)]);
}

export { NECK, STR, BODY };
