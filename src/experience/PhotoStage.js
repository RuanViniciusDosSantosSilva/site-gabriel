/*
 * A fotografia original de Gabriel como plano no espaço 3D, exatamente no tronco de visão
 * da "câmera da foto". Uma extensão desfocada preenche as laterais no desktop.
 * O shader permite escurecer, dessaturar, desfocar (via mipmaps) e aplicar vinheta.
 */
import * as THREE from 'three';

const vert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const frag = /* glsl */ `
  uniform sampler2D map;
  uniform float uDim;
  uniform float uBlur;
  uniform float uDesat;
  uniform float uFeather;
  uniform float uOpacity;
  uniform float uWarm;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(map, vUv, uBlur);
    float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
    c.rgb = mix(c.rgb, vec3(l), uDesat);
    c.rgb *= mix(vec3(1.0), vec3(1.04, 0.98, 0.9), uWarm);
    c.rgb *= 1.0 - uDim;
    float a = 1.0;
    if (uFeather > 0.0) {
      a *= smoothstep(0.0, uFeather, vUv.x) * smoothstep(1.0, 1.0 - uFeather, vUv.x);
    }
    gl_FragColor = vec4(c.rgb, a * uOpacity);
    #include <colorspace_fragment>
  }
`;

export class PhotoStage {
  constructor({ fovY, image, distance = 160 }) {
    this.group = new THREE.Group();
    this.group.name = 'foto';
    this.fovY = fovY;
    this.image = image;
    this.distance = distance;
    const Tp = Math.tan((fovY * Math.PI) / 360);
    this.height = 2 * distance * Tp;
    this.width = (this.height * image.width) / image.height;

    this.uniforms = {
      map: { value: null },
      uDim: { value: 0 },
      uBlur: { value: 0 },
      uDesat: { value: 0 },
      uFeather: { value: 0.0 },
      uOpacity: { value: 1 },
      uWarm: { value: 0 },
    };
    this.extUniforms = {
      map: { value: null },
      uDim: { value: 0 },
      uBlur: { value: 0 },
      uDesat: { value: 0 },
      uFeather: { value: 0 },
      uOpacity: { value: 1 },
      uWarm: { value: 0 },
    };
    const mk = (u) =>
      new THREE.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, toneMapped: false });
    this.photo = new THREE.Mesh(new THREE.PlaneGeometry(this.width, this.height), mk(this.uniforms));
    this.photo.position.z = -distance;
    this.photo.renderOrder = -9;
    // extensão: 3x a largura (imagem gerada com bordas espelhadas e desfocadas)
    this.ext = new THREE.Mesh(new THREE.PlaneGeometry(this.width * 3, this.height), mk(this.extUniforms));
    this.ext.position.z = -distance * 1.002;
    this.ext.scale.setScalar(1.002);
    this.ext.renderOrder = -10;
    this.group.add(this.ext, this.photo);
  }

  async load(url, extUrl, renderer) {
    const loader = new THREE.TextureLoader();
    const [t, e] = await Promise.all([loader.loadAsync(url), loader.loadAsync(extUrl)]);
    for (const tex of [t, e]) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
    }
    this.uniforms.map.value = t;
    this.extUniforms.map.value = e;
  }

  set({ dim = 0, blur = 0, desat = 0, feather = 0, opacity = 1, warm = 0 }) {
    const u = this.uniforms;
    u.uDim.value = dim;
    u.uBlur.value = blur;
    u.uDesat.value = desat;
    u.uFeather.value = feather;
    u.uOpacity.value = opacity;
    u.uWarm.value = warm;
    const x = this.extUniforms;
    x.uDim.value = Math.min(1, dim * 1.05);
    x.uBlur.value = 0;
    x.uDesat.value = desat;
    x.uOpacity.value = opacity;
    this.group.visible = opacity > 0.001 && dim < 0.999;
  }
}
