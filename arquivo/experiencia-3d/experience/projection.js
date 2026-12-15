/*
 * Projeção "fotográfica": a câmera fica fixa na posição de onde a foto foi feita.
 * Aproximar = zoom ótico (muda o campo de visão) + deslocamento de lente (off-axis).
 * Como não há translação da câmera, a fotografia e o violino 3D alinhado continuam
 * perfeitamente sobrepostos em qualquer enquadramento (mesma projeção para ambos).
 */
const lerp = (a, b, t) => a + (b - a) * t;

export function lerpFraming(a, b, t) {
  return {
    h: Math.exp(lerp(Math.log(a.h), Math.log(b.h), t)),
    focus: [lerp(a.focus[0], b.focus[0], t), lerp(a.focus[1], b.focus[1], t)],
    at: [lerp(a.at[0], b.at[0], t), lerp(a.at[1], b.at[1], t)],
  };
}

/*
 * Converte um enquadramento da foto em parâmetros de projeção:
 *  T  = tan(fovY/2) efetivo, (cx, cy) = deslocamento do centro óptico em NDC.
 */
export function framingToProjection(fr, img, fovY, aspect) {
  const ap = img.width / img.height;
  const Tp = Math.tan((fovY * Math.PI) / 360);
  const Hy = fr.h;
  const Hx = (Hy * ap) / aspect;
  const xpF = (fr.focus[0] / img.width) * 2 - 1;
  const ypF = 1 - (fr.focus[1] / img.height) * 2;
  return { T: Tp / Hy, cx: fr.at[0] - Hx * xpF, cy: fr.at[1] - Hy * ypF, Hx, Hy };
}

/* Cobre a tela inteira (modo "cover") — usado no mobile e para garantir preenchimento */
export function coverH(img, aspect, h) {
  const ap = img.width / img.height;
  return Math.max(h, aspect / ap);
}

export function setProjection(camera, { T, cx, cy }, aspect, near = 0.1, far = 1000) {
  const m = camera.projectionMatrix;
  const sx = 1 / (T * aspect);
  const sy = 1 / T;
  const a = -(far + near) / (far - near);
  const b = (-2 * far * near) / (far - near);
  // column-major via set(row-major)
  m.set(sx, 0, -cx, 0, 0, sy, -cy, 0, 0, 0, a, b, 0, 0, -1, 0);
  camera.projectionMatrixInverse.copy(m).invert();
}

export function mixProjection(p, q, t) {
  return {
    T: Math.exp(lerp(Math.log(p.T), Math.log(q.T), t)),
    cx: lerp(p.cx, q.cx, t),
    cy: lerp(p.cy, q.cy, t),
  };
}
