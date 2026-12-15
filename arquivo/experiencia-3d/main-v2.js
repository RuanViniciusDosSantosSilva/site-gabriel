/* Ponto de entrada */
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Experience } from './experience/Experience.js';
import { startCalibration } from './experience/calibrate.js';
import { loadContent, bindContent, initAnchors } from './ui/content.js';

document.documentElement.classList.add('js');
ScrollTrigger.config({ ignoreMobileResize: true });
if (new URLSearchParams(location.search).has('final')) document.documentElement.classList.add('hide-ph');

const q = (s) => document.querySelector(s);

(async () => {
  const content = await loadContent();
  bindContent(content);
  const exp = new Experience({
    root: document.documentElement,
    track: q('[data-stage-track]'),
    stage: q('[data-stage]'),
    canvas: q('[data-canvas]'),
    poster: q('[data-poster]'),
    posterExt: q('[data-poster-ext]'),
    moments: q('[data-moments]'),
    finale: q('[data-finale]'),
    loader: q('[data-loader]'),
    content,
  });
  window.__experience = exp; // útil para depuração no console
  initAnchors(exp);
  await exp.init();
  ScrollTrigger.refresh();
  if (new URLSearchParams(location.search).has('calibrar')) startCalibration(exp);
})();
