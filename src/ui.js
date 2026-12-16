/*
 * Blocos visuais reutilizados pelas páginas: capa, introdução, faixa numerada com foto, serviço com vídeos,
 * perguntas, lista de propostas, depoimentos, números, colagem de fotos e vídeo de apresentação.
 */
import { esc, filled, ph } from './content.js';
import { videoSource } from './media.js';

export const num = (i) => String(i + 1).padStart(2, '0');
export const ext = 'target="_blank" rel="noopener"';
export const ICO = {
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>',
  chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  chevL: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
  cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  doc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/></svg>',
};

const imgTag = (cls, src, foco, eager) =>
  filled(src) ? `<img class="${cls}" src="${esc(src)}" alt="" decoding="async"${eager ? '' : ' loading="lazy"'}${foco ? ` style="object-position:${esc(foco)}"` : ''} />` : '';

/* capa das páginas: título enorme sobre a foto (zoom lento) */
export function hero(p) {
  const src = p.fotoGrande || p.foto;
  const foco = (p.fotoGrande ? p.focoGrande : p.foco) || '';
  const vars = `${foco ? `--f:${esc(foco)};` : ''}${filled(p.focoCelular) ? `--fm:${esc(p.focoCelular)};` : ''}`;
  const img = filled(src) ? `<div class="phero__kb"><img class="phero__img" src="${esc(src)}" alt="" decoding="async" loading="lazy"${vars ? ` style="${vars}"` : ''} /></div>` : '';
  const long = String(p.titulo || '').length > 14 ? ' phero__title--long' : '';
  return `<section class="phero"><div class="phero__media">${img}<div class="phero__shade"></div><h2 class="phero__title${long}">${esc(p.titulo)}</h2></div></section>`;
}

export const intro = (texts, opts = {}) => {
  const t = (texts || []).filter(filled);
  if (!t.length) return '';
  return `<div class="pintro${opts.left ? ' pintro--left' : ''}">${t
    .map((x, i) => `<p class="rv${ph(x)}${opts.leadItalic && i === 0 ? ' pintro__lead' : ''}">${esc(x)}</p>`)
    .join('')}</div>`;
};

export const tags = (list, item) => {
  const l = (list || []).filter(filled);
  return l.length ? `<div class="tags rv">${l.map((t) => `<span class="tag${ph(t, item)}">${esc(t)}</span>`).join('')}</div>` : '';
};

/* faixa numerada com foto de fundo (níveis de atuação, tipo de evento) */
export function band({ n, titulo, textos, tagList, foto, foco, item }) {
  return `<section class="band">${imgTag('band__img', foto, foco)}<div class="band__shade"></div><div class="band__body">
      ${n != null ? `<p class="label rv">${num(n)}</p>` : ''}<h3 class="band__title rv${ph(titulo, item)}">${esc(titulo)}</h3>
      ${(textos || []).filter(filled).map((t) => `<p class="band__text type-body rv${ph(t, item)}">${esc(t)}</p>`).join('')}
      ${tags(tagList, item)}
    </div></section>`;
}

/* fileira de vídeos curtos (ou molduras provisórias) */
export function videoRow(videos, group) {
  const real = (videos || []).map((v) => ({ v, s: videoSource(v) })).filter((x) => x.s);
  if (!real.length) {
    const n = Math.max(4, (videos || []).length || 6);
    const frames = Array.from({ length: n }, () => '<div class="thumb thumb--ph" aria-hidden="true"><span class="thumb__play thumb__play--ph"></span></div>').join('');
    return `<div class="row rv"><div class="row__track">${frames}</div></div><p class="row__count ph">vídeos — inserir</p>`;
  }
  const thumbs = real.map(({ v, s }) => {
    const poster = s.poster
      ? `<img src="${esc(s.poster)}" alt="" loading="lazy" decoding="async" onerror="this.remove()" />`
      : s.kind === 'mp4'
        ? `<video src="${esc(s.src)}#t=0.5" muted playsinline preload="metadata"></video>`
        : `<span class="thumb__title">${esc(v.titulo || '')}</span>${s.kind === 'instagram' ? '<span class="thumb__ig" aria-hidden="true"></span>' : ''}`;
    return `<button class="thumb${!s.poster && s.kind !== 'mp4' ? ' thumb--text' : ''}" type="button" data-lb-item="video" data-lb-group="${esc(group)}" data-video='${esc(JSON.stringify({ ...s, wide: v.formato === 'horizontal' }))}' aria-label="Assistir${v.titulo ? ': ' + esc(v.titulo) : ' vídeo'}">${poster}<span class="thumb__shade"></span><span class="thumb__play"></span></button>`;
  });
  return `<div class="row rv" data-row>
      <button class="row__nav row__nav--prev" type="button" data-row-prev aria-label="Anteriores" disabled>${ICO.chevL}</button>
      <div class="row__track" data-row-track>${thumbs.join('')}</div>
      <button class="row__nav row__nav--next" type="button" data-row-next aria-label="Próximos">${ICO.chev}</button>
    </div><p class="row__count">${real.length} ${real.length === 1 ? 'vídeo' : 'vídeos'}</p>`;
}

