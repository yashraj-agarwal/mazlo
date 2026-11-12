const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let revert: (() => void) | undefined;
let generation = 0;

const textSelector =
  'h1, h2, h3, .lede, .section-head p, .section-lead p, .long-copy p, .check-list li, .step-copy p, .form-intro, .contact-prompts li';
const visualSelector = '.preview-frame, .project-visual, .system-diagram, .solution-window-front';

function splitWords(heading: HTMLElement) {
  const original = heading.firstChild;
  if (heading.childNodes.length !== 1 || original?.nodeType !== Node.TEXT_NODE) return;
  const words = original.textContent?.match(/\S+|\s+/g) ?? [];
  if (words.length < 3) return;
  const parts = words.map((word) => {
    if (!word.trim()) return document.createTextNode(word);
    const part = document.createElement('span');
    part.className = 'motion-word';
    part.textContent = word;
    return part;
  });
  heading.replaceChildren(...parts);
  return {
    targets: parts.filter((part): part is HTMLSpanElement => part instanceof HTMLSpanElement),
    restore: () => heading.replaceChildren(original),
  };
}

async function activate() {
  const current = ++generation;
  const [{ gsap }, { ScrollTrigger }] = await Promise.all([
    import('gsap'),
    import('gsap/ScrollTrigger'),
  ]);
  if (current !== generation || reduced.matches) return;
  gsap.registerPlugin(ScrollTrigger);

  const context = gsap.context((scope) => {
    const start = (element: Element, onEnter: () => void) => {
      if (element.closest('.home-hero') || element.getBoundingClientRect().top < innerHeight * 0.86)
        return;
      ScrollTrigger.create({ trigger: element, start: 'top 93%', once: true, onEnter });
    };

    document.querySelectorAll<HTMLElement>('main :is(' + textSelector + ')').forEach((element) => {
      start(element, () =>
        scope.add(() => {
          if (element.contains(document.activeElement)) return;
          const heading = element.matches('h1,h2,h3');
          const words = heading && element.matches('h1,h2') ? splitWords(element) : undefined;
          gsap.fromTo(
            words?.targets ?? element,
            {
              opacity: heading ? 0.46 : 0.58,
              y: heading ? 13 : 8,
              filter: `blur(${heading ? 5 : 2}px)`,
            },
            {
              opacity: 1,
              y: 0,
              filter: 'blur(0px)',
              stagger: words ? { each: 0.048, from: 'start' } : 0,
              delay: heading ? 0 : 0.13,
              duration: 0.68,
              ease: 'power2.out',
              clearProps: 'transform,opacity,filter',
              onComplete: words?.restore,
              onInterrupt: words?.restore,
            },
          );
        }),
      );
    });

    document.querySelectorAll<HTMLElement>('main [data-reveal], main .info-card').forEach((card) => {
      if (card.matches(visualSelector) || card.matches(textSelector)) return;
      start(card, () =>
        scope.add(() => {
          if (card.contains(document.activeElement)) return;
          const siblings = card.parentElement?.matches('[data-stagger],.info-grid,.feature-grid')
            ? Array.from(card.parentElement.children)
            : [];
          gsap.fromTo(
            card,
            { y: 16, opacity: 0.76 },
            {
              y: 0,
              opacity: 1,
              duration: 0.62,
              delay: Math.min(Math.max(siblings.indexOf(card), 0) * 0.07, 0.21),
              ease: 'power2.out',
              clearProps: 'transform,opacity',
            },
          );
        }),
      );
    });

    document.querySelectorAll<HTMLElement>(visualSelector).forEach((visual) => {
      start(visual, () =>
        scope.add(() => {
          if (visual.contains(document.activeElement)) return;
          gsap.fromTo(
            visual,
            { clipPath: 'inset(7% 0 3% round 14px)', opacity: 0.52, y: 12 },
            {
              clipPath: 'inset(0% 0 0% round 0px)',
              opacity: 1,
              y: 0,
              duration: 0.88,
              ease: 'power3.out',
              clearProps: 'clipPath,opacity,transform',
            },
          );
        }),
      );
    });

    document.querySelectorAll<HTMLElement>('.process-flow').forEach((flow) => {
      const progress = flow.querySelector('.process-progress span');
      if (progress)
        gsap.fromTo(
          progress,
          { '--workflow-progress': 0 },
          {
            '--workflow-progress': 1,
            ease: 'none',
            scrollTrigger: { trigger: flow, start: 'top 93%', end: 'bottom 65%', scrub: 0.45 },
          },
        );
    });
  });
  revert = () => context.revert();
}

function start() {
  if (!reduced.matches) window.addEventListener('scroll', onScroll, { passive: true, once: true });
}
function onScroll() {
  void activate().catch(() => revert?.());
}
function stop() {
  generation++;
  window.removeEventListener('scroll', onScroll);
  revert?.();
  revert = undefined;
}
window.addEventListener('pagehide', stop);
window.addEventListener('pageshow', (event) => {
  if (event.persisted) start();
});
reduced.addEventListener('change', () => {
  stop();
  start();
});
start();
