import { useEffect } from 'react';

// Scroll-driven effects, no dependencies:
//  - [data-reveal]   fades/slides/masks an element in when it enters the viewport
//  - [data-stagger]  parent: its children reveal one after another
//  - [data-count]    number counts up when visible ("13+", "100%")
//  - [data-parallax] element drifts at a different speed than the page
//  - --sp / --hp     root CSS vars: page scroll progress and hero scroll progress
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function countUp(el) {
  const final = el.dataset.count;
  const m = final.match(/^(\d+)(.*)$/);
  if (!m) return;
  const target = Number(m[1]);
  const start = performance.now();
  const dur = 1500;
  const tick = (now) => {
    const t = clamp((now - start) / dur, 0, 1);
    const eased = 1 - Math.pow(1 - t, 4);
    el.textContent = `${Math.round(target * eased)}${m[2]}`;
    if (t < 1) requestAnimationFrame(tick);
  };
  el.textContent = `0${m[2]}`;
  requestAnimationFrame(tick);
}

export function useScrollFx(active = true) {
  useEffect(() => {
    if (!active) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.documentElement;

    document.querySelectorAll('[data-stagger]').forEach((parent) => {
      [...parent.children].forEach((child, i) => {
        if (parent.dataset.stagger !== 'mask' && !child.hasAttribute('data-reveal')) child.setAttribute('data-reveal', parent.dataset.stagger || 'up');
        child.style.setProperty('--d', `${Math.min(i, 8) * 90}ms`);
      });
    });

    const targets = document.querySelectorAll('[data-reveal], [data-count], [data-stagger="mask"]');
    let io;
    if (reduce) {
      targets.forEach((el) => el.classList.add('is-in'));
    } else {
      io = new IntersectionObserver(
        (entries) => entries.forEach((en) => {
          if (!en.isIntersecting) return;
          en.target.classList.add('is-in');
          if (en.target.dataset.count !== undefined) countUp(en.target);
          io.unobserve(en.target);
        }),
        { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
      );
      targets.forEach((el) => io.observe(el));
    }

    const parallax = reduce ? [] : [...document.querySelectorAll('[data-parallax]')];
    let ticking = false;
    const update = () => {
      ticking = false;
      const vh = window.innerHeight;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - vh;
      root.style.setProperty('--sp', max > 0 ? (y / max).toFixed(4) : '0');
      root.style.setProperty('--hp', clamp(y / vh, 0, 1).toFixed(4));
      for (const el of parallax) {
        const r = el.parentElement.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) continue;
        const speed = parseFloat(el.dataset.parallax) || 0.08;
        const offset = r.top + r.height / 2 - vh / 2;
        const py = clamp(-offset * speed, -r.height * 0.09, r.height * 0.09);
        el.style.setProperty('--py', `${py.toFixed(1)}px`);
      }
    };
    const onScroll = () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      io?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [active]);
}
