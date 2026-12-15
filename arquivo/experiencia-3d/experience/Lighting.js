/*
 * Iluminação de estúdio: ambiente HDR sintético (softboxes emissivos -> PMREM) para os reflexos
 * do verniz, luz principal quente com sombra (como na foto: frontal-esquerda) e contraluzes.
 */
import * as THREE from 'three';

function studioEnvironment(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050403);
  const box = (w, h, color, intensity, pos, look = [0, 0, 0]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(...look);
    scene.add(m);
  };
  // softbox principal (frente-esquerda, quente) — coerente com a luz da fotografia
  box(4.5, 6, 0xffe4c8, 15, [-6.5, 3.2, 6.5]);
  // rebatedor suave à direita
  box(4, 5, 0xfff1e0, 0.35, [7, 1, 4]);
  // faixas de contraluz
  box(1.2, 9, 0xffd6a8, 4.5, [-6, 1, -6]);
  box(1.2, 9, 0xffe6cc, 3.5, [6.5, 1, -5]);
  // luz de topo
  box(6, 3, 0xffffff, 1.1, [0, 9, 0]);
  // brilho quente distante (bokeh)
  box(10, 2, 0xff9a40, 0.35, [0, -6, -8]);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(scene, 0.03).texture;
  pm.dispose();
  return env;
}

export class Lighting {
  constructor(renderer, scene, { shadowSize = 2048 } = {}) {
    scene.environment = studioEnvironment(renderer);
    scene.environmentIntensity = 0.7;
    this.scene = scene;
    this.key = new THREE.DirectionalLight(0xffd8b0, 2.0);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(shadowSize, shadowSize);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.radius = 3;
    this.target = new THREE.Object3D();
    this.key.target = this.target;
    this.rimL = new THREE.DirectionalLight(0xffc890, 0);
    this.rimR = new THREE.DirectionalLight(0xfff0e0, 0);
    this.fill = new THREE.HemisphereLight(0xfff0e0, 0x1a120c, 0.15);
    scene.add(this.key, this.target, this.rimL, this.rimR, this.fill);
  }

  /* Reposiciona as luzes em torno do centro do violino (espaço da câmera) */
  update(center, radius, stage) {
    const c = center;
    this.target.position.copy(c);
    this.key.position.set(c.x - radius * 0.9, c.y + radius * 0.9, c.z + radius * 1.4);
    this.rimL.position.set(c.x - radius * 1.4, c.y + radius * 0.5, c.z - radius * 1.2);
    this.rimR.position.set(c.x + radius * 1.4, c.y + radius * 0.8, c.z - radius * 1.0);
    this.rimL.target = this.target;
    this.rimR.target = this.target;
    const cam = this.key.shadow.camera;
    cam.left = -radius;
    cam.right = radius;
    cam.top = radius;
    cam.bottom = -radius;
    cam.near = 0.1;
    cam.far = radius * 5;
    cam.updateProjectionMatrix();
    // stage: 0 = luz da foto, 1 = palco escuro com contraluzes
    this.key.intensity = 1.7 - 0.3 * stage;
    this.rimL.intensity = 3.2 * stage;
    this.rimR.intensity = 2.2 * stage;
    this.fill.intensity = 0.15 - 0.08 * stage;
    this.scene.environmentIntensity = 0.7 - 0.15 * stage;
  }
}
