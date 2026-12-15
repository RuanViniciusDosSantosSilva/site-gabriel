/*
 * Geometria-base do violino (unidades: 1 = 10 cm).
 * Eixos do corpo: Y = comprimento (voluta em +Y), X = largura, Z = frente (tampo em +Z).
 * Proporções de um violino 4/4 (corpo de 356 mm, bojos de 168/110/206 mm).
 */
import * as THREE from 'three';

export const BODY = {
  yTop: 1.78,
  yBot: -1.8,
  ribH: 0.305, // altura das faixas
  edge: 0.035, // espessura da borda dos tampos
  overhang: 0.025, // tampo/fundo passam das faixas
  archTop: 0.145, // altura do arqueamento do tampo
  archBack: 0.135,
  plateT: 0.028,
  bridgeY: -0.17, // posição do cavalete (entalhes dos f)
};

/* Meio contorno (lado direito, x >= 0), de cima para baixo; y monotônico. */
const OUTLINE_PTS = [
  [0.0, 1.78], [0.28, 1.765], [0.52, 1.71], [0.7, 1.6], [0.8, 1.44], [0.84, 1.26], [0.84, 1.08], [0.8, 0.9],
  [0.745, 0.76], [0.705, 0.66], [0.712, 0.58], [0.735, 0.535], [0.7, 0.508],
  [0.63, 0.46], [0.578, 0.36], [0.553, 0.22], [0.551, 0.08], [0.568, -0.06], [0.618, -0.17],
  [0.7, -0.235], [0.8, -0.265], [0.796, -0.31],
  [0.862, -0.4], [0.95, -0.56], [1.008, -0.75], [1.034, -0.95], [1.02, -1.15], [0.962, -1.36], [0.842, -1.55],
  [0.64, -1.7], [0.34, -1.782], [0.0, -1.8],
];

let _half = null;
function buildHalf() {
  const curve = new THREE.CatmullRomCurve3(OUTLINE_PTS.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  const pts = curve.getSpacedPoints(1600).map((p) => [Math.max(0, p.x), p.y]);
  // força y estritamente decrescente
  for (let i = 1; i < pts.length; i++) if (pts[i][1] >= pts[i - 1][1]) pts[i][1] = pts[i - 1][1] - 1e-5;
  pts[0] = [0, BODY.yTop];
  pts[pts.length - 1] = [0, BODY.yBot];
  _half = pts;
  return pts;
}
export function halfOutline() {
  return _half || buildHalf();
}

/* Meia largura do tampo em função de y (busca binária no contorno). */
export function halfWidth(y) {
  const p = halfOutline();
  if (y >= p[0][1]) return 0;
  if (y <= p[p.length - 1][1]) return 0;
  let lo = 0;
  let hi = p.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (p[m][1] > y) lo = m;
    else hi = m;
  }
  const t = (y - p[lo][1]) / (p[hi][1] - p[lo][1]);
  return p[lo][0] + (p[hi][0] - p[lo][0]) * t;
}

/* Contorno completo fechado (sentido anti-horário visto de frente). */
export function fullOutline(step = 1) {
  const h = halfOutline();
  const right = [];
  for (let i = 0; i < h.length; i += step) right.push(h[i]);
  if (right[right.length - 1] !== h[h.length - 1]) right.push(h[h.length - 1]);
  // desce pelo lado direito (x>0) e sobe pelo esquerdo (x<0)
  const left = right
    .slice(1, -1)
    .reverse()
    .map(([x, y]) => [-x, y]);
  return right.concat(left);
}

/* Contorno deslocado para dentro (para as faixas). */
export function offsetOutline(d, step = 4) {
  const pts = fullOutline(step);
  const n = pts.length;
  const out = [];
  // orientação: área com sinal
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % n];
    area += x1 * y2 - x2 * y1;
  }
  const sgn = area > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    // normal para dentro
    const nx = -ty * sgn;
    const ny = tx * sgn;
    out.push([pts[i][0] + nx * d, pts[i][1] + ny * d]);
  }
  return out;
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* Arqueamento normalizado 0..1 (perfil transversal com "canal" junto à borda). */
export function arch(x, y) {
  const hw = halfWidth(y);
  if (hw <= 1e-6) return 0;
  const s = Math.min(1, Math.abs(x) / hw);
  const cross = Math.pow((Math.cos(Math.PI * s) + 1) / 2, 0.82);
  const t = Math.min(1, Math.abs((y + 0.01) / 1.79));
  const lon = Math.pow(Math.max(0, 1 - Math.pow(t, 2.6)), 0.85);
  return cross * lon;
}

export function plateThickness(x, y) {
  const hw = halfWidth(y);
  const s = hw > 1e-6 ? Math.min(1, Math.abs(x) / hw) : 1;
  return BODY.plateT + (BODY.edge - BODY.plateT) * smooth(0.82, 1, s);
}

