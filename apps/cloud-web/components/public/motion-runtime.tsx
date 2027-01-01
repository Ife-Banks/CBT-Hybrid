'use client';

import { usePathname } from 'next/navigation';
import { useLayoutEffect } from 'react';

const revealTargets = [
  'main > section:not(.desk-hero)',
  'main > div > section',
  'main > div > ol',
  'main > div > aside',
  '.public-timeline > li',
  '.public-detail-row > div:first-child',
  '.public-detail-row > div:last-child',
  '.public-feature-demo > div:first-child',
  '.public-feature-demo > div:last-child',
  '.public-use-case > div:first-child',
  '.public-use-case > div:last-child',
  '.public-check-list > li',
  '.public-category-nav > a',
  '.public-faq > details',
  '.product-vignettes > article',
  '.workspace-options > button',
  '.public-footer-grid > div',
].join(',');

function directionFor(element: HTMLElement): 'left' | 'right' | 'up' {
  if (
    element.matches(
      '.public-detail-row > div:first-child, .public-use-case > div:first-child, .public-workflow-key',
    )
  )
    return 'left';
  if (
    element.matches(
      '.public-detail-row > div:last-child, .public-use-case > div:last-child, .public-timeline',
    )
  )
    return 'right';
  return 'up';
}

export function MotionRuntime() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    const root = document.documentElement;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const reducedData = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection?.saveData;
    root.classList.add('motion-ok');
    root.classList.toggle('reduced-data', Boolean(reducedData));
    const main = document.querySelector<HTMLElement>('.public-site main');
    if (!main || reducedMotion || reducedData || !('IntersectionObserver' in window)) {
      root.classList.remove('motion-ready');
      return () => {
        root.classList.remove('motion-ok', 'reduced-data');
      };
    }

    const items = Array.from(main.querySelectorAll<HTMLElement>(revealTargets));
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const element = entry.target as HTMLElement;
          element.dataset.motionState = 'visible';
          observer.unobserve(element);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );

    let order = 0;
    for (const element of items) {
      if (element.closest('.desk-hero')) continue;
      const rect = element.getBoundingClientRect();
      const isInitiallyVisible = rect.top < window.innerHeight * 0.84 && rect.bottom > 0;
      const delay = Math.min(order % 6, 4) * 70;
      element.dataset.motion = directionFor(element);
      element.style.setProperty('--motion-delay', `${delay}ms`);
      element.dataset.motionState = isInitiallyVisible ? 'visible' : 'hidden';
      if (!isInitiallyVisible) observer.observe(element);
      order += 1;
    }

    root.classList.add('motion-ready');

    return () => {
      observer.disconnect();
      root.classList.remove('motion-ready', 'motion-ok', 'reduced-data');
      items.forEach((element) => {
        delete element.dataset.motion;
        delete element.dataset.motionState;
        element.style.removeProperty('--motion-delay');
      });
    };
  }, [pathname]);

  return <span className="public-scroll-progress" aria-hidden="true" />;
}
