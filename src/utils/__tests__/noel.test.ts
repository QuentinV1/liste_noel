import { describe, expect, it } from 'vitest';
import { buildInitialLocalState, LOCAL_UID_OWNER } from '../../data/initialState';
import type { PurchaseEntry, Wishlist } from '../../types';
import {
  buildBudgetExportCsv,
  buildBudgetExportText,
  computeBudgetKPIs,
} from '../budgetCalc';
import { parseEstimatedPrice, parseTextList } from '../parseTextList';
import {
  buildThemedWishlistHtml,
  CHRISTMAS_HTML_THEMES,
  escapeHtml,
  sanitizeHttpUrl,
} from '../christmasHtmlThemes';
import {
  buildPublicShareItemId,
  buildPublicShareUrl,
  generatePublicShareToken,
  hashSharePin,
  isPublicShareExpired,
  mergeGuestClaimsIntoReservations,
} from '../publicShareUtils';
import {
  canEditWishlist,
  canMarkReceived,
  canReserveWishlist,
  canViewWishlist,
  isSpoilerProtected,
} from '../permissions';

function makeWishlist(overrides: Partial<Wishlist> = {}): Wishlist {
  return {
    id: 'wl-1',
    ownerHouseholdId: 'h-1',
    ownerHouseholdName: 'Foyer Alice & Bob',
    editorUids: ['u-alice', 'u-bob'],
    recipientName: 'Alice',
    memberKind: 'real',
    recipientUid: 'u-alice',
    subfamilyLabel: 'Foyer Alice & Bob',
    sharedCircleIds: ['c-famille-a'],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('permissions & anti-spoiler', () => {
  it('protects own real wishlist and shared household wishlist from spoilers', () => {
    const aliceWl = makeWishlist({ memberKind: 'real', recipientUid: 'u-alice' });
    const communWl = makeWishlist({ memberKind: 'shared', recipientUid: null, recipientName: 'Commun' });

    expect(isSpoilerProtected(aliceWl, 'u-alice')).toBe(true);
    expect(isSpoilerProtected(aliceWl, 'u-bob')).toBe(false);
    expect(isSpoilerProtected(communWl, 'u-alice')).toBe(true);
    expect(isSpoilerProtected(communWl, 'u-bob')).toBe(true);
    expect(isSpoilerProtected(communWl, 'u-claire')).toBe(false);
  });

  it('allows parents to reserve and edit virtual members (child / pet)', () => {
    const childWl = makeWishlist({
      memberKind: 'child',
      recipientUid: null,
      recipientName: 'Léo',
    });
    const petWl = makeWishlist({
      memberKind: 'pet',
      recipientUid: null,
      recipientName: 'Pixel',
    });

    expect(isSpoilerProtected(childWl, 'u-alice')).toBe(false);
    expect(canEditWishlist(childWl, 'u-alice')).toBe(true);
    expect(canMarkReceived(childWl, 'u-bob')).toBe(true);
    expect(canReserveWishlist(petWl, 'u-alice', [])).toBe(true);
  });

  it('enforces circle isolation for external viewers', () => {
    const familyAWl = makeWishlist({ sharedCircleIds: ['c-famille-a'] });

    expect(canViewWishlist(familyAWl, 'u-claire', ['c-famille-a'])).toBe(true);
    expect(canReserveWishlist(familyAWl, 'u-claire', ['c-famille-a'])).toBe(true);
    expect(canViewWishlist(familyAWl, 'u-paul', ['c-famille-b'])).toBe(false);
    expect(canReserveWishlist(familyAWl, 'u-paul', ['c-famille-b'])).toBe(false);
  });
});

describe('budgetCalc', () => {
  const samplePurchases: PurchaseEntry[] = [
    {
      id: 'p1',
      year: 2026,
      recipientName: 'Claire',
      familyLabel: 'Famille A',
      subfamilyLabel: 'Foyer A',
      title: 'Bocaux Kivy',
      price: 40,
      status: 'bought',
      url: '',
      notes: '',
      buyerUid: 'u-alice',
      buyerName: 'Alice',
      isSecret: false,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
    {
      id: 'p2',
      year: 2026,
      recipientName: 'Bob',
      familyLabel: 'Foyer Alice & Bob',
      subfamilyLabel: 'Foyer Alice & Bob',
      title: 'Tablier cuisine',
      price: 110,
      status: 'ordered',
      url: '',
      notes: 'Orange',
      buyerUid: 'u-alice',
      buyerName: 'Alice',
      isSecret: true,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
    {
      id: 'p3',
      year: 2026,
      recipientName: 'Paul',
      familyLabel: 'Famille B',
      subfamilyLabel: 'Foyer B',
      title: 'Portefeuille',
      price: 50,
      status: 'to_buy',
      url: '',
      notes: '',
      buyerUid: 'u-bob',
      buyerName: 'Bob',
      isSecret: false,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
  ];

  it('computes committed, bought, secret and remaining budget KPIs accurately', () => {
    const kpis = computeBudgetKPIs(samplePurchases, 2026, 300);
    expect(kpis.totalEstimatedAll).toBe(200);
    expect(kpis.totalCommitted).toBe(150);
    expect(kpis.totalBought).toBe(40);
    expect(kpis.totalSecretCommitted).toBe(110);
    expect(kpis.remainingBudget).toBe(150);
    expect(kpis.progressPct).toBe(50);
    expect(kpis.completedCount).toBe(1);
    expect(kpis.totalCount).toBe(3);
    expect(kpis.secretCount).toBe(1);
  });

  it('excludes secret gifts from exports unless includeSecret is true', () => {
    const textWithoutSecret = buildBudgetExportText(samplePurchases, 300, {
      year: 2026,
      familyFilter: 'all',
      includePrices: true,
      includeStatuses: true,
      includeNotes: true,
      includeSecret: false,
    });
    expect(textWithoutSecret).toContain('Bocaux Kivy');
    expect(textWithoutSecret).not.toContain('Tablier cuisine');

    const csvWithSecret = buildBudgetExportCsv(samplePurchases, {
      year: 2026,
      familyFilter: 'all',
      includePrices: true,
      includeStatuses: true,
      includeNotes: true,
      includeSecret: true,
    });
    expect(csvWithSecret).toContain('Tablier cuisine');
    expect(csvWithSecret).toContain('Oui');
  });
});

describe('parseTextList', () => {
  it('parses bullet lists, prices, URLs and parenthetical notes', () => {
    const items = parseTextList(
      '- Bougie Diptyque ~58 € (Parfum Baies) https://example.com/bougie\n2) Pull laine 45,50 euros - Taille M',
    );
    expect(items).toHaveLength(2);
    expect(items[0]).toEqual({
      title: 'Bougie Diptyque',
      price: 58,
      url: 'https://example.com/bougie',
      note: 'Parfum Baies',
    });
    expect(items[1]).toEqual({
      title: 'Pull laine',
      price: 45.5,
      url: '',
      note: 'Taille M',
    });
  });

  it('computes midpoint for price ranges', () => {
    expect(parseEstimatedPrice('~100 - 140 €')).toBe(120);
    expect(parseEstimatedPrice('~14,95 €')).toBe(14.95);
    expect(parseEstimatedPrice('')).toBeNull();
  });
});

describe('initialState integrity', () => {
  it('starts with an empty household and zero example items or circles', () => {
    const state = buildInitialLocalState();
    expect(state.household.ownerUid).toBe(LOCAL_UID_OWNER);
    expect(state.circles).toHaveLength(0);
    expect(state.wishlists).toHaveLength(1);
    expect(state.itemsByWishlist[state.wishlists[0].id]).toHaveLength(0);
    expect(state.purchases).toHaveLength(0);
  });
});

describe('christmasHtmlThemes', () => {
  it('exposes exactly 20 distinct themes with valid 3-color swatches', () => {
    expect(CHRISTMAS_HTML_THEMES).toHaveLength(20);
    const ids = new Set(CHRISTMAS_HTML_THEMES.map((t) => t.id));
    expect(ids.size).toBe(20);
    for (const theme of CHRISTMAS_HTML_THEMES) {
      expect(theme.name.trim().length).toBeGreaterThan(0);
      expect(theme.swatch).toHaveLength(3);
      expect(theme.headerOrnamentSvg).toContain('<svg');
      expect(theme.css.length).toBeGreaterThan(100);
    }
  });

  it('escapes HTML/XSS, blocks non-http URLs, and excludes received items', () => {
    const wl = makeWishlist({ id: 'wl-sec', recipientName: 'Alice <script>alert(1)</script>' });
    const html = buildThemedWishlistHtml({
      wishlists: [wl],
      itemsByWishlist: {
        'wl-sec': [
          {
            id: 'i1',
            year: 2026,
            title: 'Livre <b>Test</b>',
            category: 'Lecture',
            note: 'Note "safe"',
            links: [
              { label: 'Evil', url: 'javascript:alert(1)' },
              { label: 'Good', url: 'https://example.com/book' },
            ],
            received: false,
            createdAt: '2026-12-01T00:00:00.000Z',
            updatedAt: '2026-12-01T00:00:00.000Z',
          },
          {
            id: 'i2',
            year: 2026,
            title: 'Cadeau déjà reçu',
            category: 'Autre',
            links: [],
            received: true,
            createdAt: '2026-12-01T00:00:00.000Z',
            updatedAt: '2026-12-01T00:00:00.000Z',
          },
        ],
      },
      activeYear: 2026,
      themeId: 'nuit-etoilee',
      householdName: 'Test & Co',
    });

    expect(escapeHtml('<img src=x>')).toBe('&lt;img src=x&gt;');
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeHttpUrl('https://example.com/book')).toBe('https://example.com/book');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).not.toContain('javascript:alert(1)');
    expect(html).not.toContain('Cadeau déjà reçu');
    expect(html).toContain('https://example.com/book');
    expect(html).toContain('Livre &lt;b&gt;Test&lt;/b&gt;');
    expect(html).toContain('Nuit Étoilée');
  });
});

describe('publicShareUtils', () => {
  it('generates URL-safe tokens of at least 32 characters', () => {
    const t1 = generatePublicShareToken();
    const t2 = generatePublicShareToken();
    expect(t1.length).toBeGreaterThanOrEqual(32);
    expect(t1).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(t1).not.toBe(t2);
  });

  it('hashes PINs deterministically per token and checks expiration', async () => {
    const h1 = await hashSharePin('tok-A', '2512');
    const h2 = await hashSharePin('tok-A', '2512');
    const h3 = await hashSharePin('tok-B', '2512');
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(isPublicShareExpired('2020-01-01', new Date('2026-12-20T12:00:00Z'))).toBe(true);
    expect(isPublicShareExpired('2026-12-25', new Date('2026-12-20T12:00:00Z'))).toBe(false);
    expect(isPublicShareExpired(null)).toBe(false);
    expect(buildPublicShareItemId('wl1', 'it1')).toBe('wl1__it1');
    expect(buildPublicShareUrl('abc', true)).toContain('share=abc');
    expect(buildPublicShareUrl('abc', true)).toContain('preview=1');
  });

  it('merges external guest claims without overwriting circle reservations', () => {
    const merged = mergeGuestClaimsIntoReservations(
      {
        it1: {
          itemId: 'it1',
          reservedByUid: 'u-claire',
          reservedByName: 'Claire',
          reservedByHouseholdId: 'h-claire',
          reservedByHouseholdName: 'Claire & Co',
          status: 'bought',
          updatedAt: '2026-12-02T00:00:00.000Z',
        },
      },
      {
        'wl1__it1': {
          id: 'wl1__it1',
          wishlistId: 'wl1',
          itemId: 'it1',
          claimerUid: 'anon-1',
          claimerName: 'Sophie',
          source: 'guest',
          status: 'reserved',
          createdAt: '2026-12-03T00:00:00.000Z',
          updatedAt: '2026-12-03T00:00:00.000Z',
        },
        'wl1__it2': {
          id: 'wl1__it2',
          wishlistId: 'wl1',
          itemId: 'it2',
          claimerUid: 'anon-2',
          claimerName: 'Tonton Luc',
          source: 'guest',
          status: 'reserved',
          createdAt: '2026-12-03T00:00:00.000Z',
          updatedAt: '2026-12-03T00:00:00.000Z',
        },
      },
      'wl1',
    );

    expect(merged.it1.reservedByName).toBe('Claire');
    expect(merged.it2.reservedByName).toBe('Invité externe');
    expect(merged.it2.reservedByHouseholdName).toBe('un invité externe');
  });
});
