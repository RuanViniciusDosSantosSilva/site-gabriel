/* Ponto de entrada */
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { loadContent, bindContent } from './content.js';
import { renderPortfolio } from './portfolio.js';
import { renderShows } from './shows.js';
import { initMotion } from './motion.js';

document.documentElement.classList.add('js');
if (new URLSearchParams(location.search).has('final')) document.documentElement.classList.add('hide-ph');

(async () => {
  const content = await loadContent();
  bindContent(content);
  renderPortfolio(content);
  renderShows(content);
  initMotion(content);
  // recalcula posições quando as fontes/imagens terminam de carregar
  window.addEventListener('load', () => ScrollTrigger.refresh());
  // fotos que entram depois (lazy) mudam a altura da página
  document.querySelectorAll('img[loading="lazy"]').forEach((im) => im.addEventListener('load', () => ScrollTrigger.refresh(), { once: true }));
  if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