/* Superfícies (z) */
export const topOuter = (x, y) => BODY.ribH + BODY.edge + BODY.archTop * arch(x, y);
export const topInner = (x, y) => topOuter(x, y) - plateThickness(x, y);
export const backOuter = (x, y) => -BODY.edge - BODY.archBack * arch(x, y);
export const backInner = (x, y) => backOuter(x, y) + plateThickness(x, y);

/* ---------- Furos em "f" (lado agudo, x > 0; o grave é espelhado) ---------- */
function bez(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return [
    u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
    u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
  ];
}

let _fhole = null;
export function fHolePolygon(side = 1) {
  if (!_fhole) _fhole = buildFHole();
  return side > 0 ? _fhole : _fhole.map(([x, y]) => [-x, y]).reverse();
}

function buildFHole() {
  const P0 = [0.222, 0.235];
  const P1 = [0.22, 0.02];
  const P2 = [0.465, -0.22];
  const P3 = [0.485, -0.47];
  const N = 90;
  const center = [];
  for (let i = 0; i <= N; i++) center.push(bez(P0, P1, P2, P3, i / N));
  const width = (t) => {
    // haste fina nas pontas, mais larga no meio
    const base = 0.011 + 0.024 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.04) / 0.92))), 1.4);
    return base;
  };
  const sideA = [];
  const sideB = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = center[Math.max(0, i - 1)];
    const b = center[Math.min(N, i + 1)];
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    const l = Math.hypot(tx, ty);
    tx /= l;
    ty /= l;
    const nx = -ty;
    const ny = tx;
    let w = width(t) / 2;
    // entalhes (marcam a linha do cavalete)
    const notch = Math.exp(-Math.pow((t - 0.56) / 0.012, 2)) * 0.016;
    sideA.push([center[i][0] + nx * (w + notch), center[i][1] + ny * (w + notch)]);
    sideB.push([center[i][0] - nx * (w + notch), center[i][1] - ny * (w + notch)]);
  }
  const eyeU = { c: [P0[0] - 0.018, P0[1] + 0.004], r: 0.03 };
  const eyeL = { c: [P3[0] + 0.02, P3[1] - 0.006], r: 0.04 };
  const inside = (p, e) => Math.hypot(p[0] - e.c[0], p[1] - e.c[1]) < e.r;
  const A = sideA.filter((p) => !inside(p, eyeU) && !inside(p, eyeL));
  const B = sideB.filter((p) => !inside(p, eyeU) && !inside(p, eyeL));
  const arc = (e, from, to, dir) => {
    const a0 = Math.atan2(from[1] - e.c[1], from[0] - e.c[0]);
    let a1 = Math.atan2(to[1] - e.c[1], to[0] - e.c[0]);
    if (dir > 0) while (a1 <= a0) a1 += Math.PI * 2;
    else while (a1 >= a0) a1 -= Math.PI * 2;
    const out = [];
    const n = 28;
    for (let i = 1; i < n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      out.push([e.c[0] + Math.cos(a) * e.r, e.c[1] + Math.sin(a) * e.r]);
    }
    return out;
  };
  // A desce, contorna o olho inferior, B sobe, contorna o olho superior
  const Brev = B.slice().reverse();
  let poly = [...A];
  const lowerArcCandidates = [arc(eyeL, A[A.length - 1], Brev[0], 1), arc(eyeL, A[A.length - 1], Brev[0], -1)];
  poly = poly.concat(longest(lowerArcCandidates));
  poly = poly.concat(Brev);
  const upperArcCandidates = [arc(eyeU, Brev[Brev.length - 1], A[0], 1), arc(eyeU, Brev[Brev.length - 1], A[0], -1)];
  poly = poly.concat(longest(upperArcCandidates));
  // garante sentido anti-horário
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    area += x1 * y2 - x2 * y1;
  }
  if (area < 0) poly.reverse();
  return poly;
}
function longest(cands) {
  // o arco que contorna o olho "por fora" é o mais longo
  return cands[0].length && cands[1].length ? (arcLen(cands[0]) > arcLen(cands[1]) ? cands[0] : cands[1]) : cands[0];
}
function arcLen(a) {
  let s = 0;
  for (let i = 1; i < a.length; i++) s += Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]);
  return s;
}

/* Mapeamento UV dos tampos (mesmo para textura e geometria) */
export const PLATE_UV = { x0: -1.1, x1: 1.1, y0: -1.85, y1: 1.85 };
export const plateU = (x) => (x - PLATE_UV.x0) / (PLATE_UV.x1 - PLATE_UV.x0);
export const plateV = (y) => (y - PLATE_UV.y0) / (PLATE_UV.y1 - PLATE_UV.y0);
