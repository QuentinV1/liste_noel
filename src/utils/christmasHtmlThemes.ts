import type { Wishlist, WishlistItem } from '../types';

export type ChristmasThemeMood =
  | 'traditionnel'
  | 'nordique'
  | 'luxe'
  | 'moderne'
  | 'feerie';

export const THEME_MOOD_LABELS: Record<ChristmasThemeMood, string> = {
  traditionnel: 'Traditionnel',
  nordique: 'Nordique',
  luxe: 'Luxe & Gala',
  moderne: 'Moderne',
  feerie: 'Féerie & Hiver',
};

export interface ChristmasHtmlTheme {
  id: string;
  name: string;
  subtitle: string;
  mood: ChristmasThemeMood;
  swatch: [string, string, string];
  isDark?: boolean;
  headerOrnamentSvg: string;
  css: string;
  footerNote: string;
}

interface ThemePaletteSpec {
  id: string;
  name: string;
  subtitle: string;
  mood: ChristmasThemeMood;
  swatch: [string, string, string];
  isDark?: boolean;
  bg: string;
  bgPattern: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  headerBg: string;
  headerText: string;
  headerSub: string;
  badgeBg: string;
  badgeText: string;
  priceBg: string;
  priceText: string;
  fontHead: string;
  fontBody: string;
  radius: string;
  cardShadow: string;
  ornamentKind: 'star' | 'pine' | 'snowflake' | 'wreath' | 'diamond' | 'bell' | 'sparkle' | 'leaf';
  extraCss?: string;
  footerNote: string;
}

function makeOrnamentSvg(kind: ThemePaletteSpec['ornamentKind'], color: string): string {
  switch (kind) {
    case 'star':
      return `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
    case 'pine':
      return `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-5 6h3l-4 6h4l-3 5h10l-3-5h4l-4-6h3z"/><path d="M12 20v2"/></svg>`;
    case 'snowflake':
      return `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="22"/><path d="m20 16-4-4 4-4"/><path d="m4 8 4 4-4 4"/><path d="m16 4-4 4-4-4"/><path d="m8 20 4-4 4 4"/></svg>`;
    case 'wreath':
      return `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 5c-1.5-2-3.5-2-4 0s2 2 4 0c2 2 4.5 2 4 0s-2.5-2-4 0z"/><circle cx="12" cy="19" r="1.2" fill="${color}"/><circle cx="5.5" cy="12" r="1.1" fill="${color}"/><circle cx="18.5" cy="12" r="1.1" fill="${color}"/></svg>`;
    case 'diamond':
      return `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 20 12 12 22 4 12Z"/><path d="M12 6 16.5 12 12 18 7.5 12Z"/><circle cx="12" cy="12" r="1.5" fill="${color}"/></svg>`;
    case 'bell':
      return `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M12 2v2"/></svg>`;
    case 'sparkle':
      return `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/></svg>`;
    case 'leaf':
      return `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`;
  }
}

