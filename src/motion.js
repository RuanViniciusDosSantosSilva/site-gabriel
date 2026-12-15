/*
 * Animações — GSAP + ScrollTrigger + SplitText, rolagem suave com Lenis.
 * Tudo é ligado à posição do scroll ou a uma entrada única, então funciona igual indo e voltando.
 * Com "reduzir movimento" ativado no sistema, nada disso roda (o site continua completo).
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { initLights } from './lights.js';
import { isPlaceholder } from './content.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];

export function initMotion(content) {
  const hdr = $('[data-hdr]');
  const hero = $('.hero');
  const contact = $('.contact');
  const float = $('[data-wa-float]');
  const progress = $('[data-progress]');
  const mobile = innerWidth < 820;
  buildMarquee(content);

  /* cabeçalho, botão fixo e barra de progresso */
  let lastY = scrollY;
  const onScroll = () => {
    const sy = scrollY;
    const y = sy + 40;
    const inHero = y < hero.offsetTop + hero.offsetHeight - 80;
    const inContact = y >= contact.offsetTop - 20;
    hdr.classList.toggle('is-solid', !inHero && !inContact);
    hdr.classList.toggle('is-dark', inContact);
    // esconde ao descer, mostra ao subir (fora da abertura)
    const down = sy > lastY + 4;
    const up = sy < lastY - 4;
    if (!inHero && down) hdr.classList.add('is-hidden');
    if (inHero || up) hdr.classList.remove('is-hidden');
    lastY = sy;
    if (float) float.classList.toggle('is-on', !inHero && !(y + innerHeight * 0.6 >= contact.offsetTop));
    const max = document.documentElement.scrollHeight - innerHeight;
    if (progress) progress.style.transform = `scaleX(${max > 0 ? sy / max : 0})`;
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  if (reduced()) {
    $$('[data-hero-in], [data-reveal]').forEach((el) => (el.style.opacity = 1));
    return;
  }

  /* rolagem suave */
  const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    const target = id === '#inicio' || id === '#' ? 0 : $(id);
    if (target === null) return;
    e.preventDefault();
    lenis.scrollTo(target, { offset: target === 0 ? 0 : -60, duration: 1.8 });
  });
  window.__lenis = lenis;

  /* luzes da abertura */
  const lights = $('[data-lights]');
  if (lights) initLights(lights, { mobile });

  /* ---------- abertura ---------- */
  const img = $('[data-hero-img]');
  const nameEl = $('.hero__name [data-hero-in]');
  const phraseEl = $('.hero__phrase [data-hero-in]');
  gsap.set([nameEl, phraseEl], { autoAlpha: 1 });
  const nameSplit = SplitText.create(nameEl, { type: 'chars', mask: 'chars' });
  const phraseSplit = SplitText.create(phraseEl, { type: 'words', mask: 'words' });
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  tl.fromTo('[data-hero-media]', { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.7, ease: 'power4.inOut' }, 0)
    .fromTo(img, { scale: 1.25 }, { scale: 1.05, duration: 2.8, ease: 'power2.out' }, 0)
    .fromTo(lights, { autoAlpha: 0 }, { autoAlpha: 1, duration: 2.5 }, 0.9)
    .fromTo('.hero__role[data-hero-in]', { autoAlpha: 0, x: -30 }, { autoAlpha: 1, x: 0, duration: 1.1 }, 0.75)
    .fromTo('.hero__role', { '--line': 0 }, { '--line': 1, duration: 1.2, ease: 'power2.inOut' }, 0.75)
    .from(nameSplit.chars, { yPercent: 115, rotate: 7, duration: 1.3, stagger: 0.06, ease: 'expo.out' }, 0.9)
    .from(phraseSplit.words, { yPercent: 110, duration: 1.1, stagger: 0.045, ease: 'power3.out' }, 1.25)
    .fromTo('.hero__actions[data-hero-in] > *', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1, stagger: 0.1 }, 1.55)
    .set('.hero__actions[data-hero-in]', { autoAlpha: 1 }, 1.55)
    .fromTo('.socials--hero[data-hero-in]', { autoAlpha: 0 }, { autoAlpha: 1, duration: 1 }, 1.8);

  // foto acompanha o mouse (desktop) — profundidade sutil
  if (finePointer() && !mobile) {
    const media = $('[data-hero-media] picture');
    const qx = gsap.quickTo(media, 'x', { duration: 1.2, ease: 'power3' });
    const qy = gsap.quickTo(media, 'y', { duration: 1.2, ease: 'power3' });
    const cx = gsap.quickTo('.hero__copy', 'x', { duration: 1.4, ease: 'power3' });
    hero.addEventListener('pointermove', (e) => {
      const nx = e.clientX / innerWidth - 0.5;
      const ny = e.clientY / innerHeight - 0.5;
      qx(nx * -18);
      qy(ny * -12);
      cx(nx * 10);
    });
  }

  // saída da abertura: a foto aproxima, o texto sobe e se dissolve
  gsap.to(img, { scale: 1.16, yPercent: 6, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero__copy', { yPercent: -18, autoAlpha: 0, ease: 'none', scrollTrigger: { trigger: hero, start: '35% top', end: 'bottom top', scrub: true } });
  gsap.to(lights, { yPercent: -25, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });

  /* ---------- títulos: palavras sobem de uma máscara ---------- */
  $$('.display, .contact__title').forEach((el) => {
    if (el.closest('.hero')) return;
    gsap.set(el, { autoAlpha: 1, y: 0 });
    el.removeAttribute('data-reveal');
    const contactTitle = el.classList.contains('contact__title');
    const split = SplitText.create(el, { type: contactTitle ? 'words,chars' : 'words', mask: contactTitle ? 'chars' : 'words' });
    gsap.from(contactTitle ? split.chars : split.words, {
      yPercent: 110,
      rotate: contactTitle ? 4 : 0,
      duration: contactTitle ? 1.1 : 1.2,
      stagger: contactTitle ? 0.022 : 0.07,
      ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 86%', once: true },
    });
  });

  /* etiquetas (eyebrows): letras se aproximam */
  $$('.eyebrow').forEach((el) => {
    gsap.set(el, { autoAlpha: 1, y: 0 });
    el.removeAttribute('data-reveal');
    gsap.fromTo(el, { letterSpacing: '0.7em', autoAlpha: 0 }, { letterSpacing: '0.3em', autoAlpha: 1, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  });

  /* demais textos */
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 88%',
    once: true,
    onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 1.2, stagger: 0.09, ease: 'power3.out', overwrite: true }),
  });

  /* ---------- vídeo em destaque: abre como uma tela de cinema ---------- */
  const feature = $('[data-feature] .media');
  if (feature) {
    gsap.fromTo(feature, { clipPath: 'inset(9% 14% 9% 14% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: feature, start: 'top 95%', end: 'center 55%', scrub: true } });
    const inner = feature.querySelector('img, .ph-label');
    if (inner) gsap.fromTo(inner, { scale: 1.2 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: feature, start: 'top bottom', end: 'center 55%', scrub: true } });
  }

  /* ---------- galeria: cortinas alternadas + camadas de profundidade ---------- */
  const dirs = ['inset(100% 0 0 0)', 'inset(0 100% 0 0)', 'inset(0 0 100% 0)', 'inset(0 0 0 100%)'];
  const speeds = { p1: 0, p2: -90, p3: 50, p4: -40, p5: -140, p6: 30, p7: -110 };
  $$('.gallery .shot').forEach((fig, i) => {
    const m = fig.querySelector('.media');
    const inner = fig.querySelector('.media__inner, .ph-label');
    const cap = fig.querySelector('figcaption');
    const tlS = gsap.timeline({ scrollTrigger: { trigger: fig, start: 'top 88%', once: true } });
    tlS.fromTo(m, { clipPath: dirs[i % 4] }, { clipPath: 'inset(0 0 0 0)', duration: 1.5, ease: 'power4.inOut' });
    if (inner) tlS.fromTo(inner, { scale: 1.35 }, { scale: 1, duration: 2, ease: 'power3.out' }, 0);
    if (cap) tlS.fromTo(cap, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.9);
    const pat = [...fig.classList].find((c) => /^p\d$/.test(c));
    const sp = mobile ? 0 : speeds[pat] || 0;
    if (sp) gsap.to(fig, { y: sp, ease: 'none', scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  // parallax dentro das fotos reais
  $$('[data-parallax] img').forEach((el) => {
    gsap.fromTo(el, { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: el.closest('.shot, .shows__photo') || el, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  // foto da seção de repertório
  const sp = $('.shows__photo .media');
  if (sp) {
    gsap.timeline({ scrollTrigger: { trigger: sp, start: 'top 88%', once: true } })
      .fromTo(sp, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.5, ease: 'power4.inOut' })
      .fromTo(sp.querySelector('.media__inner'), { scale: 1.3 }, { scale: 1, duration: 2, ease: 'power3.out' }, 0);
  }

  /* ---------- vídeos curtos: entram em leque ---------- */
  const reels = $$('.reels .reel');
  if (reels.length) {
    gsap.fromTo(
      reels,
      { y: 120, rotate: (i) => (i - (reels.length - 1) / 2) * 5, autoAlpha: 0 },
      { y: 0, rotate: 0, autoAlpha: 1, duration: 1.4, stagger: 0.12, ease: 'expo.out', scrollTrigger: { trigger: '.reels', start: 'top 85%', once: true } }
    );
  }

  /* ---------- faixa em movimento (acelera e inclina com a velocidade do scroll) ---------- */
  const track = $('[data-marquee-track]');
  if (track && track.children.length) {
    const loop = gsap.to(track, { xPercent: -50, ease: 'none', duration: 38, repeat: -1 });
    const skew = gsap.quickTo(track, 'skewX', { duration: 0.6, ease: 'power3' });
    ScrollTrigger.create({
      trigger: '[data-marquee]',
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: (self) => {
        const v = self.getVelocity();
        loop.timeScale(gsap.utils.clamp(-6, 6, 1 + v / 450) || 1);
        skew(gsap.utils.clamp(-8, 8, -v / 280));
      },
      onLeave: () => loop.timeScale(1),
      onLeaveBack: () => loop.timeScale(1),
    });
    gsap.fromTo('[data-marquee]', { '--k': 0 }, { '--k': 1, ease: 'none', scrollTrigger: { trigger: '[data-marquee]', start: 'top bottom', end: 'bottom top', scrub: true } });
  }

  /* ---------- apresentações e repertório ---------- */
  $$('.events').forEach((ul) => gsap.from(ul.children, { y: 40, autoAlpha: 0, duration: 1, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: ul, start: 'top 85%', once: true } }));
  $$('.formats li').forEach((li) => {
    gsap.timeline({ scrollTrigger: { trigger: li, start: 'top 88%', once: true } })
      .fromTo(li, { '--line': 0 }, { '--line': 1, duration: 1.2, ease: 'power3.inOut' })
      .from(li.children, { x: -30, autoAlpha: 0, duration: 0.9, stagger: 0.1, ease: 'power3.out' }, 0.15);
  });
  $$('.rep > div').forEach((col, i) => gsap.from(col.querySelectorAll('h4, li'), { y: 18, autoAlpha: 0, duration: 0.8, stagger: 0.05, delay: i * 0.12, ease: 'power2.out', scrollTrigger: { trigger: col, start: 'top 88%', once: true } }));
  const custom = $('.custom');
  if (custom) {
    gsap.set(custom, { autoAlpha: 1, y: 0 });
    custom.removeAttribute('data-reveal');
    gsap.timeline({ scrollTrigger: { trigger: custom, start: 'top 85%', once: true } })
      .fromTo(custom, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.3, ease: 'power4.inOut' })
      .from(custom.children, { y: 26, autoAlpha: 0, duration: 0.9, stagger: 0.1, ease: 'power3.out' }, 0.5);
  }

  /* ---------- contato ---------- */
  gsap.fromTo('[data-contact-img]', { scale: 1.2, yPercent: -4 }, { scale: 1, yPercent: 4, ease: 'none', scrollTrigger: { trigger: contact, start: 'top bottom', end: 'bottom bottom', scrub: true } });

  /* botões magnéticos + cursor (só com mouse) */
  if (finePointer()) {
    $$('.btn--wa, .hdr__cta').forEach((b) => {
      const qx = gsap.quickTo(b, 'x', { duration: 0.6, ease: 'power3' });
      const qy = gsap.quickTo(b, 'y', { duration: 0.6, ease: 'power3' });
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        qx((e.clientX - r.left - r.width / 2) * 0.28);
        qy((e.clientY - r.top - r.height / 2) * 0.35);
      });
      b.addEventListener('pointerleave', () => {
        qx(0);
        qy(0);
      });
    });
    initCursor();
  }
}

/* faixa: frases de conteudo.json → faixa (repetidas para o loop contínuo) */
function buildMarquee(c) {
  const band = $('[data-marquee]');
  const track = $('[data-marquee-track]');
  const items = (c.faixa || []).filter((s) => typeof s === 'string' && s.trim() && !isPlaceholder(s));
  if (!band || !track || !items.length) {
    if (band) band.remove();
    return;
  }
  const esc = (s) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const one = items.map((s, i) => `<span class="band__item${i % 2 ? ' is-italic' : ''}">${esc(s)}</span><i class="band__dot"></i>`).join('');
  const reps = Math.max(2, Math.ceil(8 / items.length));
  const half = Array(reps).fill(one).join('');
  track.innerHTML = half + half; // duas metades iguais: o loop volta sem salto
}

/* cursor: ponto que segue o mouse e cresce sobre fotos e vídeos */
function initCursor() {
  const cur = $('[data-cursor]');
  const label = $('[data-cursor-label]');
  if (!cur) return;
  document.documentElement.classList.add('has-cursor');
  const qx = gsap.quickTo(cur, 'x', { duration: 0.35, ease: 'power3' });
  const qy = gsap.quickTo(cur, 'y', { duration: 0.35, ease: 'power3' });
  window.addEventListener('pointermove', (e) => {
    qx(e.clientX);
    qy(e.clientY);
    cur.classList.add('is-on');
  });
  document.addEventListener('pointerleave', () => cur.classList.remove('is-on'));
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-cursor-text]');
    const link = e.target.closest('a, button');
    cur.classList.toggle('is-big', !!t);
    cur.classList.toggle('is-link', !t && !!link);
    cur.classList.toggle('is-hidden', !!e.target.closest('iframe, video, .lb'));
    label.textContent = t ? t.dataset.cursorText : '';
  });
}
