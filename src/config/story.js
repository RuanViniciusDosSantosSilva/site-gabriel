/*
 * Coreografia da narrativa — um "preset" por peça (cordas, cavalete, braco, tampo, fundo).
 *
 * Para cada preset:
 *  - root:   pose do violino durante o momento (= movimento de câmera), por formato (desktop / mobile);
 *  - photo:  onde a fotografia aparece no espaço — at = centro na tela (NDC -1..1), h = fração da
 *            altura da tela, depth = distância da câmera, aspect = proporção da moldura;
 *  - mask:   como a foto é revelada (cortina, diagonal, vertical, silhueta, iris) — a "personalidade";
 *  - text:   onde o texto se ancora (below | right | left-of-photo | col-left | col-right);
 *  - parts:  peças que se desprendem. Alvos em ESPAÇO DE TELA:
 *              to  = { d:[x, y, profundidade], m:[...] }  posição de revelação (composição deste momento)
 *              far = { d:[...], m:[...] }                  onde repousam (composição do momento seguinte)
 *            r / farR = rotação local (rad), delay = atraso (0..0.3), spin = giro no próprio eixo,
 *            follow = acompanha outra peça (ex.: a barra harmônica colada ao tampo).
 *
 * O CONTEÚDO (foto, título, texto, ordem e quantidade de momentos) vem de site/conteudo/momentos.json.
 */

export const STORY_TIMING = {
  intro: 54, // até o violino 3D estar na pose "herói" (TIMELINE em site.js)
  moment: 14, // duração de cada momento
  outro: 20, // remontagem + contato
};

/* fases dentro de um momento (0..1) — iguais para todos, garantem a sincronização peça/foto/texto */
export const PHASES = {
  compose: [0.0, 0.42], // a câmera vai para a composição do momento
  parts: [0.06, 0.54], // as peças se desprendem
  mask: [0.32, 0.7], // a fotografia é revelada no rastro da peça
  text: [0.5, 0.72], // o texto entra
  exit: [0.8, 1.0], // foto recua em profundidade, texto sai, peças seguem para o repouso
};

/* pose de encerramento (violino remontado ao lado do contato) */
export const OUTRO_POSE = {
  desktop: { pos: [2.35, -0.35, -13.2], euler: [0.16, -0.7, -0.34] },
  mobile: { pos: [0.0, 2.45, -17.5], euler: [0.2, -0.6, -0.05] },
};

