import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildProceduralViolin } from '../violin/procedural.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(900, 1200);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x15110e);
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
const key = new THREE.DirectionalLight(0xfff0dd, 2.2);
key.position.set(-3, 4, 6);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 30 });
scene.add(key);
const cam = new THREE.PerspectiveCamera(30, 900 / 1200, 0.1, 100);
const t0 = performance.now();
const v = buildProceduralViolin({ textureScale: +(new URLSearchParams(location.search).get('ts') || 1) });
window.buildMs = performance.now() - t0;
scene.add(v);
window.violin = v;
window.THREE = THREE;
window.view = (o) => {
  const { az = 0, el = 0, dist = 14, tx = 0, ty = 0.6, tz = 0, fov = 30, w = 900, h = 1200, explode = 0, debugSide = false } = o || {};
  renderer.setSize(w, h);
  cam.aspect = w / h; cam.fov = fov; cam.updateProjectionMatrix();
  const t = new THREE.Vector3(tx, ty, tz);
  cam.position.set(t.x + dist * Math.sin(az) * Math.cos(el), t.y + dist * Math.sin(el), t.z + dist * Math.cos(az) * Math.cos(el));
  cam.up.set(0, 1, 0);
  cam.lookAt(t);
  v.traverse((m) => { if (m.isMesh) { (Array.isArray(m.material) ? m.material : [m.material]).forEach((mm) => { mm.side = debugSide ? THREE.DoubleSide : THREE.FrontSide; mm.needsUpdate = true; }); if (!m.userData.rest) m.userData.rest = m.position.clone(); m.position.copy(m.userData.rest).multiplyScalar(1 + explode * 0.0); } });
  if (explode) {
    const off = { tampo: [0, 0, 1.6], fundo: [0, 0, -1.4], cavalete: [0, 0, 2.4], espelho: [0, 0, 1.2], estandarte: [0, -0.4, 1.6], queixeira: [-1, 0, 1.2], alma: [0.6, 0, 0.3], barra_harmonica: [-0.6, 0, 1.0] };
    v.children.forEach((m) => { const o2 = off[m.name]; if (o2) m.position.add(new THREE.Vector3(...o2).multiplyScalar(explode)); if (m.name.startsWith('corda')) m.position.z += 2.8 * explode; if (m.name.startsWith('cravelha')) m.position.x += Math.sign(m.position.x - 0) * 0.6 * explode; });
  }
  renderer.render(scene, cam);
  return renderer.domElement.toDataURL('image/jpeg', 0.9);
};
window.ready = true;
window.only = (names) => { v.children.forEach((m) => { if (m.isMesh) m.visible = !names || names.includes(m.name); }); };
