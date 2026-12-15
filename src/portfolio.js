/*
 * Portfólio: vídeo em destaque, galeria editorial de fotos e vídeos curtos.
 * Vídeos (YouTube, Vimeo ou arquivo .mp4) mostram só a capa; o player é carregado no clique.
 * Itens sem foto/vídeo aparecem como molduras provisórias, sem botões.
 */
import { esc, filled, phClass } from './content.js';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export function youtubeId(url) {
  const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/);
  return m ? m[1] : null;
}
export function vimeoId(url) {
  const m = String(url).match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return m ? m[1] : null;
}

function videoSource(v) {
  if (!filled(v.url)) return null;
  const tipo = (v.tipo || '').toLowerCase();
  const yt = youtubeId(v.url);
  if (yt && tipo !== 'mp4') return { kind: 'youtube', id: yt, poster: v.capa || `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` };
  const vm = vimeoId(v.url);
  if (vm && tipo !== 'mp4') return { kind: 'vimeo', id: vm, poster: v.capa || '' };
  return { kind: 'mp4', src: v.url, poster: v.capa || '' };
}

function videoHTML(v, n, extra = '') {
  const src = videoSource(v);
  if (!src) {
    const num = n == null ? '' : `<b>${ROMAN[n] || n + 1}</b>`;
    const label = n == null ? 'Vídeo em destaque' : 'Vídeo de apresentação';
    return `<div class="media media--ph media--video${extra}"><div class="ph-label">${num}<span>${label}</span><small>${esc(v.id || '')} · inserir link</small></div></div>`;
  }
  const poster = src.poster ? `<img class="media__poster" src="${esc(src.poster)}" alt="" loading="lazy" decoding="async" />` : '';
  return `<div class="media media--video${extra}" data-video='${esc(JSON.stringify(src))}'>${poster}
      <button class="play" type="button" data-cursor-text="Assistir" aria-label="Assistir: ${esc(v.titulo || 'vídeo')}"><span class="play__btn"></span></button></div>`;
}

function photoHTML(p, i) {
  const pat = 'p' + ((i % 7) + 1);
  if (!filled(p.src)) {
    return `<figure class="shot ${pat}" data-reveal-media><div class="media media--ph"><div class="ph-label"><b>${ROMAN[i] || i + 1}</b><span>Foto de apresentação</span><small>${esc(p.id || '')}</small></div></div><figcaption></figcaption></figure>`;
  }
  return `<figure class="shot ${pat}" data-reveal-media>
      <a class="media" href="${esc(p.src)}" data-cursor-text="Ampliar" data-lb-item data-cap="${esc(p.legenda || '')}" aria-label="Ampliar foto${p.legenda ? ': ' + esc(p.legenda) : ''}">
        <div class="media__inner" data-parallax><img src="${esc(p.miniatura || p.src)}"${p.miniatura ? ` srcset="${esc(p.miniatura)} 900w, ${esc(p.src)} 1800w" sizes="(max-width: 819px) 50vw, 45vw"` : ''} alt="${esc(p.alt || '')}" loading="lazy" decoding="async"${p.foco ? ` style="object-position:${esc(p.foco)}"` : ''} /></div>
      </a>
      <figcaption>${esc(p.legenda || '')}</figcaption></figure>`;
}

export function renderPortfolio(c) {
  const pf = c.portfolio || {};
  const feat = document.querySelector('[data-feature]');
  const fv = pf.videoDestaque;
  if (feat && fv) {
    feat.innerHTML = `${videoHTML(fv, null)}<div class="feature__cap"><span class="${phClass(fv.titulo).trim()}">${esc(fv.titulo || '')}</span></div>`;
    feat.setAttribute('data-reveal-media', '');
  }
  const gal = document.querySelector('[data-photos]');
  if (gal) gal.innerHTML = (pf.fotos || []).map(photoHTML).join('');
  const reels = document.querySelector('[data-videos]');
  if (reels) {
    reels.innerHTML = (pf.videos || [])
      .map((v, i) => `<figure class="reel${v.formato === 'horizontal' ? ' is-h' : ''}" data-reveal-media>${videoHTML(v, i)}<figcaption class="${phClass(v.titulo).trim()}">${esc(v.titulo || '')}</figcaption></figure>`)
      .join('');
  }
  initVideos();
  initLightbox();
}

/* troca a capa pelo player no clique (pausa os outros vídeos) */
function initVideos() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.play');
    if (!btn) return;
    const box = btn.closest('[data-video]');
    const src = JSON.parse(box.dataset.video);
    document.querySelectorAll('[data-video] video').forEach((v) => v.pause());
    let html;
    if (src.kind === 'youtube') html = `<iframe src="https://www.youtube-nocookie.com/embed/${src.id}?autoplay=1&rel=0&playsinline=1" title="Vídeo" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    else if (src.kind === 'vimeo') html = `<iframe src="https://player.vimeo.com/video/${src.id}?autoplay=1&dnt=1" title="Vídeo" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    else html = `<video src="${esc(src.src)}" ${src.poster ? `poster="${esc(src.poster)}"` : ''} controls autoplay playsinline preload="metadata"></video>`;
    box.innerHTML = html;
  });
}

function initLightbox() {
  const lb = document.querySelector('[data-lb]');
  const items = [...document.querySelectorAll('[data-lb-item]')];
  if (!lb || !items.length) return;
  const img = lb.querySelector('[data-lb-img]');
  const cap = lb.querySelector('[data-lb-cap]');
  let idx = 0;
  let last = null;
  const show = (i) => {
    idx = (i + items.length) % items.length;
    const a = items[idx];
    img.src = a.getAttribute('href');
    img.alt = a.querySelector('img')?.alt || '';
    cap.textContent = a.dataset.cap || '';
  };
  const open = (i) => {
    last = document.activeElement;
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
    show(i);
    lb.querySelector('[data-lb-close]').focus();
  };
  const close = () => {
    lb.hidden = true;
    document.body.style.overflow = '';
    if (last) last.focus();
  };
  items.forEach((a, i) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      open(i);
    })
  );
  lb.querySelector('[data-lb-close]').addEventListener('click', close);
  lb.querySelector('[data-lb-prev]').addEventListener('click', () => show(idx - 1));
  lb.querySelector('[data-lb-next]').addEventListener('click', () => show(idx + 1));
  lb.addEventListener('click', (e) => e.target === lb && close());
  const multi = items.length > 1;
  lb.querySelectorAll('.lb__nav').forEach((b) => (b.hidden = !multi));
  document.addEventListener('keydown', (e) => {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    if (multi && e.key === 'ArrowLeft') show(idx - 1);
    if (multi && e.key === 'ArrowRight') show(idx + 1);
  });
}