/* serviço numerado com texto e vídeos */
export function service(s, i, group) {
  return `<div class="item"><p class="label label--accent rv">${num(i)}</p>
    <h3 class="item__title rv${ph(s.nome, s)}">${esc(s.nome)}</h3>
    ${filled(s.texto) ? `<p class="item__text type-body rv${ph(s.texto, s)}">${esc(s.texto)}</p>` : ''}
    ${videoRow(s.videos, group || s.id)}</div>`;
}

export function faq(title, list) {
  const l = (list || []).filter((q) => filled(q.pergunta));
  if (!l.length) return '';
  return `<section class="faq"><h3 class="faq__title rv">${esc(title)}</h3><div class="faq__list">${l
    .map(
      (q) => `<details class="faq__item rv"><summary class="faq__q"><span class="${ph(q.pergunta, q).trim()}">${esc(q.pergunta)}</span><i class="faq__plus" aria-hidden="true"></i></summary>
      <div class="faq__a type-body${ph(q.resposta, q)}">${esc(q.resposta || '')}</div></details>`
    )
    .join('')}</div></section>`;
}

/* lista de propostas por tipo de evento */
export function explore(eventos, servicosById) {
  const l = (eventos || []).filter((e) => filled(e.nome));
  if (!l.length) return '';
  return `<section class="explore"><div class="explore__head"><h3 class="explore__title rv">Explore as Propostas</h3>
    <p class="explore__sub type-body rv">Clique para ver as propostas oferecidas para cada tipo de evento.</p></div>
    <div class="explore__list">${l
      .map(
        (e, i) => `<a class="erow rv" href="#proposta/${esc(e.id)}">${imgTag('erow__img', e.foto, e.foco)}<span class="erow__shade"></span>
        <span class="erow__body"><span class="label erow__num">${num(i)}</span><span class="erow__title">${esc(e.nome)}</span>
        ${tags((e.servicos || []).map((id) => servicosById[id]?.nome).filter(Boolean), { _provisorio: (e.servicos || []).some((id) => servicosById[id]?._provisorio) })}
        <span class="erow__cta"><i></i>Ver proposta</span></span></a>`
      )
      .join('')}</div></section>`;
}

