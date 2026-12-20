import type {
  ItemReservation,
  PublicShareClaim,
  PublicShareItem,
  Wishlist,
  WishlistItem,
} from '../types';

const TOKEN_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function generatePublicShareToken(length = 40): string {
  const safeLen = Math.max(32, Math.min(96, length));
  const bytes = new Uint8Array(safeLen);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < safeLen; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let token = '';
  for (let i = 0; i < safeLen; i++) {
    token += TOKEN_ALPHABET[bytes[i] % TOKEN_ALPHABET.length];
  }
  return token;
}

function fallbackHashHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + ((h1 << 5) >>> 0);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return (
    h1.toString(16).padStart(8, '0') +
    h2.toString(16).padStart(8, '0') +
    (h1 ^ h2 >>> 0).toString(16).padStart(8, '0')
  );
}

export async function hashSharePin(token: string, pin: string): Promise<string> {
  const normalized = `${token}:${pin.trim()}`;
  if (
    typeof crypto !== 'undefined' &&
    crypto.subtle &&
    typeof crypto.subtle.digest === 'function' &&
    typeof TextEncoder !== 'undefined'
  ) {
    const data = new TextEncoder().encode(normalized);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const bytes = new Uint8Array(digest);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return fallbackHashHex(normalized);
}

export function isPublicShareExpired(
  expiresAt?: string | null,
  now: Date = new Date(),
): boolean {
  if (!expiresAt) return false;
  const trimmed = expiresAt.trim();
  if (!trimmed) return false;
  // Support date-only YYYY-MM-DD (valid through end of that local day)
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T23:59:59.999`)
    : new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() < now.getTime();
}

export function buildPublicShareItemId(wishlistId: string, itemId: string): string {
  return `${wishlistId}__${itemId}`;
}

export function buildPublicShareUrl(token: string, preview = false): string {
  if (typeof window === 'undefined') {
    return `?share=${encodeURIComponent(token)}${preview ? '&preview=1' : ''}`;
  }
  const base = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams();
  params.set('share', token);
  if (preview) params.set('preview', '1');
  return `${base}?${params.toString()}`;
}

export function toPublicShareItem(wishlist: Wishlist, item: WishlistItem): PublicShareItem {
  return {
    id: buildPublicShareItemId(wishlist.id, item.id),
    wishlistId: wishlist.id,
    itemId: item.id,
    recipientName: wishlist.recipientName,
    memberKind: wishlist.memberKind,
    year: item.year,
    title: item.title.trim().slice(0, 240),
    brand: (item.brand || '').trim().slice(0, 120),
    category: (item.category || 'Idée').trim().slice(0, 80),
    priceText: (item.priceText || '').trim().slice(0, 60),
    priceEstimate: item.priceEstimate ?? null,
    note: (item.note || '').trim().slice(0, 2000),
    priority: item.priority || null,
    image: (item.image || '').trim().slice(0, 1500) || null,
    images: item.images || null,
    links: item.links || [],
    received: Boolean(item.received),
    updatedAt: item.updatedAt || new Date().toISOString(),
  };
}

export function mergeGuestClaimsIntoReservations(
  circleReservations: Record<string, ItemReservation>,
  guestClaims: Record<string, PublicShareClaim>,
  wishlistId: string,
): Record<string, ItemReservation> {
  const merged: Record<string, ItemReservation> = { ...circleReservations };
  for (const claim of Object.values(guestClaims)) {
    if (claim.wishlistId !== wishlistId) continue;
    if (claim.source !== 'guest') continue;
    if (merged[claim.itemId]) continue;
    merged[claim.itemId] = {
      itemId: claim.itemId,
      reservedByUid: 'external-guest',
      reservedByName: 'Invité externe',
      reservedByHouseholdId: 'external-guest',
      reservedByHouseholdName: 'un invité externe',
      status: claim.status,
      updatedAt: claim.updatedAt,
    };
  }
  return merged;
}
