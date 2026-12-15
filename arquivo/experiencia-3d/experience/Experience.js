/*
 * Orquestra a experiência principal:
 *  Cena 1 — fotografia original (câmera com micro-movimento)
 *  Cena 2 — aproximação do violino (zoom ótico com deslocamento de lente)
 *  Cena 3 — transição: o violino 3D (alinhado por camera matching) é revelado por uma varredura de luz
 *  Cena 4 — violino 3D realista (dolly-zoom para a pose "herói", luz de palco)
 *  Cena 5 — narrativa: cada peça que se desprende revela uma fotografia e um texto (Story.js)
 *  Cena 6 — o violino se remonta ao lado do contato (WhatsApp)
 * Tudo é função do progresso do scroll: indo ou voltando, o estado é sempre o mesmo.
 */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ASSETS, MATCH, FRAMING, HERO, TIMELINE, QUALITY } from '../config/site.js';
import { STORY_TIMING } from '../config/story.js';
import { Story } from './Story.js';
import { lerpFraming, framingToProjection, coverH, setProjection, mixProjection } from './projection.js';
import { PhotoStage } from './PhotoStage.js';
import { ViolinRig } from './ViolinRig.js';
import { Lighting } from './Lighting.js';

gsap.registerPlugin(ScrollTrigger);

const lerp = (a, b, t) => a + (b - a) * t;

export class Experience {
  constructor(el) {
    this.el = el;
    this.track = el.track;
    this.stage = el.stage;
    this.canvas = el.canvas;
    this.poster = el.poster;
    this.posterExt = el.posterExt;
    this.momentsLayer = el.moments;
    this.finale = el.finale;
    this.loader = el.loader;
    this.content = el.content;
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.S = { drift: 0, frame: 0, reveal: 0, photoDim: 0, pose: 0, story: 0, outro: 0, contact: 0 };
    this.qTmp = new THREE.Quaternion();
    this.qTmp2 = new THREE.Quaternion();
    this.vTmp = new THREE.Vector3();
    this.vTmp2 = new THREE.Vector3();
    this.running = false;
    this.timer = new THREE.Timer();
    this.img = MATCH.image;
  }

  get mode() {
    return this.isMobile ? 'mobile' : 'desktop';
  }

  computeMode() {
    const w = this.stage.clientWidth;
    const h = this.stage.clientHeight;
    this.aspect = w / h;
    this.isMobile = w < 820 || this.aspect < 0.9;
    this.desktopComposition = !this.isMobile && this.aspect > 1.15;
    document.documentElement.dataset.layout = this.mode;
  }

  /* Posiciona a foto estática (HTML) exatamente onde o WebGL vai desenhá-la */
  placePoster() {
    const fr = this.framing(0, 0, 0);
    const p = framingToProjection(fr, this.img, MATCH.fovY, this.aspect);
    const W = this.stage.clientWidth;
    const H = this.stage.clientHeight;
    Object.assign(this.poster.style, {
      left: ((p.cx - p.Hx + 1) / 2) * W + 'px',
      top: ((1 - (p.cy + p.Hy)) / 2) * H + 'px',
      width: p.Hx * W + 'px',
      height: p.Hy * H + 'px',
    });
    this.poster.classList.toggle('is-feathered', this.desktopComposition);
  }

  framing(drift, frame, time) {
    const F = FRAMING[this.desktopComposition ? 'desktop' : 'mobile'];
    let fr = lerpFraming(F.start, F.drift, drift);
    fr = lerpFraming(fr, F.end, frame);
    const base = this.desktopComposition ? 1 : coverH(this.img, this.aspect, 1);
    fr.h *= base;
    if (!this.reduced && time) {
      // micro-movimento de câmera (respiração)
      const k = 1 - 0.6 * frame;
      fr.h *= 1 + 0.006 * Math.sin(time * 0.31) * k;
      fr.at = [fr.at[0] + 0.004 * Math.sin(time * 0.19) * k, fr.at[1] + 0.003 * Math.cos(time * 0.23) * k];
    }
    return fr;
  }