function buildThemeCss(spec: ThemePaletteSpec): string {
  return `
    :root {
      --bg: ${spec.bg};
      --surface: ${spec.surface};
      --surface-alt: ${spec.surfaceAlt};
      --border: ${spec.border};
      --text: ${spec.text};
      --muted: ${spec.muted};
      --accent: ${spec.accent};
      --accent-2: ${spec.accent2};
      --header-bg: ${spec.headerBg};
      --header-text: ${spec.headerText};
      --header-sub: ${spec.headerSub};
      --badge-bg: ${spec.badgeBg};
      --badge-text: ${spec.badgeText};
      --price-bg: ${spec.priceBg};
      --price-text: ${spec.priceText};
      --radius: ${spec.radius};
      --shadow: ${spec.cardShadow};
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background-color: var(--bg);
      background-image: ${spec.bgPattern};
      color: var(--text);
      font-family: ${spec.fontBody};
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }
    .hero {
      background: var(--header-bg);
      color: var(--header-text);
      border-bottom: 3px solid var(--accent-2);
      padding: 2.5rem 1.25rem 2rem;
      text-align: center;
    }
    .hero-inner {
      max-width: 1080px;
      margin: 0 auto;
    }
    .hero-ornament {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 0.75rem;
      opacity: 0.95;
    }
    .hero h1 {
      margin: 0;
      font-family: ${spec.fontHead};
      font-size: clamp(2rem, 5vw, 3.25rem);
      font-weight: 700;
      letter-spacing: 0.02em;
      line-height: 1.1;
    }
    .hero-sub {
      margin: 0.6rem auto 0;
      max-width: 600px;
      color: var(--header-sub);
      font-size: 0.95rem;
    }
    .hero-meta {
      margin-top: 1rem;
      display: inline-flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      justify-content: center;
    }
    .pill {
      display: inline-block;
      padding: 0.25rem 0.75rem;
      border-radius: 999px;
      font-size: 0.76rem;
      font-weight: 600;
      background: rgba(255,255,255,0.14);
      border: 1px solid rgba(255,255,255,0.22);
      color: var(--header-text);
    }
    .container {
      max-width: 1080px;
      margin: 0 auto;
      padding: 1.5rem 1.25rem 3rem;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 0.65rem;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1.5rem;
      padding: 0.9rem;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      box-shadow: var(--shadow);
    }
    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
    }
    .tab-btn {
      appearance: none;
      border: 1px solid var(--border);
      background: var(--surface-alt);
      color: var(--text);
      padding: 0.42rem 0.85rem;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.16s ease;
    }
    .tab-btn:hover { border-color: var(--accent); }
    .tab-btn.active {
      background: var(--accent);
      border-color: var(--accent);
      color: #ffffff;
    }
    .search-input {
      border: 1px solid var(--border);
      background: var(--surface-alt);
      color: var(--text);
      padding: 0.45rem 0.85rem;
      border-radius: 999px;
      font-size: 0.82rem;
      min-width: 210px;
      outline: none;
    }
    .search-input:focus { border-color: var(--accent); }
    .wishlist-section {
      margin-bottom: 2.25rem;
    }
    .section-head {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 0.5rem;
      border-bottom: 2px solid var(--accent-2);
      padding-bottom: 0.45rem;
      margin-bottom: 1rem;
    }
    .section-head h2 {
      margin: 0;
      font-family: ${spec.fontHead};
      font-size: 1.75rem;
      font-weight: 700;
      color: var(--text);
    }
    .section-count {
      font-size: 0.78rem;
      font-weight: 700;
      padding: 0.2rem 0.65rem;
      border-radius: 999px;
      background: var(--badge-bg);
      color: var(--badge-text);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 1.1rem;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      box-shadow: var(--shadow);
      overflow: hidden;
      display: flex;
      flex-direction: column;
      transition: transform 0.16s ease;
    }
    .card:hover { transform: translateY(-2px); }
    .card-media {
      height: 170px;
      background: ${spec.isDark ? '#1e2430' : '#ffffff'};
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0.75rem;
      position: relative;
    }
    .card-media img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
    }
    .card-body {
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      flex: 1;
    }
    .badges {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      align-items: center;
    }
    .cat-badge {
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 0.18rem 0.55rem;
      border-radius: 999px;
      background: var(--badge-bg);
      color: var(--badge-text);
    }
    .prio-badge {
      font-size: 0.7rem;
      font-weight: 700;
      padding: 0.18rem 0.55rem;
      border-radius: 999px;
      background: var(--accent);
      color: #ffffff;
    }
    .brand {
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--accent);
      margin: 0;
    }
    .title-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.5rem;
    }
    .title {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
      line-height: 1.3;
      color: var(--text);
    }
    .price {
      flex-shrink: 0;
      font-size: 0.76rem;
      font-weight: 700;
      padding: 0.22rem 0.55rem;
      border-radius: 8px;
      background: var(--price-bg);
      color: var(--price-text);
      white-space: nowrap;
    }
    .note {
      margin: 0;
      font-size: 0.82rem;
      color: var(--muted);
      background: var(--surface-alt);
      border: 1px solid var(--border);
      border-radius: calc(var(--radius) * 0.65);
      padding: 0.45rem 0.65rem;
    }
    .links {
      margin-top: auto;
      padding-top: 0.55rem;
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      border-top: 1px solid var(--border);
    }
    .link-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.76rem;
      font-weight: 600;
      text-decoration: none;
      color: var(--text);
      background: var(--surface-alt);
      border: 1px solid var(--border);
      padding: 0.32rem 0.65rem;
      border-radius: 8px;
    }
    .link-btn:hover {
      border-color: var(--accent);
      color: var(--accent);
    }
    .empty {
      color: var(--muted);
      font-style: italic;
      font-size: 0.9rem;
    }
    .footer {
      text-align: center;
      padding: 1.5rem 1rem 2.5rem;
      font-size: 0.8rem;
      color: var(--muted);
      border-top: 1px solid var(--border);
      max-width: 1080px;
      margin: 0 auto;
    }
    .hidden { display: none !important; }
    @media print {
      .toolbar { display: none !important; }
      body { background: #ffffff !important; color: #111111 !important; }
      .hero { background: #153328 !important; color: #ffffff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .card { break-inside: avoid; box-shadow: none !important; border-color: #d4d4d4 !important; }
    }
    ${spec.extraCss || ''}
  `;
}

