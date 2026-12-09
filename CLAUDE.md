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

## Running
- Dev server: `.claude/launch.json` "astro" on port 4321.
- Phone testing: `npx astro dev --host --port 4322`, then open the Mac's LAN IP on port 4322 from a phone on the same Wi-Fi.
- `npx astro build` is the check. `astro check` is not installed.
- Client preview: `npm run deploy:pages`, which deploys to sidjava1910 GitHub Pages. Use the sidjava1910 account, never pdxnow.
