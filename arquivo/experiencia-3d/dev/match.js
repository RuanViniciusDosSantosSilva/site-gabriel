import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import match from '../config/match.json';

const W = 814, H = 1110;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
renderer.setSize(W, H);
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const key = new THREE.DirectionalLight(0xfff0dd, 2.0); key.position.set(-3, 4, 6); scene.add(key);
const cam = new THREE.PerspectiveCamera(match.fovY, match.image.width / match.image.height, 0.1, 500);
const root = new THREE.Group(); scene.add(root);
window.setPose = (q, p) => { root.quaternion.set(...q); root.position.set(...p); };
window.setPose(match.quaternion, match.position);
new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('../site/assets/models/violin.glb', (g) => {
  root.add(g.scene);
  window.ready = true;
}, undefined, (e) => { console.error('GLB', e); });
window.view = (o = {}) => {
  if (o.q) window.setPose(o.q, o.p);
  if (o.fov) { cam.fov = o.fov; cam.updateProjectionMatrix(); }
  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, cam);
  return renderer.domElement.toDataURL('image/png');
};