  async init() {
    this.computeMode();
    this.placePoster();
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    } catch (e) {
      this.el.root.classList.add('no-webgl');
      return false;
    }
    this.renderer = renderer;
    const q = QUALITY[this.mode];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.dpr));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x0b0907, 1);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(MATCH.fovY, 1, 0.1, 1000);
    this.camera.matrixAutoUpdate = false; // câmera fixa na origem (posição da câmera da foto)

    this.photo = new PhotoStage({ fovY: MATCH.fovY, image: this.img });
    this.scene.add(this.photo.group);
    this.lighting = new Lighting(renderer, this.scene, { shadowSize: q.shadow });

    this.rig = new ViolinRig();
    this.rig.root.visible = false;
    this.scene.add(this.rig.root);

    // narrativa (fotos + textos) a partir do conteúdo editável
    this.story = new Story({ content: this.content, layer: this.momentsLayer, rig: this.rig, scene: this.scene });
    this.story.build();
    this.setTrackHeight();

    this.resize();
    window.addEventListener('resize', () => this.onResize());

    await this.photo.load(ASSETS.photo, ASSETS.photoExt, renderer);
    this.renderFrame(0);
    this.el.root.classList.add('is-gl-ready');

    this.buildTimeline();
    this.observe();

    // o modelo carrega em segundo plano (a foto já está na tela)
    this.rig.load(ASSETS.model, { fallbackUrl: ASSETS.modelFallback, onProgress: (p) => this.loader && this.loader.style.setProperty('--p', p) }).then(() => {
      this.rig.root.visible = true;
      this.story.attach();
      this.el.root.classList.add('is-model-ready');
      this.compileOnce();
    });
    return true;
  }

  compileOnce() {
    // pré-compila shaders para evitar travadas no primeiro quadro do 3D
    try {
      this.rig.setReveal(0.5);
      this.renderer.compile(this.scene, this.camera);
    } catch (e) {
      /* ignore */
    }
  }

  onResize() {
    clearTimeout(this._rz);
    this._rz = setTimeout(() => {
      const was = this.mode;
      this.resize();
      this.placePoster();
      if (was !== this.mode) {
        this.setTrackHeight();
        ScrollTrigger.refresh();
      }
      this.renderFrame(this.timer.getElapsed());
    }, 120);
  }

  resize() {
    this.computeMode();
    const w = this.stage.clientWidth;
    const h = this.stage.clientHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[this.mode].dpr));
    this.renderer.setSize(w, h, false);
  }

  /* ---------- linha do tempo controlada pelo scroll ---------- */
  get units() {
    const n = this.story ? this.story.count : 0;
    const o = STORY_TIMING.intro + n * STORY_TIMING.moment;
    return { n, storyStart: STORY_TIMING.intro, outroStart: o, total: o + STORY_TIMING.outro };
  }

  setTrackHeight() {
    const u = TIMELINE.unitVh[this.mode];
    this.track.style.height = `calc(${(this.units.total * u).toFixed(1)}vh + 100vh)`;
  }

  buildTimeline() {
    const S = this.S;
    const T = TIMELINE;
    const U = this.units;
    const tl = gsap.timeline({ defaults: { ease: 'none' } });
    const add = (key, r, ease = 'none', to = 1) => tl.to(S, { [key]: to, duration: r[1] - r[0], ease }, r[0]);
    add('drift', T.drift, 'sine.inOut');
    add('frame', T.pushIn, 'power2.inOut');
    add('reveal', T.reveal, 'sine.inOut');
    add('photoDim', T.photoOut, 'power1.inOut');
    add('pose', T.pose, 'power2.inOut');
    // narrativa: progresso linear (cada momento interpreta as suas próprias fases)
    if (U.n) add('story', [U.storyStart, U.outroStart], 'none', U.n);
    add('outro', [U.outroStart, U.outroStart + STORY_TIMING.outro * 0.75], 'none');
    add('contact', [U.outroStart + STORY_TIMING.outro * 0.42, U.outroStart + STORY_TIMING.outro * 0.85], 'power2.out');

    const heroCopy = this.el.root.querySelectorAll('[data-hero-copy]');
    tl.to(heroCopy, { autoAlpha: 0, y: -40, duration: T.heroCopyOut[1] - T.heroCopyOut[0], stagger: 0.4, ease: 'power1.in' }, T.heroCopyOut[0]);
    const cue = this.el.root.querySelector('.stage__cue');
    if (cue) tl.to(cue, { autoAlpha: 0, duration: 3 }, 1);
    tl.set({}, {}, U.total);

    const progress = this.el.root.querySelector('.stage__progress i');
    this.st = ScrollTrigger.create({
      trigger: this.track,
      start: 'top top',
      end: 'bottom bottom',
      animation: tl,
      scrub: this.reduced ? true : 0.9,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        if (progress) progress.style.transform = `scaleY(${self.progress})`;
      },
    });
    this.tl = tl;
  }

  /* posição de scroll correspondente a uma unidade da linha do tempo (para âncoras) */
  scrollForUnit(unit) {
    const st = this.st;
    if (!st) return 0;
    return st.start + (st.end - st.start) * (unit / this.units.total);
  }

  observe() {
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.some((e) => e.isIntersecting);
        if (vis && !this.running) this.start();
        else if (!vis && this.running) this.stop();
      },
      { rootMargin: '10% 0px' }
    );
    io.observe(this.track);
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()));
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.renderFrame((this.timer.update(), this.timer.getElapsed()));
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /* ---------- quadro ---------- */
  renderFrame(time) {
    const S = this.S;
    const mode = this.mode;
    const hero = HERO[mode];
    const aspect = this.aspect;

    const fr = this.framing(S.drift, S.frame, time);
    const pPhoto = framingToProjection(fr, this.img, MATCH.fovY, aspect);
    const pFree = { T: Math.tan((hero.fov * Math.PI) / 360), cx: 0, cy: 0 };
    const pose = S.pose;
    const proj = mixProjection(pPhoto, pFree, pose);
    setProjection(this.camera, proj, aspect);

    // fotografia de abertura
    this.photo.set({
      dim: Math.min(1, S.photoDim * 1.02) + S.reveal * 0.12 * (1 - S.photoDim),
      blur: S.photoDim * 3.5,
      desat: S.photoDim * 0.35,
      feather: this.desktopComposition ? 0.035 : 0,
      opacity: 1,
    });

    const rig = this.rig;
    const W = this.stage.clientWidth;
    const H = this.stage.clientHeight;
    if (rig.ready) {
      const root = rig.root;
      // pose do camera matching (alinhada à foto)
      const qm = this.qTmp.fromArray(MATCH.quaternion);
      const pm = this.vTmp.fromArray(MATCH.position).add(this.vTmp2.copy(rig.center).applyQuaternion(qm));
      const k = pPhoto.T / proj.T; // dolly-zoom: mantém o tamanho aparente enquanto a perspectiva muda
      pm.multiplyScalar(k);
      // pose da narrativa (herói -> composições dos momentos -> encerramento)
      this.story.pose(S.story, S.outro, mode, this.vTmp2, this.qTmp2);
      root.position.lerpVectors(pm, this.vTmp2, pose);
      root.quaternion.slerpQuaternions(qm, this.qTmp2, pose);
      if (!this.reduced) {
        root.quaternion.premultiply(this.qTmp.setFromAxisAngle(this.vTmp.set(0, 1, 0), Math.sin(time * 0.21) * 0.02 * pose));
        root.position.y += Math.sin(time * 0.5) * 0.035 * pose;
      }
      root.updateMatrixWorld(true);
      rig.updateRevealAxis();
      rig.setReveal(S.reveal);
      root.visible = S.reveal > 0.001;
      rig.applyParts(this.story.parts(S.story, S.outro, { mode, T: pFree.T, aspect }), { time, float: this.reduced ? 0 : 1 });
      this.lighting.update(root.position, 7.5, pose);
      if (this.loader) this.loader.classList.remove('is-visible');
    } else if (this.loader) {
      this.loader.classList.toggle('is-visible', S.frame > 0.6);
    }

    // fotos e textos da narrativa
    this.story.update(S.story, S.outro, { mode, T: pFree.T, aspect, W, H, camera: this.camera, time, mobile: this.isMobile, ready: rig.ready });

    // encerramento
    if (this.finale) {
      const c = S.contact;
      this.finale.style.opacity = String(c);
      this.finale.style.visibility = c > 0.01 ? 'visible' : 'hidden';
      this.finale.style.setProperty('--k', c.toFixed(3));
      this.finale.classList.toggle('is-live', c > 0.6);
    }

    this.renderer.render(this.scene, this.camera);
  }
}

