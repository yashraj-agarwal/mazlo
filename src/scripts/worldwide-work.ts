import type { Globe, Marker } from 'cobe';

const showcase = document.querySelector<HTMLElement>('[data-world-showcase]');

if (showcase) {
  const visual = showcase.querySelector<HTMLElement>('[data-world-visual]')!;
  const map = showcase.querySelector<HTMLElement>('[data-world-map]')!;
  const cards = [...showcase.querySelectorAll<HTMLElement>('[data-world-project]')];
  const labels = [...map.querySelectorAll<HTMLElement>('[data-world-pin]')];
  const controls = showcase.querySelector<HTMLElement>('.world-controls')!;
  const buttons = [...controls.querySelectorAll<HTMLButtonElement>('[data-world-select]')];
  const places = cards.map(card => ({
    id: card.dataset.worldProject,
    location: [Number(card.dataset.lat), Number(card.dataset.lng)] as [number, number],
  }));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const facing = (index: number) => Math.PI * 1.5 - places[index].location[1] * Math.PI / 180;
  let active = 0;
  let angle = facing(active);
  let frame = 0;
  let mapVisible = false;
  let loadStarted = false;
  let globe: Globe | undefined;

  const markers = (): Marker[] => places.map(({ id, location }, index) => ({
    id,
    location,
    size: index === active ? .06 : .025,
    color: index === active ? [1, .37, .27] : [.82, .43, .37],
  }));

  function highlight() {
    cards.forEach((card, index) => { card.inert = index !== active; });
    buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === active)));
    labels.forEach((label, index) => label.toggleAttribute('data-highlighted', index === active));
    if (mapVisible) globe?.update({ phi: angle, markers: markers() });
  }

  function select(index: number) {
    if (index === active) return;
    cancelAnimationFrame(frame);
    active = index;
    const target = facing(index);
    if (!mapVisible || !globe || reducedMotion.matches) {
      angle = target;
      highlight();
      return;
    }
    highlight();
    const start = angle;
    const delta = target - start;
    const distance = Math.atan2(Math.sin(delta), Math.cos(delta));
    const started = performance.now();
    function draw(now: number) {
      const progress = Math.min((now - started) / 420, 1);
      angle = start + distance * (1 - (1 - progress) ** 3);
      if (!mapVisible || document.hidden || reducedMotion.matches) angle = target;
      globe?.update({ phi: angle });
      if (progress < 1 && angle !== target) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  async function init() {
    try {
      const { default: createGlobe } = await import('cobe');
      const canvas = document.createElement('canvas');
      const context = { alpha: true, powerPreference: 'low-power' } as const;
      if (!canvas.getContext('webgl2', context) && !canvas.getContext('webgl', context)) return;
      const size = () => Math.max(1, Math.round(visual.clientWidth));
      canvas.style.cssText = 'display:block;width:100%;height:100%';
      map.prepend(canvas);
      globe = createGlobe(canvas, {
        width: size(), height: size(), devicePixelRatio: 1,
        phi: angle, theta: .21, dark: 1, diffuse: 1.45,
        mapSamples: 10500, mapBrightness: 4, baseColor: [.74, .69, .7],
        markerColor: [1, .37, .27], glowColor: [.18, .085, .08],
        markers: markers(), context,
      });
      if (canvas.parentElement === map) return;
      canvas.parentElement?.append(...labels);
      visual.dataset.ready = '';
      const resize = new ResizeObserver(() => {
        globe?.update({ width: size(), height: size(), phi: angle, markers: markers() });
      });
      resize.observe(visual);
      canvas.addEventListener('webglcontextlost', () => {
        resize.disconnect();
        globe?.destroy();
        globe = undefined;
        delete visual.dataset.ready;
      }, { once: true });
    } catch {
      // Keep the CSS globe and cards available without WebGL.
    }
  }

  highlight();
  showcase.toggleAttribute('data-world-ready', true);
  controls.hidden = false;
  buttons.forEach((button, index) => button.addEventListener('click', () => select(index)));

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      mapVisible = entry.isIntersecting;
      if (mapVisible && !loadStarted) {
        loadStarted = true;
        void init();
      }
      if (mapVisible) globe?.update({ phi: angle, markers: markers() });
    });
    observer.observe(visual);
  } else {
    mapVisible = true;
    void init();
  }
}
