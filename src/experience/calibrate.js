/*
 * Ferramenta de camera matching (abra o site com ?calibrar).
 * Congela a cena no enquadramento final da aproximação, mostra o violino 3D semitransparente
 * sobre a foto e permite ajustar a pose pelo teclado:
 *   setas = mover (x/y) · W/S = aproximar/afastar · Q/E, A/D, Z/X = girar (x, y, z)
 *   Shift = passo fino · P = imprimir JSON (cole em src/config/match.json) · O = alternar opacidade
 */
import * as THREE from 'three';
import { MATCH } from '../config/site.js';

export function startCalibration(exp) {
  exp.st && exp.st.disable(false);
  Object.assign(exp.S, { drift: 1, frame: 1, reveal: 1, photoDim: 0, pose: 0, story: 0, outro: 0, contact: 0 });
  let alpha = 0.55;
  const applyAlpha = () =>
    exp.rig.model.traverse((o) => {
      if (!o.isMesh) return;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
        m.transparent = alpha < 1;
        m.opacity = alpha;
        m.depthWrite = alpha >= 1;
      });
    });
  const wait = () => (exp.rig.ready ? applyAlpha() : setTimeout(wait, 200));
  wait();
  const q = new THREE.Quaternion().fromArray(MATCH.quaternion);
  const p = new THREE.Vector3().fromArray(MATCH.position);
  const hud = document.createElement('pre');
  hud.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:999;background:rgba(0,0,0,.75);color:#c9a46c;font:11px/1.4 monospace;padding:10px;max-width:46ch;white-space:pre-wrap';
  document.body.appendChild(hud);
  const sync = () => {
    MATCH.quaternion = q.toArray();
    MATCH.position = p.toArray();
    hud.textContent = 'CALIBRAÇÃO — setas, W/S, Q/E A/D Z/X, Shift fino, P imprime, O opacidade\n' + JSON.stringify({ fovY: MATCH.fovY, quaternion: MATCH.quaternion.map((v) => +v.toFixed(5)), position: MATCH.position.map((v) => +v.toFixed(4)) });
  };
  sync();
  window.addEventListener('keydown', (e) => {
    const f = e.shiftKey ? 0.2 : 1;
    const r = 0.01 * f;
    const t = 0.05 * f;
    const rot = (x, y, z) => q.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
    switch (e.key.toLowerCase()) {
      case 'arrowleft': p.x -= t; break;
      case 'arrowright': p.x += t; break;
      case 'arrowup': p.y += t; break;
      case 'arrowdown': p.y -= t; break;
      case 'w': p.multiplyScalar(1 - 0.005 * f); break;
      case 's': p.multiplyScalar(1 + 0.005 * f); break;
      case 'q': rot(r, 0, 0); break;
      case 'e': rot(-r, 0, 0); break;
      case 'a': rot(0, r, 0); break;
      case 'd': rot(0, -r, 0); break;
      case 'z': rot(0, 0, r); break;
      case 'x': rot(0, 0, -r); break;
      case 'o': alpha = alpha < 1 ? 1 : 0.55; applyAlpha(); break;
      case 'p': console.log(JSON.stringify({ image: MATCH.image, fovY: MATCH.fovY, quaternion: q.toArray(), position: p.toArray() }, null, 1)); break;
      default: return;
    }
    e.preventDefault();
    sync();
  });
}