export const PRESETS = {
  /* I — as cordas se afastam e atravessam a foto como as cordas de uma harpa; a foto se abre em faixas */
  cordas: {
    rotulo: 'As cordas',
    mask: 'cortina',
    parts: [
      { n: 'corda_sol', to: { d: [-0.04, 0.02, 10.5], m: [0.1, 0.12, 13] }, far: { d: [-0.62, 0.28, 15], m: [-0.75, 0.45, 18] }, r: [0, 0, 0.04], delay: 0 },
      { n: 'corda_re', to: { d: [-0.16, 0.04, 10.5], m: [-0.04, 0.13, 13] }, far: { d: [-0.72, 0.3, 15.5], m: [-0.85, 0.46, 18.5] }, r: [0, 0, 0.04], delay: 0.05 },
      { n: 'corda_la', to: { d: [-0.28, 0.06, 10.5], m: [-0.18, 0.14, 13] }, far: { d: [-0.82, 0.32, 16], m: [-0.95, 0.47, 19] }, r: [0, 0, 0.04], delay: 0.1 },
      { n: 'corda_mi', to: { d: [-0.4, 0.08, 10.5], m: [-0.32, 0.15, 13] }, far: { d: [-0.92, 0.34, 16.5], m: [-1.05, 0.48, 19.5] }, r: [0, 0, 0.04], delay: 0.15 },
      { n: 'microafinador', to: { d: [0.12, -0.52, 8.5], m: [0.35, -0.12, 11] }, far: { d: [-0.55, -0.72, 13], m: [-0.7, -0.2, 16] }, r: [0.6, 1.4, 0.3], delay: 0.12 },
    ],
    desktop: {
      root: { pos: [2.25, -0.45, -12.4], euler: [0.14, -0.38, -0.3] },
      photo: { at: [-0.08, 0.06], h: 0.7, depth: 17, aspect: 0.74 },
      text: 'col-left',
    },
    mobile: {
      root: { pos: [2.25, 0.85, -16.5], euler: [0.12, -0.35, -0.22] },
      photo: { at: [-0.2, 0.15], h: 0.4, depth: 19, aspect: 0.78 },
    },
  },

  /* II — o cavalete se solta e gira para encarar a câmera; a revelação corre na diagonal, no rastro dele */
  cavalete: {
    rotulo: 'O cavalete',
    mask: 'diagonal',
    dir: [1, -0.35],
    requires: ['cordas'],
    parts: [
      { n: 'cavalete', to: { d: [-0.06, -0.12, 7.5], m: [0.42, -0.2, 9] }, far: { d: [0.05, 0.72, 12], m: [0.55, 0.72, 15] }, r: [-1.25, 0.25, 0.3], farR: [-1.1, 1.1, 0.4], delay: 0, spin: 0 },
      { n: 'estandarte', to: { d: [-0.34, -0.62, 10], m: [-0.45, -0.32, 13] }, far: { d: [-0.55, -0.92, 14], m: [-0.9, -0.5, 18] }, r: [0.4, -0.2, 0.35], delay: 0.12 },
      { n: 'cordao', to: { d: [-0.24, -0.76, 11], m: [-0.32, -0.42, 14] }, far: { d: [-0.42, -1.05, 15], m: [-0.75, -0.6, 19] }, r: [0.2, 0, 0.35], delay: 0.16 },
    ],
    desktop: {
      root: { pos: [-2.55, -0.35, -12.2], euler: [0.2, -0.55, -0.32] },
      photo: { at: [0.38, 0.12], h: 0.54, depth: 16, aspect: 1.45 },
      text: 'below',
    },
    mobile: {
      root: { pos: [-2.3, 1.05, -16.5], euler: [0.2, -0.5, 0.2] },
      photo: { at: [0.2, 0.14], h: 0.29, depth: 19, aspect: 1.25 },
    },
  },

  /* III — o braço sobe e se afasta com as cravelhas girando; a foto é revelada de baixo para cima */
  braco: {
    rotulo: 'O braço',
    mask: 'vertical',
    dir: [0, 1],
    parts: [
      { n: 'braco_voluta', to: { d: [-0.62, 0.5, 12], m: [0.3, 0.72, 15] }, far: { d: [-0.95, 0.85, 17], m: [0.9, 1.0, 20] }, r: [0.3, -0.6, 0.25], delay: 0 },
      { n: 'espelho', to: { d: [-0.4, 0.42, 10.5], m: [0.05, 0.66, 13.5] }, far: { d: [-0.82, 0.72, 15], m: [0.7, 0.95, 18] }, r: [0.15, -0.4, 0.3], delay: 0.04 },
      { n: 'pestana', to: { d: [-0.2, 0.62, 9], m: [-0.1, 0.78, 12] }, far: { d: [-0.6, 0.95, 13], m: [0.4, 1.05, 17] }, r: [0.5, 0.8, 0], delay: 0.08 },
      { n: 'cravelha_mi', to: { d: [-0.78, 0.22, 10], m: [0.45, 0.5, 13] }, far: { d: [-1.0, 0.45, 14], m: [0.95, 0.7, 18] }, r: [0, 0, 0], spin: 5, delay: 0.06 },
      { n: 'cravelha_la', to: { d: [-0.52, 0.78, 10], m: [0.6, 0.62, 13] }, far: { d: [-0.75, 1.0, 14], m: [1.0, 0.85, 18] }, r: [0, 0, 0], spin: -4, delay: 0.09 },
      { n: 'cravelha_re', to: { d: [-0.88, 0.62, 11], m: [0.12, 0.88, 14] }, far: { d: [-1.05, 0.9, 15], m: [0.6, 1.05, 19] }, r: [0, 0, 0], spin: 4.5, delay: 0.07 },
      { n: 'cravelha_sol', to: { d: [-0.32, 0.3, 9.5], m: [0.5, 0.82, 12.5] }, far: { d: [-0.6, 0.55, 13.5], m: [0.85, 1.0, 17] }, r: [0, 0, 0], spin: -5, delay: 0.1 },
    ],
    desktop: {
      root: { pos: [-2.9, -1.7, -12.2], euler: [0.24, -0.62, -0.18] },
      photo: { at: [0.06, 0.04], h: 0.78, depth: 16.5, aspect: 0.8 },
      text: 'col-right',
    },
    mobile: {
      root: { pos: [1.9, 0.35, -16.5], euler: [0.22, -0.6, -0.35] },
      photo: { at: [-0.2, 0.18], h: 0.38, depth: 19, aspect: 0.8 },
    },
  },

  /* IV — o tampo se abre como uma tampa; a foto aparece DENTRO do corpo, na silhueta do violino */
  tampo: {
    rotulo: 'O tampo',
    mask: 'silhueta',
    inside: true, // a fotografia fica presa ao violino, dentro das faixas
    requires: ['cordas', 'cavalete'],
    parts: [
      { n: 'tampo', to: { d: [-0.6, 0.02, 10.5], m: [0.55, 0.62, 13] }, far: { d: [-0.62, 0.35, 15], m: [0.8, 0.85, 19] }, r: [0.05, 1.12, 0.1], farR: [0.05, 1.35, 0.16], delay: 0 },
      { n: 'barra_harmonica', follow: 'tampo' },
      { n: 'alma', to: { d: [0.48, 0.5, 8], m: [-0.45, 0.62, 10] }, far: { d: [0.7, 0.72, 12], m: [-0.8, 0.9, 15] }, r: [0.6, 0.2, 0.9], delay: 0.14 },
    ],
    desktop: {
      root: { pos: [0.4, 0.62, -9.4], euler: [0.06, -0.16, -0.05] },
      text: 'right',
    },
    mobile: {
      root: { pos: [0, 0.75, -11.2], euler: [0.06, -0.12, 0] },
    },
  },

  /* V — o fundo recua girando e mostra o bordo flamado; as faixas flutuam; a foto se abre em íris */
  fundo: {
    rotulo: 'O fundo',
    mask: 'iris',
    parts: [
      { n: 'fundo', to: { d: [-0.8, 0.4, 15.5], m: [0.62, 0.72, 17] }, r: [0.1, -2.55, -0.08], delay: 0 },
      { n: 'faixas', to: { d: [-0.84, -0.42, 14.5], m: [-0.6, 0.62, 15] }, r: [0.25, 0.45, 0.2], delay: 0.06 },
      { n: 'queixeira', to: { d: [-0.55, -0.86, 11], m: [-0.62, -0.22, 13] }, r: [0.4, -0.8, 0.4], delay: 0.1 },
      { n: 'rastilho', to: { d: [-0.18, -0.85, 9], m: [0.55, -0.25, 12] }, r: [0.6, 0.3, 0], delay: 0.14 },
      { n: 'botao', to: { d: [-0.08, -0.72, 8.5], m: [0.68, -0.1, 12] }, r: [0, 0, 0.7], delay: 0.16 },
    ],
    desktop: {
      root: { pos: [-2.4, -0.2, -12.4], euler: [0.12, -0.4, -0.22] },
      photo: { at: [0.42, 0.04], h: 0.66, depth: 17, aspect: 1.0 },
      text: 'left-of-photo',
    },
    mobile: {
      root: { pos: [-1.1, 0.95, -15.5], euler: [0.12, -0.4, 0.15] },
      photo: { at: [0.06, 0.14], h: 0.34, depth: 19, aspect: 1.0 },
    },
  },
};
