import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { cleanForFirestore } from '../firebase';
import type {
  Circle,
  CircleSharedListRef,
  Household,
  ItemReservation,
  LocalNoelState,
  PublicShareClaim,
  PublicShareConfig,
  PublicShareItem,
  PurchaseEntry,
  RealMember,
  VirtualMember,
  VirtualMemberKind,
  Wishlist,
  WishlistItem,
} from '../types';
import { slugify } from '../utils/parseTextList';
import { isSpoilerProtected } from '../utils/permissions';
import { buildPublicShareItemId, toPublicShareItem } from '../utils/publicShareUtils';

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function generateInviteCode(prefix = 'NOEL'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${code}`;
}

function getUserDisplayName(user: User): string {
  if (user.displayName && user.displayName.trim()) {
    return user.displayName.trim().slice(0, 80);
  }
  const email = user.email || '';
  if (email.includes('@')) {
    const local = email.split('@')[0];
    return local.charAt(0).toUpperCase() + local.slice(1, 40);
  }
  return 'Membre';
}

export async function ensureNoelUserProfile(
  db: Firestore,
  user: User,
  householdId?: string | null,
): Promise<void> {
  const now = new Date().toISOString();
  const ref = doc(db, 'noel_users', user.uid);
  const existing = await getDoc(ref);
  const payload: Record<string, unknown> = {
    uid: user.uid,
    email: (user.email || '').trim().toLowerCase(),
    displayName: getUserDisplayName(user),
    updatedAt: now,
  };
  if (householdId !== undefined) {
    payload.householdId = householdId;
  } else if (existing.exists() && typeof existing.data()?.householdId === 'string') {
    payload.householdId = existing.data().householdId;
  } else {
    payload.householdId = null;
  }
  if (!existing.exists()) {
    payload.createdAt = now;
  }
  await setDoc(ref, cleanForFirestore(payload), { merge: true });
}

export function subscribeUserHousehold(
  db: Firestore,
  uid: string,
  onChange: (household: Household | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const q = query(collection(db, 'noel_households'), where('memberUids', 'array-contains', uid));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onChange(null);
        return;
      }
      const d = snap.docs[0];
      const data = d.data() as Household;
      onChange({
        ...data,
        id: d.id,
        virtualMembers: Array.isArray(data.virtualMembers) ? data.virtualMembers : [],
        circleIds: Array.isArray(data.circleIds) ? data.circleIds : [],
        budgetsByYear: data.budgetsByYear || {},
      });
    },
    onError,
  );
}

export async function createHousehold(
  db: Firestore,
  user: User,
  name: string,
): Promise<Household> {
  const now = new Date().toISOString();
  const hid = generateId('foyer');
  const displayName = getUserDisplayName(user);
  const ownerMember: RealMember = {
    uid: user.uid,
    email: (user.email || '').trim().toLowerCase(),
    displayName,
    role: 'owner',
    joinedAt: now,
  };

  const communWlId = generateId('wl');
  const personalWlId = generateId('wl');

  const communVm: VirtualMember = {
    id: 'vm-commun',
    name: 'Commun',
    kind: 'shared',
    note: 'Liste commune du foyer',
    wishlistId: communWlId,
    createdAt: now,
  };

  const household: Household = {
    id: hid,
    name: name.trim().slice(0, 120) || `Foyer de ${displayName}`,
    ownerUid: user.uid,
    memberUids: [user.uid],
    members: { [user.uid]: ownerMember },
    virtualMembers: [communVm],
    circleIds: [],
    budgetsByYear: { [String(new Date().getFullYear())]: 500 },
    importedInitialData: false,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, 'noel_households', hid), cleanForFirestore(household));
  await ensureNoelUserProfile(db, user, hid);

  const personalWl: Wishlist = {
    id: personalWlId,
    ownerHouseholdId: hid,
    ownerHouseholdName: household.name,
    editorUids: [user.uid],
    recipientName: displayName,
    memberKind: 'real',
    recipientUid: user.uid,
    subfamilyLabel: household.name,
    sharedCircleIds: [],
    createdAt: now,
    updatedAt: now,
  };

  const communWl: Wishlist = {
    id: communWlId,
    ownerHouseholdId: hid,
    ownerHouseholdName: household.name,
    editorUids: [user.uid],
    recipientName: 'Commun',
    memberKind: 'shared',
    recipientUid: null,
    subfamilyLabel: household.name,
    sharedCircleIds: [],
    createdAt: now,
    updatedAt: now,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'noel_wishlists', personalWlId), cleanForFirestore(personalWl));
  batch.set(doc(db, 'noel_wishlists', communWlId), cleanForFirestore(communWl));
  await batch.commit();

  return household;
}

export async function createHouseholdInvite(
  db: Firestore,
  household: Household,
  user: User,
): Promise<string> {
  const code = generateInviteCode('FOYER');
  const now = new Date().toISOString();
  const expiresAt = Timestamp.fromDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));
  await setDoc(
    doc(db, 'noel_household_invites', code),
    cleanForFirestore({
      householdId: household.id,
      householdName: household.name,
      createdBy: user.uid,
      revoked: false,
      maxUses: 10,
      usedCount: 0,
      usedBy: [],
      createdAt: now,
      expiresAt,
    }),
  );
  return code;
}

export async function joinHouseholdByCode(
  db: Firestore,
  rawCode: string,
  user: User,
): Promise<Household> {
  const code = rawCode.trim().toUpperCase();
  if (!code) throw new Error("Code d'invitation invalide.");

  const inviteRef = doc(db, 'noel_household_invites', code);
  const inviteSnap = await getDoc(inviteRef);
  if (!inviteSnap.exists()) {
    throw new Error("Ce code d'invitation foyer est introuvable.");
  }
  const inviteData = inviteSnap.data() as {
    householdId: string;
    revoked: boolean;
    usedCount: number;
    maxUses: number;
    usedBy: string[];
    expiresAt: Timestamp;
  };
  if (inviteData.revoked) {
    throw new Error("Cette invitation a été révoquée.");
  }
  if (inviteData.expiresAt && inviteData.expiresAt.toDate() < new Date()) {
    throw new Error("Cette invitation a expiré.");
  }
  if (inviteData.usedCount >= inviteData.maxUses) {
    throw new Error("Cette invitation a atteint son nombre maximal d'utilisations.");
  }

  const householdRef = doc(db, 'noel_households', inviteData.householdId);
  const householdSnap = await getDoc(householdRef);
  if (!householdSnap.exists()) {
    throw new Error('Foyer introuvable.');
  }
  const household = { ...(householdSnap.data() as Household), id: householdSnap.id };

  await ensureNoelUserProfile(db, user, household.id);

  const now = new Date().toISOString();
  const displayName = getUserDisplayName(user);

  if (!household.memberUids.includes(user.uid)) {
    const newMember: RealMember = {
      uid: user.uid,
      email: (user.email || '').trim().toLowerCase(),
      displayName,
      role: 'member',
      joinedAt: now,
    };

    const nextMemberUids = [...household.memberUids, user.uid];
    const nextMembers = { ...household.members, [user.uid]: newMember };

    const batch = writeBatch(db);
    batch.update(inviteRef, {
      usedCount: inviteData.usedCount + 1,
      usedBy: [...(inviteData.usedBy || []), user.uid],
    });
    batch.update(
      householdRef,
      cleanForFirestore({
        memberUids: nextMemberUids,
        members: nextMembers,
        lastInviteCode: code,
        updatedAt: now,
      }),
    );
    await batch.commit();

    household.memberUids = nextMemberUids;
    household.members = nextMembers;
  }

  // Sync existing wishlists editorUids & claim or create personal wishlist if missing
  const wlSnap = await getDocs(
    query(collection(db, 'noel_wishlists'), where('ownerHouseholdId', '==', household.id)),
  );
  const emailNorm = (user.email || '').trim().toLowerCase();
  const nameLower = displayName.trim().toLowerCase();
  let hasPersonal = false;
  let claimedDocId: string | null = null;
  const existingDocs = wlSnap.docs.map((d) => ({ ref: d.ref, data: { ...(d.data() as Wishlist), id: d.id } }));

  for (const entry of existingDocs) {
    if (entry.data.memberKind === 'real' && entry.data.recipientUid === user.uid) {
      hasPersonal = true;
      break;
    }
  }
  if (!hasPersonal) {
    const match = existingDocs.find((entry) => {
      if (entry.data.memberKind !== 'real' || entry.data.recipientUid) return false;
      const rName = entry.data.recipientName.trim().toLowerCase();
      return (
        (nameLower && (rName.includes(nameLower) || nameLower.includes(rName))) ||
        (emailNorm && emailNorm.includes(rName))
      );
    });
    if (match) {
      claimedDocId = match.data.id;
      hasPersonal = true;
    }
  }

  const wlBatch = writeBatch(db);
  for (const entry of existingDocs) {
    const w = entry.data;
    const patch: Record<string, unknown> = {};
    if (!w.editorUids.includes(user.uid)) {
      patch.editorUids = Array.from(new Set([...w.editorUids, ...household.memberUids]));
    }
    if (claimedDocId === w.id) {
      patch.recipientUid = user.uid;
    }
    if (Object.keys(patch).length > 0) {
      patch.updatedAt = now;
      wlBatch.update(entry.ref, patch);
    }
  }
  if (!hasPersonal) {
    const wlId = generateId('wl');
    const newWl: Wishlist = {
      id: wlId,
      ownerHouseholdId: household.id,
      ownerHouseholdName: household.name,
      editorUids: household.memberUids,
      recipientName: displayName,
      memberKind: 'real',
      recipientUid: user.uid,
      subfamilyLabel: household.name,
      sharedCircleIds: household.circleIds || [],
      createdAt: now,
      updatedAt: now,
    };
    wlBatch.set(doc(db, 'noel_wishlists', wlId), cleanForFirestore(newWl));
    for (const cid of household.circleIds || []) {
      const refDoc: CircleSharedListRef = {
        wishlistId: wlId,
        ownerHouseholdId: household.id,
        ownerHouseholdName: household.name,
        recipientName: newWl.recipientName,
        memberKind: newWl.memberKind,
        subfamilyLabel: newWl.subfamilyLabel,
        updatedAt: now,
      };
      wlBatch.set(doc(db, 'noel_circles', cid, 'shared_lists', wlId), cleanForFirestore(refDoc));
    }
  }
  await wlBatch.commit();

  // Sync circles memberUids so the joining member sees all household circles
  for (const cid of household.circleIds || []) {
    try {
      const cRef = doc(db, 'noel_circles', cid);
      const cSnap = await getDoc(cRef);
      if (cSnap.exists()) {
        const c = cSnap.data() as Circle;
        if (!c.memberUids.includes(user.uid)) {
          await updateDoc(cRef, {
            memberUids: Array.from(new Set([...c.memberUids, ...household.memberUids])),
            updatedAt: now,
          });
        }
      }
    } catch {
      // Non-blocking
    }
  }

  return household;
}

export async function renameHousehold(
  db: Firestore,
  household: Household,
  newName: string,
): Promise<void> {
  const cleanName = newName.trim().slice(0, 120);
  if (!cleanName) return;
  const now = new Date().toISOString();
  await updateDoc(doc(db, 'noel_households', household.id), {
    name: cleanName,
    updatedAt: now,
  });
}

export async function updateHouseholdBudget(
  db: Firestore,
  householdId: string,
  budgetsByYear: Record<string, number>,
  year: number,
  amount: number,
): Promise<void> {
  const nextBudgets = {
    ...budgetsByYear,
    [String(year)]: Math.max(0, Number(amount) || 0),
  };
  await updateDoc(doc(db, 'noel_households', householdId), {
    budgetsByYear: nextBudgets,
    updatedAt: new Date().toISOString(),
  });
}

export async function addVirtualMemberToCloud(
  db: Firestore,
  household: Household,
  input: { name: string; kind: VirtualMemberKind; note?: string; sharedCircleIds?: string[] },
): Promise<VirtualMember> {
  const now = new Date().toISOString();
  const vmId = generateId('vm');
  const wlId = generateId('wl');
  const cleanName = input.name.trim().slice(0, 120);
  if (!cleanName) throw new Error('Nom requis.');

  const vm: VirtualMember = {
    id: vmId,
    name: cleanName,
    kind: input.kind,
    note: (input.note || '').trim().slice(0, 240),
    wishlistId: wlId,
    createdAt: now,
  };

  const sharedCircles = input.sharedCircleIds ?? household.circleIds ?? [];
  const wl: Wishlist = {
    id: wlId,
    ownerHouseholdId: household.id,
    ownerHouseholdName: household.name,
    editorUids: household.memberUids,
    recipientName: cleanName,
    memberKind: input.kind,
    recipientUid: null,
    subfamilyLabel: household.name,
    sharedCircleIds: sharedCircles,
    createdAt: now,
    updatedAt: now,
  };

  const batch = writeBatch(db);
  batch.update(
    doc(db, 'noel_households', household.id),
    cleanForFirestore({
      virtualMembers: [...household.virtualMembers, vm],
      updatedAt: now,
    }),
  );
  batch.set(doc(db, 'noel_wishlists', wlId), cleanForFirestore(wl));
  for (const cid of sharedCircles) {
    const refDoc: CircleSharedListRef = {
      wishlistId: wlId,
      ownerHouseholdId: household.id,
      ownerHouseholdName: household.name,
      recipientName: cleanName,
      memberKind: input.kind,
      subfamilyLabel: household.name,
      updatedAt: now,
    };
    batch.set(doc(db, 'noel_circles', cid, 'shared_lists', wlId), cleanForFirestore(refDoc));
  }
  await batch.commit();
  return vm;
}

export async function removeVirtualMemberFromCloud(
  db: Firestore,
  household: Household,
  vmId: string,
  wishlist?: Wishlist,
): Promise<void> {
  const now = new Date().toISOString();
  const nextVms = household.virtualMembers.filter((v) => v.id !== vmId);
  await updateDoc(
    doc(db, 'noel_households', household.id),
    cleanForFirestore({
      virtualMembers: nextVms,
      updatedAt: now,
    }),
  );

  if (wishlist) {
    for (const cid of wishlist.sharedCircleIds || []) {
      await deleteDoc(doc(db, 'noel_circles', cid, 'shared_lists', wishlist.id)).catch(() => {});
    }
    await deleteDoc(doc(db, 'noel_wishlists', wishlist.id)).catch(() => {});
  }
}

export function subscribeUserCircles(
  db: Firestore,
  uid: string,
  onChange: (circles: Circle[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const q = query(collection(db, 'noel_circles'), where('memberUids', 'array-contains', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list: Circle[] = snap.docs.map((d) => ({
        ...(d.data() as Circle),
        id: d.id,
      }));
      list.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
      onChange(list);
    },
    onError,
  );
}

export function subscribeCircleSharedLists(
  db: Firestore,
  circleId: string,
  onChange: (refs: CircleSharedListRef[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'noel_circles', circleId, 'shared_lists'),
    (snap) => {
      const refs = snap.docs.map((d) => d.data() as CircleSharedListRef);
      onChange(refs);
    },
    onError,
  );
}

export async function createCircle(
  db: Firestore,
  household: Household,
  user: User,
  name: string,
  description = '',
): Promise<Circle> {
  const now = new Date().toISOString();
  const cid = generateId('cercle');
  const circle: Circle = {
    id: cid,
    name: name.trim().slice(0, 120),
    description: description.trim().slice(0, 1000),
    ownerUid: user.uid,
    householdIds: [household.id],
    memberUids: Array.from(new Set([...household.memberUids, user.uid])),
    createdAt: now,
    updatedAt: now,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'noel_circles', cid), cleanForFirestore(circle));
  batch.update(doc(db, 'noel_households', household.id), {
    circleIds: Array.from(new Set([...(household.circleIds || []), cid])),
    updatedAt: now,
  });
  await batch.commit();
  return circle;
}

export async function createCircleInvite(
  db: Firestore,
  circle: Circle,
  user: User,
): Promise<string> {
  const code = generateInviteCode('CERCLE');
  const now = new Date().toISOString();
  const expiresAt = Timestamp.fromDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));
  await setDoc(
    doc(db, 'noel_circle_invites', code),
    cleanForFirestore({
      circleId: circle.id,
      circleName: circle.name,
      createdBy: user.uid,
      revoked: false,
      maxUses: 20,
      usedCount: 0,
      usedBy: [],
      createdAt: now,
      expiresAt,
    }),
  );
  return code;
}

export async function joinCircleByCode(
  db: Firestore,
  rawCode: string,
  household: Household,
  user: User,
): Promise<Circle> {
  const code = rawCode.trim().toUpperCase();
  if (!code) throw new Error('Code cercle invalide.');

  const invRef = doc(db, 'noel_circle_invites', code);
  const invSnap = await getDoc(invRef);
  if (!invSnap.exists()) {
    throw new Error("Ce code d'invitation cercle est introuvable.");
  }
  const inv = invSnap.data() as {
    circleId: string;
    revoked: boolean;
    usedCount: number;
    maxUses: number;
    usedBy: string[];
    expiresAt: Timestamp;
  };
  if (inv.revoked) throw new Error('Cette invitation cercle a été révoquée.');
  if (inv.expiresAt && inv.expiresAt.toDate() < new Date()) {
    throw new Error('Cette invitation cercle a expiré.');
  }
  if (inv.usedCount >= inv.maxUses) {
    throw new Error("Ce code d'invitation cercle a atteint sa limite.");
  }

  const circleRef = doc(db, 'noel_circles', inv.circleId);
  const circleSnap = await getDoc(circleRef);
  if (!circleSnap.exists()) throw new Error('Cercle introuvable.');
  const circle = { ...(circleSnap.data() as Circle), id: circleSnap.id };
  const now = new Date().toISOString();

  if (!circle.memberUids.includes(user.uid) || !circle.householdIds.includes(household.id)) {
    const nextMembers = circle.memberUids.includes(user.uid)
      ? circle.memberUids
      : [...circle.memberUids, user.uid];
    const nextHouseholds = circle.householdIds.includes(household.id)
      ? circle.householdIds
      : [...circle.householdIds, household.id];

    const batch = writeBatch(db);
    batch.update(invRef, {
      usedCount: inv.usedCount + 1,
      usedBy: [...(inv.usedBy || []), user.uid],
    });
    batch.update(
      circleRef,
      cleanForFirestore({
        memberUids: nextMembers,
        householdIds: nextHouseholds,
        lastInviteCode: code,
        updatedAt: now,
      }),
    );
    await batch.commit();
    circle.memberUids = nextMembers;
    circle.householdIds = nextHouseholds;
  }

  // Also ensure spouse UIDs in household are in circle.memberUids
  const fullMembers = Array.from(new Set([...circle.memberUids, ...household.memberUids]));
  if (fullMembers.length > circle.memberUids.length) {
    await updateDoc(circleRef, { memberUids: fullMembers, updatedAt: now });
    circle.memberUids = fullMembers;
  }

  if (!household.circleIds.includes(circle.id)) {
    await updateDoc(doc(db, 'noel_households', household.id), {
      circleIds: [...household.circleIds, circle.id],
      updatedAt: now,
    });
  }

  return circle;
}

export async function setWishlistCircleSharing(
  db: Firestore,
  wishlist: Wishlist,
  nextCircleIds: string[],
): Promise<void> {
  const now = new Date().toISOString();
  const prevSet = new Set(wishlist.sharedCircleIds || []);
  const nextSet = new Set(nextCircleIds);

  await updateDoc(
    doc(db, 'noel_wishlists', wishlist.id),
    cleanForFirestore({
      sharedCircleIds: nextCircleIds,
      updatedAt: now,
    }),
  );

  for (const cid of nextCircleIds) {
    const refDoc: CircleSharedListRef = {
      wishlistId: wishlist.id,
      ownerHouseholdId: wishlist.ownerHouseholdId,
      ownerHouseholdName: wishlist.ownerHouseholdName,
      recipientName: wishlist.recipientName,
      memberKind: wishlist.memberKind,
      subfamilyLabel: wishlist.subfamilyLabel,
      isExternalRelative: Boolean(wishlist.isExternalRelative),
      updatedAt: now,
    };
    await setDoc(doc(db, 'noel_circles', cid, 'shared_lists', wishlist.id), cleanForFirestore(refDoc));
  }

  for (const oldCid of prevSet) {
    if (!nextSet.has(oldCid)) {
      await deleteDoc(doc(db, 'noel_circles', oldCid, 'shared_lists', wishlist.id)).catch(() => {});
    }
  }
}

export async function createExternalRelativeWishlist(
  db: Firestore,
  household: Household,
  circleId: string,
  input: {
    recipientName: string;
    subfamilyLabel: string;
    items: Array<{ title: string; price: number | null; url: string; note: string }>;
  },
  user: User,
): Promise<Wishlist> {
  const now = new Date().toISOString();
  const wlId = generateId(`wl-rel-${slugify(input.recipientName)}`);
  const wl: Wishlist = {
    id: wlId,
    ownerHouseholdId: household.id,
    ownerHouseholdName: household.name,
    editorUids: household.memberUids,
    recipientName: input.recipientName.trim().slice(0, 120),
    memberKind: 'relative',
    recipientUid: null,
    subfamilyLabel: input.subfamilyLabel.trim().slice(0, 120) || input.recipientName.trim().slice(0, 120),
    sharedCircleIds: [circleId],
    isExternalRelative: true,
    createdAt: now,
    updatedAt: now,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'noel_wishlists', wlId), cleanForFirestore(wl));
  const refDoc: CircleSharedListRef = {
    wishlistId: wlId,
    ownerHouseholdId: household.id,
    ownerHouseholdName: household.name,
    recipientName: wl.recipientName,
    memberKind: 'relative',
    subfamilyLabel: wl.subfamilyLabel,
    isExternalRelative: true,
    updatedAt: now,
  };
  batch.set(doc(db, 'noel_circles', circleId, 'shared_lists', wlId), cleanForFirestore(refDoc));

  for (const item of input.items) {
    const itemId = generateId('gift');
    const gift: WishlistItem = {
      id: itemId,
      year: new Date().getFullYear() >= 2026 ? new Date().getFullYear() : 2026,
      title: item.title.slice(0, 240),
      brand: '',
      category: 'Idée',
      priceText: item.price !== null ? `~${item.price} €` : '',
      priceEstimate: item.price,
      note: item.note.slice(0, 2000),
      links: item.url ? [{ label: 'Voir le lien', url: item.url }] : [],
      received: false,
      createdByUid: user.uid,
      createdAt: now,
      updatedAt: now,
    };
    batch.set(doc(db, 'noel_wishlists', wlId, 'items', itemId), cleanForFirestore(gift));
  }

  await batch.commit();
  return wl;
}

export function subscribeHouseholdWishlists(
  db: Firestore,
  householdId: string,
  onChange: (wishlists: Wishlist[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'noel_wishlists'),
    where('ownerHouseholdId', '==', householdId),
  );
  return onSnapshot(
    q,
    (snap) => {
      const lists = snap.docs.map((d) => ({ ...(d.data() as Wishlist), id: d.id }));
      onChange(lists);
    },
    onError,
  );
}

export function subscribeWishlistDoc(
  db: Firestore,
  wishlistId: string,
  onChange: (wishlist: Wishlist | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'noel_wishlists', wishlistId),
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      onChange({ ...(snap.data() as Wishlist), id: snap.id });
    },
    onError,
  );
}

export function subscribeWishlistItems(
  db: Firestore,
  wishlistId: string,
  onChange: (items: WishlistItem[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'noel_wishlists', wishlistId, 'items'),
    (snap) => {
      const items = snap.docs.map((d) => ({ ...(d.data() as WishlistItem), id: d.id }));
      items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      onChange(items);
    },
    onError,
  );
}

export function subscribeWishlistReservations(
  db: Firestore,
  wishlist: Wishlist,
  currentUid: string,
  onChange: (reservations: Record<string, ItemReservation>) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  // Never subscribe to reservations when spoiler-protected (also enforced server-side)
  if (isSpoilerProtected(wishlist, currentUid)) {
    onChange({});
    return () => {};
  }
  return onSnapshot(
    collection(db, 'noel_wishlists', wishlist.id, 'reservations'),
    (snap) => {
      const map: Record<string, ItemReservation> = {};
      snap.forEach((d) => {
        map[d.id] = d.data() as ItemReservation;
      });
      onChange(map);
    },
    onError,
  );
}

export async function upsertWishlistItemInCloud(
  db: Firestore,
  wishlistId: string,
  item: WishlistItem,
): Promise<void> {
  const now = new Date().toISOString();
  const payload = {
    id: item.id,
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
    receivedAt: item.receivedAt || null,
    receivedFrom: item.receivedFrom || null,
    createdByUid: item.createdByUid || null,
    createdAt: item.createdAt || now,
    updatedAt: now,
  };
  await setDoc(doc(db, 'noel_wishlists', wishlistId, 'items', item.id), cleanForFirestore(payload));
}

export async function deleteWishlistItemInCloud(
  db: Firestore,
  wishlistId: string,
  itemId: string,
): Promise<void> {
  await deleteDoc(doc(db, 'noel_wishlists', wishlistId, 'items', itemId));
}

export async function reserveWishlistItemInCloud(
  db: Firestore,
  wishlistId: string,
  reservation: ItemReservation,
): Promise<void> {
  await setDoc(
    doc(db, 'noel_wishlists', wishlistId, 'reservations', reservation.itemId),
    cleanForFirestore(reservation),
  );
}

export async function unreserveWishlistItemInCloud(
  db: Firestore,
  wishlistId: string,
  itemId: string,
): Promise<void> {
  await deleteDoc(doc(db, 'noel_wishlists', wishlistId, 'reservations', itemId));
}

export function subscribeHouseholdPurchases(
  db: Firestore,
  householdId: string,
  currentUid: string,
  onChange: (purchases: PurchaseEntry[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  let sharedList: PurchaseEntry[] = [];
  let secretList: PurchaseEntry[] = [];

  const emit = () => {
    const combined = [...sharedList, ...secretList].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
    onChange(combined);
  };

  const unsubShared = onSnapshot(
    collection(db, 'noel_households', householdId, 'purchases'),
    (snap) => {
      sharedList = snap.docs.map((d) => ({
        ...(d.data() as PurchaseEntry),
        id: d.id,
        isSecret: false,
      }));
      emit();
    },
    onError,
  );

  const secretQuery = query(
    collection(db, 'noel_households', householdId, 'secret_purchases'),
    where('buyerUid', '==', currentUid),
  );
  const unsubSecret = onSnapshot(
    secretQuery,
    (snap) => {
      secretList = snap.docs.map((d) => ({
        ...(d.data() as PurchaseEntry),
        id: d.id,
        isSecret: true,
      }));
      emit();
    },
    onError,
  );

  return () => {
    unsubShared();
    unsubSecret();
  };
}

function buildPurchasePayload(entry: PurchaseEntry) {
  const now = new Date().toISOString();
  return cleanForFirestore({
    id: entry.id,
    year: entry.year,
    recipientName: entry.recipientName.trim().slice(0, 120),
    familyLabel: (entry.familyLabel || '').trim().slice(0, 100),
    subfamilyLabel: (entry.subfamilyLabel || '').trim().slice(0, 120),
    title: entry.title.trim().slice(0, 200),
    status: entry.status,
    price: entry.price ?? null,
    url: (entry.url || '').trim().slice(0, 1500),
    notes: (entry.notes || '').trim().slice(0, 2000),
    buyerUid: entry.buyerUid,
    buyerName: (entry.buyerName || '').trim().slice(0, 120),
    isSecret: Boolean(entry.isSecret),
    wishlistId: entry.wishlistId || null,
    wishlistItemId: entry.wishlistItemId || null,
    circleId: entry.circleId || null,
    createdAt: entry.createdAt || now,
    updatedAt: now,
  });
}

export async function upsertPurchaseInCloud(
  db: Firestore,
  householdId: string,
  entry: PurchaseEntry,
  previousWasSecret?: boolean,
): Promise<void> {
  const targetCol = entry.isSecret ? 'secret_purchases' : 'purchases';
  const payload = buildPurchasePayload(entry);

  if (previousWasSecret !== undefined && previousWasSecret !== entry.isSecret) {
    const oldCol = previousWasSecret ? 'secret_purchases' : 'purchases';
    const batch = writeBatch(db);
    batch.set(doc(db, 'noel_households', householdId, targetCol, entry.id), payload);
    batch.delete(doc(db, 'noel_households', householdId, oldCol, entry.id));
    await batch.commit();
    return;
  }

  await setDoc(doc(db, 'noel_households', householdId, targetCol, entry.id), payload);
}

export async function deletePurchaseInCloud(
  db: Firestore,
  householdId: string,
  purchaseId: string,
  isSecret: boolean,
): Promise<void> {
  const col = isSecret ? 'secret_purchases' : 'purchases';
  await deleteDoc(doc(db, 'noel_households', householdId, col, purchaseId));
}

export async function importBackupToCloud(
  db: Firestore,
  household: Household,
  existingWishlists: Wishlist[],
  existingCircles: Circle[],
  user: User,
  backup: LocalNoelState,
): Promise<{ circlesCreated: number; wishlistsCreated: number; itemsImported: number }> {
  const now = new Date().toISOString();
  const circleIdMap = new Map<string, string>();
  let circlesCreated = 0;

  // 1. Reuse existing circles by name (case-insensitive) or create new ones
  const existingByName = new Map<string, Circle>();
  for (const c of existingCircles) {
    existingByName.set(c.name.trim().toLowerCase(), c);
  }
  const nextHouseholdCircleIds = new Set<string>(household.circleIds || []);

  const circleBatch = writeBatch(db);
  let hasCircleOps = false;
  for (const srcCircle of backup.circles || []) {
    const key = srcCircle.name.trim().toLowerCase();
    const match = existingByName.get(key);
    if (match) {
      circleIdMap.set(srcCircle.id, match.id);
      nextHouseholdCircleIds.add(match.id);
    } else {
      const cid = generateId(`cercle-${slugify(srcCircle.name)}`);
      circleIdMap.set(srcCircle.id, cid);
      nextHouseholdCircleIds.add(cid);
      const newCircle: Circle = {
        id: cid,
        name: srcCircle.name.trim().slice(0, 120),
        description: (srcCircle.description || '').trim().slice(0, 1000),
        ownerUid: user.uid,
        householdIds: [household.id],
        memberUids: Array.from(new Set([...household.memberUids, user.uid])),
        createdAt: now,
        updatedAt: now,
      };
      circleBatch.set(doc(db, 'noel_circles', cid), cleanForFirestore(newCircle));
      hasCircleOps = true;
      circlesCreated++;
    }
  }
  if (hasCircleOps || nextHouseholdCircleIds.size !== (household.circleIds || []).length) {
    circleBatch.update(doc(db, 'noel_households', household.id), {
      circleIds: Array.from(nextHouseholdCircleIds),
      importedInitialData: true,
      updatedAt: now,
    });
    await circleBatch.commit();
  }

  // 2. Reuse matching own wishlists or create new ones, then import items in chunks
  const ownByKey = new Map<string, Wishlist>();
  for (const wl of existingWishlists) {
    ownByKey.set(`${wl.recipientName.trim().toLowerCase()}|${wl.memberKind}`, wl);
  }

  let batch = writeBatch(db);
  let opCount = 0;
  let wishlistsCreated = 0;
  let itemsImported = 0;

  for (const srcWl of backup.wishlists || []) {
    const mappedCircles = Array.from(
      new Set(
        (srcWl.sharedCircleIds || [])
          .map((oldId) => circleIdMap.get(oldId))
          .filter((id): id is string => Boolean(id)),
      ),
    );
    const matchKey = `${srcWl.recipientName.trim().toLowerCase()}|${srcWl.memberKind}`;
    let targetWl = ownByKey.get(matchKey);

    if (!targetWl) {
      const wlId = generateId(`wl-${slugify(srcWl.recipientName)}`);
      targetWl = {
        id: wlId,
        ownerHouseholdId: household.id,
        ownerHouseholdName: household.name,
        editorUids: household.memberUids,
        recipientName: srcWl.recipientName.trim().slice(0, 120),
        memberKind: srcWl.memberKind,
        recipientUid:
          srcWl.memberKind === 'real' &&
          user.displayName &&
          srcWl.recipientName.trim().toLowerCase() === user.displayName.trim().toLowerCase()
            ? user.uid
            : null,
        subfamilyLabel: (srcWl.subfamilyLabel || household.name).trim().slice(0, 120),
        sharedCircleIds: mappedCircles,
        isExternalRelative: Boolean(srcWl.isExternalRelative),
        createdAt: srcWl.createdAt || now,
        updatedAt: now,
      };
      batch.set(doc(db, 'noel_wishlists', wlId), cleanForFirestore(targetWl));
      opCount++;
      wishlistsCreated++;
      ownByKey.set(matchKey, targetWl);
    } else if (mappedCircles.length > 0) {
      const mergedCircles = Array.from(new Set([...targetWl.sharedCircleIds, ...mappedCircles]));
      if (mergedCircles.length !== targetWl.sharedCircleIds.length) {
        targetWl = { ...targetWl, sharedCircleIds: mergedCircles };
        batch.update(doc(db, 'noel_wishlists', targetWl.id), {
          sharedCircleIds: mergedCircles,
          updatedAt: now,
        });
        opCount++;
      }
    }

    for (const cid of targetWl.sharedCircleIds) {
      const refDoc: CircleSharedListRef = {
        wishlistId: targetWl.id,
        ownerHouseholdId: household.id,
        ownerHouseholdName: household.name,
        recipientName: targetWl.recipientName,
        memberKind: targetWl.memberKind,
        subfamilyLabel: targetWl.subfamilyLabel,
        isExternalRelative: Boolean(targetWl.isExternalRelative),
        updatedAt: now,
      };
      batch.set(doc(db, 'noel_circles', cid, 'shared_lists', targetWl.id), cleanForFirestore(refDoc));
      opCount++;
    }

    const srcItems = backup.itemsByWishlist?.[srcWl.id] || [];
    for (const item of srcItems) {
      const itemId = item.id || generateId('gift');
      const gift: WishlistItem = {
        ...item,
        id: itemId,
        createdByUid: user.uid,
        createdAt: item.createdAt || now,
        updatedAt: now,
      };
      batch.set(doc(db, 'noel_wishlists', targetWl.id, 'items', itemId), cleanForFirestore(gift));
      opCount++;
      itemsImported++;
      if (opCount >= 350) {
        await batch.commit();
        batch = writeBatch(db);
        opCount = 0;
      }
    }

    if (opCount >= 350) {
      await batch.commit();
      batch = writeBatch(db);
      opCount = 0;
    }
  }

  for (const p of backup.purchases || []) {
    const colName = p.isSecret ? 'secret_purchases' : 'purchases';
    const purchaseId = p.id || generateId('buy');
    batch.set(
      doc(db, 'noel_households', household.id, colName, purchaseId),
      buildPurchasePayload({ ...p, id: purchaseId, buyerUid: user.uid }),
    );
    opCount++;
    if (opCount >= 350) {
      await batch.commit();
      batch = writeBatch(db);
      opCount = 0;
    }
  }

  if (opCount > 0) {
    await batch.commit();
  }

  return { circlesCreated, wishlistsCreated, itemsImported };
}

/* ================================================================
 * Public Guest Share ("Mode Liste de naissance")
 * ================================================================ */

function buildExpiresAtTimestamp(expiresAt?: string | null): Timestamp | null {
  if (!expiresAt) return null;
  const trimmed = expiresAt.trim();
  if (!trimmed) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T23:59:59.999`)
    : new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  return Timestamp.fromDate(date);
}

