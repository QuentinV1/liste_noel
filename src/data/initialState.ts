import type { Household, LocalNoelState, Wishlist } from '../types';

export const LOCAL_UID_OWNER = 'local-owner';
export const LOCAL_HOUSEHOLD_ID = 'local-household';

export function buildInitialLocalState(): LocalNoelState {
  const now = new Date().toISOString();
  const currentYear = Math.max(2026, new Date().getFullYear());

  const household: Household = {
    id: LOCAL_HOUSEHOLD_ID,
    name: 'Mon Foyer',
    ownerUid: LOCAL_UID_OWNER,
    memberUids: [LOCAL_UID_OWNER],
    members: {
      [LOCAL_UID_OWNER]: {
        uid: LOCAL_UID_OWNER,
        email: '',
        displayName: 'Moi',
        role: 'owner',
        joinedAt: now,
      },
    },
    virtualMembers: [],
    circleIds: [],
    budgetsByYear: {
      [String(currentYear)]: 0,
    },
    importedInitialData: false,
    createdAt: now,
    updatedAt: now,
  };

  const mainWishlist: Wishlist = {
    id: 'wl-local-main',
    ownerHouseholdId: LOCAL_HOUSEHOLD_ID,
    ownerHouseholdName: household.name,
    editorUids: [LOCAL_UID_OWNER],
    recipientName: 'Ma liste',
    memberKind: 'real',
    recipientUid: LOCAL_UID_OWNER,
    subfamilyLabel: household.name,
    sharedCircleIds: [],
    createdAt: now,
    updatedAt: now,
  };

  return {
    version: 1,
    activeYear: currentYear,
    years: [currentYear, currentYear + 1],
    household,
    circles: [],
    wishlists: [mainWishlist],
    itemsByWishlist: {
      [mainWishlist.id]: [],
    },
    reservationsByWishlist: {},
    purchases: [],
  };
}
