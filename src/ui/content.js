/*
 * Liga o conteúdo editável (site/conteudo/momentos.json) à página:
 * textos marcados com data-c="caminho.no.json", link do WhatsApp e do Instagram.
 * Uma cópia do JSON vai embutida no bundle (para abrir mesmo sem o arquivo); o arquivo publicado tem prioridade.
 */
import defaults from '../../site/conteudo/momentos.json';
import { ASSETS } from '../config/site.js';

export async function loadContent() {
  try {
    const r = await fetch(ASSETS.content, { cache: 'no-cache' });
    if (r.ok) return await r.json();
  } catch (e) {
    /* usa a cópia embutida */
  }
  return defaults;
}

const get = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);

export function bindContent(c) {
  document.querySelectorAll('[data-c]').forEach((el) => {
    const v = get(c, el.dataset.c);
    if (typeof v === 'string' && v.trim()) {
      el.textContent = v;
      // texto definitivo (sem traço de placeholder) remove o sublinhado de "editar"
      if (!/inserir|—\s*a definir/i.test(v)) el.classList.remove('ph');
    }
  });
  const enc = c.encerramento || {};
  const wa = enc.whatsapp || {};
  const num = String(wa.numero || '').replace(/\D/g, '');
  const href = num ? `https://wa.me/${num}${wa.mensagemInicial ? '?text=' + encodeURIComponent(wa.mensagemInicial) : ''}` : null;
  document.querySelectorAll('[data-wa-link]').forEach((a) => {
    if (href) {
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener';
      a.removeAttribute('data-anchor');
      a.classList.remove('is-pending');
    } else {
      // número ainda não informado: o botão leva ao encerramento e fica marcado como pendente
      a.href = '#contato';
      a.removeAttribute('target');
      a.dataset.anchor = 'contato';
      a.classList.add('is-pending');
      a.title = 'Número do WhatsApp ainda não configurado (conteudo/momentos.json)';
    }
  });
  const ig = enc.instagram || {};
  document.querySelectorAll('[data-ig-link]').forEach((a) => {
    const user = String(ig.usuario || '').replace(/^@/, '').trim();
    if (ig.mostrar === false) a.hidden = true;
    else if (user) {
      a.href = `https://instagram.com/${encodeURIComponent(user)}`;
      a.textContent = '@' + user;
    } else {
      a.href = '#contato';
      a.removeAttribute('target');
      a.classList.add('ph');
      a.textContent = 'Instagram';
    }
  });
  document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
}

/* âncoras: "início" volta ao topo; "contato" vai ao final da experiência */
export function initAnchors(exp) {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-anchor]');
    if (!a) return;
    e.preventDefault();
    const id = a.dataset.anchor;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const y = id === 'contato' ? exp.scrollForUnit(exp.units.total) : 0;
    window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  });
}
