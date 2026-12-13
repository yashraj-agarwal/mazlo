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
  const lens = root.querySelector<HTMLElement>('.intro-lens')!;
  const abort = new AbortController();
  const { signal } = abort;
  const cleanUp = () => {
    abort.abort();
    root.hidden = true;
    root.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
    nav.classList.remove('intro-docking');
  };
  const timer = window.setTimeout(cleanUp, 800);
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
    if (signal.aborted || document.hidden || !nav.getBoundingClientRect().width) return;
    root.hidden = false;
    nav.classList.add('intro-docking');
    const from = symbol.getBoundingClientRect();
    const to = wordmark.getBoundingClientRect();
    // The standalone symbol is the first 64 units of the 287-unit wordmark.
    const scale = (to.width * 64 / 287) / from.width;
    const moveX = to.left + from.width * scale / 2 - (from.left + from.width / 2);
    const moveY = to.top + to.height / 2 - (from.top + from.height / 2);
    animate(lens, [
      { opacity: 0, transform: 'scale(.75)' },
      { opacity: .85, transform: 'scale(1)', offset: .35 },
      { opacity: 0, transform: 'scale(1.08)' },
    ], 330);
    const flight = animate(symbol, [
      { opacity: 0, transform: 'translate(0, 0) scale(.9)' },
      { opacity: 1, transform: 'translate(0, 0) scale(1)', offset: .24, easing: 'cubic-bezier(.65,.05,.2,1)' },
      { opacity: 1, transform: `translate(${moveX}px, ${moveY}px) scale(${scale})` },
    ], 600, 'linear');
    await flight.finished;
  } catch {
    // A missing asset or interrupted animation leaves the header available.
  } finally {
    clearTimeout(timer);
    cleanUp();
  }
}

if (intro && header && target) void startIntro(intro, header, target);
