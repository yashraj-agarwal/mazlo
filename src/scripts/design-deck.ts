import { designs } from '../data/design-catalogue';

const showcase = document.querySelector<HTMLElement>('.catalogue-showcase');
if (showcase) {
  const deck = showcase.querySelector<HTMLElement>('.catalogue-deck')!;
  const cards = [...showcase.querySelectorAll<HTMLElement>('.deck-card')];
  const controls = showcase.querySelector<HTMLElement>('.deck-controls')!;
  const count = showcase.querySelector<HTMLElement>('[data-deck-count]')!;
  const name = showcase.querySelector<HTMLElement>('[data-deck-name]')!;
  const link = showcase.querySelector<HTMLAnchorElement>('[data-deck-link]')!;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0;
  let drag: { id: number; x: number; y: number } | undefined;
  let wheelTravel = 0;
  let lastWheel = 0;

  function render() {
    cards.forEach((card, position) => {
      const depth = (position - index + cards.length) % cards.length;
      card.hidden = depth > 2;
      card.style.setProperty('--depth', String(depth));
    });
    count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
    name.textContent = designs[index].name;
    link.href = '#design-' + designs[index].slug;
  }

  function step(direction: number) {
    const outgoing = cards[index];
    const next = (index + direction + cards.length) % cards.length;
    if (direction > 0 && !motion.matches) {
      // Animate a visual copy so the image slots can advance immediately.
      const falling = outgoing.cloneNode(true) as HTMLElement;
      falling.classList.add('deck-falling');
      falling.style.removeProperty('--depth');
      // Keep at most one falling card during rapid inputs.
      outgoing.parentElement?.querySelector('.deck-falling')?.remove();
      outgoing.after(falling);
      const animation = falling.animate([
        { transform: 'rotateX(0deg)', opacity: 1, offset: 0 },
        { transform: 'rotateX(-68deg)', opacity: .96, offset: .72 },
        { transform: 'rotateX(-88deg)', opacity: 0, offset: 1 },
      ], { duration: 490, easing: 'cubic-bezier(.35,.04,.45,1)', fill: 'forwards' });
      animation.finished.then(() => falling.remove(), () => falling.remove());
    }
    index = next;
    render();
  }

  controls.hidden = false;
  controls.querySelectorAll<HTMLButtonElement>('[data-step]').forEach(button => {
    button.addEventListener('click', () => step(Number(button.dataset.step)));
  });
  showcase.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
  });
  deck.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    deck.setPointerCapture(event.pointerId);
  });
  deck.addEventListener('pointerup', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag = undefined;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
    else if (Math.abs(dx) < 7 && Math.abs(dy) < 7) step(1);
  });
  deck.addEventListener('pointercancel', () => { drag = undefined; });
  deck.addEventListener('wheel', event => {
    if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    const now = performance.now();
    if (now - lastWheel > 220) wheelTravel = 0;
    lastWheel = now;
    wheelTravel += event.deltaX * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? deck.clientWidth : 1);
    if (Math.abs(wheelTravel) < 75) return;
    step(wheelTravel > 0 ? 1 : -1);
    wheelTravel = 0;
  }, { passive: true });
}
