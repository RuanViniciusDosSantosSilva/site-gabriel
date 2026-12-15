import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildProceduralViolin } from '../violin/procedural.js';

window.exportGLB = async (ts = 1) => {
  const v = buildProceduralViolin({ textureScale: ts });
  v.updateMatrixWorld(true);
  const lms = {};
  v.children.forEach((o) => { if (o.name.startsWith('lm_')) lms[o.name.slice(3)] = o.position.toArray(); });
  const parts = v.children.filter((o) => o.isMesh).map((m) => ({ name: m.name, label: m.userData.label, tris: (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 }));
  const exp = new GLTFExporter();
  const buf = await exp.parseAsync(v, { binary: true, maxTextureSize: 2048 });
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return { glb: btoa(bin), lms, parts };
};
window.ready = true;
