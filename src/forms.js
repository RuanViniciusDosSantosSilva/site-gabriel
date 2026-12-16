/*
 * Formulários (proposta e agendamento) e agenda de horários.
 * Sem servidor: ao confirmar, os dados viram uma mensagem pronta no WhatsApp do Gabriel
 * (e, se houver e-mail configurado, a pessoa pode enviar por e-mail também).
 */
import { esc, filled, ph, waLink, mailLink } from './content.js';
import { ICO } from './ui.js';

const UF = ['Acre', 'Alagoas', 'Amapá', 'Amazonas', 'Bahia', 'Ceará', 'Distrito Federal', 'Espírito Santo', 'Goiás', 'Maranhão', 'Mato Grosso', 'Mato Grosso do Sul', 'Minas Gerais', 'Pará', 'Paraíba', 'Paraná', 'Pernambuco', 'Piauí', 'Rio de Janeiro', 'Rio Grande do Norte', 'Rio Grande do Sul', 'Rondônia', 'Roraima', 'Santa Catarina', 'São Paulo', 'Sergipe', 'Tocantins'];

const field = (name, label, { type = 'text', req = false, placeholder = '', full = false, auto = '' } = {}) =>
  `<label class="fld${full ? ' fld--full' : ''}"><span class="fld__label">${esc(label)}${req ? ' *' : ''}</span>
    <input class="fld__input" name="${name}" type="${type}" placeholder="${esc(placeholder)}"${req ? ' required' : ''}${auto ? ` autocomplete="${auto}"` : ''}${type === 'tel' ? ' inputmode="tel" data-phone' : ''} />
    <span class="fld__err" aria-live="polite"></span></label>`;

const select = (name, label, options, req) =>
  `<label class="fld"><span class="fld__label">${esc(label)}${req ? ' *' : ''}</span>
    <span class="fld__sel"><select class="fld__input" name="${name}"${req ? ' required' : ''}><option value="">Selecione...</option>${options.map((o) => `<option>${esc(o)}</option>`).join('')}</select></span>
    <span class="fld__err" aria-live="polite"></span></label>`;

const check = (name, label) => `<label class="chk"><input type="checkbox" name="${name}" /><span>${esc(label)}</span></label>`;

function personal(withSubject) {
  return `<p class="fsec">Seus dados</p><div class="fgrid">
    ${field('nome', 'Nome', { req: true, placeholder: 'Informe seu nome', auto: 'given-name' })}
    ${field('sobrenome', 'Sobrenome', { req: true, placeholder: 'Informe seu sobrenome', auto: 'family-name' })}
    ${field('telefone', 'WhatsApp / Telefone', { type: 'tel', req: true, placeholder: '(00) 00000-0000', auto: 'tel' })}
    ${field('email', 'E-mail', { type: 'email', req: true, placeholder: 'seu@email.com', auto: 'email' })}
    ${withSubject ? field('assunto', 'Assunto', { placeholder: 'Informe o assunto que deseja tratar na reunião', full: true }) : ''}
  </div>`;
}

function eventBlock(c, { services } = {}) {
  const tipos = (c.formulario?.tiposEvento || []).filter(filled);
  const svc = (services || []).filter((s) => filled(s.nome));
  return `<p class="fsec">Sobre o seu evento</p><div class="fgrid">
    ${svc.length ? `<div class="fld fld--full" data-group="servicos" data-req><span class="fld__label">Serviços de interesse *</span>
      <div class="chkbox">${svc.map((s) => `<label class="chk"><input type="checkbox" name="servicos" value="${esc(s.nome)}" /><span class="${ph(s.nome, s).trim()}">${esc(s.nome)}</span></label>`).join('')}</div>
      <span class="fld__err" aria-live="polite"></span></div>` : ''}
    ${!svc.length && tipos.length ? select('tipo', 'Tipo de evento', tipos, true) : ''}
    <div class="fld--full fgrid fgrid--date">
      <label class="fld"><span class="fld__label">Data do evento *</span><input class="fld__input" name="data" type="date" required /><span class="fld__err" aria-live="polite"></span></label>
      <label class="fld fld--time"><span class="fld__label">Horário</span><input class="fld__input" name="hora" type="time" /><span class="fld__err"></span></label>
    </div>
    <div class="fld--full">${check('semData', 'Ainda não tenho data definida')}</div>
    ${field('cidade', 'Cidade', { req: true, placeholder: 'Cidade do evento', auto: 'address-level2' })}
    ${select('estado', 'Estado', UF, true)}
    ${field('local', 'Local do evento', { placeholder: 'Informe o nome do espaço, salão de festa, igreja, etc...', full: true })}
    <div class="fld--full">${check('semLocal', 'Local a ser definido')}</div>
    <label class="fld fld--full"><span class="fld__label">Observações</span><textarea class="fld__input" name="obs" rows="4" placeholder="Informações adicionais sobre o seu evento..."></textarea></label>
  </div>`;
}

