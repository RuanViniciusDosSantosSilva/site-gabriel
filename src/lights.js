/*
 * Luzes desfocadas (bokeh) em canvas 2D sobre a foto de abertura — ecoam as luzes quentes da própria foto.
 * Leve: ~40 a 70 partículas, pausa quando a abertura sai da tela, desligado com "reduzir movimento".
 */
export function initLights(canvas, { mobile = false } = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 128;
  const s = sprite.getContext('2d');
  const g = s.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,214,150,1)');
  g.addColorStop(0.35, 'rgba(255,196,120,0.55)');
  g.addColorStop(0.7, 'rgba(240,170,90,0.12)');
  g.addColorStop(1, 'rgba(240,170,90,0)');
  s.fillStyle = g;
  s.fillRect(0, 0, 128, 128);

  let W = 0;
  let H = 0;
  let parts = [];
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const count = mobile ? 38 : 70;
  const rand = (a, b) => a + Math.random() * (b - a);

  const resize = () => {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    parts = Array.from({ length: count }, () => spawn(true));
  };
  // mais luzes do lado da foto (direita no desktop) e na metade de cima
  const spawn = (anywhere) => {
    const depth = Math.random();
    const xMin = mobile ? 0 : W * 0.45;
    return {
      x: rand(xMin, W),
      y: anywhere ? Math.pow(Math.random(), 1.4) * H : H + 40,
      r: 4 + depth * depth * (mobile ? 26 : 38),
      vy: 0.08 + depth * 0.32,
      ph: Math.random() * Math.PI * 2,
      tw: rand(0.4, 1.2),
      a: rand(0.18, 0.55) * (0.4 + depth * 0.6),
      d: depth,
    };
  };

  let running = false;
  let raf = 0;
  let t = 0;
  let fade = 0;
  const frame = () => {
    t += 0.016;
    fade = Math.min(1, fade + 0.012);
    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      p.y -= p.vy;
      p.x += Math.sin(t * 0.4 + p.ph) * 0.12 * (0.3 + p.d);
      if (p.y < -60) Object.assign(p, spawn(false));
      const alpha = p.a * (0.55 + 0.45 * Math.sin(t * p.tw + p.ph)) * fade;
      const ox = mouse.x * 26 * p.d;
      const oy = mouse.y * 16 * p.d;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, p.x + ox - p.r, p.y + oy - p.r, p.r * 2, p.r * 2);
    }
    ctx.globalAlpha = 1;
    if (running) raf = requestAnimationFrame(frame);
  };
  const start = () => {
    if (running) return;
    running = true;
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (e) => {
    mouse.tx = e.clientX / innerWidth - 0.5;
    mouse.ty = e.clientY / innerHeight - 0.5;
  });
  new IntersectionObserver((en) => (en[0].isIntersecting ? start() : stop())).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  return { start, stop };
}