function buildPublicSharePayload(config: PublicShareConfig): Record<string, unknown> {
  const base = cleanForFirestore({
    token: config.token,
    householdId: config.householdId,
    householdName: config.householdName.trim().slice(0, 120),
    ownerUids: config.ownerUids,
    sharedCircleIds: config.sharedCircleIds || [],
    year: config.year,
    wishlistIds: config.wishlistIds || [],
    lists: config.lists || [],
    active: Boolean(config.active),
    showClaimerNameToGuests: Boolean(config.showClaimerNameToGuests),
    pinHash: config.pinHash || null,
    hasPin: Boolean(config.hasPin && config.pinHash),
    expiresAt: config.expiresAt || null,
    introMessage: (config.introMessage || '').trim().slice(0, 500),
    createdAt: config.createdAt,
    updatedAt: config.updatedAt,
  }) as Record<string, unknown>;
  // Attach Firestore Timestamp AFTER JSON-based cleanForFirestore so Timestamp isn't serialized
  base.expiresAtTs = buildExpiresAtTimestamp(config.expiresAt);
  return base;
}

export async function getPublicShareConfig(
  db: Firestore,
  token: string,
): Promise<PublicShareConfig | null> {
  const snap = await getDoc(doc(db, 'noel_public_shares', token));
  if (!snap.exists()) return null;
  return snap.data() as PublicShareConfig;
}

