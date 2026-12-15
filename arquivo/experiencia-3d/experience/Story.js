/*
 * Narrativa da desmontagem: cada momento do conteúdo (site/conteudo/momentos.json) é ligado a um
 * preset de coreografia (src/config/story.js). Para um valor contínuo de scroll s (0..n), esta classe
 * calcula — sempre de forma determinística, então funciona igual indo e voltando:
 *   - a pose do violino (movimento de câmera) entre as composições dos momentos;
 *   - o deslocamento/rotação de cada peça (revelação -> repouso -> remontagem no final);
 *   - o estado de cada fotografia (plano 3D com máscara) e de cada bloco de texto ancorado nela.
 */
import * as THREE from 'three';
import { PRESETS, PHASES, OUTRO_POSE } from '../config/story.js';
import { HERO } from '../config/site.js';
import { fullOutline, PLATE_UV, BODY } from '../violin/shape.js';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const range = (u, r) => clamp01((u - r[0]) / (r[1] - r[0]));
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const out3 = (t) => 1 - Math.pow(1 - t, 3);
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const MASKS = { cortina: 0, diagonal: 1, vertical: 2, silhueta: 3, iris: 4 };

/* ---------- shader das fotografias ---------- */
const vert = /* glsl */ `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const frag = /* glsl */ `
  uniform sampler2D map; uniform sampler2D uSil;
  uniform float uImgAspect, uPlaneAspect, uMask, uOpacity, uKen, uType, uExit, uTime;
  uniform vec2 uDir; uniform vec3 uGlow;
  varying vec2 vUv;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  void main(){
    // cobre a moldura (como object-fit: cover) + leve zoom lento (Ken Burns)
    float r = uImgAspect / uPlaneAspect;
    vec2 sc = r > 1.0 ? vec2(1.0 / r, 1.0) : vec2(1.0, r);
    vec2 uv = (vUv - 0.5) * sc / uKen + 0.5;
    vec3 c = texture2D(map, uv).rgb;
    float m = 0.0; float glow = 0.0;
    vec2 q = vUv - 0.5;
    if (uType < 0.5) {
      // cortina: faixas verticais que se abrem do centro para fora (as cordas se afastando)
      float N = 7.0;
      float idx = floor(vUv.x * N);
      float b = fract(vUv.x * N) - 0.5;
      float st = abs(idx - (N - 1.0) * 0.5) / ((N - 1.0) * 0.5);
      float p = clamp(uMask * 1.5 - st * 0.5, 0.0, 1.0);
      float w = p * 0.5;
      m = 1.0 - smoothstep(w - 0.015, w + 0.004, abs(b));
      m = max(m, step(0.999, p));
      glow = (1.0 - smoothstep(0.0, 0.025, abs(abs(b) - w))) * step(0.001, p) * (1.0 - p);
    } else if (uType < 2.5) {
      // varredura (diagonal ou vertical) na direção do movimento da peça
      vec2 d = normalize(uDir);
      float x = dot(q, d) / (0.5 * (abs(d.x) + abs(d.y)));
      float th = mix(-1.15, 1.15, uMask);
      float n = (hash(floor(vUv * vec2(160.0, 90.0))) - 0.5) * 0.02;
      m = 1.0 - smoothstep(th - 0.05, th + 0.01, x + n);
      glow = exp(-abs(x - th) * 26.0) * (1.0 - smoothstep(0.85, 1.0, uMask));
    } else if (uType < 3.5) {
      // silhueta do violino (a foto fica dentro do corpo) + abertura radial
      float s = texture2D(uSil, vUv).a;
      float rr = length(q * vec2(uPlaneAspect, 1.0)) * 1.6;
      float g = uMask * 1.45;
      m = s * (1.0 - smoothstep(g - 0.35, g, rr)) * smoothstep(0.0, 0.35, uMask);
      c *= 0.82 + 0.18 * smoothstep(1.0, 0.2, rr); // sombra interna da caixa
      glow = s * exp(-abs(rr - g) * 18.0) * (1.0 - smoothstep(0.8, 1.0, uMask)) * 0.6;
    } else {
      // íris circular
      float rr = length(q * vec2(uPlaneAspect, 1.0) / max(uPlaneAspect, 1.0));
      float R = uMask * 0.5;
      m = 1.0 - smoothstep(R - 0.006, R + 0.002, rr);
      glow = exp(-abs(rr - R) * 90.0) * step(0.001, uMask) * (1.0 - smoothstep(0.85, 1.0, uMask));
    }
    // tratamento editorial: leve aquecimento, vinheta e grão
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, 1.0 - uExit * 0.6);
    c *= vec3(1.03, 1.0, 0.95);
    c *= 1.0 - 0.28 * smoothstep(0.35, 0.75, length(q));
    c += (hash(vUv * 900.0 + uTime) - 0.5) * 0.035;
    c += uGlow * glow;
    gl_FragColor = vec4(c, clamp(m, 0.0, 1.0) * uOpacity);
    #include <colorspace_fragment>
  }