const note = (c) =>
  `<p class="fnote">Ao enviar, a sua mensagem abre no WhatsApp do Gabriel com os dados preenchidos${filled(c.formulario?.privacidade) ? ` · <a href="${esc(c.formulario.privacidade)}" target="_blank" rel="noopener">Política de Privacidade</a>` : ''}.</p>`;

export function proposalForm(c, ev, services) {
  return `<section class="fwrap" id="form-proposta" data-form-anchor>
    <h3 class="fwrap__title rv">Solicitar Proposta</h3>
    <p class="fwrap__sub type-body rv">Preencha o formulário abaixo para receber uma proposta personalizada para o seu evento.</p>
    <form class="fbox rv" data-form="proposta" data-evento="${esc(ev.nome)}" novalidate><div class="fbox__body">
      ${personal(false)}${eventBlock(c, { services })}
      <button class="fsubmit" type="submit">Solicitar proposta</button>${note(c)}
    </div></form></section>`;
}

export function meetingForm(c, slot) {
  const a = c.agenda || {};
  return `<form class="fbox" data-form="agenda" data-slot="${esc(slot.label)}" novalidate>
    <div class="fbox__head"><span class="dcard__ico">${ICO.cal}</span><div><p class="fbox__when">${esc(slot.label)}</p>
      <p class="fbox__meta">${esc([a.duracao, a.meio].filter(filled).join(' '))}</p></div></div>
    <div class="fbox__body">${personal(true)}${eventBlock(c)}
      <button class="fsubmit" type="submit">Confirmar agendamento</button>${note(c)}</div></form>`;
}

/* ---------- agenda ---------- */
const KEYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
export function slots(c) {
  const a = c.agenda || {};
  const hours = a.horarios || {};
  const days = Number(a.dias) || 21;
  const blocked = new Set((a.datasBloqueadas || []).filter(filled));
  const iso = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });
  const fmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' });
  const out = [];
  const now = new Date();
  for (let i = 1; i <= days; i++) {
    const d = new Date(now.getTime() + i * 864e5);
    const wd = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'America/Sao_Paulo' }).format(d);
    const key = KEYS[['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(wd)];
    const list = (hours[key] || []).filter(filled);
    if (!list.length || blocked.has(iso.format(d))) continue;
    let label = fmt.format(d);
    label = label.charAt(0).toUpperCase() + label.slice(1);
    out.push({ label, hours: list });
  }
  return out;
}

export function agendaHTML(c) {
  const a = c.agenda || {};
  const list = slots(c);
  return `<div class="agenda" data-agenda>
    <div class="agenda__slots" data-agenda-slots>
      ${filled(a.fuso) ? `<div class="tzbox rv">${ICO.clock}<span>${esc(a.fuso)}</span></div>` : ''}
      ${list.length ? list
        .map(
          (d) => `<div class="dcard rv"><div class="dcard__head"><span class="dcard__ico">${ICO.cal}</span><p class="dcard__date">${esc(d.label)}</p></div>
          <div class="dcard__slots">${d.hours.map((h) => `<button type="button" class="slot" data-slot="${esc(d.label)} às ${esc(h)}">${esc(h)}</button>`).join('')}</div></div>`
        )
        .join('') : `<p class="pintro"><span class="ph">Horários disponíveis — inserir em agenda.horarios</span></p>`}
    </div>
    <div class="agenda__form" data-agenda-form hidden>
      <button type="button" class="linkback" data-agenda-back>← Voltar</button>
      ${filled(a.fuso) ? `<div class="tzbox">${ICO.clock}<span>${esc(a.fuso)}</span></div>` : ''}
      <div data-agenda-form-slot></div>
    </div></div>`;
}