export function subscribePublicShareConfig(
  db: Firestore,
  token: string,
  onChange: (config: PublicShareConfig | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'noel_public_shares', token),
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      onChange(snap.data() as PublicShareConfig);
    },
    onError,
  );
}

export function subscribePublicShareItems(
  db: Firestore,
  token: string,
  onChange: (items: PublicShareItem[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'noel_public_shares', token, 'items'),
    (snap) => {
      const list = snap.docs.map((d) => ({ ...(d.data() as PublicShareItem), id: d.id }));
      onChange(list);
    },
    onError,
  );
}

export function subscribePublicShareClaims(
  db: Firestore,
  token: string,
  onChange: (claims: Record<string, PublicShareClaim>) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'noel_public_shares', token, 'claims'),
    (snap) => {
      const map: Record<string, PublicShareClaim> = {};
      snap.forEach((d) => {
        map[d.id] = d.data() as PublicShareClaim;
      });
      onChange(map);
    },
    onError,
  );
}

export async function createOrUpdatePublicShareInCloud(
  db: Firestore,
  household: Household,
  allOwnWishlists: Wishlist[],
  itemsByWishlist: Record<string, WishlistItem[]>,
  config: PublicShareConfig,
  previousToken?: string | null,
): Promise<void> {
  const now = new Date().toISOString();
  const payload = buildPublicSharePayload({ ...config, updatedAt: now });
  await setDoc(doc(db, 'noel_public_shares', config.token), payload);

  // Build desired mirrored items for selected wishlists & year
  const desiredItems = new Map<string, PublicShareItem>();
  for (const wl of allOwnWishlists) {
    if (!config.wishlistIds.includes(wl.id)) continue;
    const wlItems = (itemsByWishlist[wl.id] || []).filter(
      (i) => i.year === config.year && !i.received,
    );
    for (const item of wlItems) {
      const mirrored = toPublicShareItem(wl, item);
      desiredItems.set(mirrored.id, mirrored);
    }
  }

  // Diff against existing mirrored items
  const existingSnap = await getDocs(collection(db, 'noel_public_shares', config.token, 'items'));
  let batch = writeBatch(db);
  let ops = 0;

  for (const d of existingSnap.docs) {
    if (!desiredItems.has(d.id)) {
      batch.delete(d.ref);
      ops++;
      if (ops >= 350) {
        await batch.commit();
        batch = writeBatch(db);
        ops = 0;
      }
    }
  }

  for (const [id, mirrored] of desiredItems.entries()) {
    batch.set(
      doc(db, 'noel_public_shares', config.token, 'items', id),
      cleanForFirestore(mirrored),
    );
    ops++;
    if (ops >= 350) {
      await batch.commit();
      batch = writeBatch(db);
      ops = 0;
    }
  }

  if (ops > 0) {
    await batch.commit();
  }

  // Update household and wishlists publicShareToken pointers
  const metaBatch = writeBatch(db);
  metaBatch.update(doc(db, 'noel_households', household.id), {
    publicShareToken: config.token,
    updatedAt: now,
  });
  for (const wl of allOwnWishlists) {
    const nextToken = config.wishlistIds.includes(wl.id) ? config.token : null;
    if ((wl.publicShareToken || null) !== nextToken) {
      metaBatch.update(doc(db, 'noel_wishlists', wl.id), {
        publicShareToken: nextToken,
        updatedAt: now,
      });
    }
  }
  await metaBatch.commit();

  // If rotated from an old token, deactivate and delete the old share doc + items
  if (previousToken && previousToken !== config.token) {
    try {
      const oldItems = await getDocs(collection(db, 'noel_public_shares', previousToken, 'items'));
      let oldBatch = writeBatch(db);
      let oldOps = 0;
      for (const d of oldItems.docs) {
        oldBatch.delete(d.ref);
        oldOps++;
        if (oldOps >= 350) {
          await oldBatch.commit();
          oldBatch = writeBatch(db);
          oldOps = 0;
        }
      }
      oldBatch.delete(doc(db, 'noel_public_shares', previousToken));
      await oldBatch.commit();
    } catch {
      // Non-blocking cleanup
    }
  }
}

