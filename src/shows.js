/* Apresentações e repertório: tudo vem de conteudo.json → apresentacoes. Listas vazias não aparecem. */
import { esc, filled, phClass, waLink } from './content.js';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export function renderShows(c) {
  const a = c.apresentacoes || {};
  const box = document.querySelector('[data-shows]');
  if (!box) return;
  const aside = document.querySelector('.shows__aside');
  if (aside && filled(a.foto)) {
    const fig = document.createElement('figure');
    fig.className = 'shows__photo';
    fig.setAttribute('data-reveal-media', '');
    const big = filled(a.fotoGrande) ? ` srcset="${esc(a.foto)} 900w, ${esc(a.fotoGrande)} 1800w" sizes="(max-width: 900px) 90vw, 30vw"` : '';
    fig.innerHTML = `<div class="media"><div class="media__inner" data-parallax><img src="${esc(a.foto)}"${big} alt="${esc(a.fotoAlt || '')}" loading="lazy" decoding="async" /></div></div>`;
    aside.appendChild(fig);
  }
  const parts = [];
  const eventos = (a.eventos || []).filter(filled);
  if (eventos.length) {
    parts.push(`<div class="blk" data-reveal><p class="blk__t">${esc(a.eventosTitulo || '')}</p>
      <ul class="events">${eventos.map((e) => `<li><span class="${phClass(e).trim()}">${esc(e)}</span></li>`).join('')}</ul></div>`);
  }
  const formatos = (a.formatos || []).filter((f) => filled(f.titulo));
  if (formatos.length) {
    parts.push(`<div class="blk" data-reveal><p class="blk__t">${esc(a.formatosTitulo || '')}</p>
      <ol class="formats">${formatos
        .map((f, i) => `<li><b>${ROMAN[i] || i + 1}</b><div><h4 class="${phClass(f.titulo).trim()}">${esc(f.titulo)}</h4>${filled(f.texto) ? `<p class="${phClass(f.texto).trim()}">${esc(f.texto)}</p>` : ''}</div></li>`)
        .join('')}</ol></div>`);
  }
  const rep = (a.repertorio || []).filter((r) => filled(r.categoria) || (r.musicas || []).some(filled));
  if (rep.length) {
    parts.push(`<div class="blk" data-reveal><p class="blk__t">${esc(a.repertorioTitulo || '')}</p>
      <div class="rep">${rep
        .map((r) => `<div><h4 class="${phClass(r.categoria).trim()}">${esc(r.categoria || '')}</h4><ul>${(r.musicas || [])
          .filter(filled)
          .map((m) => `<li class="${phClass(m).trim()}">${esc(m)}</li>`)
          .join('')}</ul></div>`)
        .join('')}</div></div>`);
  }
  const p = a.personalizacao;
  if (p && filled(p.titulo)) {
    parts.push(`<div class="custom" data-reveal><h4 class="${phClass(p.titulo).trim()}">${esc(p.titulo)}</h4>
      ${filled(p.texto) ? `<p class="${phClass(p.texto).trim()}">${esc(p.texto)}</p>` : ''}
      <a class="btn btn--wa" href="${esc(waLink(c, p.mensagem))}" target="_blank" rel="noopener"><i class="ico-wa" aria-hidden="true"></i><span>${esc(p.textoBotao || 'Conversar no WhatsApp')}</span></a></div>`);
  }
  box.innerHTML = parts.join('');
}
