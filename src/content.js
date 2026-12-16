/*
 * Conteúdo editável: site/conteudo/conteudo.json.
 * Uma cópia vai embutida no bundle (o site abre mesmo sem o arquivo); o arquivo publicado tem prioridade,
 * então trocar textos, fotos, vídeos e contatos não exige recompilar.
 */
import defaults from '../site/conteudo/conteudo.json';

export async function loadContent() {
  try {
    const r = await fetch('conteudo/conteudo.json', { cache: 'no-cache' });
    if (r.ok) return await r.json();
  } catch (e) {
    /* usa a cópia embutida */
  }
  return defaults;
}

export const get = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
export const filled = (v) => typeof v === 'string' && v.trim() !== '';

/* textos-modelo: "inserir" no texto ou "_provisorio": true no item (sublinhado pontilhado até serem trocados) */
const PH = /inserir/i;
export const isPlaceholder = (s) => PH.test(String(s || ''));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const ph = (s, item) => (isPlaceholder(s) || (item && item._provisorio) ? ' ph' : '');

export const waNumber = (c) => String(get(c, 'contatos.whatsapp') || '').replace(/\D/g, '');

/* link do WhatsApp com mensagem pronta */
export function waLink(c, message) {
  const num = waNumber(c);
  const msg = message || get(c, 'contatos.mensagem') || '';
  const q = msg ? `?text=${encodeURIComponent(msg)}` : '';
  // sem número ainda: abre o WhatsApp com a mensagem e a pessoa escolhe o contato (o botão nunca fica sem função)
  return num ? `https://wa.me/${num}${q}` : `https://wa.me/${q}`;
}

export function mailLink(c, subject, body) {
  const e = String(get(c, 'contatos.email') || '').trim();
  if (!e) return '';
  const q = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean).join('&');
  return `mailto:${e}${q ? '?' + q : ''}`;
}

/* textos fixos da tela inicial (data-c="caminho.no.json") */
export function bindContent(c) {
  document.querySelectorAll('[data-c]').forEach((el) => {
    const v = get(c, el.dataset.c);
    if (!filled(v)) return;
    el.textContent = v;
    el.classList.toggle('ph', isPlaceholder(v));
  });
  if (filled(get(c, 'site.titulo'))) document.title = c.site.titulo;
  const desc = document.querySelector('meta[name="description"]');
  if (desc && filled(get(c, 'site.descricao'))) desc.content = c.site.descricao;

  const ab = c.abertura || {};
  const img = document.querySelector('[data-hero-img]');
  if (img && filled(ab.fotoAlt)) img.alt = ab.fotoAlt;
  if (img && filled(ab.foto) && !ab.foto.includes('gabriel-hero')) {
    // foto de abertura trocada no JSON: usa o arquivo informado
    img.closest('picture').querySelectorAll('source').forEach((s) => s.remove());
    img.removeAttribute('srcset');
    img.src = ab.foto;
  }
  if (ab.fotoHorizontal) document.querySelector('.cover')?.classList.add('cover--wide');
  const logo = document.querySelector('[data-logo]');
  if (logo && filled(ab.logo)) logo.innerHTML = `<img src="${esc(ab.logo)}" alt="${esc(ab.nome || '')}" />`;
  document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
}
