import { buildInitialLocalState } from '../data/initialState';
import type { LocalNoelState, LocalPublicShareBundle } from '../types';

export const LOCAL_STORAGE_KEY = 'liste_noel_pwa_state_v1';
export const LOCAL_PUBLIC_SHARES_KEY = 'liste_noel_public_shares_v1';
export const GUEST_PROFILE_KEY = 'liste_noel_guest_profile_v1';

export interface GuestProfile {
  guestUid: string;
  guestName: string;
}

export function loadLocalState(): LocalNoelState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const initial = buildInitialLocalState();
      saveLocalState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<LocalNoelState>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.household ||
      !Array.isArray(parsed.wishlists) ||
      !Array.isArray(parsed.circles)
    ) {
      const initial = buildInitialLocalState();
      saveLocalState(initial);
      return initial;
    }
    return {
      version: parsed.version || 1,
      activeYear: typeof parsed.activeYear === 'number' ? parsed.activeYear : 2026,
      years: Array.isArray(parsed.years) && parsed.years.length > 0 ? parsed.years : [2026, 2027],
      household: parsed.household,
      circles: parsed.circles,
      wishlists: parsed.wishlists,
      itemsByWishlist: parsed.itemsByWishlist || {},
      reservationsByWishlist: parsed.reservationsByWishlist || {},
      purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
    };
  } catch {
    return buildInitialLocalState();
  }
}

export function saveLocalState(state: LocalNoelState): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function validateImportedBackup(rawText: string): LocalNoelState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Fichier JSON invalide.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Structure de sauvegarde invalide.');
  }
  const obj = parsed as Partial<LocalNoelState>;
  if (!obj.household || !Array.isArray(obj.wishlists) || !Array.isArray(obj.circles)) {
    throw new Error('Champs requis manquants (household, wishlists, circles).');
  }
  return {
    version: obj.version || 1,
    activeYear: typeof obj.activeYear === 'number' ? obj.activeYear : 2026,
    years: Array.isArray(obj.years) && obj.years.length > 0 ? obj.years : [2026, 2027],
    household: obj.household,
    circles: obj.circles,
    wishlists: obj.wishlists,
    itemsByWishlist: obj.itemsByWishlist || {},
    reservationsByWishlist: obj.reservationsByWishlist || {},
    purchases: Array.isArray(obj.purchases) ? obj.purchases : [],
  };
}

export function loadLocalPublicShares(): Record<string, LocalPublicShareBundle> {
  try {
    const raw = localStorage.getItem(LOCAL_PUBLIC_SHARES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, LocalPublicShareBundle>;
  } catch {
    return {};
  }
}

export function saveLocalPublicShares(map: Record<string, LocalPublicShareBundle>): void {
  try {
    localStorage.setItem(LOCAL_PUBLIC_SHARES_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function getLocalPublicShare(token: string): LocalPublicShareBundle | null {
  if (!token) return null;
  const all = loadLocalPublicShares();
  return all[token] || null;
}

export function upsertLocalPublicShare(bundle: LocalPublicShareBundle): void {
  const all = loadLocalPublicShares();
  all[bundle.config.token] = bundle;
  saveLocalPublicShares(all);
}

export function deleteLocalPublicShare(token: string): void {
  const all = loadLocalPublicShares();
  if (token in all) {
    delete all[token];
    saveLocalPublicShares(all);
  }
}

export function loadGuestProfile(): GuestProfile {
  try {
    const raw = localStorage.getItem(GUEST_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GuestProfile>;
      if (parsed && typeof parsed.guestUid === 'string' && parsed.guestUid.trim()) {
        return {
          guestUid: parsed.guestUid,
          guestName: typeof parsed.guestName === 'string' ? parsed.guestName : '',
        };
      }
    }
  } catch {
    // Fallback to generating a fresh guest profile
  }
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const profile: GuestProfile = { guestUid: `guest-local-${hex}`, guestName: '' };
  saveGuestProfile(profile);
  return profile;
}

export function saveGuestProfile(profile: GuestProfile): void {
  try {
    localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}