/* ---------- comportamento ---------- */
const digits = (s) => String(s || '').replace(/\D/g, '');
function maskPhone(v) {
  const d = digits(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function validate(form) {
  let ok = true;
  const setErr = (wrap, msg) => {
    if (!wrap) return;
    wrap.classList.toggle('is-err', !!msg);
    const e = wrap.querySelector('.fld__err');
    if (e) e.textContent = msg || '';
    if (msg) ok = false;
  };
  form.querySelectorAll('.fld').forEach((w) => setErr(w, ''));
  form.querySelectorAll('[required]').forEach((el) => {
    if (el.disabled) return;
    const w = el.closest('.fld');
    const v = el.value.trim();
    if (!v) return setErr(w, 'Campo obrigatório');
    if (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return setErr(w, 'E-mail inválido');
    if (el.hasAttribute('data-phone') && digits(v).length < 10) return setErr(w, 'Telefone inválido');
  });
  form.querySelectorAll('[data-group][data-req]').forEach((g) => {
    if (!g.querySelector('input:checked')) setErr(g, 'Selecione pelo menos uma opção');
  });
  return ok;
}

function message(form) {
  const f = new FormData(form);
  const v = (k) => String(f.get(k) || '').trim();
  const dataBR = v('data') ? v('data').split('-').reverse().join('/') : '';
  const lines = [];
  if (form.dataset.form === 'agenda') {
    lines.push('Olá, Gabriel! Gostaria de agendar uma reunião.', '', `*Horário escolhido:* ${form.dataset.slot}`);
  } else {
    lines.push(`Olá, Gabriel! Gostaria de receber uma proposta para ${form.dataset.evento ? form.dataset.evento.toLowerCase() : 'o meu evento'}.`);
  }
  lines.push('', `*Nome:* ${v('nome')} ${v('sobrenome')}`, `*WhatsApp:* ${v('telefone')}`, `*E-mail:* ${v('email')}`);
  if (v('assunto')) lines.push(`*Assunto:* ${v('assunto')}`);
  const svc = f.getAll('servicos').map(String);
  if (svc.length) lines.push(`*Serviços de interesse:* ${svc.join(', ')}`);
  if (v('tipo')) lines.push(`*Tipo de evento:* ${v('tipo')}`);
  lines.push(`*Data do evento:* ${f.get('semData') ? 'ainda não definida' : [dataBR, v('hora')].filter(Boolean).join(' às ')}`);
  lines.push(`*Cidade:* ${v('cidade')} — ${v('estado')}`);
  lines.push(`*Local:* ${f.get('semLocal') ? 'a definir' : v('local') || '—'}`);
  if (v('obs')) lines.push(`*Observações:* ${v('obs')}`);
  return lines.join('\n');
}

export function initForms(root, c) {
  root.querySelectorAll('[data-phone]').forEach((el) => {
    if (el.dataset.ready) return;
    el.dataset.ready = '1';
    el.addEventListener('input', () => (el.value = maskPhone(el.value)));
  });
  root.querySelectorAll('form[data-form]').forEach((form) => {
    if (form.dataset.ready) return;
    form.dataset.ready = '1';
    const toggle = (box, names) => {
      const cb = form.querySelector(`[name="${box}"]`);
      if (!cb) return;
      cb.addEventListener('change', () =>
        names.forEach((n) => {
          const el = form.querySelector(`[name="${n}"]`);
          if (!el) return;
          el.disabled = cb.checked;
          el.closest('.fld')?.classList.toggle('is-off', cb.checked);
          el.closest('.fld')?.classList.remove('is-err');
        })
      );
    };
    toggle('semData', ['data', 'hora']);
    toggle('semLocal', ['local']);
    form.addEventListener('input', (e) => e.target.closest('.fld')?.classList.remove('is-err'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validate(form)) {
        form.querySelector('.is-err')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      const msg = message(form);
      window.open(waLink(c, msg), '_blank', 'noopener');
      const mail = mailLink(c, form.dataset.form === 'agenda' ? 'Agendamento de reunião' : 'Solicitação de proposta', msg.replace(/\*/g, ''));
      const body = form.querySelector('.fbox__body');
      body.insertAdjacentHTML(
        'beforeend',
        `<div class="fdone" role="status"><p><strong>Pronto!</strong> A mensagem com os seus dados foi aberta no WhatsApp — é só enviar.</p>
        <p><a href="${waLink(c, msg)}" target="_blank" rel="noopener">Abrir o WhatsApp de novo</a>${mail ? ` · <a href="${mail}">Enviar por e-mail</a>` : ''}</p></div>`
      );
      form.querySelector('.fsubmit').disabled = true;
    });
  });
}
