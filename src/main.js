/*
 * Ponto de entrada: carrega o conteúdo, monta as telas e cuida da navegação.
 * Tela inicial ↔ página interna deslizam na horizontal. Endereços: #formatos, #proposta, #proposta/<evento>, #agenda, #sobre
 * (o "voltar" do navegador e links diretos funcionam).
 */
import { loadContent, bindContent } from './content.js';
import { renderHome, renderPages, proposalDetail, PAGE_IDS } from './pages.js';
import { initRows, initLightbox, playerHTML } from './media.js';
import { initForms, meetingForm } from './forms.js';

document.documentElement.classList.add('js');
if (new URLSearchParams(location.search).has('final')) document.documentElement.classList.add('hide-ph');

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

(async () => {
  const content = await loadContent();
  bindContent(content);
  renderHome(content);
  renderPages(content);
  initLightbox();

  const viewport = document.querySelector('.viewport');
  const track = document.querySelector('[data-track]');
  const home = document.querySelector('[data-home]');
  const pageScreen = document.querySelector('[data-page-screen]');
  const back = document.querySelector('[data-back]');
  const ring = back.querySelector('[data-ring]');
  const pages = [...document.querySelectorAll('[data-page]')];
  let current = null;

  /* ---------- entrada suave e contagem dos números ---------- */
  const countUp = (el) => {
    if (el.closest('.stat--ph')) return;
    const to = Number(el.dataset.count) || 0;
    const suf = el.dataset.suffix || '';
    if (reduced()) return (el.textContent = to + suf);
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / 1600);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + suf;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        e.target.querySelectorAll('[data-count]').forEach(countUp);
        io.unobserve(e.target);
      }),
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }
  );
  const watch = (root) => root.querySelectorAll('.rv:not(.is-in)').forEach((el) => io.observe(el));
  watch(home);

  /* ---------- carrossel de depoimentos ---------- */
  function initCarousels(root) {
    root.querySelectorAll('[data-carousel]').forEach((car) => {
      if (car.dataset.ready) return;
      car.dataset.ready = '1';
      const trackEl = car.querySelector('[data-carousel-track]');
      const n = trackEl.children.length;
      const dots = [...car.querySelectorAll('[data-carousel-dot]')];
      let i = 0;
      const go = (k) => {
        i = (k + n) % n;
        trackEl.style.transform = `translateX(-${i * 100}%)`;
        dots.forEach((d, j) => d.classList.toggle('is-on', j === i));
        [...trackEl.children].forEach((ch, j) => ch.setAttribute('aria-hidden', j === i ? 'false' : 'true'));
      };
      car.querySelector('[data-carousel-prev]')?.addEventListener('click', () => go(i - 1));
      car.querySelector('[data-carousel-next]')?.addEventListener('click', () => go(i + 1));
      dots.forEach((d) => d.addEventListener('click', () => go(Number(d.dataset.carouselDot))));
      let x0 = null;
      trackEl.addEventListener('touchstart', (e) => (x0 = e.touches[0].clientX), { passive: true });
      trackEl.addEventListener('touchend', (e) => {
        if (x0 == null) return;
        const dx = e.changedTouches[0].clientX - x0;
        if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
        x0 = null;
      });
      go(0);
    });
  }

  const prepare = (root) => {
    initRows(root);
    initCarousels(root);
    initForms(root, content);
    watch(root);
  };

  /* ---------- vídeo de apresentação: player no lugar da capa ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-inline-video]');
    if (!b) return;
    const s = JSON.parse(b.dataset.inlineVideo);
    const wrap = document.createElement('div');
    wrap.className = `fvideo__frame fvideo__frame--playing${s.kind === 'instagram' ? ' fvideo__frame--ig' : ''}`;
    wrap.innerHTML = playerHTML({ ...s, wide: true });
    b.replaceWith(wrap);
  });

  /* ---------- agenda: horário → formulário ---------- */
  document.addEventListener('click', (e) => {
    const slot = e.target.closest('.slot[data-slot]');
    const backBtn = e.target.closest('[data-agenda-back]');
    if (!slot && !backBtn) return;
    const ag = (slot || backBtn).closest('[data-agenda]');
    const slotsEl = ag.querySelector('[data-agenda-slots]');
    const formEl = ag.querySelector('[data-agenda-form]');
    if (slot) {
      formEl.querySelector('[data-agenda-form-slot]').innerHTML = meetingForm(content, { label: slot.dataset.slot });
      slotsEl.hidden = true;
      formEl.hidden = false;
      initForms(formEl, content);
    } else {
      formEl.hidden = true;
      slotsEl.hidden = false;
    }
    const top = ag.getBoundingClientRect().top + pageScreen.scrollTop - 90;
    pageScreen.scrollTo({ top, behavior: reduced() ? 'auto' : 'smooth' });
  });

  /* ---------- botão fixo "Solicitar proposta" ---------- */
  let ctaObs = null;
  const cta = document.querySelector('[data-sticky-cta]');
  function watchCta(root) {
    ctaObs?.disconnect();
    const form = root && root.querySelector('[data-form-anchor]');
    if (!form) {
      cta.classList.add('is-hidden');
      cta.hidden = true;
      return;
    }
    cta.hidden = false;
    ctaObs = new IntersectionObserver(([en]) => cta.classList.toggle('is-hidden', en.isIntersecting), { threshold: 0.02 });
    ctaObs.observe(form);
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-scroll-form]');
    if (!a) return;
    e.preventDefault();
    const f = document.getElementById('form-proposta');
    if (f) pageScreen.scrollTo({ top: f.getBoundingClientRect().top + pageScreen.scrollTop - 24, behavior: reduced() ? 'auto' : 'smooth' });
  });

  /* ---------- progresso da leitura no anel do botão voltar ---------- */
  const progress = () => {
    const max = pageScreen.scrollHeight - pageScreen.clientHeight;
    const p = max > 0 ? Math.min(1, pageScreen.scrollTop / max) : 1;
    ring.style.strokeDashoffset = String(100 - p * 100);
    back.classList.toggle('is-done', p > 0.98);
  };
  pageScreen.addEventListener('scroll', progress, { passive: true });

  const settle = (fn) => {
    track.classList.add('is-moving');
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      track.classList.remove('is-moving');
      fn && fn();
    };
    track.addEventListener('transitionend', (e) => e.target === track && end(), { once: true });
    setTimeout(end, reduced() ? 0 : 900);
  };

  /* sub-rotas da página Solicitar Proposta */
  function proposalRoute(page, sub) {
    const slider = page.querySelector('[data-slider]');
    if (!slider) return;
    const detail = slider.querySelector('[data-proposal-detail]');
    const html = sub ? proposalDetail(content, sub) : '';
    if (html) {
      detail.innerHTML = html;
      prepare(detail);
    }
    watchCta(html ? detail : null);
    slider.classList.toggle('is-detail', !!html);
  }

  function show(route, animate = true) {
    viewport.scrollLeft = 0;
    const [id, sub] = route.split('/');
    if (PAGE_IDS.includes(id) && pages.some((p) => p.dataset.page === id)) {
      const page = pages.find((p) => p.dataset.page === id);
      const samePage = current === id;
      if (!samePage) {
        pages.forEach((p) => p.classList.toggle('is-active', p === page));
        pageScreen.setAttribute('aria-hidden', 'false');
        home.setAttribute('aria-hidden', 'true');
        if (!animate) track.style.transition = 'none';
        track.classList.add('is-page');
        if (!animate) requestAnimationFrame(() => (track.style.transition = ''));
        back.hidden = false;
        requestAnimationFrame(() => back.classList.add('is-on'));
        settle(() => pageScreen.focus({ preventScroll: true }));
        prepare(page);
      }
      if (id === 'proposta') proposalRoute(page, sub);
      else watchCta(null);
      if (!samePage) pageScreen.scrollTop = 0;
      else {
        const heroEnd = page.querySelector('.phero')?.offsetHeight || 0;
        pageScreen.scrollTo({ top: Math.min(pageScreen.scrollTop, heroEnd), behavior: 'auto' });
      }
      progress();
      document.title = `${page.getAttribute('aria-label')} — ${content.abertura?.nome || 'Gabriel'}`;
      current = id;
    } else {
      if (current === null && !track.classList.contains('is-page')) return;
      home.setAttribute('aria-hidden', 'false');
      track.classList.remove('is-page');
      back.classList.remove('is-on');
      watchCta(null);
      document.title = content.site?.titulo || document.title;
      settle(() => {
        pageScreen.setAttribute('aria-hidden', 'true');
        pages.forEach((p) => p.classList.remove('is-active'));
        back.hidden = true;
        const card = home.querySelector(`[data-open="${current}"]`);
        current = null;
        if (card) card.focus({ preventScroll: true });
      });
    }
  }

  const route = (animate) => show(decodeURIComponent(location.hash.slice(1)), animate);
  window.addEventListener('hashchange', () => route(true));

  function goHome() {
    history.pushState(null, '', location.pathname + location.search);
    show('', true);
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-home-link]')) {
      e.preventDefault();
      goHome();
    }
  });
  back.addEventListener('click', goHome);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented && current && document.querySelector('[data-lb]').hidden) goHome();
  });

  route(false);
})();
