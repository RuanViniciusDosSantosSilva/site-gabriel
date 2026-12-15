/*
 * Configuração central da experiência.
 * Tudo que é "ajuste fino" (enquadramentos, tempos, deslocamentos das peças) mora aqui.
 */
import match from './match.json';

export const ASSETS = {
  photo: 'assets/images/gabriel-hero.jpg', // foto principal (troque pela original em alta resolução, mesma proporção)
  photoExt: 'assets/images/gabriel-hero-ext.jpg', // extensão desfocada (laterais no desktop)
  content: 'conteudo/momentos.json', // textos, fotos, WhatsApp e Instagram (editável sem recompilar)
  model: 'assets/models/violin.glb', // GLB com peças nomeadas (ver README)
  modelFallback: 'assets/models/violin.glb.json', // o mesmo GLB em base64 (para hospedagens que não servem .glb)
};

/* Camera matching: pose do violino 3D em relação à "câmera da foto" (gerada por tools/fit_pose.py) */
export const MATCH = match;

/* Pontos da foto (pixels da imagem hero) usados nos enquadramentos */
export const PHOTO_POINTS = {
  face: [880, 520],
  violinCenter: [858, 1240],
  bodyCenter: [850, 1330],
};

/*
 * Enquadramentos da foto. h = meia-altura da foto em NDC (1 = altura da tela),
 * focus = ponto da foto que fica na posição "at" da tela (NDC, -1..1).
 */
export const FRAMING = {
  desktop: {
    start: { h: 1.0, focus: [814, 1110], at: [0.3, 0] },
    drift: { h: 1.05, focus: [830, 1100], at: [0.3, 0] },
    end: { h: 2.6, focus: PHOTO_POINTS.bodyCenter, at: [0.0, -0.02] },
  },
  mobile: {
    start: { h: 1.0, focus: [860, 1110], at: [0, 0] },
    drift: { h: 1.04, focus: [860, 1120], at: [0, 0] },
    end: { h: 2.1, focus: PHOTO_POINTS.bodyCenter, at: [0, -0.04] },
  },
};

/* Pose "herói" do violino depois da transição (espaço da câmera; violino ~ 5,9 unidades) */
export const HERO = {
  desktop: { fov: 30, euler: [0.2, -0.62, -0.36], position: [-0.3, -0.5, -11.6] },
  mobile: { fov: 32, euler: [0.18, -0.55, -0.06], position: [0, -0.1, -13.2] },
};

/*
 * Linha do tempo da abertura (unidades de scroll). A narrativa e o encerramento são gerados
 * em seguida conforme o número de momentos do conteúdo (ver src/config/story.js).
 */
export const TIMELINE = {
  unitVh: { desktop: 8.5, mobile: 7.2 }, // altura de cada unidade de scroll
  drift: [0, 8],
  heroCopyOut: [4, 10],
  pushIn: [8, 30],
  reveal: [27, 38],
  photoOut: [35, 45],
  pose: [43, 54],
};

export const QUALITY = {
  desktop: { dpr: 1.75, shadow: 2048, antialias: true },
  mobile: { dpr: 1.5, shadow: 1024, antialias: true },
};