const THEME_SPECS: ThemePaletteSpec[] = [
  // TRADITIONNEL (4)
  {
    id: 'sapin-dore',
    name: 'Sapin & Or Classique',
    subtitle: 'Vert profond, or brossé et papier crème',
    mood: 'traditionnel',
    swatch: ['#153328', '#c69c46', '#faf6f0'],
    bg: '#faf6f0',
    bgPattern: 'radial-gradient(circle at 12% 8%, rgba(198,156,70,0.12), transparent 34%), radial-gradient(circle at 90% 10%, rgba(140,39,54,0.06), transparent 30%)',
    surface: '#ffffff',
    surfaceAlt: '#f4eee4',
    border: '#e5dccf',
    text: '#1f2421',
    muted: '#626b66',
    accent: '#8c2736',
    accent2: '#c69c46',
    headerBg: 'linear-gradient(135deg, #153328, #0e241c)',
    headerText: '#fdfaf5',
    headerSub: '#d9e2dc',
    badgeBg: '#eef3f0',
    badgeText: '#153328',
    priceBg: '#f6eedb',
    priceText: '#8a631b',
    fontHead: '"Cormorant Garamond", Georgia, serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '16px',
    cardShadow: '0 10px 26px -14px rgba(21,51,40,0.2)',
    ornamentKind: 'pine',
    footerNote: 'Joyeuses fêtes de fin d’année — Édition Sapin & Or.',
  },
  {
    id: 'houx-velours',
    name: 'Velours Bordeaux',
    subtitle: 'Rouge carmin chaleureux et touches dorées',
    mood: 'traditionnel',
    swatch: ['#6e1726', '#d4a84f', '#fbf5f2'],
    bg: '#fbf5f2',
    bgPattern: 'radial-gradient(circle at 80% 5%, rgba(110,23,38,0.08), transparent 36%)',
    surface: '#ffffff',
    surfaceAlt: '#f7ece9',
    border: '#e8d5d1',
    text: '#291a1d',
    muted: '#6e585d',
    accent: '#8c2736',
    accent2: '#d4a84f',
    headerBg: 'linear-gradient(135deg, #6e1726, #4a0e19)',
    headerText: '#fff8f3',
    headerSub: '#efd9d5',
    badgeBg: '#f8e6e9',
    badgeText: '#6e1726',
    priceBg: '#f9f0d8',
    priceText: '#7a5916',
    fontHead: 'Georgia, "Times New Roman", serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '18px',
    cardShadow: '0 10px 28px -14px rgba(110,23,38,0.22)',
    ornamentKind: 'wreath',
    footerNote: 'Un Noël tout en chaleur et gourmandise.',
  },
  {
    id: 'chalet-alpin',
    name: 'Chalet Alpin',
    subtitle: 'Bois de cèdre, laine écrue et rouge tartan',
    mood: 'traditionnel',
    swatch: ['#4d3627', '#a6332c', '#f5efe6'],
    bg: '#f5efe6',
    bgPattern: 'repeating-linear-gradient(90deg, rgba(77,54,39,0.03) 0, rgba(77,54,39,0.03) 2px, transparent 2px, transparent 36px)',
    surface: '#fffdf9',
    surfaceAlt: '#eee5d8',
    border: '#d9cbb7',
    text: '#2b211a',
    muted: '#6c5d51',
    accent: '#a6332c',
    accent2: '#7a5438',
    headerBg: 'linear-gradient(135deg, #4d3627, #332217)',
    headerText: '#fcf7f0',
    headerSub: '#dfd2c3',
    badgeBg: '#efe4d6',
    badgeText: '#4d3627',
    priceBg: '#f7e4e2',
    priceText: '#8c2822',
    fontHead: 'Georgia, serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '14px',
    cardShadow: '0 8px 22px -12px rgba(77,54,39,0.24)',
    ornamentKind: 'pine',
    footerNote: 'Douceur des sommets et soirées au coin du feu.',
  },
  {
    id: 'pain-epices',
    name: 'Pain d’Épices',
    subtitle: 'Cannelle, miel ambré et glaçage vanille',
    mood: 'traditionnel',
    swatch: ['#7f4421', '#d9913b', '#fdf7ee'],
    bg: '#fdf7ee',
    bgPattern: 'radial-gradient(circle at 18% 12%, rgba(217,145,59,0.12), transparent 34%)',
    surface: '#ffffff',
    surfaceAlt: '#f6eadb',
    border: '#e5d0b5',
    text: '#322115',
    muted: '#755c49',
    accent: '#a64b21',
    accent2: '#d9913b',
    headerBg: 'linear-gradient(135deg, #7f4421, #5a2e14)',
    headerText: '#fff8ee',
    headerSub: '#f0dbc2',
    badgeBg: '#f7e6d1',
    badgeText: '#7f4421',
    priceBg: '#fbecc8',
    priceText: '#824d0b',
    fontHead: 'Georgia, "Palatino Linotype", serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '20px',
    cardShadow: '0 10px 24px -14px rgba(127,68,33,0.22)',
    ornamentKind: 'bell',
    footerNote: 'Parfums de cannelle, orange et fêtes en famille.',
  },

  // NORDIQUE (4)
  {
    id: 'neige-nordique',
    name: 'Neige Nordique',
    subtitle: 'Blanc pur, bleu fjord et givre délicat',
    mood: 'nordique',
    swatch: ['#2d4d63', '#8fb6cf', '#f4f8fb'],
    bg: '#f4f8fb',
    bgPattern: 'radial-gradient(circle at 85% 15%, rgba(143,182,207,0.18), transparent 38%)',
    surface: '#ffffff',
    surfaceAlt: '#eaf1f6',
    border: '#d3e1eb',
    text: '#1b2c38',
    muted: '#597080',
    accent: '#2d4d63',
    accent2: '#8fb6cf',
    headerBg: 'linear-gradient(135deg, #2d4d63, #1e3545)',
    headerText: '#f5fafe',
    headerSub: '#c9dceb',
    badgeBg: '#e4eef5',
    badgeText: '#2d4d63',
    priceBg: '#dceaf4',
    priceText: '#1e3e54',
    fontHead: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '14px',
    cardShadow: '0 8px 24px -14px rgba(45,77,99,0.2)',
    ornamentKind: 'snowflake',
    footerNote: 'Calme hivernal et lumière du Nord.',
  },
  {
    id: 'minimal-scandi',
    name: 'Minimaliste Scandinave',
    subtitle: 'Épure sable, anthracite et vert sauge',
    mood: 'nordique',
    swatch: ['#2f3330', '#6b8273', '#f7f5f0'],
    bg: '#f7f5f0',
    bgPattern: 'none',
    surface: '#ffffff',
    surfaceAlt: '#f0ede7',
    border: '#e2ddd3',
    text: '#222422',
    muted: '#6c6f6b',
    accent: '#4a6354',
    accent2: '#2f3330',
    headerBg: '#f7f5f0',
    headerText: '#222422',
    headerSub: '#6c6f6b',
    badgeBg: '#ecefe9',
    badgeText: '#3b4f43',
    priceBg: '#efece5',
    priceText: '#2f3330',
    fontHead: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '8px',
    cardShadow: 'none',
    ornamentKind: 'pine',
    extraCss: '.hero { border-bottom: 1px solid #d8d2c6; } .pill { background: #ffffff; border-color: #d8d2c6; color: #2f3330; }',
    footerNote: 'Moins mais mieux — Esprit Hygge.',
  },
  {
    id: 'porcelaine-bleue',
    name: 'Porcelaine d’Hiver',
    subtitle: 'Bleu cobalt, craie blanche et filets fins',
    mood: 'nordique',
    swatch: ['#1f3f7a', '#6f8ec9', '#f7f9fc'],
    bg: '#f7f9fc',
    bgPattern: 'radial-gradient(circle at 10% 12%, rgba(31,63,122,0.06), transparent 36%)',
    surface: '#ffffff',
    surfaceAlt: '#edf2f9',
    border: '#ced9ea',
    text: '#162440',
    muted: '#576887',
    accent: '#1f3f7a',
    accent2: '#6f8ec9',
    headerBg: 'linear-gradient(135deg, #1f3f7a, #152b54)',
    headerText: '#f7faff',
    headerSub: '#cad8f2',
    badgeBg: '#e6edf8',
    badgeText: '#1f3f7a',
    priceBg: '#dde7f6',
    priceText: '#163061',
    fontHead: 'Georgia, serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '12px',
    cardShadow: '0 8px 24px -14px rgba(31,63,122,0.2)',
    ornamentKind: 'snowflake',
    footerNote: 'Élégance glacée façon service de fête.',
  },
  {
    id: 'papier-kraft',
    name: 'Atelier Kraft',
    subtitle: 'Papier cadeau recyclé, ficelle lin et sapin',
    mood: 'nordique',
    swatch: ['#8a6a43', '#2d4d3a', '#efe5d5'],
    bg: '#efe5d5',
    bgPattern: 'radial-gradient(circle at 25% 20%, rgba(138,106,67,0.12), transparent 45%)',
    surface: '#faf6ee',
    surfaceAlt: '#e8dcc9',
    border: '#cdbb9f',
    text: '#2d241a',
    muted: '#695843',
    accent: '#2d4d3a',
    accent2: '#8a6a43',
    headerBg: 'linear-gradient(135deg, #8a6a43, #6b5030)',
    headerText: '#fffaf2',
    headerSub: '#f0e1cb',
    badgeBg: '#e2eadf',
    badgeText: '#2d4d3a',
    priceBg: '#e8dbc6',
    priceText: '#574023',
    fontHead: '"Courier New", Georgia, serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '6px',
    cardShadow: '0 6px 18px -12px rgba(74,54,30,0.25)',
    ornamentKind: 'leaf',
    footerNote: 'Fait main avec soin et papier recyclé.',
  },

  // LUXE & GALA (4)
  {
    id: 'luxe-champagne',
    name: 'Champagne & Ivoire',
    subtitle: 'Or pâle, nacre lumineuse et sobriété couture',
    mood: 'luxe',
    swatch: ['#a6843c', '#26221c', '#faf7f1'],
    bg: '#faf7f1',
    bgPattern: 'linear-gradient(180deg, rgba(166,132,60,0.06), transparent 280px)',
    surface: '#ffffff',
    surfaceAlt: '#f4efe4',
    border: '#e5dac3',
    text: '#26221c',
    muted: '#6e6659',
    accent: '#a6843c',
    accent2: '#d2b46b',
    headerBg: 'linear-gradient(135deg, #26221c, #3b3326)',
    headerText: '#fdf8ee',
    headerSub: '#e6d7b7',
    badgeBg: '#f6eed9',
    badgeText: '#7a5e22',
    priceBg: '#f4ead2',
    priceText: '#6f541a',
    fontHead: 'Georgia, "Times New Roman", serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '10px',
    cardShadow: '0 12px 30px -18px rgba(38,34,28,0.24)',
    ornamentKind: 'diamond',
    footerNote: 'Édition Champagne & Ivoire — Joyeuses Fêtes.',
  },
  {
    id: 'foret-emeraude',
    name: 'Forêt d’Émeraude',
    subtitle: 'Émeraude sombre, lettrage or et éclat soyeux',
    mood: 'luxe',
    swatch: ['#0f3d32', '#d9b561', '#0b201b'],
    isDark: true,
    bg: '#0b201b',
    bgPattern: 'radial-gradient(circle at 20% 5%, rgba(217,181,97,0.14), transparent 38%), radial-gradient(circle at 85% 90%, rgba(27,102,83,0.25), transparent 40%)',
    surface: '#122e27',
    surfaceAlt: '#183b32',
    border: '#265448',
    text: '#f5efe2',
    muted: '#b9c9c3',
    accent: '#d9b561',
    accent2: '#d9b561',
    headerBg: 'linear-gradient(135deg, #071612, #11362d)',
    headerText: '#f8efd8',
    headerSub: '#b9d1c9',
    badgeBg: '#1c473c',
    badgeText: '#e9cf8c',
    priceBg: '#3a3019',
    priceText: '#f1d68e',
    fontHead: 'Georgia, serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '14px',
    cardShadow: '0 14px 32px -18px rgba(0,0,0,0.65)',
    ornamentKind: 'sparkle',
    extraCss: '.tab-btn.active { color: #0b201b; } .prio-badge { color: #0b201b; }',
    footerNote: 'Soirée d’hiver sous le signe de l’émeraude.',
  },
  {
    id: 'art-deco-gala',
    name: 'Gala Art Déco',
    subtitle: 'Noir profond, lignes géométriques laiton',
    mood: 'luxe',
    swatch: ['#111114', '#d4af37', '#1c1c21'],
    isDark: true,
    bg: '#111114',
    bgPattern: 'linear-gradient(45deg, rgba(212,175,55,0.04) 25%, transparent 25%, transparent 75%, rgba(212,175,55,0.04) 75%)',
    surface: '#19191f',
    surfaceAlt: '#22222a',
    border: '#3b3421',
    text: '#f5f1e6',
    muted: '#b3ae9e',
    accent: '#d4af37',
    accent2: '#d4af37',
    headerBg: 'linear-gradient(180deg, #09090b, #1c1810)',
    headerText: '#f8e6ab',
    headerSub: '#c9bc93',
    badgeBg: '#2b2516',
    badgeText: '#edd06b',
    priceBg: '#332a12',
    priceText: '#f5dc82',
    fontHead: 'Georgia, serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '4px',
    cardShadow: '0 12px 28px -16px rgba(0,0,0,0.75)',
    ornamentKind: 'diamond',
    extraCss: '.tab-btn.active { color: #111114; } .prio-badge { color: #111114; } .card { border-top: 2px solid #d4af37; }',
    footerNote: 'Gala de Noël — Lignes d’or & célébration.',
  },
  {
    id: 'cacao-foyer',
    name: 'Chocolat au Coin du Feu',
    subtitle: 'Espresso velouté, cuivre chaud et crème',
    mood: 'luxe',
    swatch: ['#241712', '#c87d4b', '#f2e5d5'],
    isDark: true,
    bg: '#1c120e',
    bgPattern: 'radial-gradient(circle at 75% 10%, rgba(200,125,75,0.16), transparent 40%)',
    surface: '#291b15',
    surfaceAlt: '#36241d',
    border: '#4d352a',
    text: '#f5ebe0',
    muted: '#c7b2a4',
    accent: '#c87d4b',
    accent2: '#d99a6c',
    headerBg: 'linear-gradient(135deg, #140c09, #331f17)',
    headerText: '#f9efe3',
    headerSub: '#d8beaa',
    badgeBg: '#40291e',
    badgeText: '#f0b88f',
    priceBg: '#472d1c',
    priceText: '#f5c7a2',
    fontHead: 'Georgia, serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '16px',
    cardShadow: '0 12px 28px -16px rgba(0,0,0,0.7)',
    ornamentKind: 'star',
    extraCss: '.tab-btn.active { color: #1c120e; } .prio-badge { color: #1c120e; }',
    footerNote: 'Chaleur cuivrée et douceurs chocolatées.',
  },

  // MODERNE (4)
  {
    id: 'sucre-dorge',
    name: 'Sucre d’Orge',
    subtitle: 'Pop festif menthe, fraise et blanc laqué',
    mood: 'moderne',
    swatch: ['#d93848', '#2a9d8f', '#fff8f8'],
    bg: '#fff8f8',
    bgPattern: 'repeating-linear-gradient(-45deg, rgba(217,56,72,0.03) 0, rgba(217,56,72,0.03) 10px, transparent 10px, transparent 22px)',
    surface: '#ffffff',
    surfaceAlt: '#fff0f1',
    border: '#f2d3d6',
    text: '#291e20',
    muted: '#6e595c',
    accent: '#d93848',
    accent2: '#2a9d8f',
    headerBg: 'linear-gradient(135deg, #d93848, #b82534)',
    headerText: '#ffffff',
    headerSub: '#ffe0e3',
    badgeBg: '#e4f5f2',
    badgeText: '#1e746a',
    priceBg: '#ffe9ec',
    priceText: '#b52231',
    fontHead: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '22px',
    cardShadow: '0 10px 24px -14px rgba(217,56,72,0.2)',
    ornamentKind: 'sparkle',
    footerNote: 'Un Noël pétillant et joyeux.',
  },
  {
    id: 'verger-agrumes',
    name: 'Clémentine & Romarin',
    subtitle: 'Mandarine douce, vert herbe et écru solaire',
    mood: 'moderne',
    swatch: ['#cf5c2b', '#3e624c', '#fcf7f0'],
    bg: '#fcf7f0',
    bgPattern: 'radial-gradient(circle at 85% 12%, rgba(207,92,43,0.12), transparent 34%)',
    surface: '#ffffff',
    surfaceAlt: '#f6eee3',
    border: '#e5d8c8',
    text: '#26231f',
    muted: '#686258',
    accent: '#cf5c2b',
    accent2: '#3e624c',
    headerBg: 'linear-gradient(135deg, #3e624c, #2b4736)',
    headerText: '#fdf8f2',
    headerSub: '#d2e2d7',
    badgeBg: '#fae9e0',
    badgeText: '#b0481c',
    priceBg: '#e8f1eb',
    priceText: '#2c4f3a',
    fontHead: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '18px',
    cardShadow: '0 10px 26px -14px rgba(62,98,76,0.2)',
    ornamentKind: 'leaf',
    footerNote: 'Notes d’agrumes confits et brins de romarin.',
  },
  {
    id: 'atelier-botanique',
    name: 'Herbier de Noël',
    subtitle: 'Vert eucalyptus, lin blanc et trait fin éditorial',
    mood: 'moderne',
    swatch: ['#3c5a4d', '#7da08f', '#f4f6f3'],
    bg: '#f4f6f3',
    bgPattern: 'radial-gradient(circle at 12% 88%, rgba(125,160,143,0.12), transparent 38%)',
    surface: '#ffffff',
    surfaceAlt: '#ebf0eb',
    border: '#d4ddd4',
    text: '#1f2b25',
    muted: '#5d6e65',
    accent: '#3c5a4d',
    accent2: '#7da08f',
    headerBg: 'linear-gradient(135deg, #3c5a4d, #2b4238)',
    headerText: '#f5f9f6',
    headerSub: '#cbe0d5',
    badgeBg: '#e3eee8',
    badgeText: '#2f4b3e',
    priceBg: '#ecf2ee',
    priceText: '#2c483b',
    fontHead: 'Georgia, serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '12px',
    cardShadow: '0 8px 22px -14px rgba(60,90,77,0.18)',
    ornamentKind: 'leaf',
    footerNote: 'Collection botanique — Sapin, houx et eucalyptus.',
  },
  {
    id: 'journal-vintage',
    name: 'Gazette de Noël',
    subtitle: 'Mise en page éditoriale journal & sépia',
    mood: 'moderne',
    swatch: ['#211e1a', '#8c2736', '#f2ede2'],
    bg: '#f2ede2',
    bgPattern: 'none',
    surface: '#faf6ed',
    surfaceAlt: '#ebe4d6',
    border: '#c7beac',
    text: '#1e1b18',
    muted: '#5f594f',
    accent: '#8c2736',
    accent2: '#211e1a',
    headerBg: '#faf6ed',
    headerText: '#1e1b18',
    headerSub: '#5f594f',
    badgeBg: '#e6dfd0',
    badgeText: '#1e1b18',
    priceBg: '#f4e4e6',
    priceText: '#7a1f2d',
    fontHead: 'Georgia, "Times New Roman", serif',
    fontBody: 'Georgia, "Times New Roman", serif',
    radius: '2px',
    cardShadow: 'none',
    ornamentKind: 'star',
    extraCss: '.hero { border-top: 4px double #1e1b18; border-bottom: 4px double #1e1b18; } .pill { background: #ebe4d6; border-color: #c7beac; color: #1e1b18; } .section-head { border-bottom-style: double; border-bottom-width: 3px; }',
    footerNote: 'Édition spéciale de fin d’année — Gazette familiale.',
  },

  // FÉERIE & HIVER (4)
  {
    id: 'nuit-etoilee',
    name: 'Nuit Étoilée',
    subtitle: 'Bleu nuit profond et constellation dorée',
    mood: 'feerie',
    swatch: ['#0f1c38', '#e2bc63', '#1c2f57'],
    isDark: true,
    bg: '#0c162b',
    bgPattern: 'radial-gradient(circle at 18% 18%, rgba(226,188,99,0.16), transparent 36%), radial-gradient(circle at 82% 24%, rgba(88,130,214,0.18), transparent 40%)',
    surface: '#142342',
    surfaceAlt: '#1b2e54',
    border: '#2c4373',
    text: '#f5f2ea',
    muted: '#b5c2db',
    accent: '#e2bc63',
    accent2: '#e2bc63',
    headerBg: 'linear-gradient(135deg, #080f1f, #182a4f)',
    headerText: '#fff8e7',
    headerSub: '#c5d3ee',
    badgeBg: '#223866',
    badgeText: '#f0d285',
    priceBg: '#362f1a',
    priceText: '#f5d98e',
    fontHead: 'Georgia, serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '18px',
    cardShadow: '0 14px 32px -18px rgba(0,0,0,0.7)',
    ornamentKind: 'star',
    extraCss: '.tab-btn.active { color: #0c162b; } .prio-badge { color: #0c162b; }',
    footerNote: 'Sous le ciel étoilé de décembre.',
  },
  {
    id: 'aurore-boreale',
    name: 'Aurore Boréale',
    subtitle: 'Lueur turquoise, violet polaire et nuit noire',
    mood: 'feerie',
    swatch: ['#0b1f29', '#3ed6b5', '#7c5cdb'],
    isDark: true,
    bg: '#08141c',
    bgPattern: 'radial-gradient(circle at 15% 10%, rgba(62,214,181,0.18), transparent 38%), radial-gradient(circle at 85% 15%, rgba(124,92,219,0.22), transparent 40%)',
    surface: '#10222e',
    surfaceAlt: '#173040',
    border: '#254a61',
    text: '#eef9f7',
    muted: '#a4c4cc',
    accent: '#3ed6b5',
    accent2: '#9a7cf0',
    headerBg: 'linear-gradient(135deg, #091d29, #1d1e42)',
    headerText: '#effffb',
    headerSub: '#b8e0d8',
    badgeBg: '#163d44',
    badgeText: '#7bf0d5',
    priceBg: '#272047',
    priceText: '#ccb9ff',
    fontHead: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '18px',
    cardShadow: '0 14px 30px -18px rgba(0,0,0,0.75)',
    ornamentKind: 'sparkle',
    extraCss: '.tab-btn.active { color: #08141c; } .prio-badge { color: #08141c; }',
    footerNote: 'Magie des aurores polaires pour les fêtes.',
  },
  {
    id: 'hiver-lavande',
    name: 'Givre & Prune',
    subtitle: 'Prune velouté, brume lilas et argent clair',
    mood: 'feerie',
    swatch: ['#4f2a57', '#a68ab8', '#f8f4fa'],
    bg: '#f8f4fa',
    bgPattern: 'radial-gradient(circle at 88% 12%, rgba(166,138,184,0.18), transparent 38%)',
    surface: '#ffffff',
    surfaceAlt: '#f2ebf6',
    border: '#e1d4e8',
    text: '#2b1c30',
    muted: '#6e5c75',
    accent: '#6b3878',
    accent2: '#a68ab8',
    headerBg: 'linear-gradient(135deg, #4f2a57, #351b3b)',
    headerText: '#fcf7ff',
    headerSub: '#e3d2eb',
    badgeBg: '#efe4f5',
    badgeText: '#4f2a57',
    priceBg: '#e7d9f0',
    priceText: '#4c2654',
    fontHead: 'Georgia, serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '18px',
    cardShadow: '0 10px 26px -14px rgba(79,42,87,0.2)',
    ornamentKind: 'snowflake',
    footerNote: 'Poésie d’hiver aux reflets givrés et prune.',
  },
  {
    id: 'rose-givre',
    name: 'Rose Givré & Or Rose',
    subtitle: 'Poudre rosée, cuivre doux et ambiance conte',
    mood: 'feerie',
    swatch: ['#9e4c5e', '#d6a496', '#fdf6f5'],
    bg: '#fdf6f5',
    bgPattern: 'radial-gradient(circle at 12% 10%, rgba(214,164,150,0.22), transparent 38%)',
    surface: '#ffffff',
    surfaceAlt: '#f9ecea',
    border: '#ecd5d1',
    text: '#332024',
    muted: '#7a5d63',
    accent: '#9e4c5e',
    accent2: '#d6a496',
    headerBg: 'linear-gradient(135deg, #9e4c5e, #783545)',
    headerText: '#fff8f7',
    headerSub: '#f3d9dc',
    badgeBg: '#f9e6e9',
    badgeText: '#873c4d',
    priceBg: '#f6e8e1',
    priceText: '#7a483a',
    fontHead: 'Georgia, "Palatino Linotype", serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    radius: '20px',
    cardShadow: '0 10px 26px -14px rgba(158,76,94,0.2)',
    ornamentKind: 'sparkle',
    footerNote: 'Douce féerie d’hiver et reflets or rose.',
  },
];