export async function togglePublicShareActiveInCloud(
  db: Firestore,
  token: string,
  active: boolean,
): Promise<void> {
  await updateDoc(doc(db, 'noel_public_shares', token), {
    active,
    updatedAt: new Date().toISOString(),
  });
}

export async function revokeAndDeletePublicShareInCloud(
  db: Firestore,
  household: Household,
  allOwnWishlists: Wishlist[],
  token: string,
): Promise<void> {
  const now = new Date().toISOString();
  // Deactivate first so guests are immediately blocked
  await updateDoc(doc(db, 'noel_public_shares', token), {
    active: false,
    updatedAt: now,
  }).catch(() => {});

  const itemsSnap = await getDocs(collection(db, 'noel_public_shares', token, 'items'));
  let batch = writeBatch(db);
  let ops = 0;
  for (const d of itemsSnap.docs) {
    batch.delete(d.ref);
    ops++;
    if (ops >= 350) {
      await batch.commit();
      batch = writeBatch(db);
      ops = 0;
    }
  }
  batch.delete(doc(db, 'noel_public_shares', token));
  await batch.commit();

  const metaBatch = writeBatch(db);
  metaBatch.update(doc(db, 'noel_households', household.id), {
    publicShareToken: null,
    updatedAt: now,
  });
  for (const wl of allOwnWishlists) {
    if (wl.publicShareToken) {
      metaBatch.update(doc(db, 'noel_wishlists', wl.id), {
        publicShareToken: null,
        updatedAt: now,
      });
    }
  }
  await metaBatch.commit();
}

