const motion = matchMedia('(prefers-reduced-motion: reduce)');
const page = document.documentElement;
const pending = 'data-intro-pending';
const intro = document.querySelector<HTMLElement>('[data-brand-intro]');
const header = document.querySelector<HTMLElement>('.navigation');
const target = header?.querySelector<HTMLImageElement>('.preview-mark');

async function startIntro(root: HTMLElement, nav: HTMLElement, mark: HTMLImageElement) {
  const symbol = root.querySelector<HTMLImageElement>('.intro-symbol')!;
  const lens = root.querySelector<HTMLElement>('.intro-lens')!;
  const duration = 1800;
  const abort = new AbortController();
  const { signal } = abort;
  const cleanUp = () => {
    abort.abort();
    root.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
    page.removeAttribute(pending);
  };
  const timer = window.setTimeout(cleanUp, duration + 1000);
  window.addEventListener('pagehide', cleanUp, { once: true, signal });
  window.addEventListener('resize', cleanUp, { once: true, signal });
  motion.addEventListener('change', cleanUp, { once: true, signal });

  const animate = (element: Element, frames: Keyframe[], duration: number, easing = 'ease-out') =>
    element.animate(frames, { duration, easing, fill: 'both' });

  try {
    await Promise.all([symbol.decode(), mark.decode()]);
    if (signal.aborted || !page.hasAttribute(pending) || !nav.getBoundingClientRect().width) return;
    const from = symbol.getBoundingClientRect();
    const to = mark.getBoundingClientRect();
    const scale = to.width / from.width;
    const moveX = to.left + to.width / 2 - (from.left + from.width / 2);
    const moveY = to.top + to.height / 2 - (from.top + from.height / 2);
    animate(lens, [
      { opacity: 0, transform: 'scale(.75)' },
      { opacity: .85, transform: 'scale(1)', offset: .28 },
      { opacity: .85, transform: 'scale(1)', offset: .7 },
      { opacity: 0, transform: 'scale(1.08)' },
    ], 1390, 'linear');
    const flight = animate(symbol, [
      { opacity: 0, transform: 'translate(0, 0) scale(.9)' },
      { opacity: 1, transform: 'translate(0, 0) scale(1)', offset: .23 },
      { opacity: 1, transform: 'translate(0, 0) scale(1)', offset: .64, easing: 'cubic-bezier(.65,.05,.2,1)' },
      { opacity: 1, transform: `translate(${moveX}px, ${moveY}px) scale(${scale})` },
    ], duration, 'linear');
    await flight.finished;
  } catch {
    // A missing asset or interrupted animation leaves the header available.
  } finally {
    clearTimeout(timer);
    cleanUp();
  }
}

if (page.hasAttribute(pending)) {
  if (intro && header && target && !motion.matches) void startIntro(intro, header, target);
  else page.removeAttribute(pending);
}
