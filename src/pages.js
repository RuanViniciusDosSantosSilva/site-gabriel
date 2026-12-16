/*
 * Tela inicial (ícones e cards) e páginas internas: Formatos, Solicitar Proposta, Agendar Reunião e Sobre.
 * Tudo vem de conteudo.json.
 */
import { esc, filled, ph, waLink, mailLink, get } from './content.js';
import { ICONS } from './icons.js';
import { hero, intro, band, service, faq, explore, testimonials, stats, collage, featureVideo, homeLink, tags, ICO, ext } from './ui.js';
import { proposalForm, agendaHTML } from './forms.js';

export const PAGE_IDS = ['formatos', 'proposta', 'agenda', 'sobre'];
const svgIcon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
const CHEVRON = '<svg class="card__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

const byId = (c) => Object.fromEntries((c.servicos || []).map((s) => [s.id, s]));

/* links de contato preenchidos (WhatsApp sempre aparece) */
export function contactLinks(c) {
  const k = c.contatos || {};
  const list = [{ key: 'whatsapp', label: 'WhatsApp', href: waLink(c) }];
  if (filled(k.instagram)) list.push({ key: 'instagram', label: 'Instagram', href: k.instagram });
  if (filled(k.youtube)) list.push({ key: 'youtube', label: 'YouTube', href: k.youtube });
  if (filled(k.tiktok)) list.push({ key: 'tiktok', label: 'TikTok', href: k.tiktok });
  const mail = mailLink(c);
  if (mail) list.push({ key: 'email', label: 'E-mail', href: mail, mail: true });
  if (filled(k.site)) list.push({ key: 'site', label: 'Site', href: k.site });
  return list;
}

export function renderHome(c) {
  document.querySelector('[data-icons]').innerHTML = contactLinks(c)
    .map((l) => `<a class="icon" href="${esc(l.href)}" ${l.mail ? '' : ext} aria-label="${esc(l.label)}" title="${esc(l.label)}">${svgIcon(l.key)}</a>`)
    .join('');
  const pg = c.paginas || {};
  document.querySelector('[data-cards]').innerHTML = PAGE_IDS.filter((id) => pg[id])
    .map((id) => {
      const p = pg[id];
      const img = filled(p.foto) ? `<img class="card__img" src="${esc(p.foto)}" alt="" loading="lazy" decoding="async"${p.foco ? ` style="object-position:${esc(p.foco)}"` : ''} />` : '';
      return `<a class="card rv" href="#${id}" data-open="${id}">${img}<div class="card__shade"></div>
        <div class="card__body"><p class="card__title">${esc(p.titulo)}</p><p class="card__desc type-body">${esc(p.descricao || '')}</p></div>${CHEVRON}</a>`;
    })
    .join('');
}

/* ---------- Formatos ---------- */
function formatosPage(c) {
  const S = byId(c);
  let html = intro(get(c, 'formatos.intro'));
  (c.niveis || []).forEach((nv, i) => {
    const list = (nv.servicos || []).map((id) => S[id]).filter(Boolean);
    html += band({ n: i, titulo: nv.titulo, textos: [nv.texto, list.length ? 'Explore os serviços listados abaixo para entender como cada formato funciona na prática.' : ''], tagList: list.map((s) => s.nome), foto: nv.foto, foco: nv.foco, item: nv });
    html += list.map((s, k) => service(s, k)).join('');
  });
  html += faq('Perguntas Frequentes', c.faq);
  html += explore(c.eventos, S);
  html += testimonials(c.depoimentos);
  return html;
}

/* ---------- Solicitar Proposta ---------- */
function propostaPage(c) {
  const evs = (c.eventos || []).filter((e) => filled(e.nome));
  return `<div class="slider" data-slider><div class="slider__track">
      <div class="slider__pane" data-pane="lista">
        <div class="pintro"><p class="rv">Selecione o tipo de serviço para o qual gostaria de conhecer as propostas e receber um orçamento.</p></div>
        <div class="opts">${evs.map((e) => `<a class="opt rv" href="#proposta/${esc(e.id)}"><span>${esc(e.nome)}</span>${ICO.arrow}</a>`).join('')}</div>
        ${homeLink()}
      </div>
      <div class="slider__pane" data-pane="detalhe" data-proposal-detail></div>
    </div></div>`;
}

export function proposalDetail(c, id) {
  const S = byId(c);
  const ev = (c.eventos || []).find((e) => e.id === id);
  if (!ev) return '';
  const list = (ev.servicos || []).map((sid) => S[sid]).filter(Boolean);
  const prov = { _provisorio: list.some((s) => s._provisorio) };
  const texts = (ev.texto || []).filter(filled);
  const docs = (ev.propostas || []).filter((p) => filled(p.titulo) && filled(p.arquivo));
  return `<div class="pback"><a class="linkback" href="#proposta">${ICO.back}Mostrar opções</a></div>
    <div class="pdetail">
      <p class="pdetail__kicker rv">Propostas de</p><h3 class="pdetail__title rv">${esc(ev.nome)}</h3>
      ${tags(list.map((s) => s.nome), prov)}
      ${texts.map((t) => `<p class="pdetail__text type-body rv${ph(t)}">${esc(t)}</p>`).join('')}
    </div>
    <div class="pvideo">${featureVideo(ev.video, `Vídeo da proposta para ${ev.nome.toLowerCase()}`)}</div>
    ${docs.length ? `<div class="pdocs">${docs.map((d) => `<a class="pill pill--doc rv" href="${esc(d.arquivo)}" ${ext}>${ICO.doc}${esc(d.titulo)}</a>`).join('')}</div>` : ''}
    ${stats(c.numeros)}
    ${band({ titulo: ev.nome, textos: ['Explore os serviços listados abaixo para entender como cada formato funciona na prática.'], tagList: list.map((s) => s.nome), foto: ev.foto, foco: ev.foco, item: prov })}
    ${list.map((s, k) => service(s, k, `${ev.id}-${s.id}`)).join('')}
    ${faq('Perguntas Frequentes', ev.faq)}
    ${testimonials(c.depoimentos, ev.id)}
    ${proposalForm(c, ev, list)}
    ${homeLink()}`;
}

/* ---------- Agendar Reunião ---------- */
function agendaPage(c) {
  return `<div class="pintro"><p class="rv${ph(get(c, 'agenda.intro'))}">${esc(get(c, 'agenda.intro') || '')}</p></div>
    <div class="agenda-wrap">${agendaHTML(c)}</div>`;
}

/* ---------- Sobre ---------- */
function sobrePage(c) {
  const s = c.sobre || {};
  return `${intro(s.intro, { leadItalic: true })}
    <div class="svideo">${featureVideo(s.video, s.video?.titulo || 'Vídeo de apresentação')}</div>
    ${stats(c.numeros)}
    <div class="csecs">${(s.secoes || []).filter((x) => filled(x.titulo)).map((x, i) => collage(x, i)).join('')}</div>
    ${testimonials(c.depoimentos)}`;
}

const BUILDERS = { formatos: formatosPage, proposta: propostaPage, agenda: agendaPage, sobre: sobrePage };

export function renderPages(c) {
  const pg = c.paginas || {};
  document.querySelector('[data-pages]').innerHTML = PAGE_IDS.filter((id) => pg[id])
    .map((id) => `<article class="page" data-page="${id}" aria-label="${esc(pg[id].titulo)}">${hero(pg[id])}${BUILDERS[id](c)}${id === 'proposta' ? '' : homeLink()}</article>`)
    .join('');
}
