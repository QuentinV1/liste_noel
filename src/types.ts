export type MemberKind = 'real' | 'child' | 'pet' | 'relative' | 'shared';
export type VirtualMemberKind = 'child' | 'pet' | 'relative' | 'shared';

export interface RealMember {
  uid: string;
  email: string;
  displayName: string;
  role: 'owner' | 'member';
  joinedAt: string;
}

export interface VirtualMember {
  id: string;
  name: string;
  kind: VirtualMemberKind;
  note?: string;
  wishlistId: string;
  createdAt: string;
}

export interface Household {
  id: string;
  name: string;
  ownerUid: string;
  memberUids: string[];
  members: Record<string, RealMember>;
  virtualMembers: VirtualMember[];
  circleIds: string[];
  budgetsByYear: Record<string, number>;
  importedInitialData?: boolean;
  lastInviteCode?: string;
  publicShareToken?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Circle {
  id: string;
  name: string;
  description?: string;
  ownerUid: string;
  householdIds: string[];
  memberUids: string[];
  lastInviteCode?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CircleSharedListRef {
  wishlistId: string;
  ownerHouseholdId: string;
  ownerHouseholdName: string;
  recipientName: string;
  memberKind: MemberKind;
  subfamilyLabel: string;
  isExternalRelative?: boolean;
  updatedAt: string;
}

export interface Wishlist {
  id: string;
  ownerHouseholdId: string;
  ownerHouseholdName: string;
  editorUids: string[];
  recipientName: string;
  memberKind: MemberKind;
  recipientUid: string | null;
  subfamilyLabel: string;
  sharedCircleIds: string[];
  isExternalRelative?: boolean;
  publicShareToken?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GiftLink {
  label: string;
  url: string;
  secondary?: boolean;
}

export interface GiftImage {
  label: string;
  url: string;
}

export type GiftPriority = 'low' | 'medium' | 'high';

export interface WishlistItem {
  id: string;
  year: number;
  title: string;
  brand?: string;
  category: string;
  priceText?: string;
  priceEstimate?: number | null;
  note?: string;
  priority?: GiftPriority;
  image?: string;
  images?: GiftImage[];
  links: GiftLink[];
  received: boolean;
  receivedAt?: string | null;
  receivedFrom?: string | null;
  createdByUid?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ReservationStatus = 'reserved' | 'bought';

export interface ItemReservation {
  itemId: string;
  reservedByUid: string;
  reservedByName: string;
  reservedByHouseholdId: string;
  reservedByHouseholdName: string;
  status: ReservationStatus;
  updatedAt: string;
}

export type PurchaseStatus = 'idea' | 'to_buy' | 'ordered' | 'bought' | 'wrapped' | 'given';

export interface PurchaseEntry {
  id: string;
  year: number;
  recipientName: string;
  familyLabel: string;
  subfamilyLabel: string;
  title: string;
  price: number | null;
  status: PurchaseStatus;
  url: string;
  notes: string;
  buyerUid: string;
  buyerName: string;
  isSecret: boolean;
  wishlistId?: string | null;
  wishlistItemId?: string | null;
  circleId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LocalNoelState {
  version: number;
  activeYear: number;
  years: number[];
  household: Household;
  circles: Circle[];
  wishlists: Wishlist[];
  itemsByWishlist: Record<string, WishlistItem[]>;
  reservationsByWishlist: Record<string, Record<string, ItemReservation>>;
  purchases: PurchaseEntry[];
}

export interface PublicShareListSummary {
  wishlistId: string;
  recipientName: string;
  memberKind: MemberKind;
}

export interface PublicShareConfig {
  token: string;
  householdId: string;
  householdName: string;
  ownerUids: string[];
  sharedCircleIds: string[];
  year: number;
  wishlistIds: string[];
  lists: PublicShareListSummary[];
  active: boolean;
  showClaimerNameToGuests: boolean;
  pinHash?: string | null;
  hasPin: boolean;
  expiresAt?: string | null;
  introMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicShareItem {
  id: string;
  wishlistId: string;
  itemId: string;
  recipientName: string;
  memberKind: MemberKind;
  year: number;
  title: string;
  brand?: string;
  category: string;
  priceText?: string;
  priceEstimate?: number | null;
  note?: string;
  priority?: GiftPriority | null;
  image?: string | null;
  images?: GiftImage[] | null;
  links: GiftLink[];
  received: boolean;
  updatedAt: string;
}

export interface PublicShareClaim {
  id: string;
  wishlistId: string;
  itemId: string;
  claimerUid: string;
  claimerName: string;
  source: 'guest' | 'circle';
  status: ReservationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface LocalPublicShareBundle {
  config: PublicShareConfig;
  items: PublicShareItem[];
  claims: Record<string, PublicShareClaim>;
}
