/*
 * Carrega o violino (GLB com peças nomeadas; fallback procedural), guarda as poses de repouso,
 * aplica a coreografia de desmontagem e injeta no material o shader de "revelação"
 * (varredura de luz ao longo do instrumento usada na transição foto -> 3D).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export const PART_NAMES = [
  'tampo', 'fundo', 'faixas', 'barra_harmonica', 'alma', 'braco_voluta', 'espelho', 'pestana',
  'cravelha_mi', 'cravelha_la', 'cravelha_re', 'cravelha_sol', 'cavalete', 'estandarte', 'microafinador',
  'cordao', 'rastilho', 'botao', 'queixeira', 'corda_sol', 'corda_re', 'corda_la', 'corda_mi',
];

export class ViolinRig {
  constructor() {
    this.root = new THREE.Group(); // pose (espaço da câmera)
    this.root.name = 'violino_rig';
    this.pivot = new THREE.Group(); // recentraliza o modelo
    this.root.add(this.pivot);
    this.parts = {};
    this.landmarks = {};
    this.center = new THREE.Vector3(0, 1.15, 0.15);
    this.reveal = {
      uReveal: { value: 0 },
      uRevealO: { value: new THREE.Vector3() },
      uRevealD: { value: new THREE.Vector3(0, -1, 0) },
      uRevealLen: { value: 6 },
      uRevealGlow: { value: new THREE.Color(1.0, 0.62, 0.28) },
    };
    this.ready = false;
    this.source = null;
  }

  async load(url, { onProgress, fallbackUrl } = {}) {
    let model;
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const fromWrapper = async () => {
      const r = await fetch(fallbackUrl);
      if (!r.ok) throw new Error('fallback ' + r.status);
      const { glb } = await r.json();
      const bin = atob(glb);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return loader.parseAsync(bytes.buffer, '');
    };
    try {
      let gltf;
      try {
        gltf = await loader.loadAsync(url, (e) => onProgress && e.total && onProgress(e.loaded / e.total));
      } catch (e1) {
        if (!fallbackUrl) throw e1;
        gltf = await fromWrapper();
      }
      model = gltf.scene;
      this.source = 'glb';
    } catch (err) {
      // Fallback: gera o mesmo violino em tempo real (mais pesado; usado se o GLB não puder ser lido)
      console.warn('[violino] GLB indisponível, usando gerador procedural:', err && err.message);
      const { buildProceduralViolin } = await import('../violin/procedural.js');
      model = buildProceduralViolin({ textureScale: 0.6 });
      this.source = 'procedural';
    }
    this.attach(model);
    return this;
  }

  attach(model) {
    this.model = model;
    this.pivot.add(model);
    this.pivot.position.copy(this.center).multiplyScalar(-1);
    model.traverse((o) => {
      if (o.name && o.name.startsWith('lm_')) this.landmarks[o.name.slice(3)] = o;
      if (PART_NAMES.includes(o.name)) this.parts[o.name] = o;
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => this.patchMaterial(m));
      }
    });
    for (const [n, o] of Object.entries(this.parts)) {
      o.userData.restP = o.position.clone();
      o.userData.restQ = o.quaternion.clone();
      o.userData.seed = Math.abs(Math.sin(n.length * 12.9898 + n.charCodeAt(0) * 78.233)) * 10;
    }
    this.ready = true;
  }

  /* Injeção do shader de revelação em qualquer material PBR (GLB ou procedural) */
  patchMaterial(m) {
    if (m.userData.revealPatched) return;
    m.userData.revealPatched = true;
    const U = this.reveal;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, U);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRevealW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvRevealW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vRevealW;
          uniform float uReveal; uniform vec3 uRevealO; uniform vec3 uRevealD; uniform float uRevealLen; uniform vec3 uRevealGlow;
          float rvHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`
        )
        .replace(
          'void main() {',
          `void main() {
            float rvC = dot(vRevealW - uRevealO, uRevealD) / uRevealLen;
            float rvSoft = 0.05;
            float rvEdge = uReveal * (1.0 + 2.0 * rvSoft) - rvSoft - rvC;
            if (uReveal < 0.999 && rvEdge + (rvHash(floor(vRevealW * 240.0)) - 0.5) * rvSoft * 0.8 < 0.0) discard;`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
            float rvGlow = (uReveal > 0.0 && uReveal < 0.999) ? (1.0 - smoothstep(0.0, rvSoft * 1.6, rvEdge)) : 0.0;
            totalEmissiveRadiance += uRevealGlow * rvGlow * rvGlow * 4.0;`
        );
    };
    m.customProgramCacheKey = () => 'reveal1';
    m.needsUpdate = true;
  }

  /* Eixo da varredura (da voluta ao botão) em coordenadas de mundo */
  updateRevealAxis() {
    const a = this.landmarks.scrollTop;
    const b = this.landmarks.bodyBottom;
    if (!a || !b) return;
    const pa = a.getWorldPosition(new THREE.Vector3());
    const pb = b.getWorldPosition(new THREE.Vector3());
    const d = pb.clone().sub(pa);
    const len = d.length();
    this.reveal.uRevealO.value.copy(pa).addScaledVector(d, -0.04);
    this.reveal.uRevealD.value.copy(d.normalize());
    this.reveal.uRevealLen.value = len * 1.08;
  }

  setReveal(v) {
    this.reveal.uReveal.value = v;
    const cast = v >= 0.999;
    if (cast !== this._cast) {
      this._cast = cast;
      this.model.traverse((o) => {
        if (o.isMesh) o.castShadow = cast;
      });
    }
  }

  /*
   * Aplica o estado das peças calculado pela narrativa (Story.parts):
   * states[nome] = { p:[x,y,z], r:[x,y,z], spin, k } em coordenadas locais do violino.
   * Peças soltas flutuam levemente (permanecem suspensas no espaço).
   */
  applyParts(states, { time = 0, float = 1 } = {}) {
    const qd = new THREE.Quaternion();
    const qs = new THREE.Quaternion();
    const eu = new THREE.Euler();
    const ax = new THREE.Vector3(1, 0, 0);
    for (const [n, o] of Object.entries(this.parts)) {
      const st = states[n];
      const rp = o.userData.restP;
      const rq = o.userData.restQ;
      if (!st || st.k <= 0) {
        o.position.copy(rp);
        o.quaternion.copy(rq);
        continue;
      }
      const s = o.userData.seed;
      const fl = float * clamp01(st.k);
      o.position.set(
        rp.x + st.p[0] + Math.sin(time * 0.55 + s) * 0.03 * fl,
        rp.y + st.p[1] + Math.cos(time * 0.43 + s * 1.3) * 0.04 * fl,
        rp.z + st.p[2] + Math.sin(time * 0.37 + s * 0.7) * 0.03 * fl
      );
      eu.set(st.r[0] + Math.sin(time * 0.3 + s) * 0.018 * fl, st.r[1] + Math.cos(time * 0.27 + s) * 0.022 * fl, st.r[2]);
      qd.setFromEuler(eu);
      o.quaternion.copy(qd).multiply(rq);
      if (st.spin) o.quaternion.premultiply(qs.setFromAxisAngle(ax, st.spin));
    }
  }

  partWorldPosition(name, target = new THREE.Vector3()) {
    const o = this.parts[name];
    if (!o) return null;
    return o.getWorldPosition(target);
  }
}
