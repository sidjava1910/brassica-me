/**
 * V5 homepage motion.
 *
 * Desktop: the page turns one section at a time (Hero → Bangkok Born → The
 * Crack → The Good Part → Lineup). One wheel/trackpad gesture = one smooth page
 * turn. The doughnut (#dn, fixed) holds still on the stage pose in the centre
 * while everything else slides past it; it only leaves to land in the Lineup.
 * Below the Lineup the page scrolls freely.
 *
 * Phones: Hero ⇄ Bangkok Born ⇄ The Crack ⇄ The Good Part are swaps, not
 * scrolls: the doughnut holds still (all four slots sit on the same --stage-*
 * box), the copy fades out, the background turns, the page jumps in one frame
 * and the new copy rises in (see mSwap). Only into the Lineup does the
 * doughnut travel: it eases from the stage to the carousel slot as the Lineup
 * scrolls in. The crack and the split are short timed animations
 * (~1.2s) fired when their chapter arrives, not scrubbed. Transforms + opacity
 * only. With prefers-reduced-motion the page is plain (no .motion class).
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import SplitType from 'split-type';
import { initLineup, type Lineup } from './lineup';

gsap.registerPlugin(ScrollTrigger);

const html = document.documentElement;
const motion = html.classList.contains('motion');
const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = gsap.parseEase('power2.inOut');

// ------------------------------------------------------------------ crack sound
// Synthesised (short filtered noise + clicks) until we get a real recording.
// Desktop: muted by default, the hint turns it on and replays the crack.
// Phones: on by default (the crack is something you do, with a tap or a
// swipe), and the hint mutes it.
let soundOn = !matchMedia('(min-width: 1024px)').matches;
let audio: AudioContext | null = null;
// Browsers only let audio start inside a tap / touchend. Swipes fire on
// touchmove, so unlock the context on any earlier touch (you've swiped twice
// to reach The Crack) and keep it ready.
const unlockAudio = () => {
  if (!soundOn) return;
  audio ??= new AudioContext();
  if (audio.state !== 'running') audio.resume();
};
addEventListener('touchend', unlockAudio, { passive: true, capture: true });
addEventListener('click', unlockAudio, { capture: true });
function crackSound() {
  if (!soundOn) return;
  audio ??= new AudioContext();
  const ctx = audio;
  const t0 = ctx.currentTime;
  const burst = (at: number, dur: number, freq: number, gain: number) => {
    const len = Math.ceil(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(t0 + at);
  };
  burst(0, 0.05, 3200, 1.4);
  burst(0.018, 0.04, 5200, 0.8);
  burst(0.05, 0.09, 1800, 0.6);
  burst(0.11, 0.05, 4200, 0.35);
}

let replayCrack: (() => void) | null = null;
document.querySelectorAll<HTMLButtonElement>('[data-sound-toggle]').forEach((btn) => {
  if (soundOn) {
    btn.setAttribute('aria-pressed', 'true');
    const label = $('[data-sound-label]', btn);
    if (label) label.textContent = 'Sound on';
  }
  btn.addEventListener('click', () => {
    soundOn = !soundOn;
    btn.setAttribute('aria-pressed', String(soundOn));
    const label = $('[data-sound-label]', btn);
    if (label) label.textContent = soundOn ? 'Sound on' : 'Tap for sound';
    if (soundOn) {
      audio ??= new AudioContext();
      audio.resume();
      if (replayCrack) replayCrack();
      else crackSound();
    }
  });
});

const lineup = initLineup({ auto: motion });
if (motion) initMotion(lineup);

function initMotion(lineup: Lineup | null) {
  // ---------------------------------------------------------------- smooth scroll (light)
  const desktop = matchMedia('(min-width: 1024px)');
  // The pager (below) gets first say over every wheel/touch gesture.
  let pagerHook: (d: { deltaY: number; event: WheelEvent | TouchEvent }) => boolean = () => true;
  const lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1, virtualScroll: (d) => pagerHook(d) });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  // Mobile nav drawer (Hero.astro) freezes the page behind it.
  addEventListener('navdrawer', (e) => ((e as CustomEvent<boolean>).detail ? lenis.stop() : lenis.start()));
  // In-page links: desktop pages go through the pager (so their copy rises
  // and the crack/crossfade state follows); anything else scrolls freely.
  let goPage: (el: HTMLElement) => boolean = () => false;
  /** Phones: the plane flies in from Bangkok as Bangkok Born swaps in (set below). */
  let flyIn = () => {};
  /** Fade the red veil in, run `go` (an instant jump) under it, fade it out (set below). */
  let veilJump = (go: () => void, after?: () => void) => (go(), after?.());
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href')!;
      const el = id.length > 1 ? document.querySelector<HTMLElement>(id) : null;
      if (el) {
        e.preventDefault();
        if (!goPage(el)) {
          // free-scrolling sections land below the fixed bar; full-screen ones fill the screen
          const free = chapters.indexOf(el) < 0 || chapters.indexOf(el) > 4;
          // the SLIM bar's height (it may still be full-size if we start on the hero)
          const bar = desktop.matches ? 76 * Math.min(innerWidth / 1440, innerHeight / 1000) : 56;
          const offset = free ? -bar : 0;
          // A long way off (e.g. Menu from the hero): cut under the red veil
          // instead of scrolling through every chapter on the way.
          const far = Math.abs(el.getBoundingClientRect().top + offset) > innerHeight * 1.5;
          if (far) veilJump(() => lenis.scrollTo(el, { immediate: true, force: true, offset }));
          else lenis.scrollTo(el, { force: true, offset });
        }
      }
    }),
  );

  // ---------------------------------------------------------------- chapter colour
  const bg = $('#chapter-bg')!;
  const colours: Record<string, string> = { red: '#8a181a', beige: '#f6efe6' };
  document.querySelectorAll<HTMLElement>('.chapter[data-bg]').forEach((ch) => {
    const set = () => {
      bg.style.backgroundColor = colours[ch.dataset.bg!];
      // lets on-page elements that share a colour with the next chapter invert
      document.documentElement.dataset.pageBg = ch.dataset.bg!;
    };
    ScrollTrigger.create({ trigger: ch, start: 'top 50%', end: 'bottom 50%', onToggle: (s) => s.isActive && set() });
  });
  // From the Menu down every section paints its own colour (global.css), so
  // the fixed layer is never seen there. It still flipped red/beige as Find
  // us and the footer passed, and iPhone Safari tints its bars from a fixed
  // full-screen layer: the browser chrome flickered while the page didn't.
  // Below the Lineup the layer is off, and the page under it (seen on an
  // overscroll bounce at the end) is the footer's beige instead of red.
  // By progress, not isActive: on the overscroll bounce at the page's end the
  // scroll passes `max`, the trigger went inactive and the page flashed red.
  const pastLineup = (s: ScrollTrigger) => document.documentElement.classList.toggle('past-lineup', s.progress > 0);
  ScrollTrigger.create({ trigger: '#menu', start: 'top bottom', end: 'max', onUpdate: pastLineup, onRefresh: pastLineup });

  // ---------------------------------------------------------------- the doughnut
  const dn = $('#dn')!;
  const spin = $('.dn-spin', dn)!;
  const lTop = $('.l-top', dn)!;
  const lCracked = $('.l-cracked', dn)!;
  const shardBox = $('.dn-shards', dn)!;
  const money = $('[data-money]');

  const order = ['hero', 'story', 'crack', 'good', 'lineup'] as const;
  const slots = order.map((k) => $(`[data-slot="${k}"]`)!);
  const chapters = order.map((k) => $(`[data-chapter="${k}"]`)!);
  // Phones: the paged sections are 100svh. When iOS hides its address bar,
  // innerHeight grows past that, so progress measured with it ran the next
  // page's transition early at rest (a whole doughnut ghosted over The Good
  // Part's halves: the "zoomed up" look). Measure against the page instead.
  const pageH = () => (desktop.matches ? window.innerHeight : chapters[0].offsetHeight);

  /** Travel to chapter i finishes when its top reaches this fraction of the viewport. */
  const LAND = 0.2;
  const ASPECT = 1788 / 1643; // doughnut bbox

  let W0 = 600; // dn's real width = widest slot, so it only ever scales down
  /** Desktop stage pose, in viewport px when a page is at rest (= the hero slot). */
  let stage = { x: 0, y: 0, w: 600, r: 0 };
  const LIFT = 120; // design units; keep in sync with TheCrack/TheGoodPart desktop CSS
  const measure = () => {
    W0 = Math.max(...slots.map((s) => s.offsetWidth));
    dn.style.width = `${W0}px`;
    const r = slots[0].getBoundingClientRect();
    const h = chapters[0].getBoundingClientRect();
    stage = { x: r.left + r.width / 2, y: r.top - h.top + r.height / 2, w: slots[0].offsetWidth, r: 0 };
  };
  measure();

  // Slow spin, blended out on the way into The Crack so the crack and the
  // halves are upright, as in the frames.
  let angle = 0;
  let spinMix = 1;
  /** Phones: a swap into/out of The Crack has no scroll to blend the spin out
   *  over, so it tweens this instead (-1 = follow the scroll). */
  const upright = { v: -1 };
  let spinning = false;
  /** Phones: the Lineup has scrolled off the top, so the doughnut is out of
   *  sight; it is hidden and left alone until the Lineup comes back. */
  let parked = false;
  gsap.ticker.add((_t, dt) => {
    if (parked) return;
    if (spinning && spinMix >= 0.999) angle = (angle + dt * 0.0045) % 360; // ~80s a turn
    const a = angle > 180 ? angle - 360 : angle;
    gsap.set(spin, { rotation: a * spinMix });
  });

  // The landing: in the lineup the whole doughnut (l-land) reassembles out of
  // the money shot, flies into the Crème Brûlée slot of the carousel, takes on
  // its tilt, then hands over to the carousel's own still.
  const lLand = $('.l-land', dn)!;
  const shot = $('#good-part .shot');
  const lineupStill = $('[data-slot="lineup"] .dn-layer');
  let landed = false;

  type Pose = { x: number; y: number; w: number; r: number };
  const pose = (i: number): Pose => {
    const b = slots[i].getBoundingClientRect(); // rotation-safe: use the centre + layout width
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: slots[i].offsetWidth, r: i === 4 && lineup ? lineup.rotation(0) : 0 };
  };

  // The doughnut is hidden in CSS and shown inline once decoded: put back
  // whatever was there, don't clear it.
  let shownAs = '';
  const park = (on: boolean) => {
    if (on) shownAs = dn.style.visibility;
    parked = on;
    dn.style.visibility = on ? 'hidden' : shownAs;
  };
  const place = () => {
    // Free-scroll zone on phones: moving the (unseen) doughnut and its shard
    // layers every frame made the scroll below the Lineup stutter.
    if (!desktop.matches && landed) {
      const gone = chapters[4].getBoundingClientRect().bottom < 0;
      if (gone !== parked) park(gone);
      if (gone) return;
    } else if (parked) park(false);
    const vh = pageH();
    let at = pose(0);
    let pCrack = 0;
    let pLand = 0;
    if (desktop.matches) {
      // Still on the stage; only the page turn into the Lineup moves it.
      const arrive = (i: number) => clamp01((vh - chapters[i].getBoundingClientRect().top) / (vh * (1 - LAND)));
      pCrack = arrive(2);
      pLand = arrive(4);
      // Listen closely + The Good Part sit LIFT higher so text + doughnut are
      // centred; the doughnut rises in step with the page sliding in.
      const lift = clamp01((vh - chapters[2].getBoundingClientRect().top) / vh);
      const u = Math.min(window.innerWidth / 1440, vh / 1000);
      at = lift > 0 ? { ...stage, y: stage.y - LIFT * u * lift } : stage;
      if (pLand > 0) {
        const b = pose(4);
        const e = easeInOut(pLand);
        at = { x: lerp(at.x, b.x, e), y: lerp(at.y, b.y, e), w: lerp(at.w, b.w, e), r: lerp(0, b.r, e) };
      }
    } else for (let i = 1; i < order.length; i++) {
      const top = chapters[i].getBoundingClientRect().top;
      const p = clamp01((vh - top) / (vh * (1 - LAND)));
      if (i === 2) pCrack = p;
      if (i === 4) pLand = p;
      if (p <= 0) break;
      const b = pose(i);
      if (p >= 1) at = b;
      else {
        const a = pose(i - 1);
        const e = easeInOut(p);
        at = { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), w: lerp(a.w, b.w, e), r: lerp(a.r, b.r, e) };
      }
    }
    spinMix = 1 - easeInOut(upright.v >= 0 ? upright.v : pCrack);

    // reassemble out of the money shot, then hand over to the carousel still
    const q = clamp01(pLand / 0.3);
    lLand.style.opacity = String(pLand >= 1 ? 0 : q);
    if (shot) shot.style.opacity = String(1 - q);
    if (pLand >= 1 !== landed) {
      landed = pLand >= 1;
      if (lineupStill) lineupStill.style.visibility = landed ? 'visible' : 'hidden';
      if (landed) lineup?.start();
    }

    // RTL never mirrors the photo; slots are measured in physical px anyway.
    const s = at.w / W0;
    dn.style.transform =
      `translate3d(${at.x}px, ${at.y}px, 0) rotate(${at.r}deg) scale(${s}) translate(${-W0 / 2}px, ${-W0 / ASPECT / 2}px)`;
  };
  gsap.ticker.add(place);

  // The hero still (in the slot) is the first paint. Once the travelling layer
  // has decoded, swap to it on the same pixels and start the spin.
  const heroStill = $('[data-slot="hero"] .dn-layer');
  spinning = false;
  (lTop as HTMLImageElement)
    .decode()
    .catch(() => {})
    .then(() => {
      angle = 0;
      spinning = true;
      gsap.set(dn, { autoAlpha: 1 });
      if (parked) { shownAs = dn.style.visibility; dn.style.visibility = 'hidden'; } // decoded while parked
      if (heroStill) heroStill.style.visibility = 'hidden';
    });

  // ---------------------------------------------------------------- the crack
  // Crack centre, as a fraction of the doughnut bbox (measured on hero-cracked).
  const CRACK = { x: 0.58, y: 0.41 };
  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  const shards = Array.from({ length: 22 }, (_, i) => {
    const el = document.createElement('span');
    el.className = 'shard';
    const n = Math.round(rand(3, 5));
    const pts = Array.from({ length: n }, (_, k) => {
      const ang = (k / n) * Math.PI * 2 + rand(-0.5, 0.5);
      const rr = rand(28, 50);
      return `${50 + Math.cos(ang) * rr}% ${50 + Math.sin(ang) * rr}%`;
    });
    el.style.clipPath = `polygon(${pts.join(',')})`;
    const size = rand(2.6, 6.2); // % of bbox width
    el.style.width = `${size}%`;
    el.style.height = `${size * rand(0.7, 1.3) * 1.088}%`;
    el.style.left = `${CRACK.x * 100 - size / 2}%`;
    el.style.top = `${CRACK.y * 100 - size / 2}%`;
    shardBox.appendChild(el);
    const ang = (i / 22) * Math.PI * 2 + rand(-0.3, 0.3);
    return { el, dx: Math.cos(ang) * rand(0.18, 0.46), dy: Math.sin(ang) * rand(0.12, 0.34) - 0.18, r: rand(-320, 320) };
  });

  const crackTl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
  crackTl
    .to(spin, { scale: 0.97, duration: 0.12, ease: 'power2.in' }, 0)
    .add(() => !crackTl.reversed() && crackSound(), 0.12) // not when it un-cracks
    .to(lCracked, { opacity: 1, duration: 0.06, ease: 'none' }, 0.12)
    .to(spin, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.45)' }, 0.12);
  shards.forEach((s, i) => {
    const at = 0.12 + (i % 4) * 0.015;
    crackTl
      .set(s.el, { opacity: 1 }, at)
      .fromTo(
        s.el,
        { x: 0, y: 0, rotation: 0, scale: 0.5 },
        { x: () => s.dx * W0, duration: 1, ease: 'power2.out', rotation: s.r, scale: 1 },
        at,
      )
      // up, then gravity
      .fromTo(s.el, { y: 0 }, { y: () => s.dy * W0, duration: 0.4, ease: 'power2.out' }, at)
      .to(s.el, { y: () => (s.dy + 0.55) * W0, duration: 0.65, ease: 'power2.in' }, at + 0.4)
      .to(s.el, { opacity: 0, duration: 0.25, ease: 'none' }, at + 0.8);
  });

  // The Crack arrives whole; it cracks on a tap or on the next swipe down
  // (that swipe is spent on the crack, the one after turns the page).
  // Same on phones and desktop.
  let cracked = false;
  const crack = () => {
    if (cracked) return;
    cracked = true;
    chapters[2].classList.remove('is-whole');
    crackTl.timeScale(1).restart();
  };
  const uncrack = () => {
    if (!cracked) return;
    cracked = false;
    chapters[2].classList.add('is-whole');
    crackTl.timeScale(2.5).reverse();
  };
  chapters[2].classList.add('is-whole');
  chapters[2].addEventListener('click', (e) => {
    if ((e.target as Element).closest('[data-sound-toggle]')) return; // the hint has its own job
    if (Math.abs(lenis.scroll - chapters[2].offsetTop) < 4) crack();
  });
  // Phones: back up past The Crack makes it whole again
  ScrollTrigger.create({
    trigger: chapters[2],
    start: `top ${LAND * 100}%`,
    end: 'max',
    onLeaveBack: () => !desktop.matches && uncrack(),
  });
  replayCrack = () => {
    const st = chapters[2].getBoundingClientRect();
    // only replay if The Crack is the chapter on screen
    if (st.top <= window.innerHeight * 0.5 && st.bottom > window.innerHeight * 0.5) {
      if (cracked) crackTl.timeScale(1).restart();
      else crack();
    } else crackSound();
  };

  // ---------------------------------------------------------------- the good part
  // A plain crossfade: the cracked doughnut dissolves into the generous
  // money shot (hero-split-generous), which sits exactly on the stage pose.
  const fadeTl = gsap.timeline({ paused: true });
  if (money) fadeTl.to(money, { opacity: 1, duration: 0.5, ease: 'power1.inOut' }, 0);
  fadeTl.to(spin, { opacity: 0, duration: 0.5, ease: 'power1.inOut' }, 0);
  let fadeCall: gsap.core.Tween | null = null;
  // Phones: fade as the chapter arrives
  ScrollTrigger.create({
    trigger: chapters[3],
    start: `top ${LAND * 100}%`,
    end: 'max',
    onEnter: () => {
      if (desktop.matches) return;
      crack();
      crackTl.progress(1, true);
      fadeTl.timeScale(1).play();
    },
    onLeaveBack: () => !desktop.matches && fadeTl.timeScale(2).reverse(),
  });

  // ---------------------------------------------------------------- mask rise (desktop pages)
  // Each page's [data-rise] copy (label → title → subline) rises word by word
  // out of a clipped line as the page lands, and replays on every visit.
  type Rise = { tl: gsap.core.Timeline; splits: SplitType[] };
  const rises: (Rise | null)[] = [];
  const buildRise = (page: HTMLElement): Rise | null => {
    const els = [...page.querySelectorAll<HTMLElement>('[data-rise]')];
    if (!els.length) return null;
    const tl = gsap.timeline({ paused: true });
    const splits: SplitType[] = [];
    let at = 0;
    els.forEach((el) => {
      // the sound toggle is a control, not copy: it rises whole
      if (el.tagName === 'BUTTON' || el.classList.contains('cta')) {
        tl.fromTo(el, { yPercent: 100, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.6, ease: 'power3.out' }, at);
        at += 0.1;
        return;
      }
      const big = el.classList.contains('title');
      if (big && !el.hasAttribute('aria-label')) el.setAttribute('aria-label', el.textContent?.replace(/\s+/g, ' ').trim() ?? '');
      const lines: HTMLElement[][] = [];
      const texts = el.querySelector('p') ? [...el.querySelectorAll<HTMLElement>('p')] : [el];
      texts.forEach((t) => {
        const sp = new SplitType(t, { types: 'lines,words', tagName: 'span' });
        splits.push(sp);
        sp.lines?.forEach((l) => {
          l.style.display = 'block';
          l.style.overflow = 'clip';
          l.style.paddingBlock = '0.06em';
          l.style.marginBlock = '-0.06em';
          if (big) l.setAttribute('aria-hidden', 'true');
        });
        sp.lines?.forEach((l) => lines.push([...l.querySelectorAll<HTMLElement>('.word')]));
      });
      // a title rises as one; copy rises line by line, so long text stays quick
      if (big) tl.fromTo(lines.flat(), { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: 'power4.out' }, at);
      else lines.forEach((ws, k) => tl.fromTo(ws, { yPercent: 110 }, { yPercent: 0, duration: 0.8, ease: 'power3.out' }, at + k * 0.1));
      at += big ? 0.35 : 0.12 + lines.length * 0.1;
    });
    return { tl, splits };
  };
  const buildRises = () => {
    rises.forEach((r) => {
      r?.tl.kill();
      r?.splits.forEach((sp) => sp.revert());
    });
    rises.length = 0;
    if (!desktop.matches) return;
    chapters.forEach((page, i) => rises.push(i === 0 ? null : buildRise(page)));
  };
  buildRises();
  let cur = -1;
  let riseCall: gsap.core.Tween | null = null;
  /** Page i is arriving: hide its copy, then rise as it lands; tidy the page we left. */
  const rise = (i: number, immediate: boolean) => {
    if (i === cur) return;
    const prev = cur;
    cur = i;
    riseCall?.kill();
    rises[i]?.tl.pause(0);
    riseCall = gsap.delayedCall(immediate ? 0 : TURN * 0.55, () => rises[i]?.tl.restart());
    if (prev >= 0) gsap.delayedCall(immediate ? 0 : TURN, () => cur !== prev && rises[prev]?.tl.pause(0));
  };

  // ---------------------------------------------------------------- the pager (desktop)
  // Pages = Hero → Lineup. A gesture is a stream of wheel events with < GAP ms
  // between them (trackpad inertia included); each gesture turns at most one
  // page, so however hard you swipe you land on the next one. Below the
  // Lineup's top (menu, …) the page scrolls freely.
  const pages = chapters;
  const last = pages.length - 1;
  const GAP = 180;
  const TURN = 1.15; // s
  const turnEase = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let turning = false;
  let turnEnd = 0; // failsafe: a turn can never outlive its duration
  const isTurning = () => (turning && performance.now() > turnEnd ? (turning = false) : turning);
  let consumed = false;
  let lastEvt = 0;
  const tops = () => pages.map((p) => p.offsetTop);
  const nearest = (y: number) => {
    const t = tops();
    let best = 0;
    t.forEach((v, i) => Math.abs(v - y) < Math.abs(t[best] - y) && (best = i));
    return best;
  };
  /**
   * The Crack ⇄ The Good Part ⇄ Lineup: no page slide. The copy swaps in place
   * (old words rise out, new ones rise in); underneath, the scroll jumps one
   * page in a single frame while nothing is moving on screen.
   *  - Crack ⇄ Good Part: the doughnut stays put and crossfades to the halves.
   *  - Good Part ⇄ Lineup: the halves fade, the background turns, and the
   *    carousel doughnuts rise in (centre outwards) while the carousel keeps moving.
   */
  const carouselKids = () => {
    const mid = window.innerWidth / 2;
    return [...chapters[4].querySelectorAll<HTMLElement>('.item')]
      .map((it) => ({ it, d: Math.abs(it.getBoundingClientRect().left + it.offsetWidth / 2 - mid) }))
      .sort((a, b) => a.d - b.d)
      .flatMap(({ it }) => [...it.children] as HTMLElement[]);
  };
  const swap = (i: number) => {
    const prev = cur;
    const from = chapters[prev];
    const toLineup = i === 4;
    const fromLineup = prev === 4;
    turning = true;
    turnEnd = performance.now() + 1800;
    fadeCall?.kill();
    if (i === 3 && prev === 2) {
      crack();
      crackTl.progress(1, true);
    } else if (i === 2) fadeTl.timeScale(1.4).reverse(); // the money shot is on screen until the jump
    // the red B pattern goes first (quicker than the 0.35s colour change), so no
    // red marks are left floating on the beige
    const marks = chapters[3].querySelector<HTMLElement>('.submarks');
    if (toLineup && marks) gsap.to(marks, { autoAlpha: 0, duration: 0.18, ease: 'power1.in' });
    if (toLineup || fromLineup) gsap.delayedCall(toLineup ? 0.1 : 0, () => (bg.style.backgroundColor = colours[chapters[i].dataset.bg!]));
    if (toLineup && shot) gsap.to(shot, { filter: 'opacity(0)', duration: 0.3, ease: 'power2.in' });
    if (fromLineup) gsap.to(carouselKids(), { autoAlpha: 0, y: 24, duration: 0.3, ease: 'power2.in' });

    gsap.to(from.querySelectorAll('button[data-rise], .cta[data-rise]'), { autoAlpha: 0, duration: 0.3, ease: 'power2.in' });
    gsap.to(from.querySelectorAll('[data-rise] .word'), {
      yPercent: -110,
      duration: 0.3,
      ease: 'power2.in',
      stagger: 0.01,
      onComplete: () => {
        lenis.scrollTo(tops()[i], { immediate: true, force: true });
        // the money shot lives on The Good Part, so it can only fade in once we're there
        if (i === 3 && prev === 2) fadeTl.timeScale(1).play();
        if (toLineup) {
          if (shot) gsap.set(shot, { clearProps: 'filter' });
          if (marks) gsap.set(marks, { clearProps: 'opacity,visibility' });
          gsap.fromTo(
            carouselKids(),
            { autoAlpha: 0, y: 40 },
            { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.022, delay: 0.1 },
          );
        }
        if (fromLineup) {
          gsap.set(carouselKids(), { clearProps: 'opacity,visibility,transform' });
          if (shot) gsap.fromTo(shot, { filter: 'opacity(0)' }, { filter: 'opacity(1)', duration: 0.5, ease: 'power2.out', clearProps: 'filter' });
          // the pattern comes back once the red is in
          if (marks) gsap.from(marks, { autoAlpha: 0, duration: 0.4, delay: 0.25, ease: 'power1.out', clearProps: 'opacity,visibility' }); // back to its own (faint) CSS opacity
        }
        rise(i, true);
        gsap.delayedCall(0.9, () => (turning = false));
      },
    });
  };
  const turnTo = (i: number, immediate = false) => {
    if (!immediate && desktop.matches && Math.abs(i - cur) === 1 && Math.min(i, cur) >= 2) return swap(i);
    // leaving: back up past The Crack un-cracks; up from The Good Part un-fades
    if (i <= 1) uncrack();
    fadeCall?.kill();
    if (i <= 2 && fadeTl.progress() > 0) fadeTl.timeScale(2).reverse();
    // dissolve during the turn, finishing just as the page lands
    if (i === 3 && !immediate) fadeCall = gsap.delayedCall(TURN - 0.55, () => fadeTl.timeScale(1).play());
    if (i >= 3) {
      crack();
      crackTl.progress(1, true);
    }
    if (i === 4 || (i === 3 && immediate)) fadeTl.progress(1);
    rise(i, immediate);
    turning = !immediate;
    turnEnd = performance.now() + TURN * 1000 + 150;
    lenis.scrollTo(tops()[i], {
      duration: TURN,
      easing: turnEase,
      immediate,
      force: true,
      onComplete: () => {
        turning = false;
      },
    });
  };
  /** One step down/up: on a whole Crack, a step down cracks instead of turning. */
  const step = (dir: number) => {
    const i = nearest(lenis.targetScroll);
    if (i === 2 && dir > 0 && !cracked) return crack();
    const next = Math.min(last, Math.max(0, i + dir));
    if (next !== i) turnTo(next);
  };
  /** In the paged zone: above the Lineup's top, or at it heading back up. */
  const paged = (dir: number) => {
    const y = lenis.targetScroll;
    const L = tops()[last];
    return y < L - 2 || (y <= L + 2 && dir < 0);
  };
  const gesture = (dir: number, strength: number) => {
    const now = performance.now();
    if (now - lastEvt > GAP) consumed = false;
    lastEvt = now;
    if (isTurning() || consumed || strength < 2) return;
    consumed = true;
    step(dir);
  };
  // ---------------------------------------------------------------- the pager (phones)
  // Same rule on touch: one swipe = one stop, however hard the flick. Stops are
  // each chapter's top, plus its bottom edge when it is taller than the screen
  // (so nothing is skipped). Below the Lineup's top the page scrolls natively.
  const mStops = () => {
    const vh = pageH();
    const s: number[] = [];
    pages.forEach((p, i) => {
      s.push(p.offsetTop);
      if (i < last && p.offsetHeight > vh * 1.25) s.push(p.offsetTop + p.offsetHeight - vh);
    });
    return s;
  };
  /**
   * Phones, Hero ⇄ Bangkok Born ⇄ The Crack ⇄ The Good Part. The doughnut never
   * moves: every slot sits on the same box. Everything else on the page we're
   * leaving fades out (the background starts turning at the same time), the
   * scroll jumps one page in a single frame while nothing is moving, and the
   * new page's parts rise in. The crack / the split then play off their
   * ScrollTriggers, as they would after a scroll.
   */
  const SWAPS = 4; // chapters 0–3 swap; the Lineup scrolls in
  const swapParts = (i: number) => {
    const root = chapters[i].querySelector<HTMLElement>(':scope > .pin-stage') ?? chapters[i];
    // the doughnut and the halves photo are the doughnut: they never fade
    return [...root.querySelectorAll<HTMLElement>(':scope > *, :scope > .copy > *')].filter(
      (e) => !e.matches('[data-slot], .drawer, .shot, .copy, .nav-bar'),
    );
  };
  const mSwap = (fromI: number, to: number) => {
    const from = swapParts(fromI);
    const into = swapParts(to);
    const down = to > fromI;
    // the spin settles upright on the way into The Crack, resumes on the way out
    if (to >= 2 !== fromI >= 2) {
      gsap.killTweensOf(upright);
      upright.v = to >= 2 ? 0 : 1;
      gsap.to(upright, { v: to >= 2 ? 1 : 0, duration: 0.6, ease: 'none', onComplete: () => (upright.v = -1) });
    }
    turning = true;
    turnEnd = performance.now() + 1600;
    gsap.killTweensOf([...from, ...into]);
    bg.style.backgroundColor = colours[chapters[to].dataset.bg!]; // 0.35s CSS transition
    gsap.to(from, {
      autoAlpha: 0,
      y: down ? -16 : 16,
      duration: 0.3,
      ease: 'power2.in',
      stagger: 0.025,
      onComplete: () => {
        lenis.scrollTo(tops()[to], { immediate: true, force: true });
        gsap.set(from, { clearProps: 'opacity,visibility,transform' }); // off screen now
        if (fromI === 0 && to === 1) flyIn();
        // from(), not fromTo(): each part fades back to its OWN opacity (the B
        // pattern is a faint 0.07; forcing 1 flashed it solid on the way up)
        gsap.from(into, {
          autoAlpha: 0,
          y: down ? 24 : -16,
          duration: 0.6,
          ease: 'power3.out',
          stagger: 0.06,
          clearProps: 'opacity,visibility,transform',
          onComplete: () => (turning = false),
        });
      },
    });
  };
  const mStep = (dir: number) => {
    const s = mStops();
    const y = lenis.targetScroll;
    const next = dir > 0 ? s.find((v) => v > y + 4) : [...s].reverse().find((v) => v < y - 4);
    if (next === undefined) return;
    const T = tops();
    const at = T.findIndex((t) => Math.abs(y - t) < 4);
    // a whole doughnut on The Crack: the swipe down cracks it instead of turning
    if (at === 2 && dir > 0 && !cracked) return crack();
    const to = T.indexOf(next);
    if (at >= 0 && at < SWAPS && to >= 0 && to < SWAPS && Math.abs(to - at) === 1) return mSwap(at, to);
    turning = true;
    turnEnd = performance.now() + 900;
    lenis.scrollTo(next, { duration: 0.75, easing: turnEase, force: true, onComplete: () => (turning = false) });
  };
  const SWIPE = 28; // px of finger travel that counts as a swipe
  let tStart = { x: 0, y: 0 };
  let tDone = false;
  let tMine = false; // this touch is being paged (so its touchend must not reach Lenis)
  let tAxis: 'x' | 'y' | null = null;
  const mobilePager = (deltaY: number, event: WheelEvent | TouchEvent): boolean => {
    if (html.classList.contains('nav-open')) return true;
    if (!('touches' in event)) {
      // a narrow desktop window: wheel pages the same way
      if (!deltaY) return true;
      const dir = Math.sign(deltaY);
      if (isTurning()) return event.cancelable && event.preventDefault(), false; // hold until the turn lands
      if (!paged(dir)) return true;
      if (event.cancelable) event.preventDefault();
      const now = performance.now();
      if (now - lastEvt > GAP) consumed = false;
      lastEvt = now;
      if (!isTurning() && !consumed && Math.abs(deltaY) >= 2) {
        consumed = true;
        mStep(dir);
      }
      return false;
    }
    const t = event.touches[0] ?? event.changedTouches[0];
    if (event.type === 'touchstart') {
      tStart = { x: t.clientX, y: t.clientY };
      tDone = false;
      // a touch that starts mid-turn is held whole: Lenis would stop the turn
      // where it is (on the move or the touchend)
      tMine = isTurning();
      tAxis = null;
      return true;
    }
    // Lenis stops any running scroll animation on touchend: keep it away from a page turn
    if (event.type === 'touchend') return !tMine;
    // Mid-turn, hold the finger. Let through, Lenis stopped the turn between
    // two stops (the doughnut half-flown, too big), then the settle snapped
    // back: the "glitch back into Find your favourite".
    if (tMine && isTurning()) {
      if (event.cancelable) event.preventDefault();
      return false;
    }
    const dx = tStart.x - t.clientX;
    const dy = tStart.y - t.clientY;
    if (!tAxis && Math.hypot(dx, dy) > 8) tAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (tAxis === 'x') return (tMine = false), true; // sideways (carousel) swipes are left alone
    const dir = Math.sign(dy || deltaY);
    if (!dir || !paged(dir)) return (tMine = false), true;
    if (event.cancelable) event.preventDefault();
    tMine = true;
    if (!tDone && !isTurning() && Math.abs(dy) >= SWIPE) {
      tDone = true;
      mStep(dir);
    }
    return false;
  };
  // after a native fling up out of the free zone, settle on a stop
  let mSettle = 0;
  lenis.on('scroll', () => {
    clearTimeout(mSettle);
    mSettle = window.setTimeout(() => {
      if (desktop.matches || isTurning() || lenis.isTouching) return;
      const y = lenis.scroll;
      if (y > tops()[last] - 2) return;
      const s = mStops();
      const best = s.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
      if (Math.abs(best - y) > 2) {
        turning = true;
        turnEnd = performance.now() + 700;
        lenis.scrollTo(best, { duration: 0.5, force: true, onComplete: () => (turning = false) });
      }
    }, 180);
  });

  pagerHook = ({ deltaY, event }) => {
    if (!desktop.matches) return mobilePager(deltaY, event);
    if (!deltaY) return true;
    const dir = Math.sign(deltaY);
    // mid-turn, every wheel event is held: letting one through would hijack
    // the turn's animation and drop its onComplete
    if (isTurning()) {
      if (event.cancelable) event.preventDefault();
      lastEvt = performance.now();
      consumed = true;
      return false;
    }
    // the tail of a gesture that already turned a page (trackpad inertia) is
    // swallowed, so a hard swipe lands on the next page and stops there
    const now = performance.now();
    if (consumed && now - lastEvt < GAP) {
      if (event.cancelable) event.preventDefault();
      lastEvt = now;
      return false;
    }
    if (!paged(dir)) {
      // free scrolling back up: stop at the Lineup's top (the next swipe turns up)
      const L = tops()[last];
      if (dir < 0 && lenis.targetScroll + deltaY < L) {
        if (event.cancelable) event.preventDefault();
        lastEvt = performance.now();
        consumed = true;
        turnTo(last);
        return false;
      }
      return true;
    }
    if (event.cancelable) event.preventDefault();
    gesture(dir, Math.abs(deltaY));
    return false;
  };
  goPage = (el) => {
    if (!desktop.matches) {
      const T = tops();
      const y = lenis.scroll;
      const at = T.findIndex((t) => Math.abs(y - t) < 4);
      const to = chapters.indexOf(el);
      if (at >= 0 && at < SWAPS && to >= 0 && to < SWAPS && Math.abs(to - at) === 1) return mSwap(at, to), true;
      return false;
    }
    const i = pages.indexOf(el);
    if (i >= 0) {
      turnTo(i);
      return true;
    }
    // leaving the pages for the free zone: forget the current page, so coming
    // back up into The Good Part is a normal turn rather than an in-place swap
    riseCall?.kill();
    cur = -1;
    return false;
  };
  // The Lineup scrolls freely: its copy rises as it comes into view, and
  // resets once it has gone back off the bottom of the screen.
  const lineupRise = ScrollTrigger.create({
    trigger: chapters[4],
    start: 'top 55%',
    onEnter: () => desktop.matches && rises[4]?.tl.restart(),
  });
  ScrollTrigger.create({
    trigger: chapters[4],
    start: 'top bottom',
    onLeaveBack: () => desktop.matches && rises[4]?.tl.pause(0),
  });
  // Keyboard paging (the page is not "stopped", so keys would scroll natively)
  window.addEventListener('keydown', (e) => {
    if (!desktop.matches || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, [contenteditable], [data-carousel]')) return;
    const down = ['ArrowDown', 'PageDown', ' '].includes(e.key) && !e.shiftKey;
    const up = ['ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey);
    const dir = down ? 1 : up ? -1 : 0;
    if (!dir || !paged(dir)) return;
    e.preventDefault();
    if (!isTurning()) step(dir);
  });
  // Anything else that leaves us between pages (scrollbar drag, restored
  // scroll position, resize) settles onto the nearest page.
  let settle = 0;
  lenis.on('scroll', () => {
    clearTimeout(settle);
    settle = window.setTimeout(() => {
      if (!desktop.matches || isTurning()) return;
      const y = lenis.scroll;
      if (y > tops()[last] - 2) return;
      const i = nearest(y);
      if (Math.abs(tops()[i] - y) > 2) turnTo(i);
    }, 160);
  });
  if (desktop.matches && window.scrollY < tops()[last] - 2) turnTo(nearest(window.scrollY), true);

  // ---------------------------------------------------------------- back to top
  // Shown from Find your favourite down. A veil in the hero's red covers the
  // jump, so the doughnut never replays every chapter on the way up.
  const toTop = $<HTMLButtonElement>('[data-to-top]');
  const veil = $<HTMLElement>('[data-to-top-veil]');
  if (toTop && veil) {
    let queued = false;
    // at most once a frame: the colour probe is a hit test
    const sync = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        syncNow();
      });
    };
    const syncNow = () => {
      // from Find your favourite on: the swiped screens above are one swipe
      // apart anyway, and their bottom copy runs full width under the button
      toTop.classList.toggle('is-shown', lenis.scroll > chapters[4].offsetTop - 10);
      // colour of the chapter under the button
      const r = toTop.getBoundingClientRect();
      const under = document
        .elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        .find((e) => e !== toTop && !toTop.contains(e))
        ?.closest<HTMLElement>('.chapter[data-bg]');
      if (under) toTop.dataset.on = under.dataset.bg!;
    };
    lenis.on('scroll', sync);
    addEventListener('resize', sync);
    syncNow();
    let jumping = false;
    // the logo goes home: on the home page that's the same jump
    document.querySelectorAll<HTMLAnchorElement>('.nav .logo, .drawer .logo, .nav-links .home, .drawer-links .home').forEach((logo) =>
      logo.addEventListener('click', (e) => {
        e.preventDefault();
        if (lenis.scroll > 8) toTop.click();
      }),
    );
    veilJump = (go, after) => {
      if (jumping) return;
      jumping = true;
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      gsap.to(veil, {
        autoAlpha: 1,
        duration: reduce ? 0 : 0.3,
        ease: 'power2.in',
        onComplete: () => {
          go();
          ScrollTrigger.update();
          // a frame for the doughnut and the triggers to settle under the veil
          requestAnimationFrame(() => {
            gsap.to(veil, { autoAlpha: 0, duration: reduce ? 0 : 0.5, ease: 'power2.out', onComplete: () => (jumping = false) });
            if (!reduce) after?.();
          });
        },
      });
    };
    toTop.addEventListener('click', () =>
      veilJump(
        () => {
          if (desktop.matches) turnTo(0, true);
          else lenis.scrollTo(0, { immediate: true, force: true });
          bg.style.backgroundColor = colours.red;
        },
        () => {
          if (!desktop.matches)
            gsap.from(swapParts(0), { autoAlpha: 0, y: -16, duration: 0.6, ease: 'power3.out', stagger: 0.06, delay: 0.1, clearProps: 'opacity,visibility,transform' });
          toTop.blur();
        },
      ),
    );
  }

  // ---------------------------------------------------------------- the other elements move
  // While a page turns, its copy rides a little slower than the page coming in
  // and a little faster going out, fading at the ends: layers moving past the
  // still doughnut.
  gsap.matchMedia().add('(min-width: 1024px)', () => {
    pages.forEach((page) => {
      const els = page.querySelectorAll<HTMLElement>('[data-move]');
      if (!els.length) return;
      const A = () => window.innerHeight * 0.16;
      gsap
        .timeline({ scrollTrigger: { trigger: page, start: 'top bottom', end: 'bottom top', scrub: true } })
        // staggered: each block (label → title → subline …) trails the last
        .fromTo(els, { y: A, autoAlpha: 0 }, { y: 0, autoAlpha: 1, ease: 'power2.out', duration: 1, stagger: 0.25 })
        .to(els, { y: () => -A(), autoAlpha: 0, ease: 'power2.in', duration: 1, stagger: 0.25 }); // same length as the way in, so at rest (mid-scrub) every line is fully in
    });
  });

  // ---------------------------------------------------------------- mascot on the flight path
  const story = chapters[1];
  const route = $('.route', story);
  const arc = $('[data-arc]', story);
  const mascot = $('[data-mascot]', story);
  if (route && arc && mascot) {
    // Arc (dotted) in its own 751 × 56.19 box, approximated as a quadratic.
    const P0 = { x: 1.5, y: 44.7 };
    const P1 = { x: 375, y: -48 };
    const P2 = { x: 749.5, y: 54.7 };
    const at = (t: number) => ({
      x: (1 - t) ** 2 * P0.x + 2 * (1 - t) * t * P1.x + t * t * P2.x,
      y: (1 - t) ** 2 * P0.y + 2 * (1 - t) * t * P1.y + t * t * P2.y,
      dx: 2 * (1 - t) * (P1.x - P0.x) + 2 * t * (P2.x - P1.x),
      dy: 2 * (1 - t) * (P1.y - P0.y) + 2 * t * (P2.y - P1.y),
    });
    let visible = false;
    new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(story);
    // After a swap the page doesn't scroll, so the flight is a short tween that
    // ends exactly where the scroll-driven pose takes over (t = 0.5 at rest).
    const fly = { t: -1 };
    flyIn = () => {
      visible = true;
      gsap.fromTo(fly, { t: 0.95 }, { t: 0.5, duration: 1.4, ease: 'power2.out', delay: 0.15, onComplete: () => (fly.t = -1) });
    };
    gsap.ticker.add(() => {
      if (!visible) return;
      const vh = pageH();
      const s = story.getBoundingClientRect();
      const p = clamp01((vh - s.top) / (vh + s.height));
      const t = fly.t >= 0 ? fly.t : 1 - p; // Bangkok (right) → Dubai (left)
      const a = arc.getBoundingClientRect();
      const o = route.getBoundingClientRect();
      const kx = a.width / 751;
      const ky = a.height / 56.19;
      const pt = at(t);
      const x = a.left - o.left + pt.x * kx;
      const y = a.top - o.top + pt.y * ky + 4.8 * ky; // Figma: mascot centre sits ~5px under the apex
      const tilt = (Math.atan2(pt.dy * ky, pt.dx * kx) * 180) / Math.PI;
      // x/y are screen px, but the mascot is placed inside .route, which is
      // scaled on desktop (0.75, to clear the fixed bar): undo that scale or
      // the plane drifts off the arc's middle towards Dubai.
      const sc = o.width / route.offsetWidth || 1;
      mascot.style.translate = `calc(${x / sc}px - 50%) calc(${y / sc}px - 50%)`;
      mascot.style.rotate = `${21.21 + tilt * 0.8}deg`;
    });
  }

  // ---------------------------------------------------------------- headline reveals
  document.querySelectorAll<HTMLElement>('[data-chapter]:not([data-chapter="hero"]) .title').forEach((el) => {
    if (desktop.matches && el.hasAttribute('data-rise')) return; // desktop pages: mask rise above
    el.setAttribute('aria-label', el.textContent?.replace(/\s+/g, ' ').trim() ?? '');
    const split = new SplitType(el, { types: 'lines', tagName: 'span' });
    split.lines?.forEach((line) => {
      line.style.overflow = 'hidden';
      line.style.display = 'block';
      line.style.paddingBlockEnd = '0.04em';
      line.style.marginBlockEnd = '-0.04em'; // same height as unsplit: no jump on revert
      line.setAttribute('aria-hidden', 'true');
      const inner = document.createElement('span');
      inner.style.display = 'block';
      while (line.firstChild) inner.appendChild(line.firstChild);
      line.appendChild(inner);
    });
    const inners = el.querySelectorAll(':scope > .line > span');
    gsap.set(inners, { yPercent: 105 });
    ScrollTrigger.create({
      trigger: el.closest('[data-chapter]')!,
      // clamp(): a short section at the end of the page still triggers
      start: 'clamp(top 55%)',
      once: true,
      // Revert the split afterwards so later resizes re-flow normally.
      onEnter: () =>
        gsap.to(inners, {
          yPercent: 0,
          duration: 0.7,
          stagger: 0.08,
          ease: 'power3.out',
          onComplete: () => split.revert(),
        }),
    });
  });

  // ---------------------------------------------------------------- refresh
  const refresh = () => {
    measure();
    // lines re-flow on resize: re-split, and keep the page we're on fully shown
    buildRises();
    if (cur >= 0) rises[cur]?.tl.progress(1);
    if (lenis.scroll >= lineupRise.start) rises[4]?.tl.progress(1);
    ScrollTrigger.refresh();
    // keep a resized page on its page
    if (desktop.matches && !turning && lenis.scroll < tops()[last] - 2) turnTo(nearest(lenis.scroll), true);
  };
  let rt = 0;
  let lastW = innerWidth;
  window.addEventListener('resize', () => {
    // Phones: the browser bar sliding in and out mid-scroll changes only the
    // height. Layout there is in svh, so nothing moves; a refresh would only
    // re-split the headlines and re-fire every trigger while you scroll.
    if (!desktop.matches && innerWidth === lastW) return;
    lastW = innerWidth;
    clearTimeout(rt);
    rt = window.setTimeout(refresh, 150);
  });
  document.fonts?.ready.then(refresh);
}
