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

/* textos-modelo (aparecem com sublinhado pontilhado até serem substituídos) */
const PH = /inserir|^título d|^formato de apresentação|^tipo de cerimônia|^categoria do repertório|^música — artista$/i;
export const isPlaceholder = (s) => PH.test(String(s || ''));

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const phClass = (s) => (isPlaceholder(s) ? ' ph' : '');

/* link do WhatsApp com mensagem pronta */
export function waLink(c, message) {
  const num = String(get(c, 'whatsapp.numero') || '').replace(/\D/g, '');
  const msg = message || get(c, 'whatsapp.mensagem') || '';
  const q = msg ? `?text=${encodeURIComponent(msg)}` : '';
  // sem número ainda: abre o WhatsApp com a mensagem e a pessoa escolhe o contato (o botão nunca fica sem função)
  return num ? `https://wa.me/${num}${q}` : `https://wa.me/${q}`;
}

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

  const hero = c.abertura || {};
  const img = document.querySelector('[data-hero-img]');
  if (img && filled(hero.fotoAlt)) img.alt = hero.fotoAlt;
  if (img && filled(hero.foto) && !hero.foto.includes('gabriel-hero')) {
    // foto de abertura trocada no JSON: usa o arquivo informado
    img.closest('picture').querySelectorAll('source').forEach((s) => s.remove());
    img.removeAttribute('srcset');
    img.src = hero.foto;
  }
  const cf = get(c, 'contato.foto');
  const ci = document.querySelector('[data-contact-img]');
  if (ci && filled(cf)) {
    ci.removeAttribute('srcset');
    ci.src = cf;
  }

  const href = waLink(c);
  if (!String(get(c, 'whatsapp.numero') || '').replace(/\D/g, '')) {
    console.warn('[site] Número do WhatsApp ainda não configurado em conteudo/conteudo.json → whatsapp.numero');
  }
  document.querySelectorAll('[data-wa]').forEach((a) => {
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
  });

  const redes = (c.redes || []).filter((r) => filled(r.url) && filled(r.rede));
  document.querySelectorAll('[data-socials]').forEach((ul) => {
    ul.innerHTML = redes.map((r) => `<li><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.rede)}</a></li>`).join('');
  });
  document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
}