`;

/* moldura provisória (elegante, claramente identificada) — some quando a foto real é carregada */
function placeholderTexture(aspect, idx, id, rotulo) {
  const H = 1100;
  const W = Math.round(H * aspect);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const bg = g.createRadialGradient(W * 0.38, H * 0.32, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
  bg.addColorStop(0, '#5a3a20');
  bg.addColorStop(0.5, '#2a1b10');
  bg.addColorStop(1, '#120c08');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // véu de luz quente
  const glow = g.createRadialGradient(W * 0.7, H * 0.75, 0, W * 0.7, H * 0.75, H * 0.6);
  glow.addColorStop(0, 'rgba(217,130,43,0.16)');
  glow.addColorStop(1, 'rgba(217,130,43,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  // grão
  const img = g.getImageData(0, 0, W, H);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 7;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  g.textAlign = 'center';
  g.fillStyle = 'rgba(201,164,108,0.62)';
  g.font = `300 ${Math.round(H * 0.2)}px "Cormorant Garamond", Georgia, serif`;
  g.fillText(ROMAN[idx] || String(idx + 1), W / 2, H * 0.52);
  g.fillStyle = 'rgba(241,235,225,0.5)';
  g.font = `500 ${Math.round(H * 0.017)}px Manrope, system-ui, sans-serif`;
  const spaced = (s) => s.toUpperCase().split('').join(String.fromCharCode(8202));
  g.fillText(spaced('Fotografia de Gabriel'), W / 2, H * 0.6);
  g.fillStyle = 'rgba(241,235,225,0.3)';
  g.fillText(spaced(id + ' · ' + rotulo), W / 2, H * 0.635);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* máscara da silhueta do corpo (mesmo mapeamento dos tampos) */
let _sil = null;
function silhouetteTexture() {
  if (_sil) return _sil;
  const W = 440;
  const H = 740;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const pts = fullOutline(3).map(([x, y]) => [((x - PLATE_UV.x0) / (PLATE_UV.x1 - PLATE_UV.x0)) * W, (1 - (y - PLATE_UV.y0) / (PLATE_UV.y1 - PLATE_UV.y0)) * H]);
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = '#fff';
  g.fill();
  // recua um pouco da borda (fica dentro das faixas)
  g.globalCompositeOperation = 'destination-out';
  g.lineWidth = (0.05 / (PLATE_UV.x1 - PLATE_UV.x0)) * W * 2;
  g.stroke();
  _sil = new THREE.CanvasTexture(c);
  return _sil;
}

class StoryPhoto {
  constructor(preset, mode, idx, cfg) {
    const inside = !!preset.inside;
    this.inside = inside;
    this.preset = preset;
    this.aspect = inside ? (PLATE_UV.x1 - PLATE_UV.x0) / (PLATE_UV.y1 - PLATE_UV.y0) : null;
    this.uniforms = {
      map: { value: null },
      uSil: { value: inside ? silhouetteTexture() : null },
      uImgAspect: { value: 1 },
      uPlaneAspect: { value: 1 },
      uMask: { value: 0 },
      uOpacity: { value: 0 },
      uKen: { value: 1 },
      uType: { value: MASKS[preset.mask] ?? 1 },
      uExit: { value: 0 },
      uTime: { value: 0 },
      uDir: { value: new THREE.Vector2(...(preset.dir || [1, 0])) },
      uGlow: { value: new THREE.Color(0.95, 0.68, 0.36).multiplyScalar(0.9) },
    };
    const mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    this.mesh.name = 'foto_' + cfg.id;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.setPlaceholder(idx, cfg);
    if (cfg.foto) this.load(cfg.foto);
  }

  setPlaceholder(idx, cfg) {
    const a = this.inside ? this.aspect : this.preset.desktop.photo.aspect;
    this.uniforms.map.value = placeholderTexture(a, idx, cfg.id, this.preset.rotulo);
    this.uniforms.uImgAspect.value = a;
  }

  load(url) {
    new THREE.TextureLoader().load(
      url,
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        this.uniforms.map.value = t;
        this.uniforms.uImgAspect.value = t.image.width / t.image.height;
      },
      undefined,
      () => console.warn('[momentos] não foi possível carregar a foto:', url)
    );
  }
}

export class Story {
  constructor({ content, layer, rig, scene }) {
    this.content = content;
    this.layer = layer;
    this.rig = rig;
    this.scene = scene;
    this.moments = [];
    this.owner = new Map();
    this.tmp = new THREE.Vector3();
  }

  get count() {
    return this.moments.length;
  }

  build() {
    const list = (this.content.momentos || []).filter((m) => PRESETS[m.peca]);
    list.forEach((cfg, i) => {
      const preset = PRESETS[cfg.peca];
      const photo = new StoryPhoto(preset, 'desktop', i, cfg);
      const el = this.buildText(cfg, preset, i);
      this.moments.push({ cfg, preset, photo, el, index: i });
    });
    // quais peças se movem em qual momento (dependências: o tampo só abre sem cordas/cavalete)
    const seen = new Set();
    this.moments.forEach((m, j) => {
      const req = m.preset.requires || [];
      for (const r of req) {
        if (!seen.has(r)) for (const e of PRESETS[r].parts) if (!this.owner.has(e.n)) this.owner.set(e.n, { j, e });
      }
      for (const e of m.preset.parts) if (!this.owner.has(e.n)) this.owner.set(e.n, { j, e });
      seen.add(m.cfg.peca);
    });
  }

  /* fotos: planos de câmera ficam na cena; a foto "dentro do corpo" vai presa ao modelo */
  attach() {
    for (const m of this.moments) {
      if (m.photo.inside) {
        const mesh = m.photo.mesh;
        mesh.scale.set(PLATE_UV.x1 - PLATE_UV.x0, PLATE_UV.y1 - PLATE_UV.y0, 1);
        mesh.position.set(0, 0, BODY.ribH * 0.86);
        this.rig.model.add(mesh);
      } else {
        this.scene.add(m.photo.mesh);
      }
    }
  }

  buildText(cfg, preset, i) {
    const el = document.createElement('article');
    el.className = 'moment';
    el.dataset.momentId = cfg.id;
    const esc = (s) => String(s || '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
    el.innerHTML = `
      <p class="moment__eyebrow ln"><span><b>${ROMAN[i] || i + 1}</b>${esc(preset.rotulo)}</span></p>
      <h2 class="moment__title ln"><span>${esc(cfg.titulo)}</span></h2>
      <p class="moment__text ln"><span>${esc(cfg.texto)}</span></p>`;
    this.layer.appendChild(el);
    el._lines = [...el.querySelectorAll('.ln > span')];
    return el;
  }

  /* ---------- pose do violino (câmera) ---------- */
  key(k, mode) {
    if (k <= 0) {
      const h = HERO[mode];
      return { pos: h.position, euler: h.euler };
    }
    const m = this.moments[Math.min(k, this.count) - 1];
    return m.preset[mode].root;
  }

  pose(s, outro, mode, outPos, outQuat) {
    const n = this.count;
    let a;
    let b;
    let t;
    if (n === 0) {
      a = b = this.key(0, mode);
      t = 0;
    } else {
      const i = Math.max(0, Math.min(n - 1, Math.floor(s)));
      const u = clamp01(s - i);
      a = this.key(i, mode);
      b = this.key(i + 1, mode);
      t = inOut(range(u, PHASES.compose));
    }
    const qa = new THREE.Quaternion().setFromEuler(new THREE.Euler(...a.euler, 'YXZ'));
    const qb = new THREE.Quaternion().setFromEuler(new THREE.Euler(...b.euler, 'YXZ'));
    outPos.fromArray(a.pos).lerp(this.tmp.fromArray(b.pos), t);
    outQuat.slerpQuaternions(qa, qb, t);
    if (outro > 0) {
      const o = OUTRO_POSE[mode];
      const k = inOut(clamp01(outro / 0.7));
      outPos.lerp(this.tmp.fromArray(o.pos), k);
      outQuat.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.euler, 'YXZ')), k);
    }
  }

  /* ---------- peças ---------- */
  poseOf(k, mode) {
    const key = k <= this.count ? this.key(k, mode) : OUTRO_POSE[mode];
    return { pos: new THREE.Vector3().fromArray(key.pos), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(...key.euler, 'YXZ')) };
  }

  /* converte um alvo de tela [x, y, profundidade] numa posição local (deslocamento a partir do repouso) */
  screenToOffset(target, pose, restP, T, aspect) {
    const [x, y, d] = target;
    const w = new THREE.Vector3(x * T * aspect * d, y * T * d, -d);
    w.sub(pose.pos).applyQuaternion(pose.quat.clone().invert()).add(this.rig.center);
    return w.sub(restP);
  }

  parts(s, outro, { mode, T, aspect }) {
    const back = 1 - inOut(clamp01(outro / 0.7)); // remontagem no encerramento
    const states = {};
    const follows = [];
    const poses = new Map();
    const pose = (k) => {
      if (!poses.has(k)) poses.set(k, this.poseOf(k, mode));
      return poses.get(k);
    };
    for (const [name, { j, e }] of this.owner) {
      if (e.follow) {
        follows.push([name, e.follow]);
        continue;
      }
      const part = this.rig.parts[name];
      if (!part) continue;
      const u = clamp01(s - j);
      const t = inOut(clamp01((u - PHASES.parts[0] - (e.delay || 0)) / (PHASES.parts[1] - PHASES.parts[0])));
      const f = inOut(range(u, PHASES.exit));
      if (t <= 0 && f <= 0) continue;
      const restP = part.userData.restP;
      const key = mode === 'mobile' ? 'm' : 'd';
      const pickTo = e.to ? e.to[key] || e.to.d : null;
      const pTo = pickTo ? this.screenToOffset(pickTo, pose(j + 1), restP, T, aspect) : new THREE.Vector3().fromArray(e.p || [0, 0, 0]);
      const pickFar = e.far ? e.far[key] || e.far.d : null;
      const pFar = pickFar ? this.screenToOffset(pickFar, pose(j + 2), restP, T, aspect) : pTo;
      const fr = e.farR || e.r || [0, 0, 0];
      const r0 = e.r || [0, 0, 0];
      const p = [0, 1, 2].map((k) => (pTo.getComponent(k) * t * (1 - f) + pFar.getComponent(k) * f) * back);
      const r = [0, 1, 2].map((k) => (r0[k] * t * (1 - f) + fr[k] * f) * back);
      states[name] = { p, r, spin: (e.spin || 0) * (t + 0.35 * f) * back, k: Math.max(t, f) * back };
    }
    for (const [name, target] of follows) if (states[target]) states[name] = states[target];
    return states;
  }

  /* ---------- fotos e textos ---------- */
  update(s, outro, ctx) {
    const { mode, T, aspect, W, H, camera, time, mobile } = ctx;
    const pad = mobile ? 22 : Math.max(28, W * 0.05);
    for (const m of this.moments) {
      const u = s - m.index;
      const active = u > PHASES.mask[0] - 0.02 && u < 1.0 && outro <= 0.001;
      const ph = m.photo;
      const U = ph.uniforms;
      const mk = inOut(range(u, PHASES.mask));
      const ex = inOut(range(u, PHASES.exit));
      ph.mesh.visible = active;
      U.uMask.value = mk;
      U.uExit.value = ex;
      U.uOpacity.value = active ? 1 - ex : 0;
      U.uKen.value = 1.0 + 0.07 * (1 - clamp01(u));
      U.uTime.value = Math.floor(time * 12) * 0.37;

      let rect = null;
      if (ph.inside) {
        U.uPlaneAspect.value = ph.aspect;
        if (active) rect = this.projectRect(ph.mesh, camera, W, H);
      } else {
        const L = m.preset[mode].photo;
        const d = L.depth + ex * 5.5; // recua em profundidade na saída
        const hW = L.h * 2 * T * d;
        const wW = hW * L.aspect;
        const drift = (1 - clamp01(u)) * 0.6; // aproximação lenta durante a revelação
        ph.mesh.position.set(L.at[0] * T * aspect * d, L.at[1] * T * d, -(d + drift));
        ph.mesh.scale.set(wW, hW, 1);
        U.uPlaneAspect.value = L.aspect;
        if (active) {
          const hy = L.h; // fração da altura
          const cx = ((L.at[0] + 1) / 2) * W;
          const cy = ((1 - L.at[1]) / 2) * H;
          const hh = hy * H * 0.5;
          const hw = hh * L.aspect;
          rect = { l: cx - hw, r: cx + hw, t: cy - hh, b: cy + hh, w: hw * 2, h: hh * 2 };
        }
      }

      // texto
      const tk = range(u, PHASES.text);
      const tOut = clamp01((u - PHASES.exit[0]) / 0.1);
      const vis = active && tk > 0 && tOut < 1;
      const el = m.el;
      el.style.visibility = vis ? 'visible' : 'hidden';
      if (!vis) continue;
      el.style.opacity = String(1 - tOut);
      el._lines.forEach((span, i) => {
        const k = out3(clamp01(tk * 1.6 - i * 0.25));
        span.style.transform = `translate3d(0, ${((1 - k) * 105).toFixed(1)}%, 0)`;
      });
      if (mobile || !rect) {
        el.style.transform = '';
        el.classList.add('moment--dock');
        continue;
      }
      el.classList.remove('moment--dock');
      const ew = el.offsetWidth;
      const eh = el.offsetHeight;
      const lay = m.preset[mode].text;
      let x;
      let y;
      if (lay === 'right') {
        x = rect.r + Math.max(40, W * 0.035);
        y = rect.t + rect.h * 0.62 - eh / 2;
      } else if (lay === 'below') {
        x = rect.l;
        y = rect.b + 34;
      } else if (lay === 'col-left' || lay === 'col-right') {
        // coluna livre na lateral, acompanhando levemente o movimento da foto
        x = lay === 'col-left' ? pad : W - pad - ew - Math.max(0, W * 0.02);
        y = H * 0.56 - eh / 2 + (rect.t + rect.h / 2 - H / 2) * 0.15;
      } else if (lay === 'left-of-photo') {
        x = rect.l - Math.max(40, W * 0.035) - ew;
        y = rect.t + rect.h * 0.58 - eh / 2;
      } else {
        // 'right-inside': o texto invade a borda da foto (sobreposição editorial)
        x = rect.r - Math.min(rect.w * 0.28, 120);
        y = rect.b - eh * 0.55;
      }
      x = Math.max(pad, Math.min(W - ew - pad, x));
      y = Math.max(90, Math.min(H - eh - 40, y));
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${(y + (1 - out3(tk)) * 14).toFixed(1)}px, 0)`;
    }
  }

  projectRect(mesh, camera, W, H) {
    mesh.updateWorldMatrix(true, false);
    let l = Infinity;
    let r = -Infinity;
    let t = Infinity;
    let b = -Infinity;
    for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      const p = this.tmp.set(x * 0.95, y * 0.95, 0).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.projectionMatrix);
      const sx = (p.x * 0.5 + 0.5) * W;
      const sy = (1 - (p.y * 0.5 + 0.5)) * H;
      l = Math.min(l, sx);
      r = Math.max(r, sx);
      t = Math.min(t, sy);
      b = Math.max(b, sy);
    }
    return { l, r, t, b, w: r - l, h: b - t };
  }
}

export { ROMAN };