/* depoimentos em carrossel */
export function testimonials(d, eventId) {
  if (!d) return '';
  const items = (d.itens || []).filter((t) => (t.textos || []).some(filled) && (!eventId || !t.eventos || !t.eventos.length || t.eventos.includes(eventId)));
  if (!items.length) return '';
  const initials = (n) => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || '★';
  return `<section class="testi" data-carousel><div class="testi__head"><h3 class="testi__title rv">${esc(d.titulo || 'Depoimentos')}</h3>
      ${filled(d.texto) ? `<p class="testi__sub type-body rv">${esc(d.texto)}</p>` : ''}</div>
    <div class="testi__viewport rv"><div class="testi__track" data-carousel-track>${items
      .map(
        (t) => `<article class="tcard${t._provisorio ? ' tcard--ph' : ''}">
        <div class="tcard__ava">${filled(t.foto) ? `<img src="${esc(t.foto)}" alt="" loading="lazy" decoding="async" />` : `<span>${esc(initials(t.autor))}</span>`}</div>
        <h4 class="tcard__event${ph(t.evento, t)}">${esc(t.evento || '')}</h4>
        ${tags(t.servicos, t)}
        ${(t.textos || []).filter(filled).map((x) => `<p class="tcard__quote${ph(x, t)}">“${esc(x)}”</p>`).join('')}
        ${filled(t.autor) ? `<p class="tcard__author${ph(t.autor, t)}">— ${esc(t.autor)}</p>` : ''}
      </article>`
      )
      .join('')}</div></div>
    ${items.length > 1 ? `<div class="testi__nav"><button type="button" class="testi__arrow" data-carousel-prev aria-label="Anterior">${ICO.chevL}</button>
      <div class="testi__dots">${items.map((_, i) => `<button type="button" class="testi__dot" data-carousel-dot="${i}" aria-label="Depoimento ${i + 1}"></button>`).join('')}</div>
      <button type="button" class="testi__arrow" data-carousel-next aria-label="Próximo">${ICO.chev}</button></div>` : ''}
  </section>`;
}

/* números com contagem animada */
export function stats(n) {
  const l = (n?.itens || []).filter((x) => filled(x.rotulo));
  if (!l.length) return '';
  return `<section class="stats"><h3 class="stats__title rv">${esc(n.titulo || 'Números')}</h3>
    ${filled(n.texto) ? `<p class="stats__sub type-body rv">${esc(n.texto)}</p>` : ''}
    <div class="stats__grid">${l
      .map(
        (x) => `<div class="stat rv${x._provisorio ? ' stat--ph' : ''}"><p class="stat__value" data-count="${Number(x.valor) || 0}" data-suffix="${esc(x.sufixo || '')}">${x._provisorio ? '00' : 0}${esc(x.sufixo || '')}</p>
        <p class="stat__label">${esc(x.rotulo)}</p></div>`
      )
      .join('')}</div></section>`;
}

/* texto com colagem de 3 fotos (página Sobre) */
export function collage(s, i) {
  const f = (s.fotos || []).filter(filled);
  const pics = f.map((src, k) => `<figure class="collage__pic collage__pic--${k + 1}"><img src="${esc(src)}" alt="" loading="lazy" decoding="async" /></figure>`).join('');
  return `<section class="csec${i % 2 ? ' csec--flip' : ''}"><div class="csec__media rv"><div class="collage">${pics}</div></div>
    <div class="csec__text"><h3 class="csec__title rv${ph(s.titulo, s)}">${esc(s.titulo)}</h3>
    ${(s.textos || []).filter(filled).map((t) => `<p class="type-body rv${ph(t, s)}">${esc(t)}</p>`).join('')}</div></section>`;
}

/* vídeo de apresentação (capa + player no clique) */
export function featureVideo(v, label) {
  const s = videoSource(v || {});
  if (!s) {
    return `<div class="fvideo rv"><div class="fvideo__frame fvideo__frame--ph"><span class="thumb__play thumb__play--ph"></span><p class="ph">${esc(label || 'Vídeo')} — inserir link</p></div></div>`;
  }
  const poster = s.poster ? `<img class="fvideo__poster" src="${esc(s.poster)}" alt="" loading="lazy" decoding="async" onerror="this.remove()" />` : '';
  const ig = s.kind === 'instagram' ? ' fvideo__frame--ig thumb--text' : '';
  const title = !s.poster && v.titulo ? `<span class="fvideo__title">${esc(v.titulo)}</span>` : '';
  return `<div class="fvideo rv"><button class="fvideo__frame${ig}" type="button" data-inline-video='${esc(JSON.stringify(s))}' aria-label="Assistir ao vídeo${v.titulo ? ': ' + esc(v.titulo) : ''}">${poster}${title}<span class="thumb__shade"></span><span class="fvideo__play"></span></button></div>`;
}

export const homeLink = () => `<div class="home-link"><a class="pill" href="./" data-home-link>${ICO.back}Voltar ao início</a></div>`;
