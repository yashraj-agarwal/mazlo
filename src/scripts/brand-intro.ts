const motion = matchMedia('(prefers-reduced-motion: reduce)');
const intro = document.querySelector<HTMLElement>('[data-brand-intro]');
const header = document.querySelector<HTMLElement>('.navigation');
const target = header?.querySelector<HTMLImageElement>('.preview-wordmark img');

async function startIntro(root: HTMLElement, nav: HTMLElement, wordmark: HTMLImageElement) {
  const sessionKey = 'veyraform-brand-intro-v1';
  const replay = import.meta.env.DEV && new URLSearchParams(location.search).get('intro') === 'replay';
  if (motion.matches || document.hidden || window.scrollY > 24 || (location.hash && location.hash !== '#home')) return;
  try {
    if (!replay && sessionStorage.getItem(sessionKey)) return;
    sessionStorage.setItem(sessionKey, '1');
  } catch {
    // Keep the intro usable when storage is unavailable.
  }

  const symbol = root.querySelector<HTMLImageElement>('.intro-symbol')!;
  const curtain = root.querySelector<HTMLElement>('.intro-curtain')!;
  const lens = root.querySelector<HTMLElement>('.intro-lens')!;
  const optics = root.querySelector<HTMLCanvasElement>('.intro-optics')!;
  const abort = new AbortController();
  const { signal } = abort;
  const cleanUp = () => {
    abort.abort();
    root.hidden = true;
    root.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
    nav.classList.remove('intro-docking');
  };
  const timer = window.setTimeout(cleanUp, 2500);
  window.addEventListener('pagehide', cleanUp, { once: true, signal });
  window.addEventListener('resize', cleanUp, { once: true, signal });
  window.addEventListener('pointerdown', cleanUp, { once: true, signal, capture: true });
  window.addEventListener('scroll', cleanUp, { once: true, signal, passive: true });
  window.addEventListener('keydown', cleanUp, { once: true, signal, capture: true });
  motion.addEventListener('change', cleanUp, { once: true, signal });

  const animate = (element: Element, frames: Keyframe[], duration: number, easing = 'ease-out') =>
    element.animate(frames, { duration, easing, fill: 'both' });

  try {
    await Promise.all([symbol.decode(), wordmark.decode()]);
    if (signal.aborted || document.hidden) return;
    root.hidden = false;
    nav.classList.add('intro-docking');
    const lensMotion = animate(lens, [
      { opacity: 0, transform: 'scale(.50)', borderRadius: '50%' },
      { opacity: 1, transform: 'scale(1.04)', borderRadius: '30%', offset: .4 },
      { opacity: .8, transform: 'scale(1)', borderRadius: '28%', offset: .7 },
      { opacity: 0, transform: 'scale(1.12)', borderRadius: '30%' },
    ], 850, 'cubic-bezier(.22,.72,.22,1)');
    const symbolMotion = animate(symbol, [
      { opacity: 0, transform: 'scale(1.14)', filter: 'blur(5px)' },
      { opacity: 1, transform: 'scale(1)', filter: 'blur(0)' },
    ], 420);
    const fallback = lensMotion.finished;
    if (matchMedia('(min-width: 851px) and (pointer: fine)').matches) {
      const opticalMotion = import('./glass-logo-optics').then(async module => {
        if (signal.aborted) return;
        await module.playGlass(optics, symbol.currentSrc, signal);
      }).catch(() => { optics.style.visibility = 'hidden'; });
      await Promise.all([fallback, opticalMotion]);
    } else {
      await fallback;
    }
    if (signal.aborted) return;
    optics.style.visibility = 'hidden';
    symbolMotion.cancel();

    const from = symbol.getBoundingClientRect();
    const to = wordmark.getBoundingClientRect();
    // The standalone symbol is the first 64 units of the 287-unit wordmark.
    const scale = (to.width * 64 / 287) / from.width;
    const moveX = to.left + from.width * scale / 2 - (from.left + from.width / 2);
    const moveY = to.top + to.height / 2 - (from.top + from.height / 2);
    const flight = animate(symbol, [
      { transform: 'translate(0, 0) scale(1)' },
      { transform: `translate(${moveX}px, ${moveY}px) scale(${scale})` },
    ], 740, 'cubic-bezier(.67,.05,.19,1)');
    animate(curtain, [{ opacity: 1 }, { opacity: 0 }], 670, 'cubic-bezier(.45,0,.32,1)');
    await flight.finished;
    if (signal.aborted) return;
    nav.classList.remove('intro-docking');
    symbol.style.visibility = 'hidden';
  } catch {
    // A missing asset or interrupted animation leaves the header available.
  } finally {
    clearTimeout(timer);
    cleanUp();
  }
}

if (intro && header && target) void startIntro(intro, header, target);
