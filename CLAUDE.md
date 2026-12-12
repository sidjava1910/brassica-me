# Brassica Doughnuts DXB website

This is an Astro 5 single-page homepage, built from the V5 designs in Figma. Figma node IDs are kept in memory (figma-v5-frames).

## Layout
- Page: `src/pages/index.astro`. It stacks the nine sections in `src/components/v5/`: Hero, BangkokBorn, TheCrack, TheGoodPart, Lineup, MenuBoard, HungryYet, FindUs and Footer.
- Content (menu, flavours, links): `src/data/site.ts`.
- Motion: `src/scripts/v5-motion.ts` (GSAP + ScrollTrigger + Lenis) and `src/scripts/lineup.ts` (the arc carousel).
- Tokens and fonts: `src/styles/global.css` (Tailwind v4 `@theme`).

## Responsive conventions
- Mobile-first base styles, with desktop at `@media (min-width: 1024px)`.
  - Desktop sizes use `--u`.
  - Mobile sizes use `--m` = `min(100vw, 600px) / 390`, so one `--m` is one px of the 390-wide Figma frame.
- Mobile tweaks must not change desktop. Every changed base value needs a desktop override.
- The travelling doughnut `#dn` lands on `[data-slot]` boxes.
- `.motion` is on by default. `?motion=0` gives a static page for layout checks.

## Scroll paging (agreed behaviour)
From the Hero down to the Lineup, one gesture moves exactly one stop, on both desktop and phones.
- Desktop: one wheel or trackpad gesture turns one page.
- Phones: one swipe goes to the next stop. Stops are each section's top, plus its bottom when the section is taller than 1.25× the screen.
- Below the Lineup's top the page scrolls freely.

Do not remove this paging.

## Phones: fit-to-screen + the Hero ⇄ Bangkok Born swap
- Every paged section (Hero → Lineup) is exactly one screen tall on phones, so one swipe always lands on a whole section. Sizes scale with screen height via `--mh` / `--mt` (global.css, Hero), `--mb` (Bangkok Born) and `--mg` (The Good Part), not with the 390-wide Figma frame's height.
- **Hero ⇄ Bangkok Born ⇄ Listen closely ⇄ The Good Part all swap** (2026-12-09); only the Lineup scrolls in. All four slots sit on the `--stage-*` box, so the doughnut never moves; The Good Part's halves photo is placed so its slot lands on that box. Titles on Listen closely / The Good Part share `--stage-title` so they sit identically. The two-screen phone pins were removed (with the swap, the second screen was a dead swipe). Swapping into The Crack tweens `upright` so the spin settles before the crack; nothing else blends it without a scroll. ⚠️ Astro scoping lifts `.copy > *` above desktop single-class rules — name the elements instead.
- (original note) Hero ⇄ Bangkok Born is a swap, not a scroll (`mSwap` in v5-motion.ts): copy fades, the background turns, the scroll jumps in one frame, the new copy rises in. The doughnut holds still because both slots sit on the same `--stage-top/-w/-h` box in global.css. If you change the hero's headline or slot sizing, update `--stage-top` or the two slots drift apart.
- Bangkok Born on phones: BANGKOK above the doughnut, BORN below it at the same width (the `.bw` words, aria-hidden; the h2 is visually hidden but still the heading). Sizes come from measured type metrics, see the comment in BangkokBorn.astro.
- Swap fade-ins use `gsap.from()` so each part returns to its own opacity. The B pattern sits at 0.07; `fromTo(..., {autoAlpha: 1})` flashes it solid.
- The Crack arrives whole; a tap or a swipe down cracks it (with sound: on by default on phones, the hint is a mute toggle). Un-crack never replays the sound (`!crackTl.reversed()`).
- Phones: page progress uses the page height (`pageH()`, = 100svh), never `innerHeight`: when iOS hides its bar `innerHeight` grows and the next page's transition ran early at rest (ghost doughnut, "zoomed up"). A touch or wheel during a page turn is held (`isTurning()`): let through, Lenis stopped the turn mid-way and the settle snapped back with a half-flown, oversized doughnut. `touch-action: manipulation` stops double-tap zoom.
- The Good Part halves photo is nudged by `--shot-nudge` (−0.047) so they read centred; `.slot` counter-translates so the travelling doughnut stays on the stage box. `?tune` (dev only) shows a slider for it.

## Fixed nav, back to top, free-scroll colours (2026-12-09)
- The nav bar (`.nav-bar` in Hero.astro) is fixed on every section, phones and desktop. On the hero it looks as designed; past 8px of scroll `html.nav-compact` slims it to a solid red bar (`--bar-h`: 56px phones, 76 u desktop) with no checker. Anything near a section's top must clear `--bar-h`: `--stage-title`, the Lineup's padding, the menu tabs' sticky top, Bangkok Born's `--route-top` (phones) / route `top` + `scale: 0.75` (desktop). In-page links to free-scroll sections land below the bar. The logo jumps to the top.
- ⚠️ GSAP folds CSS `translate`/`scale` into its own transform and sets them to `none` on `[data-move]` elements: position those with `top`/`left`, not `translate`.
- Back-to-top (`BackToTop.astro`) shows from the Lineup down, flips colour by the chapter under it, and jumps behind a red veil (scrolling the whole way up would replay every chapter). The Lineup's bottom padding clears it.
- Phones: a "Swipe up" cue (`SwipeCue.astro`) shows on Hero, Bangkok Born and Listen closely once a screen lands. Hero and Bangkok Born keep 20px at the bottom for it (the 291 in `--mh`, Bangkok Born's `--copy`).
- Menu, Hungry Yet, Find Us and the footer paint their own background (global.css): the shared fixed colour layer flipped the whole screen red/beige mid-scroll there. The paged sections above still use the layer.
- Lineup carousel on phones: the section is one screen, items scale with height, Crème Brûlée lands dead centre under the doughnut. A fling's speed (averaged over ~100 ms) eases straight back into the auto-scroll: no stop, no snap.

## Running
- Dev server: `.claude/launch.json` "astro" on port 4321.
- Phone testing: `npx astro dev --host --port 4322`, then open the Mac's LAN IP on port 4322 from a phone on the same Wi-Fi.
- `npx astro build` is the check. `astro check` is not installed.
- Client preview: `npm run deploy:pages`, which deploys to sidjava1910 GitHub Pages. Use the sidjava1910 account, never pdxnow.
