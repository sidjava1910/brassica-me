/**
 * Lineup carousel: items ride a big circle, as in the V5 frame.
 *
 * Measured from the frame (carousel box 1440 × 440 at y = 374): items are 302
 * apart along a circle of radius ≈ 5197 whose top sits at y = 186, and each
 * item is rotated to the tangent. One loop = all items, so no clones needed.
 */
import { gsap } from 'gsap';

/** Arc geometry in frame px (1 frame px = the carousel's --k). Desktop from
 *  the V5 frame; phones from Mobile V5 / M5 (185:7): items 152m apart, tilting
 *  ~2° each, Crème Brûlée first at x 96.5 of 390, so a gentler, wider circle. */
const GEOM = {
  desktop: { R: 5197, PITCH: 302, TOP: 186, START_X: 267.6 },
  mobile: { R: 9392, PITCH: 328, TOP: 216, START_X: 507.5 },
};
let { R, PITCH, TOP, START_X } = GEOM.desktop;
const ITEM_W = 302;
const ITEM_H = 292;
const startFor = () => {
  ({ R, PITCH, TOP, START_X } = window.innerWidth < 1024 ? GEOM.mobile : GEOM.desktop);
  return R * Math.asin((START_X - 720) / R);
};
const SPEED = 38; // frame px per second

export type Lineup = {
  /** live rotation (deg) of item i */
  rotation: (i: number) => number;
  /** begin auto-scroll (after the doughnut has landed) */
  start: () => void;
};

export function initLineup(opts: { auto: boolean }): Lineup | null {
  const carousel = document.querySelector<HTMLElement>('[data-carousel]');
  if (!carousel) return null;
  const items = [...carousel.querySelectorAll<HTMLElement>('[data-item]')];
  const n = items.length;
  let START = startFor();
  let loop = n * PITCH;
  carousel.classList.add('is-arc');

  let offset = 0; // arc-length shift, frame px
  let running = false;
  let dragging = false;
  let velocity = 0;
  let resumeAt = 0;
  let visible = false;
  const rot: number[] = new Array(n).fill(0);

  const wrap = (s: number) => ((((s + loop / 2) % loop) + loop) % loop) - loop / 2;

  const layout = () => {
    const k = carousel.querySelector<HTMLElement>('.track')!.offsetWidth / 1440;
    for (let i = 0; i < n; i++) {
      const s = wrap(START + i * PITCH + offset);
      const phi = s / R;
      const x = 720 + R * Math.sin(phi);
      const y = TOP - R * (1 - Math.cos(phi));
      rot[i] = (-phi * 180) / Math.PI; // left side tilts clockwise, as in the frame
      items[i].style.transform =
        `translate3d(${(x - ITEM_W / 2) * k}px, ${(y - ITEM_H / 2) * k}px, 0) rotate(${rot[i]}deg)`;
      // far side of the loop: keep it out of the way
      items[i].style.visibility = Math.abs(s) > loop / 2 - PITCH ? 'hidden' : '';
    }
  };

  // ------------------------------------------------------------ drag / swipe
  let lastX = 0;
  let lastT = 0;
  let downX = 0;
  carousel.addEventListener('pointerdown', (e) => {
    dragging = true;
    downX = lastX = e.clientX;
    lastT = performance.now();
    velocity = 0;
    carousel.classList.add('is-dragging');
    carousel.setPointerCapture(e.pointerId);
  });
  carousel.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const k = carousel.querySelector<HTMLElement>('.track')!.offsetWidth / 1440;
    const now = performance.now();
    const dx = (e.clientX - lastX) / k;
    offset += dx;
    velocity = (dx / Math.max(1, now - lastT)) * 1000;
    lastX = e.clientX;
    lastT = now;
    layout();
  });
  const end = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    carousel.classList.remove('is-dragging');
    if (carousel.hasPointerCapture(e.pointerId)) carousel.releasePointerCapture(e.pointerId);
    resumeAt = performance.now() + 1800;
    // a tap is not a drag
    if (Math.abs(e.clientX - downX) < 4) velocity = 0;
  };
  carousel.addEventListener('pointerup', end);
  carousel.addEventListener('pointercancel', end);

  // keyboard: arrows nudge one item
  carousel.tabIndex = 0;
  carousel.setAttribute('aria-roledescription', 'carousel');
  carousel.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    resumeAt = performance.now() + 2500;
    const o = { v: offset };
    gsap.to(o, { v: offset + d * PITCH, duration: 0.45, ease: 'power2.out', onUpdate: () => { offset = o.v; layout(); } });
  });

  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(carousel);

  gsap.ticker.add((_t, dt) => {
    if (!visible || dragging) return;
    const s = dt / 1000;
    if (Math.abs(velocity) > 1) {
      offset += velocity * s;
      velocity *= Math.pow(0.04, s); // inertia
      layout();
      return;
    }
    if (opts.auto && running && performance.now() > resumeAt) {
      offset -= SPEED * s;
      layout();
    }
  });

  window.addEventListener('resize', () => {
    START = startFor();
    loop = n * PITCH;
    layout();
  });
  layout();

  return {
    rotation: (i) => rot[i],
    start: () => (running = true),
  };
}
