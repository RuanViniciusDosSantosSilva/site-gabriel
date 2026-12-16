/*
 * Fotos e vídeos: carrosséis, ampliação (lightbox) e players.
 * Vídeos aceitam YouTube (inclusive Shorts), Vimeo ou arquivo .mp4; o player só carrega no clique.
 */
import { filled } from './content.js';

export function youtubeId(url) {
  const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/);
  return m ? m[1] : null;
}
export function vimeoId(url) {
  const m = String(url).match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return m ? m[1] : null;
}

export function instagramId(url) {
  const m = String(url).match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]+)/);
  return m ? m[1] : null;
}

export function videoSource(v) {
  if (!v || !filled(v.url)) return null;
  const tipo = (v.tipo || '').toLowerCase();
  const ig = instagramId(v.url);
  if (ig) return { kind: 'instagram', id: ig, poster: v.capa || '', title: v.titulo || '' };
  const yt = youtubeId(v.url);
  if (yt && tipo !== 'mp4') return { kind: 'youtube', id: yt, poster: v.capa || `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` };
  const vm = vimeoId(v.url);
  if (vm && tipo !== 'mp4') return { kind: 'vimeo', id: vm, poster: v.capa || '' };
  return { kind: 'mp4', src: v.url, poster: v.capa || '' };
}

export function playerHTML(s) {
  const wide = s.wide ? ' class="is-wide"' : '';
  if (s.kind === 'youtube') return `<iframe${wide} src="https://www.youtube-nocookie.com/embed/${s.id}?autoplay=1&rel=0&playsinline=1" title="Vídeo" allow="autoplay; encrypted-media; picture-in-picture; fullscreen"></iframe>`;
  if (s.kind === 'instagram') return `<iframe class="is-ig" src="https://www.instagram.com/p/${s.id}/embed/" title="Vídeo do Instagram" allow="autoplay; encrypted-media; fullscreen" loading="lazy" scrolling="no"></iframe>`;
  if (s.kind === 'vimeo') return `<iframe${wide} src="https://player.vimeo.com/video/${s.id}?autoplay=1" title="Vídeo" allow="autoplay; fullscreen; picture-in-picture"></iframe>`;
  return `<video src="${s.src}" controls autoplay playsinline${s.poster ? ` poster="${s.poster}"` : ''}></video>`;
}

/* carrosséis horizontais com setas no desktop */
export function initRows(root = document) {
  root.querySelectorAll('[data-row]').forEach((row) => {
    if (row.dataset.ready) return;
    row.dataset.ready = '1';
    const track = row.querySelector('[data-row-track]');
    const prev = row.querySelector('[data-row-prev]');
    const next = row.querySelector('[data-row-next]');
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      row.classList.toggle('is-overflow', max > 4);
      prev.disabled = track.scrollLeft <= 4;
      next.disabled = track.scrollLeft >= max - 4;
    };
    const step = () => Math.max(track.clientWidth * 0.8, 200);
    prev.addEventListener('click', () => track.scrollBy({ left: -step() }));
    next.addEventListener('click', () => track.scrollBy({ left: step() }));
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    track.querySelectorAll('img').forEach((im) => im.addEventListener('load', update, { once: true }));
    update();
  });
}

/* ampliação de fotos e vídeos */
export function initLightbox() {
  const lb = document.querySelector('[data-lb]');
  const stage = lb.querySelector('[data-lb-stage]');
  const count = lb.querySelector('[data-lb-count]');
  const prevB = lb.querySelector('[data-lb-prev]');
  const nextB = lb.querySelector('[data-lb-next]');
  let items = [];
  let idx = 0;
  let opener = null;

  const show = () => {
    const el = items[idx];
    if (el.dataset.lbItem === 'video') {
      const v = JSON.parse(el.dataset.video);
      stage.innerHTML = playerHTML(v) + (v.kind === 'instagram' ? `<a class="lb__ext" href="https://www.instagram.com/p/${v.id}/" target="_blank" rel="noopener">Abrir no Instagram</a>` : '');
    } else {
      const im = el.querySelector('img');
      stage.innerHTML = `<img src="${el.getAttribute('href')}" alt="${im ? im.alt.replace(/"/g, '&quot;') : ''}" />`;
    }
    const many = items.length > 1;
    prevB.hidden = nextB.hidden = !many;
    count.textContent = many ? `${idx + 1} / ${items.length}` : '';
  };
  const open = (el) => {
    items = [...document.querySelectorAll(`[data-lb-group="${el.dataset.lbGroup}"]`)].filter((x) => x.closest('.page.is-active'));
    idx = Math.max(0, items.indexOf(el));
    opener = el;
    lb.hidden = false;
    show();
    lb.querySelector('[data-lb-close]').focus({ preventScroll: true });
  };
  const close = () => {
    lb.hidden = true;
    stage.innerHTML = '';
    if (opener) opener.focus({ preventScroll: true });
  };
  const go = (d) => {
    idx = (idx + d + items.length) % items.length;
    show();
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-lb-item]');
    if (!el) return;
    e.preventDefault();
    open(el);
  });
  lb.querySelector('[data-lb-close]').addEventListener('click', close);
  prevB.addEventListener('click', () => go(-1));
  nextB.addEventListener('click', () => go(1));
  lb.addEventListener('click', (e) => {
    if (e.target === lb || e.target === stage) close();
  });
  document.addEventListener('keydown', (e) => {
    if (lb.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
    else if (e.key === 'ArrowRight' && items.length > 1) go(1);
    else if (e.key === 'ArrowLeft' && items.length > 1) go(-1);
  });
  // deslizar o dedo para trocar de foto
  let x0 = null;
  stage.addEventListener('touchstart', (e) => (x0 = e.touches[0].clientX), { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (x0 == null || items.length < 2) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    x0 = null;
  });
}
