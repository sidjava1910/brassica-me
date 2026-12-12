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
  // START_X 720 = the centre: on phones Crème Brûlée lands dead centre, right
  // under where the doughnut has held still for four screens (the frame had
  // it at the left edge, half off a 360 screen)
  mobile: { R: 9392, PITCH: 328, TOP: 216, START_X: 720 },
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
  // The cut-outs are lazy, so the first paint isn't slowed by 17 images. But
  // lazy only fetches as an item nears the screen, and a swipe outruns that:
  // the doughnut blinked in a beat late. Once the page has loaded, fetch and
  // decode them all, so every item is ready before it rides into view.
  const warm = () =>
    carousel.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
      img.loading = 'eager';
      img.decode?.().catch(() => {});
    });
  if (document.readyState === 'complete') warm();
  else addEventListener('load', warm, { once: true });

  let offset = 0; // arc-length shift, frame px
  let running = false;
  let dragging = false;
  let pending = false; // a finger moved: lay out on the next frame (one layout per frame, not per event)
  /** current arc speed, frame px / s. Off the finger it always eases toward
   *  the auto-scroll speed, so a fling flows straight back into the drift:
   *  no stop, no pause, no snap. */
  let vel = 0;
  let glide: gsap.core.Tween | null = null; // keyboard nudges only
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
  // The finger moves the arc 1:1 (laid out once per frame). On release the
  // fling speed is averaged over the last ~100 ms (one event's speed is
  // noise) and handed to `vel`, which the ticker eases into the auto-scroll.
  const kNow = () => carousel.querySelector<HTMLElement>('.track')!.offsetWidth / 1440;
  let lastX = 0;
  let downX = 0;
  let samples: { t: number; o: number }[] = [];
  /** offset at which item i sits in the centre (s = 0) */
  const snapTo = (o: number) => {
    const i = Math.round((-START - o) / PITCH);
    return -START - i * PITCH;
  };
  const stopGlide = () => {
    glide?.kill();
    glide = null; // a killed tween never completes: clear it here, or the drift never comes back
  };
  const glideTo = (target: number, dur: number) => {
    stopGlide();
    const o = { v: offset };
    glide = gsap.to(o, {
      v: target,
      duration: dur,
      ease: 'power3.out',
      onUpdate: () => { offset = o.v; layout(); },
      onComplete: () => (glide = null),
    });
  };
  carousel.addEventListener('pointerdown', (e) => {
    dragging = true;
    stopGlide();
    vel = 0;
    downX = lastX = e.clientX;
    samples = [{ t: performance.now(), o: offset }];
    carousel.classList.add('is-dragging');
    carousel.setPointerCapture(e.pointerId);
  });
  carousel.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    offset += (e.clientX - lastX) / kNow();
    lastX = e.clientX;
    const now = performance.now();
    samples.push({ t: now, o: offset });
    while (samples.length > 2 && now - samples[0].t > 100) samples.shift();
    pending = true;
  });
  const end = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    carousel.classList.remove('is-dragging');
    if (carousel.hasPointerCapture(e.pointerId)) carousel.releasePointerCapture(e.pointerId);
    // a tap is not a drag: the drift just picks up again
    if (Math.abs(e.clientX - downX) < 4 && Math.abs(offset - samples[0].o) < 4) return;
    const now = performance.now();
    const a = samples[0];
    const b = samples[samples.length - 1];
    // a finger that stopped before lifting carries no fling
    const v = now - b.t > 60 ? 0 : ((b.o - a.o) / Math.max(16, b.t - a.t)) * 1000; // frame px / s
    vel = Math.max(-4000, Math.min(4000, v));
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
    vel = 0;
    glideTo(snapTo(offset + d * PITCH), 0.45);
  });

  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(carousel);

  gsap.ticker.add((_t, dt) => {
    if (dragging) {
      if (pending) layout();
      pending = false;
      return;
    }
    if (!visible || glide) return;
    const s = dt / 1000;
    const cruise = opts.auto && running ? -SPEED : 0;
    // ease toward the cruise speed (time constant ~0.5 s): a fling coasts and
    // blends into the drift; a held-then-released finger drifts off gently
    vel = cruise + (vel - cruise) * Math.pow(0.15, s);
    if (Math.abs(vel) < 0.5 && !cruise) return;
    offset += vel * s;
    layout();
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