export const CHRISTMAS_HTML_THEMES: ChristmasHtmlTheme[] = THEME_SPECS.map((spec) => ({
  id: spec.id,
  name: spec.name,
  subtitle: spec.subtitle,
  mood: spec.mood,
  swatch: spec.swatch,
  isDark: spec.isDark,
  headerOrnamentSvg: makeOrnamentSvg(spec.ornamentKind, spec.isDark ? spec.accent2 : spec.headerText),
  css: buildThemeCss(spec),
  footerNote: spec.footerNote,
}));

export function getChristmasHtmlTheme(themeId: string): ChristmasHtmlTheme {
  return (
    CHRISTMAS_HTML_THEMES.find((t) => t.id === themeId) || CHRISTMAS_HTML_THEMES[0]
  );
}

export function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeHttpUrl(url: string): string {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

export interface BuildThemedHtmlParams {
  wishlists: Wishlist[];
  itemsByWishlist: Record<string, WishlistItem[]>;
  activeYear: number;
  themeId: string;
  householdName?: string;
  includeImages?: boolean;
}

export function buildThemedWishlistHtml({
  wishlists,
  itemsByWishlist,
  activeYear,
  themeId,
  householdName,
  includeImages = true,
}: BuildThemedHtmlParams): string {
  const theme = getChristmasHtmlTheme(themeId);
  const safeYear = Number(activeYear) || 2026;
  const heading = householdName
    ? `Listes de Noël ${safeYear} — ${householdName}`
    : `Liste de Noël ${safeYear}`;

  let totalItems = 0;
  const tabButtons: string[] = [
    `<button type="button" class="tab-btn active" data-filter="all">Tout voir</button>`,
  ];

  const sectionsHtml = wishlists
    .map((wl) => {
      const items = (itemsByWishlist[wl.id] || []).filter(
        (i) => i.year === safeYear && !i.received,
      );
      totalItems += items.length;
      const safeWlId = escapeHtml(wl.id);
      const safeRecipient = escapeHtml(wl.recipientName);
      tabButtons.push(
        `<button type="button" class="tab-btn" data-filter="${safeWlId}">${safeRecipient} (${items.length})</button>`,
      );

      const cardsHtml = items
        .map((item) => {
          const safeTitle = escapeHtml(item.title);
          const safeBrand = item.brand ? escapeHtml(item.brand) : '';
          const safeCategory = escapeHtml(item.category || 'Idée');
          const priceLabel =
            item.priceText?.trim() ||
            (item.priceEstimate !== null && item.priceEstimate !== undefined
              ? `~${item.priceEstimate} €`
              : '');
          const safePrice = priceLabel ? escapeHtml(priceLabel) : '';
          const safeNote = item.note ? escapeHtml(item.note) : '';
          const imgUrl = includeImages
            ? sanitizeHttpUrl(item.images?.[0]?.url || item.image || '')
            : '';

          const validLinks = (item.links || [])
            .map((l) => ({ label: l.label || 'Voir le lien', href: sanitizeHttpUrl(l.url) }))
            .filter((l) => Boolean(l.href));

          const linksHtml = validLinks.length
            ? `<div class="links">${validLinks
                .map(
                  (l) =>
                    `<a class="link-btn" href="${escapeHtml(l.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.label)}</a>`,
                )
                .join('')}</div>`
            : '';

          const searchIndex = escapeHtml(
            `${wl.recipientName} ${item.title} ${item.brand || ''} ${item.category || ''} ${item.note || ''}`.toLowerCase(),
          );

          return `<article class="card" data-search="${searchIndex}">
            ${
              imgUrl
                ? `<div class="card-media"><img src="${escapeHtml(imgUrl)}" alt="${safeTitle}" loading="lazy" /></div>`
                : ''
            }
            <div class="card-body">
              <div class="badges">
                <span class="cat-badge">${safeCategory}</span>
                ${item.priority === 'high' ? `<span class="prio-badge">Coup de cœur</span>` : ''}
              </div>
              ${safeBrand ? `<p class="brand">${safeBrand}</p>` : ''}
              <div class="title-row">
                <h3 class="title">${safeTitle}</h3>
                ${safePrice ? `<span class="price">${safePrice}</span>` : ''}
              </div>
              ${safeNote ? `<p class="note">${safeNote}</p>` : ''}
              ${linksHtml}
            </div>
          </article>`;
        })
        .join('');

      return `<section class="wishlist-section" data-wishlist="${safeWlId}">
        <div class="section-head">
          <h2>${safeRecipient}</h2>
          <span class="section-count">${items.length} idée${items.length > 1 ? 's' : ''}</span>
        </div>
        ${
          cardsHtml
            ? `<div class="grid">${cardsHtml}</div>`
            : `<p class="empty">Aucune envie renseignée pour ${safeYear}.</p>`
        }
      </section>`;
    })
    .join('');

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(heading)}</title>
  <style>${theme.css}</style>
</head>
<body>
  <header class="hero">
    <div class="hero-inner">
      <div class="hero-ornament">${theme.headerOrnamentSvg}</div>
      <h1>${escapeHtml(heading)}</h1>
      <p class="hero-sub">Une sélection d’idées cadeaux partagée pour les fêtes — thème « ${escapeHtml(theme.name)} ».</p>
      <div class="hero-meta">
        <span class="pill">${wishlists.length} liste${wishlists.length > 1 ? 's' : ''}</span>
        <span class="pill">${totalItems} idée${totalItems > 1 ? 's' : ''}</span>
        <span class="pill">Noël ${safeYear}</span>
      </div>
    </div>
  </header>
  <main class="container">
    <div class="toolbar">
      <div class="tabs">${tabButtons.join('')}</div>
      <input type="search" id="searchInput" class="search-input" placeholder="Rechercher une idée..." aria-label="Rechercher une idée" />
    </div>
    ${sectionsHtml || '<p class="empty">Aucune liste sélectionnée.</p>'}
  </main>
  <footer class="footer">
    <p>${escapeHtml(theme.footerNote)}</p>
    <p>Document autonome partageable (sans réservations ni suivi budget).</p>
  </footer>
  <script>
    (function () {
      var activeFilter = 'all';
      var buttons = Array.prototype.slice.call(document.querySelectorAll('.tab-btn'));
      var sections = Array.prototype.slice.call(document.querySelectorAll('.wishlist-section'));
      var searchInput = document.getElementById('searchInput');

      function applyFilters() {
        var q = searchInput ? (searchInput.value || '').trim().toLowerCase() : '';
        sections.forEach(function (sec) {
          var wlId = sec.getAttribute('data-wishlist');
          var secAllowed = activeFilter === 'all' || activeFilter === wlId;
          var cards = Array.prototype.slice.call(sec.querySelectorAll('.card'));
          var visibleCards = 0;
          cards.forEach(function (card) {
            var hay = card.getAttribute('data-search') || '';
            var match = secAllowed && (!q || hay.indexOf(q) !== -1);
            card.classList.toggle('hidden', !match);
            if (match) visibleCards++;
          });
          var showSec = secAllowed && (cards.length === 0 ? !q : visibleCards > 0);
          sec.classList.toggle('hidden', !showSec);
        });
      }

      buttons.forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeFilter = btn.getAttribute('data-filter') || 'all';
          buttons.forEach(function (b) { b.classList.toggle('active', b === btn); });
          applyFilters();
        });
      });

      if (searchInput) {
        searchInput.addEventListener('input', applyFilters);
      }
    })();
  </script>
</body>
</html>`;
}
