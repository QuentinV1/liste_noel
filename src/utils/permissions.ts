import type { Wishlist } from '../types';

/**
 * Returns true if the reservation state of a wishlist MUST be hidden from currentUid
 * to prevent spoiling surprises (the user's own real wishlist or a shared couple/household list).
 */
export function isSpoilerProtected(wishlist: Wishlist, currentUid: string): boolean {
  if (!currentUid) return true;
  if (wishlist.memberKind === 'real' && wishlist.recipientUid === currentUid) {
    return true;
  }
  if (wishlist.memberKind === 'shared' && wishlist.editorUids.includes(currentUid)) {
    return true;
  }
  return false;
}

/**
 * Returns true if currentUid belongs to the household owning the wishlist
 * and can add/edit/delete wishes or mark items as received.
 */
export function canEditWishlist(wishlist: Wishlist, currentUid: string): boolean {
  if (!currentUid) return false;
  return wishlist.editorUids.includes(currentUid);
}

/**
 * Returns true if currentUid is allowed to view the wishlist (either editor in household
 * or belongs to a household sharing at least one circle with the wishlist).
 */
export function canViewWishlist(
  wishlist: Wishlist,
  currentUid: string,
  userCircleIds: string[],
): boolean {
  if (canEditWishlist(wishlist, currentUid)) return true;
  if (!wishlist.sharedCircleIds || wishlist.sharedCircleIds.length === 0) return false;
  const circleSet = new Set(userCircleIds);
  return wishlist.sharedCircleIds.some((cid) => circleSet.has(cid));
}

/**
 * Returns true if currentUid can reserve / mark bought items on this wishlist
 * (must be able to view it AND must not be spoiler-protected).
 */
export function canReserveWishlist(
  wishlist: Wishlist,
  currentUid: string,
  userCircleIds: string[],
): boolean {
  return canViewWishlist(wishlist, currentUid, userCircleIds) && !isSpoilerProtected(wishlist, currentUid);
}

/**
 * Returns true if currentUid can toggle the "received" status on wishlist items.
 */
export function canMarkReceived(wishlist: Wishlist, currentUid: string): boolean {
  return canEditWishlist(wishlist, currentUid);
}
