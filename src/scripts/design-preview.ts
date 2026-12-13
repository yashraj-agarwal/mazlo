const menuButton = document.querySelector<HTMLButtonElement>('.menu-toggle');
const mobileMenu = document.querySelector<HTMLElement>('#mobile-menu');
const hero = document.querySelector<HTMLElement>('.hero');
if (hero && 'IntersectionObserver' in window) {
  const heroEdge = new IntersectionObserver(([entry]) => {
    document.body.toggleAttribute('data-hero-in-view', entry.isIntersecting && entry.intersectionRatio >= .25);
  }, { threshold: [.25] });
  heroEdge.observe(hero);
}
const closeMenu = () => {
  menuButton?.setAttribute('aria-expanded', 'false');
  menuButton?.setAttribute('aria-label', 'Open navigation');
  if (mobileMenu) mobileMenu.hidden = true;
};
menuButton?.addEventListener('click', event => {
  if (!mobileMenu) return;
  const open = menuButton.getAttribute('aria-expanded') !== 'true';
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  mobileMenu.hidden = !open;
  if (open && event.detail === 0) mobileMenu.querySelector('a')?.focus();
});
mobileMenu?.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
window.matchMedia('(max-width: 850px)').addEventListener('change', event => {
  if (!event.matches) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuButton?.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menuButton.focus();
  }
});
document.addEventListener('click', event => {
  if (event.target instanceof Node && !mobileMenu?.contains(event.target) && !menuButton?.contains(event.target)) closeMenu();
});
document.querySelectorAll<HTMLButtonElement>('[data-currency]').forEach(button => {
  button.addEventListener('click', () => {
    const usd = button.dataset.currency === 'USD';
    document.querySelectorAll('[data-currency]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
    document.querySelectorAll<HTMLElement>('[data-inr]').forEach(price => {
      price.textContent = (usd ? price.dataset.usd : price.dataset.inr) ?? '';
    });
    const status = document.querySelector('.currency-status');
    if (status) status.textContent = usd ? 'Prices shown in US dollars.' : 'Prices shown in Indian rupees.';
  });
});

// Motion is progressive enhancement; content stays readable without JavaScript.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const backTop = document.querySelector<HTMLAnchorElement>('.back-top');
if (backTop) {
  const updateBackTop = () => {
    const hidden = window.scrollY < 360;
    if (backTop.hidden !== hidden) backTop.hidden = hidden;
  };
  updateBackTop();
  window.addEventListener('scroll', updateBackTop, { passive: true });
}

if (!reducedMotion.matches && 'IntersectionObserver' in window) {
  const pending = new Set<HTMLElement>();
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const element = entry.target as HTMLElement;
    element.classList.remove('awaiting-reveal');
    element.classList.add('has-entered');
    observer.unobserve(element);
    pending.delete(element);
  }), { threshold: 0.08 });
  document.querySelectorAll<HTMLElement>('.reveal').forEach(element => {
    if (element.getBoundingClientRect().top < window.innerHeight) return;
    element.classList.add('awaiting-reveal');
    pending.add(element);
    observer.observe(element);
  });
  reducedMotion.addEventListener('change', event => {
    if (!event.matches) return;
    pending.forEach(element => element.classList.remove('awaiting-reveal'));
    observer.disconnect();
  });
}
