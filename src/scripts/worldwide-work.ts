import type { Globe, Marker } from 'cobe';

const showcase = document.querySelector<HTMLElement>('[data-world-showcase]');

if (showcase) {
  const visual = showcase.querySelector<HTMLElement>('[data-world-visual]')!;
  const map = showcase.querySelector<HTMLElement>('[data-world-map]')!;
  const cards = [...showcase.querySelectorAll<HTMLElement>('[data-world-project]')];
  const labels = [...map.querySelectorAll<HTMLElement>('[data-world-pin]')];
  const places = cards.map(card => ({
    id: card.dataset.worldProject,
    location: [Number(card.dataset.lat), Number(card.dataset.lng)] as [number, number],
  }));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const turn = 2 * Math.PI;
  const facing = (index: number) => Math.PI * 1.5 - places[index].location[1] * Math.PI / 180;
  let active = 0;
  let angle = facing(active);
  let start = angle;
  let distance = 0;
  let duration = 0;
  let elapsed = 0;
  let lastDraw = 0;
  let frame = 0;
  let showcaseVisible = false;
  let mapVisible = false;
  let loadStarted = false;
  let globe: Globe | undefined;

  const markers = (): Marker[] => places.map(({ id, location }, index) => ({
    id,
    location,
    size: index === active ? .06 : .025,
    color: index === active ? [1, .37, .27] : [.82, .43, .37],
  }));

  function beginLeg() {
    const next = facing((active + 1) % places.length);
    start = angle;
    distance = ((next - start) % turn + turn) % turn;
    duration = distance > Math.PI ? 10500 : 5200;
    elapsed = 0;
  }

  function highlight() {
    cards.forEach((card, index) => { card.inert = !reducedMotion.matches && index !== active; });
    labels.forEach((label, index) => label.toggleAttribute('data-highlighted', index === active));
    if (mapVisible) globe?.update({ phi: angle, markers: markers() });
  }

  function draw(time: number) {
    frame = 0;
    elapsed += lastDraw ? Math.min(time - lastDraw, 120) : 0;
    lastDraw = time;
    const progress = Math.min(elapsed / duration, 1);
    // Keep drifting near a pin so its card is readable, then turn toward the next one.
    const travel = Math.max(0, (progress - .65) / .35);
    const drift = progress * duration * .000008;
    angle = start + drift + (distance - duration * .000008) * travel * travel * (3 - 2 * travel);

    if (progress === 1) {
      active = (active + 1) % places.length;
      angle = facing(active);
      beginLeg();
      highlight();
    } else if (mapVisible) {
      globe?.update({ phi: angle });
    }
    schedule();
  }

  function schedule() {
    if (!showcaseVisible || document.hidden || reducedMotion.matches) {
      clearTimeout(frame);
      frame = 0;
      lastDraw = 0;
      return;
    }
    // A 30 Hz redraw keeps the small canvas light on phones.
    if (!frame) frame = window.setTimeout(() => draw(performance.now()), 1000 / 30);
  }

  function syncMotion() {
    showcase!.toggleAttribute('data-world-playing', !reducedMotion.matches);
    highlight();
    schedule();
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

  beginLeg();
  syncMotion();
  reducedMotion.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', schedule);

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.target === showcase) showcaseVisible = entry.isIntersecting;
        else mapVisible = entry.isIntersecting;
      }
      if (mapVisible && !loadStarted) {
        loadStarted = true;
        void init();
      }
      if (mapVisible) globe?.update({ phi: angle, markers: markers() });
      schedule();
    });
    observer.observe(showcase);
    observer.observe(visual);
  } else {
    showcaseVisible = true;
    mapVisible = true;
    void init();
    schedule();
  }
}
