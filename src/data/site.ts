// Placeholders — confirm with Stefan before launch (see Assets/BRIEF.md "Open questions").
export const links = {
  order: '#order', // TODO: Talabat / Deliveroo deep links
  findUs: '#find-us',
  lineup: '#lineup',
  menu: '#menu',
  arabic: '/ar',
  directions: 'https://www.google.com/maps/search/?api=1&query=Global+Village+Dubai', // TODO: exact pavilion pin
  talabat: '#order', // TODO: Talabat store link
  deliveroo: '#order', // TODO: Deliveroo store link
  instagram: '#', // TODO: Instagram handle
  tiktok: '#', // TODO: TikTok (TBC)
  privacy: '#', // TODO: privacy page
  terms: '#', // TODO: terms page
};

/** Find us copy: placeholders in the V5 frame, confirm with Stefan. */
export const visit = {
  place: 'Global Village, Dubai',
  spot: 'Pavilion & kiosk no. — TBC',
  hours: 'Daily, 4pm – 12am (TBC)',
  reel: '/video/come-say-hi.mp4' as string | null,
  reelPoster: '/video/come-say-hi-poster.webp',
};

/** Travelling-doughnut layers (public/dn, built by tools/export-layers.py). */
export const dnLayer = (name: 'top' | 'cracked') => ({
  src: `/dn/${name}-1200.webp`,
  srcset: `/dn/${name}-700.webp 700w, /dn/${name}-1200.webp 1200w, /dn/${name}-2000.webp 2000w`,
});
/** Layer canvas is ~1.52× the doughnut, so size hints are slot width × 1.52. */
export const dnSizes = '(min-width: 1024px) 72vw, 134vw';

/** `cut`: top-down render, background removed, all on one shared crop so every
 *  doughnut is the travelling Crème Brûlée's size (Assets/06 Web-ready/Top-down renders). */
export type Flavour = { name: string; slug: string; img: string; cut: string };

// Lineup order: the first six follow the V5 frame (Crème Brûlée first, where the
// travelling doughnut lands); Caramel Cheesecake last so it is the loop tail
// on the left, as in the frame.
const names = [
  'Creme Brulee',
  'Cheesecake Brulee',
  'Leche Flan',
  'Lemon Cheesecake',
  'Lemon Curd',
  'Sea Salt Caramel',
  'Lemon Custard',
  'Madagascar Vanilla',
  'Valrhona Chocolate',
  'NOTella',
  'Chocolate Cheesecake',
  'Strawberry Cheesecake',
  'Strawberry Custard',
  'Strawberry OG Jam',
  'Mentaiko Melt', // fried chicken doughnut
  'Nanban', // fried chicken doughnut
  'Caramel Cheesecake',
];

const display: Record<string, string> = {
  'Creme Brulee': 'Crème Brûlée',
  'Cheesecake Brulee': 'Cheesecake Brûlée',
  // names per the menu sheet (Assets/07 Copy)
  'Strawberry OG Jam': 'Strawberry Orange Blossom Jam',
  'Mentaiko Melt': 'The Mentaiko Meltdown',
  'Nanban': 'Fried Chicken Nanban',
};

export const flavours: Flavour[] = names.map((n) => {
  const slug = n.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return { name: display[n] ?? n, slug, img: `/menu/${slug}.webp`, cut: `/lineup-cut/${slug}.webp` };
});

/* ---------- Menu board (Figma 153:483). Prices are TBC in the design. */
export type MenuItem = { name: string; desc: string; price: string; sticker?: string };
/** `tab`: short label for the sticky category tabs on phones; `order`: position
 *  in the single mobile column (savoury last, as in Mobile V5 / M6). */
export type MenuGroup = { title: string; tab: string; order: number; items: MenuItem[] };
const item = (name: string, desc: string, slug?: string): MenuItem => ({
  name,
  desc,
  price: 'AED XX', // TODO: prices from client
  sticker: slug ? `/lineup/${slug}.webp` : undefined,
});
// Groups, names and descriptions from the menu sheet (Assets/07 Copy, Dec 2026).
export const menuColumns: MenuGroup[][] = [
  [
    { title: 'Sweet Signatures', tab: 'Signatures', order: 1, items: [
      item('Crème Brûlée', 'Madagascar vanilla crème pâtissière with crunchy brûlée doughnut', 'creme-brulee'),
      item('Leche Flan', 'Caramel custard pudding with crunchy brûlée doughnut', 'leche-flan'),
      item('NOTella', 'House-made chocolate & hazelnut crémeux with crushed hazelnuts & crispy feuilletine', 'notella'),
    ] },
    { title: 'Brassica Fruit Custard Doughnut', tab: 'Fruit custard', order: 2, items: [
      item('Strawberry Custard', 'Strawberry orange blossom jam + Madagascar vanilla crème pâtissière', 'strawberry-custard'),
      item('Lemon Custard', 'Lemon curd + Madagascar vanilla crème pâtissière', 'lemon-custard'),
    ] },
  ],
  [
    { title: 'Sweet Classics', tab: 'Classics', order: 3, items: [
      item('Madagascar Vanilla', 'Madagascar vanilla crème pâtissière', 'madagascar-vanilla'),
      item('Valrhona Chocolate', 'Chocolate crémeux made with house-blend of Jivara (40%) & Guanaja (70%)', 'valrhona-chocolate'),
      item('Strawberry Orange Blossom Jam', 'House-made orange blossom infused strawberry jam', 'strawberry-og-jam'),
      item('Lemon Curd', 'House-made tangy lemon curd', 'lemon-curd'),
      item('Sea Salt Caramel', 'House-made salted caramel crème pâtissière', 'sea-salt-caramel'),
    ] },
    { title: 'Signature Fried Chicken Doughnuts', tab: 'Fried chicken', order: 5, items: [
      item('The Mentaiko Meltdown', 'Fried boneless chicken thigh with secret spice blend & spicy mentaiko sauce', 'mentaiko-melt'),
      item('Fried Chicken Nanban', 'Fried boneless chicken thigh with secret spice blend & Japanese style tartar sauce + sweet & sour Nanban sauce', 'nanban'),
    ] },
  ],
  [
    { title: 'Brassica Cheesecake Selection', tab: 'Cheesecakes', order: 4, items: [
      item('Cheesecake Brûlée', 'Madagascar vanilla cream cheese mousse with crunchy brûlée doughnut', 'cheesecake-brulee'),
      item('Chocolate Cheesecake', 'Valrhona chocolate + Madagascar vanilla cream cheese mousse', 'chocolate-cheesecake'),
      item('Strawberry Cheesecake', 'Strawberry orange blossom jam + Madagascar vanilla cream cheese mousse', 'strawberry-cheesecake'),
      item('Lemon Cheesecake', 'Lemon curd + Madagascar vanilla cream cheese mousse', 'lemon-cheesecake'),
      item('Caramel Cheesecake', 'Sea salt caramel + Madagascar vanilla cream cheese mousse', 'caramel-cheesecake'),
    ] },
  ],
];