export async function syncSingleWishlistItemToPublicShareInCloud(
  db: Firestore,
  config: PublicShareConfig | null,
  wishlist: Wishlist,
  item: WishlistItem,
  action: 'upsert' | 'delete',
): Promise<void> {
  if (!config || !config.token) return;
  if (!config.wishlistIds.includes(wishlist.id)) return;
  const publicItemId = buildPublicShareItemId(wishlist.id, item.id);
  const itemRef = doc(db, 'noel_public_shares', config.token, 'items', publicItemId);
  if (action === 'delete' || item.received || item.year !== config.year) {
    await deleteDoc(itemRef).catch(() => {});
    return;
  }
  const mirrored = toPublicShareItem(wishlist, item);
  await setDoc(itemRef, cleanForFirestore(mirrored));
}

export async function claimPublicShareItemInCloud(
  db: Firestore,
  token: string,
  claim: PublicShareClaim,
): Promise<void> {
  await setDoc(
    doc(db, 'noel_public_shares', token, 'claims', claim.id),
    cleanForFirestore(claim),
  );
}

export async function unclaimPublicShareItemInCloud(
  db: Firestore,
  token: string,
  claimId: string,
): Promise<void> {
  await deleteDoc(doc(db, 'noel_public_shares', token, 'claims', claimId));
}

export async function syncCircleReservationToPublicShareInCloud(
  db: Firestore,
  wishlist: Wishlist,
  itemId: string,
  action: 'claim' | 'unclaim',
  uid: string,
): Promise<void> {
  const token = wishlist.publicShareToken;
  if (!token) return;
  const claimId = buildPublicShareItemId(wishlist.id, itemId);
  try {
    if (action === 'unclaim') {
      await deleteDoc(doc(db, 'noel_public_shares', token, 'claims', claimId));
      return;
    }
    const now = new Date().toISOString();
    const claim: PublicShareClaim = {
      id: claimId,
      wishlistId: wishlist.id,
      itemId,
      claimerUid: uid,
      claimerName: 'Un proche',
      source: 'circle',
      status: 'reserved',
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(
      doc(db, 'noel_public_shares', token, 'claims', claimId),
      cleanForFirestore(claim),
    );
  } catch {
    // Best-effort sync (e.g., if share is paused/expired or already claimed by a guest)
  }
}
