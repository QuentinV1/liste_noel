import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Calendar,
  Cloud,
  CloudOff,
  Gift,
  Home,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { BudgetTrackerView } from './components/BudgetTrackerView';
import { CirclesView } from './components/CirclesView';
import { CloudModal } from './components/CloudModal';
import { FeedbackModal } from './components/FeedbackModal';
import { GuestShareView } from './components/GuestShareView';
import { HouseholdSettingsView } from './components/HouseholdSettingsView';
import { ImportTextListModal } from './components/ImportTextListModal';
import { ItemFormModal } from './components/ItemFormModal';
import { MyHouseholdListsView } from './components/MyHouseholdListsView';
import { PublicShareModal } from './components/PublicShareModal';
import { PurchaseFormModal } from './components/PurchaseFormModal';
import { ShareListModal } from './components/ShareListModal';
import { VirtualMemberModal } from './components/VirtualMemberModal';
import { LOCAL_UID_OWNER } from './data/initialState';
import { auth, db, formatSyncError } from './firebase';
import { resolveUserAccessWithCache } from './services/accessControl';
import {
  addVirtualMemberToCloud,
  createCircle,
  createCircleInvite,
  createExternalRelativeWishlist,
  createHousehold,
  createHouseholdInvite,
  createOrUpdatePublicShareInCloud,
  deletePurchaseInCloud,
  deleteWishlistItemInCloud,
  ensureNoelUserProfile,
  importBackupToCloud,
  joinCircleByCode,
  joinHouseholdByCode,
  removeVirtualMemberFromCloud,
  renameHousehold,
  reserveWishlistItemInCloud,
  revokeAndDeletePublicShareInCloud,
  setWishlistCircleSharing,
  subscribeCircleSharedLists,
  subscribeHouseholdPurchases,
  subscribeHouseholdWishlists,
  subscribePublicShareClaims,
  subscribePublicShareConfig,
  subscribeUserCircles,
  subscribeUserHousehold,
  subscribeWishlistDoc,
  subscribeWishlistItems,
  subscribeWishlistReservations,
  syncCircleReservationToPublicShareInCloud,
  syncSingleWishlistItemToPublicShareInCloud,
  togglePublicShareActiveInCloud,
  unreserveWishlistItemInCloud,
  updateHouseholdBudget,
  upsertPurchaseInCloud,
  upsertWishlistItemInCloud,
} from './services/noelService';
import type {
  Circle,
  CircleSharedListRef,
  Household,
  ItemReservation,
  LocalNoelState,
  PublicShareClaim,
  PublicShareConfig,
  PurchaseEntry,
  VirtualMember,
  VirtualMemberKind,
  Wishlist,
  WishlistItem,
} from './types';
import { slugify } from './utils/parseTextList';
import { isSpoilerProtected } from './utils/permissions';
import {
  buildPublicShareItemId,
  mergeGuestClaimsIntoReservations,
  toPublicShareItem,
} from './utils/publicShareUtils';
import {
  deleteLocalPublicShare,
  getLocalPublicShare,
  loadLocalState,
  saveLocalState,
  upsertLocalPublicShare,
  validateImportedBackup,
} from './utils/storage';

type AppTab = 'household' | 'circles' | 'budget' | 'settings';

const PENDING_HOUSEHOLD_INVITE_KEY = 'liste_noel_pending_household_invite';
const PENDING_CIRCLE_INVITE_KEY = 'liste_noel_pending_circle_invite';

function readShareRoute(): { token: string | null; preview: boolean } {
  if (typeof window === 'undefined') return { token: null, preview: false };
  const params = new URLSearchParams(window.location.search);
  const rawToken = params.get('share');
  const token = rawToken && rawToken.trim().length > 0 ? rawToken.trim() : null;
  const preview = params.get('preview') === '1';
  return { token, preview };
}

export default function App() {
  const [shareRoute, setShareRoute] = useState<{ token: string | null; preview: boolean }>(() =>
    readShareRoute(),
  );
  const [activeTab, setActiveTab] = useState<AppTab>('household');
  const [localState, setLocalState] = useState<LocalNoelState>(() => loadLocalState());

  // Public share state (config only for owning household — NEVER claims!)
  const [cloudPublicShareConfig, setCloudPublicShareConfig] = useState<PublicShareConfig | null>(null);
  const [localPublicShareConfig, setLocalPublicShareConfig] = useState<PublicShareConfig | null>(() => {
    const tok = loadLocalState().household?.publicShareToken;
    return tok ? getLocalPublicShare(tok)?.config || null : null;
  });
  const [externalGuestClaimsByShare, setExternalGuestClaimsByShare] = useState<
    Record<string, Record<string, PublicShareClaim>>
  >({});

  // Firebase Auth & Access state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!auth);
  const [hasAccess, setHasAccess] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);

  // Cloud live state
  const [cloudHousehold, setCloudHousehold] = useState<Household | null>(null);
  const [householdLoaded, setHouseholdLoaded] = useState(false);
  const [cloudCircles, setCloudCircles] = useState<Circle[]>([]);
  const [cloudHouseholdWishlists, setCloudHouseholdWishlists] = useState<Wishlist[]>([]);
  const [circleSharedRefs, setCircleSharedRefs] = useState<Record<string, CircleSharedListRef[]>>({});
  const [externalWishlistsMap, setExternalWishlistsMap] = useState<Record<string, Wishlist>>({});
  const [cloudItemsMap, setCloudItemsMap] = useState<Record<string, WishlistItem[]>>({});
  const [cloudReservationsMap, setCloudReservationsMap] = useState<
    Record<string, Record<string, ItemReservation>>
  >({});
  const [cloudPurchases, setCloudPurchases] = useState<PurchaseEntry[]>([]);

  // Onboarding form state when signed in without household
  const [onboardingName, setOnboardingName] = useState('');
  const [onboardingJoinCode, setOnboardingJoinCode] = useState('');
  const [onboardingBusy, setOnboardingBusy] = useState(false);

  // Active year
  const [activeYear, setActiveYear] = useState<number>(localState.activeYear || 2026);
  const [years, setYears] = useState<number[]>(localState.years || [2026, 2027]);

  // Modals
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [publicShareModalOpen, setPublicShareModalOpen] = useState(false);
  const [vmModalOpen, setVmModalOpen] = useState(false);
  const [itemModalState, setItemModalState] = useState<{
    open: boolean;
    wishlist: Wishlist | null;
    item: WishlistItem | null;
  }>({ open: false, wishlist: null, item: null });
  const [importModalState, setImportModalState] = useState<{
    open: boolean;
    circle: Circle | null;
  }>({ open: false, circle: null });
  const [purchaseModalState, setPurchaseModalState] = useState<{
    open: boolean;
    entry: PurchaseEntry | null;
  }>({ open: false, entry: null });

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Listen to browser navigation for ?share= / ?preview= route
  useEffect(() => {
    const onPop = () => setShareRoute(readShareRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Capture invite params from URL once on startup
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hCode = params.get('joinHousehold');
    const cCode = params.get('joinCircle');
    if (hCode) {
      sessionStorage.setItem(PENDING_HOUSEHOLD_INVITE_KEY, hCode.trim().toUpperCase());
      setOnboardingJoinCode(hCode.trim().toUpperCase());
    }
    if (cCode) {
      sessionStorage.setItem(PENDING_CIRCLE_INVITE_KEY, cCode.trim().toUpperCase());
    }
    if (hCode || cCode) {
      const cleanUrl = `${window.location.pathname}${window.location.hash}`;
      window.history.replaceState({}, '', cleanUrl);
    }
  }, []);

  // Persist localState
  useEffect(() => {
    saveLocalState({ ...localState, activeYear, years });
  }, [localState, activeYear, years]);

  // Firebase Auth subscription
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      // Strictly isolate anonymous guest auth sessions from Hub auth state
      if (nextUser && nextUser.isAnonymous) {
        setUser(null);
        setHasAccess(false);
        setIsAdmin(false);
        setCloudHousehold(null);
        setHouseholdLoaded(false);
        setAuthReady(true);
        return;
      }
      setUser(nextUser);
      setCloudError(null);
      if (!nextUser) {
        setHasAccess(false);
        setIsAdmin(false);
        setCloudHousehold(null);
        setHouseholdLoaded(false);
        setAuthReady(true);
        return;
      }

      if (db) {
        const res = await resolveUserAccessWithCache(db, 'liste-noel', nextUser.uid, nextUser.email);
        setHasAccess(res.access.hasAppAccess);
        setIsAdmin(res.access.isAdmin);
        if (res.access.hasAppAccess) {
          await ensureNoelUserProfile(db, nextUser).catch(() => {});
        }
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const isCloudMode = Boolean(db && user && hasAccess);
  const currentUid = isCloudMode && user ? user.uid : LOCAL_UID_OWNER;
  const currentUserName =
    isCloudMode && user ? user.displayName || user.email?.split('@')[0] || 'Moi' : 'Moi';

  // Cloud subscription: User household
  useEffect(() => {
    const firestore = db;
    if (!isCloudMode || !firestore || !user) return;
    setHouseholdLoaded(false);
    const unsub = subscribeUserHousehold(
      firestore,
      user.uid,
      (h) => {
        setCloudHousehold(h);
        setHouseholdLoaded(true);
        if (h) {
          void ensureNoelUserProfile(firestore, user, h.id).catch(() => {});
        }
      },
      (err) => {
        setCloudError(formatSyncError(err));
        setHouseholdLoaded(true);
      },
    );
    return () => unsub();
  }, [isCloudMode, user]);

  // Auto-process pending household/circle invite once signed in
  useEffect(() => {
    const firestore = db;
    if (!isCloudMode || !firestore || !user || !householdLoaded) return;
    const pendingHousehold = sessionStorage.getItem(PENDING_HOUSEHOLD_INVITE_KEY);
    if (pendingHousehold && !cloudHousehold) {
      sessionStorage.removeItem(PENDING_HOUSEHOLD_INVITE_KEY);
      void joinHouseholdByCode(firestore, pendingHousehold, user)
        .then((h) => showToast(`Foyer "${h.name}" rejoint !`))
        .catch((err) => setCloudError((err as Error).message));
      return;
    }

    const pendingCircle = sessionStorage.getItem(PENDING_CIRCLE_INVITE_KEY);
    if (pendingCircle && cloudHousehold) {
      sessionStorage.removeItem(PENDING_CIRCLE_INVITE_KEY);
      void joinCircleByCode(firestore, pendingCircle, cloudHousehold, user)
        .then((c) => {
          showToast(`Cercle "${c.name}" rejoint !`);
          setActiveTab('circles');
        })
        .catch((err) => setCloudError((err as Error).message));
    }
  }, [isCloudMode, user, householdLoaded, cloudHousehold, showToast]);

  // Cloud subscription: Circles, household wishlists, household purchases
  useEffect(() => {
    if (!isCloudMode || !db || !user || !cloudHousehold) {
      setCloudCircles([]);
      setCloudHouseholdWishlists([]);
      setCloudPurchases([]);
      return;
    }

    const unsubCircles = subscribeUserCircles(db, user.uid, setCloudCircles, (err) =>
      setCloudError(formatSyncError(err)),
    );
    const unsubWishlists = subscribeHouseholdWishlists(
      db,
      cloudHousehold.id,
      setCloudHouseholdWishlists,
      (err) => setCloudError(formatSyncError(err)),
    );
    const unsubPurchases = subscribeHouseholdPurchases(
      db,
      cloudHousehold.id,
      user.uid,
      setCloudPurchases,
      (err) => setCloudError(formatSyncError(err)),
    );

    return () => {
      unsubCircles();
      unsubWishlists();
      unsubPurchases();
    };
  }, [isCloudMode, user, cloudHousehold?.id]);

  // Cloud subscription: shared_lists for each circle
  const circleIdsKey = useMemo(() => cloudCircles.map((c) => c.id).sort().join(','), [cloudCircles]);
  useEffect(() => {
    const firestore = db;
    if (!isCloudMode || !firestore || cloudCircles.length === 0) {
      setCircleSharedRefs({});
      return;
    }
    const unsubs = cloudCircles.map((c) =>
      subscribeCircleSharedLists(
        firestore,
        c.id,
        (refs) => {
          setCircleSharedRefs((prev) => ({ ...prev, [c.id]: refs }));
        },
        (err) => setCloudError(formatSyncError(err)),
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [isCloudMode, circleIdsKey]);

  // Cloud subscription: external wishlists discovered from circles
  const externalWishlistIdsKey = useMemo(() => {
    const ownSet = new Set(cloudHouseholdWishlists.map((w) => w.id));
    const ids = new Set<string>();
    for (const refs of Object.values(circleSharedRefs)) {
      for (const r of refs) {
        if (!ownSet.has(r.wishlistId)) {
          ids.add(r.wishlistId);
        }
      }
    }
    return Array.from(ids).sort().join(',');
  }, [circleSharedRefs, cloudHouseholdWishlists]);

  useEffect(() => {
    const firestore = db;
    if (!isCloudMode || !firestore || !externalWishlistIdsKey) {
      setExternalWishlistsMap({});
      return;
    }
    const ids = externalWishlistIdsKey.split(',').filter(Boolean);
    const unsubs = ids.map((wlId) =>
      subscribeWishlistDoc(
        firestore,
        wlId,
        (wl) => {
          setExternalWishlistsMap((prev) => {
            const next = { ...prev };
            if (wl) next[wlId] = wl;
            else delete next[wlId];
            return next;
          });
        },
        () => {},
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [isCloudMode, externalWishlistIdsKey]);

  // Combined Cloud wishlists
  const allCloudWishlists = useMemo(() => {
    const map = new Map<string, Wishlist>();
    for (const w of cloudHouseholdWishlists) map.set(w.id, w);
    for (const w of Object.values(externalWishlistsMap)) {
      if (!map.has(w.id)) map.set(w.id, w);
    }
    return Array.from(map.values());
  }, [cloudHouseholdWishlists, externalWishlistsMap]);

  // Cloud subscriptions: items + reservations for every visible wishlist
  const wishlistSig = useMemo(
    () =>
      allCloudWishlists
        .map((w) => `${w.id}:${w.memberKind}:${w.recipientUid || ''}`)
        .sort()
        .join('|'),
    [allCloudWishlists],
  );

  useEffect(() => {
    if (!isCloudMode || !db || !user || allCloudWishlists.length === 0) {
      setCloudItemsMap({});
      setCloudReservationsMap({});
      return;
    }
    const unsubs: Array<() => void> = [];
    for (const wl of allCloudWishlists) {
      unsubs.push(
        subscribeWishlistItems(
          db,
          wl.id,
          (items) => {
            setCloudItemsMap((prev) => ({ ...prev, [wl.id]: items }));
          },
          () => {},
        ),
      );
      unsubs.push(
        subscribeWishlistReservations(
          db,
          wl,
          user.uid,
          (resMap) => {
            setCloudReservationsMap((prev) => ({ ...prev, [wl.id]: resMap }));
          },
          () => {},
        ),
      );
    }
    return () => unsubs.forEach((u) => u());
  }, [isCloudMode, user, wishlistSig]);

  // Subscribe to owning household's public share CONFIG ONLY (never claims!)
  const ownShareToken = cloudHousehold?.publicShareToken || null;
  useEffect(() => {
    if (!isCloudMode || !db || !ownShareToken) {
      setCloudPublicShareConfig(null);
      return;
    }
    const unsub = subscribePublicShareConfig(
      db,
      ownShareToken,
      (cfg) => setCloudPublicShareConfig(cfg),
      () => {},
    );
    return () => unsub();
  }, [isCloudMode, ownShareToken]);

  // For non-owner, non-spoiler-protected wishlists with a publicShareToken, subscribe to guest claims to prevent duplicates
  const externalShareTokensKey = useMemo(() => {
    if (!isCloudMode || !cloudHousehold) return '';
    const tokens = new Set<string>();
    for (const wl of allCloudWishlists) {
      if (!wl.publicShareToken) continue;
      if (wl.ownerHouseholdId === cloudHousehold.id) continue;
      if (isSpoilerProtected(wl, currentUid)) continue;
      tokens.add(wl.publicShareToken);
    }
    return Array.from(tokens).sort().join(',');
  }, [isCloudMode, cloudHousehold, allCloudWishlists, currentUid]);

  useEffect(() => {
    const firestore = db;
    if (!isCloudMode || !firestore || !externalShareTokensKey) {
      setExternalGuestClaimsByShare({});
      return;
    }
    const tokens = externalShareTokensKey.split(',').filter(Boolean);
    const unsubs = tokens.map((tok) =>
      subscribePublicShareClaims(
        firestore,
        tok,
        (map) => {
          setExternalGuestClaimsByShare((prev) => ({ ...prev, [tok]: map }));
        },
        () => {},
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [isCloudMode, externalShareTokensKey]);

  // Effective active data (Cloud if signed in with household, else Local-first)
  const activeHousehold = isCloudMode ? cloudHousehold : localState.household;
  const activeCircles = isCloudMode ? cloudCircles : localState.circles;
  const activeWishlists = isCloudMode ? allCloudWishlists : localState.wishlists;
  const activeItemsByWishlist = isCloudMode ? cloudItemsMap : localState.itemsByWishlist;
  const activePublicShareConfig = isCloudMode ? cloudPublicShareConfig : localPublicShareConfig;
  const activeReservationsByWishlist = useMemo(() => {
    const base = isCloudMode ? cloudReservationsMap : localState.reservationsByWishlist;
    if (!isCloudMode || Object.keys(externalGuestClaimsByShare).length === 0) {
      return base;
    }
    const mergedAll: Record<string, Record<string, ItemReservation>> = { ...base };
    for (const wl of allCloudWishlists) {
      if (!wl.publicShareToken) continue;
      if (wl.ownerHouseholdId === cloudHousehold?.id) continue;
      if (isSpoilerProtected(wl, currentUid)) continue;
      const guestClaims = externalGuestClaimsByShare[wl.publicShareToken];
      if (!guestClaims) continue;
      mergedAll[wl.id] = mergeGuestClaimsIntoReservations(
        base[wl.id] || {},
        guestClaims,
        wl.id,
      );
    }
    return mergedAll;
  }, [
    isCloudMode,
    cloudReservationsMap,
    localState.reservationsByWishlist,
    externalGuestClaimsByShare,
    allCloudWishlists,
    cloudHousehold?.id,
    currentUid,
  ]);
  const activePurchases = isCloudMode ? cloudPurchases : localState.purchases;

  // Also ensure any years present in items/purchases appear in year selector
  useEffect(() => {
    const found = new Set<number>(years);
    for (const items of Object.values(activeItemsByWishlist)) {
      for (const it of items) {
        if (it.year >= 2020 && it.year <= 2100) found.add(it.year);
      }
    }
    for (const p of activePurchases) {
      if (p.year >= 2020 && p.year <= 2100) found.add(p.year);
    }
    if (found.size !== years.length) {
      setYears(Array.from(found).sort((a, b) => a - b));
    }
  }, [activeItemsByWishlist, activePurchases, years]);

  /* ---------------- Handlers ---------------- */

  function syncLocalPublicShareItem(
    wishlist: Wishlist,
    item: WishlistItem,
    action: 'upsert' | 'delete',
  ) {
    const tok = localState.household?.publicShareToken;
    if (!tok) return;
    const bundle = getLocalPublicShare(tok);
    if (!bundle || !bundle.config.wishlistIds.includes(wishlist.id)) return;
    const publicId = buildPublicShareItemId(wishlist.id, item.id);
    const filtered = bundle.items.filter((i) => i.id !== publicId);
    const nextItems =
      action === 'delete' || item.received || item.year !== bundle.config.year
        ? filtered
        : [...filtered, toPublicShareItem(wishlist, item)];
    upsertLocalPublicShare({ ...bundle, items: nextItems });
  }

  async function handleSaveItem(wishlist: Wishlist, item: WishlistItem) {
    if (isCloudMode && db && user) {
      const savedItem: WishlistItem = {
        ...item,
        createdByUid: item.createdByUid || user.uid,
      };
      await upsertWishlistItemInCloud(db, wishlist.id, savedItem);
      if (cloudPublicShareConfig) {
        await syncSingleWishlistItemToPublicShareInCloud(
          db,
          cloudPublicShareConfig,
          wishlist,
          savedItem,
          'upsert',
        ).catch(() => {});
      }
      showToast(`"${item.title}" enregistré !`);
      return;
    }

    setLocalState((prev) => {
      const existing = prev.itemsByWishlist[wishlist.id] || [];
      const idx = existing.findIndex((i) => i.id === item.id);
      const nextList = idx >= 0 ? existing.map((i) => (i.id === item.id ? item : i)) : [...existing, item];
      return {
        ...prev,
        itemsByWishlist: {
          ...prev.itemsByWishlist,
          [wishlist.id]: nextList,
        },
      };
    });
    syncLocalPublicShareItem(wishlist, item, 'upsert');
    showToast(`"${item.title}" enregistré localement !`);
  }

  async function handleDeleteItem(wishlist: Wishlist, item: WishlistItem) {
    if (!window.confirm(`Supprimer "${item.title}" de la liste de ${wishlist.recipientName} ?`)) return;
    if (isCloudMode && db) {
      await deleteWishlistItemInCloud(db, wishlist.id, item.id);
      if (cloudPublicShareConfig) {
        await syncSingleWishlistItemToPublicShareInCloud(
          db,
          cloudPublicShareConfig,
          wishlist,
          item,
          'delete',
        ).catch(() => {});
      }
      showToast('Article supprimé.');
      return;
    }
    setLocalState((prev) => ({
      ...prev,
      itemsByWishlist: {
        ...prev.itemsByWishlist,
        [wishlist.id]: (prev.itemsByWishlist[wishlist.id] || []).filter((i) => i.id !== item.id),
      },
    }));
    syncLocalPublicShareItem(wishlist, item, 'delete');
    showToast('Article supprimé.');
  }

  async function handleToggleReceived(wishlist: Wishlist, item: WishlistItem) {
    const nextReceived = !item.received;
    const updated: WishlistItem = {
      ...item,
      received: nextReceived,
      receivedAt: nextReceived ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    };
    if (isCloudMode && db) {
      await upsertWishlistItemInCloud(db, wishlist.id, updated);
      if (cloudPublicShareConfig) {
        await syncSingleWishlistItemToPublicShareInCloud(
          db,
          cloudPublicShareConfig,
          wishlist,
          updated,
          'upsert',
        ).catch(() => {});
      }
    } else {
      setLocalState((prev) => ({
        ...prev,
        itemsByWishlist: {
          ...prev.itemsByWishlist,
          [wishlist.id]: (prev.itemsByWishlist[wishlist.id] || []).map((i) =>
            i.id === item.id ? updated : i,
          ),
        },
      }));
      syncLocalPublicShareItem(wishlist, updated, 'upsert');
    }
    showToast(nextReceived ? `Marqué comme reçu : "${item.title}"` : `Remis dans les envies : "${item.title}"`);
  }

  async function handleReserveAndTrack(
    wishlist: Wishlist,
    item: WishlistItem,
    circle?: Circle,
  ) {
    if (!activeHousehold) return;
    const now = new Date().toISOString();
    const reservation: ItemReservation = {
      itemId: item.id,
      reservedByUid: currentUid,
      reservedByName: currentUserName,
      reservedByHouseholdId: activeHousehold.id,
      reservedByHouseholdName: activeHousehold.name,
      status: 'reserved',
      updatedAt: now,
    };

    const isSpouseGift =
      wishlist.ownerHouseholdId === activeHousehold.id &&
      wishlist.memberKind === 'real' &&
      wishlist.recipientUid !== currentUid;

    const purchase: PurchaseEntry = {
      id: `buy-${wishlist.id}-${item.id}`,
      year: item.year || activeYear,
      recipientName: wishlist.recipientName,
      familyLabel: circle?.name || activeHousehold.name,
      subfamilyLabel: wishlist.subfamilyLabel || wishlist.ownerHouseholdName,
      title: item.title,
      price: item.priceEstimate ?? null,
      status: 'to_buy',
      url: item.links?.[0]?.url || '',
      notes: item.note || '',
      buyerUid: currentUid,
      buyerName: currentUserName,
      isSecret: isSpouseGift,
      wishlistId: wishlist.id,
      wishlistItemId: item.id,
      circleId: circle?.id || null,
      createdAt: now,
      updatedAt: now,
    };

    if (isCloudMode && db) {
      await reserveWishlistItemInCloud(db, wishlist.id, reservation);
      await upsertPurchaseInCloud(db, activeHousehold.id, purchase);
      if (wishlist.ownerHouseholdId !== activeHousehold.id && wishlist.publicShareToken && user) {
        void syncCircleReservationToPublicShareInCloud(db, wishlist, item.id, 'claim', user.uid);
      }
    } else {
      setLocalState((prev) => ({
        ...prev,
        reservationsByWishlist: {
          ...prev.reservationsByWishlist,
          [wishlist.id]: {
            ...(prev.reservationsByWishlist[wishlist.id] || {}),
            [item.id]: reservation,
          },
        },
        purchases: [
          ...prev.purchases.filter((p) => p.id !== purchase.id),
          purchase,
        ],
      }));
    }

    showToast(
      isSpouseGift
        ? `"${item.title}" réservé secrètement et ajouté à votre budget privé !`
        : `"${item.title}" réservé et ajouté au suivi du foyer !`,
    );
  }

  async function handleUnreserve(wishlist: Wishlist, item: WishlistItem) {
    if (!activeHousehold) return;
    const purchaseId = `buy-${wishlist.id}-${item.id}`;
    const linkedPurchase = activePurchases.find((p) => p.id === purchaseId);

    if (isCloudMode && db) {
      await unreserveWishlistItemInCloud(db, wishlist.id, item.id);
      if (linkedPurchase && (linkedPurchase.status === 'idea' || linkedPurchase.status === 'to_buy')) {
        await deletePurchaseInCloud(db, activeHousehold.id, linkedPurchase.id, linkedPurchase.isSecret);
      }
      if (wishlist.ownerHouseholdId !== activeHousehold.id && wishlist.publicShareToken && user) {
        void syncCircleReservationToPublicShareInCloud(db, wishlist, item.id, 'unclaim', user.uid);
      }
    } else {
      setLocalState((prev) => {
        const wlRes = { ...(prev.reservationsByWishlist[wishlist.id] || {}) };
        delete wlRes[item.id];
        return {
          ...prev,
          reservationsByWishlist: {
            ...prev.reservationsByWishlist,
            [wishlist.id]: wlRes,
          },
          purchases: prev.purchases.filter(
            (p) => !(p.id === purchaseId && (p.status === 'idea' || p.status === 'to_buy')),
          ),
        };
      });
    }
    showToast(`Réservation libérée pour "${item.title}".`);
  }

  async function handleAddVirtualMember(payload: {
    name: string;
    kind: VirtualMemberKind;
    note: string;
    sharedCircleIds: string[];
  }) {
    if (!activeHousehold) return;
    if (isCloudMode && db) {
      await addVirtualMemberToCloud(db, activeHousehold, payload);
      showToast(`${payload.name} ajouté au foyer !`);
      return;
    }

    const now = new Date().toISOString();
    const vmId = `vm-${slugify(payload.name)}-${Date.now().toString(36)}`;
    const wlId = `wl-${vmId}`;
    const vm: VirtualMember = {
      id: vmId,
      name: payload.name,
      kind: payload.kind,
      note: payload.note,
      wishlistId: wlId,
      createdAt: now,
    };
    const wl: Wishlist = {
      id: wlId,
      ownerHouseholdId: activeHousehold.id,
      ownerHouseholdName: activeHousehold.name,
      editorUids: activeHousehold.memberUids,
      recipientName: payload.name,
      memberKind: payload.kind,
      recipientUid: null,
      subfamilyLabel: activeHousehold.name,
      sharedCircleIds: payload.sharedCircleIds,
      createdAt: now,
      updatedAt: now,
    };

    setLocalState((prev) => ({
      ...prev,
      household: {
        ...prev.household,
        virtualMembers: [...prev.household.virtualMembers, vm],
        updatedAt: now,
      },
      wishlists: [...prev.wishlists, wl],
    }));
    showToast(`${payload.name} ajouté au foyer !`);
  }

  async function handleRemoveVirtualMember(vm: VirtualMember) {
    if (!activeHousehold) return;
    if (!window.confirm(`Supprimer le profil "${vm.name}" et sa liste ?`)) return;
    const wl = activeWishlists.find((w) => w.id === vm.wishlistId);

    if (isCloudMode && db) {
      await removeVirtualMemberFromCloud(db, activeHousehold, vm.id, wl);
    } else {
      setLocalState((prev) => ({
        ...prev,
        household: {
          ...prev.household,
          virtualMembers: prev.household.virtualMembers.filter((v) => v.id !== vm.id),
        },
        wishlists: prev.wishlists.filter((w) => w.id !== vm.wishlistId),
      }));
    }
    showToast(`Profil "${vm.name}" supprimé.`);
  }

  async function handleSavePurchase(entry: PurchaseEntry, previousWasSecret?: boolean) {
    if (!activeHousehold) return;
    if (isCloudMode && db) {
      await upsertPurchaseInCloud(db, activeHousehold.id, entry, previousWasSecret);
      showToast('Suivi mis à jour.');
      return;
    }
    setLocalState((prev) => {
      const idx = prev.purchases.findIndex((p) => p.id === entry.id);
      const next = idx >= 0 ? prev.purchases.map((p) => (p.id === entry.id ? entry : p)) : [entry, ...prev.purchases];
      return { ...prev, purchases: next };
    });
    showToast('Suivi mis à jour.');
  }

  async function handleDeletePurchase(entry: PurchaseEntry) {
    if (!activeHousehold) return;
    if (!window.confirm(`Supprimer "${entry.title}" du suivi budget ?`)) return;
    if (isCloudMode && db) {
      await deletePurchaseInCloud(db, activeHousehold.id, entry.id, entry.isSecret);
    } else {
      setLocalState((prev) => ({
        ...prev,
        purchases: prev.purchases.filter((p) => p.id !== entry.id),
      }));
    }
    showToast('Entrée supprimée.');
  }

  async function handleCreateCircle(name: string, description: string) {
    if (!activeHousehold) return;
    if (isCloudMode && db && user) {
      await createCircle(db, activeHousehold, user, name, description);
      showToast(`Cercle "${name}" créé !`);
      return;
    }
    const now = new Date().toISOString();
    const cid = `circle-${slugify(name)}-${Date.now().toString(36)}`;
    const circle: Circle = {
      id: cid,
      name,
      description,
      ownerUid: currentUid,
      householdIds: [activeHousehold.id],
      memberUids: activeHousehold.memberUids,
      createdAt: now,
      updatedAt: now,
    };
    setLocalState((prev) => ({
      ...prev,
      circles: [...prev.circles, circle],
      household: {
        ...prev.household,
        circleIds: [...prev.household.circleIds, cid],
      },
    }));
    showToast(`Cercle "${name}" créé !`);
  }

  async function handleImportTextToCircle(
    circle: Circle,
    payload: {
      recipientName: string;
      subfamilyLabel: string;
      items: Array<{ title: string; price: number | null; url: string; note: string }>;
    },
  ) {
    if (!activeHousehold) return;
    if (isCloudMode && db && user) {
      await createExternalRelativeWishlist(db, activeHousehold, circle.id, payload, user);
      showToast(`Liste de ${payload.recipientName} ajoutée dans ${circle.name} !`);
      return;
    }

    const now = new Date().toISOString();
    const wlId = `wl-rel-${slugify(payload.recipientName)}-${Date.now().toString(36)}`;
    const wl: Wishlist = {
      id: wlId,
      ownerHouseholdId: activeHousehold.id,
      ownerHouseholdName: activeHousehold.name,
      editorUids: activeHousehold.memberUids,
      recipientName: payload.recipientName,
      memberKind: 'relative',
      recipientUid: null,
      subfamilyLabel: payload.subfamilyLabel,
      sharedCircleIds: [circle.id],
      isExternalRelative: true,
      createdAt: now,
      updatedAt: now,
    };
    const items: WishlistItem[] = payload.items.map((it, idx) => ({
      id: `gift-${Date.now().toString(36)}-${idx}`,
      year: activeYear,
      title: it.title,
      brand: '',
      category: 'Idée',
      priceText: it.price !== null ? `~${it.price} €` : '',
      priceEstimate: it.price,
      note: it.note,
      links: it.url ? [{ label: 'Voir le lien', url: it.url }] : [],
      received: false,
      createdAt: now,
      updatedAt: now,
    }));
    setLocalState((prev) => ({
      ...prev,
      wishlists: [...prev.wishlists, wl],
      itemsByWishlist: { ...prev.itemsByWishlist, [wlId]: items },
    }));
    showToast(`Liste de ${payload.recipientName} ajoutée dans ${circle.name} !`);
  }

  async function handleToggleWishlistCircle(wishlist: Wishlist, circleId: string) {
    const exists = wishlist.sharedCircleIds.includes(circleId);
    const nextIds = exists
      ? wishlist.sharedCircleIds.filter((c) => c !== circleId)
      : [...wishlist.sharedCircleIds, circleId];

    if (isCloudMode && db) {
      await setWishlistCircleSharing(db, wishlist, nextIds);
    } else {
      setLocalState((prev) => ({
        ...prev,
        wishlists: prev.wishlists.map((w) =>
          w.id === wishlist.id ? { ...w, sharedCircleIds: nextIds } : w,
        ),
      }));
    }
    showToast('Partage mis à jour.');
  }

  async function handleCreateCloudHousehold(e: React.FormEvent) {
    e.preventDefault();
    if (!db || !user || !onboardingName.trim()) return;
    setOnboardingBusy(true);
    setCloudError(null);
    try {
      const created = await createHousehold(db, user, onboardingName.trim());
      showToast(`Foyer "${created.name}" créé !`);
    } catch (err) {
      setCloudError(formatSyncError(err));
    } finally {
      setOnboardingBusy(false);
    }
  }

  async function handleJoinCloudHousehold(e: React.FormEvent) {
    e.preventDefault();
    if (!db || !user || !onboardingJoinCode.trim()) return;
    setOnboardingBusy(true);
    setCloudError(null);
    try {
      const joined = await joinHouseholdByCode(db, onboardingJoinCode.trim(), user);
      setOnboardingJoinCode('');
      showToast(`Foyer "${joined.name}" rejoint !`);
    } catch (err) {
      setCloudError((err as Error).message || 'Code invalide.');
    } finally {
      setOnboardingBusy(false);
    }
  }

  function handleAddYear() {
    const nextYear = Math.max(...years, 2026) + 1;
    setYears((prev) => [...prev, nextYear]);
    setActiveYear(nextYear);
    showToast(`Édition Noël ${nextYear} ajoutée !`);
  }

  async function handleSavePublicShare(
    config: PublicShareConfig,
    previousToken?: string | null,
  ) {
    if (!activeHousehold) return;
    if (isCloudMode && db) {
      await createOrUpdatePublicShareInCloud(
        db,
        activeHousehold,
        householdOwnWishlists,
        activeItemsByWishlist,
        config,
        previousToken,
      );
      setCloudPublicShareConfig(config);
      return;
    }

    // Local mode persistence
    const existingBundle =
      previousToken && previousToken !== config.token
        ? null
        : getLocalPublicShare(config.token);
    const mirroredItems = householdOwnWishlists
      .filter((wl) => config.wishlistIds.includes(wl.id))
      .flatMap((wl) =>
        (activeItemsByWishlist[wl.id] || [])
          .filter((i) => i.year === config.year && !i.received)
          .map((i) => toPublicShareItem(wl, i)),
      );
    upsertLocalPublicShare({
      config,
      items: mirroredItems,
      claims: existingBundle?.claims || {},
    });
    if (previousToken && previousToken !== config.token) {
      deleteLocalPublicShare(previousToken);
    }
    setLocalPublicShareConfig(config);
    setLocalState((prev) => ({
      ...prev,
      household: { ...prev.household, publicShareToken: config.token },
      wishlists: prev.wishlists.map((w) =>
        w.isExternalRelative
          ? w
          : { ...w, publicShareToken: config.wishlistIds.includes(w.id) ? config.token : null },
      ),
    }));
  }

  async function handleTogglePublicShareActive(token: string, active: boolean) {
    if (isCloudMode && db) {
      await togglePublicShareActiveInCloud(db, token, active);
      return;
    }
    const bundle = getLocalPublicShare(token);
    if (!bundle) return;
    const nextCfg = { ...bundle.config, active, updatedAt: new Date().toISOString() };
    upsertLocalPublicShare({ ...bundle, config: nextCfg });
    setLocalPublicShareConfig(nextCfg);
  }

  async function handleRevokePublicShare(token: string) {
    if (!activeHousehold) return;
    if (isCloudMode && db) {
      await revokeAndDeletePublicShareInCloud(db, activeHousehold, householdOwnWishlists, token);
      setCloudPublicShareConfig(null);
      return;
    }
    deleteLocalPublicShare(token);
    setLocalPublicShareConfig(null);
    setLocalState((prev) => ({
      ...prev,
      household: { ...prev.household, publicShareToken: null },
      wishlists: prev.wishlists.map((w) =>
        w.publicShareToken === token ? { ...w, publicShareToken: null } : w,
      ),
    }));
  }

  function navigateToSharePreview(token: string) {
    setPublicShareModalOpen(false);
    const params = new URLSearchParams();
    params.set('share', token);
    params.set('preview', '1');
    const url = `${window.location.pathname}?${params.toString()}`;
    window.history.pushState({}, '', url);
    setShareRoute({ token, preview: true });
  }

  function exitShareRoute() {
    window.history.pushState({}, '', `${window.location.pathname}${window.location.hash}`);
    setShareRoute({ token: null, preview: false });
  }

  function handleExportJson() {
    if (!activeHousehold) return;
    const payload: LocalNoelState = {
      version: 1,
      activeYear,
      years,
      household: activeHousehold,
      circles: activeCircles,
      wishlists: activeWishlists,
      itemsByWishlist: activeItemsByWishlist,
      reservationsByWishlist: activeReservationsByWishlist,
      purchases: activePurchases,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `liste_noel_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Sauvegarde JSON téléchargée !');
  }

  async function handleImportJson(file: File) {
    try {
      const text = await file.text();
      const validated = validateImportedBackup(text);
      if (isCloudMode && db && user && cloudHousehold) {
        const res = await importBackupToCloud(
          db,
          cloudHousehold,
          allCloudWishlists,
          cloudCircles,
          user,
          validated,
        );
        showToast(
          `Import terminé : ${res.circlesCreated} cercle(s), ${res.wishlistsCreated} liste(s), ${res.itemsImported} idée(s).`,
        );
        return;
      }
      setLocalState(validated);
      setActiveYear(validated.activeYear);
      setYears(validated.years);
      showToast('Sauvegarde locale restaurée !');
    } catch (err) {
      showToast((err as Error).message || 'Fichier invalide.');
    }
  }

  const householdOwnWishlists = useMemo(
    () => activeWishlists.filter((w) => !w.isExternalRelative),
    [activeWishlists],
  );

  const familyOptions = useMemo(() => {
    const set = new Set<string>(activeCircles.map((c) => c.name));
    if (activeHousehold) set.add(activeHousehold.name);
    return Array.from(set);
  }, [activeCircles, activeHousehold]);

  const existingSubfamilies = useMemo(() => {
    const set = new Set<string>();
    for (const w of activeWishlists) {
      if (w.subfamilyLabel) set.add(w.subfamilyLabel);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [activeWishlists]);

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Gift }> = [
    { id: 'household', label: 'Nos Listes', icon: Gift },
    { id: 'circles', label: 'Cercles', icon: Users },
    { id: 'budget', label: 'Budget & Suivi', icon: Wallet },
    { id: 'settings', label: 'Foyer', icon: Settings },
  ];

  // Dedicated standalone Guest / Preview view when ?share=<token> is present
  if (shareRoute.token) {
    return (
      <GuestShareView
        token={shareRoute.token}
        isPreview={shareRoute.preview}
        onExitToApp={exitShareRoute}
        onSwitchToPreview={() => navigateToSharePreview(shareRoute.token!)}
      />
    );
  }

  return (
    <div className="bg-festive-radial min-h-screen pb-24 md:pb-12">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b-2 border-[#c69c46] bg-gradient-to-br from-[#153328] to-[#0e241c] text-[#fdfaf5] shadow-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#c69c46]/50 bg-[#20493a] text-[#c69c46]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif-festive text-2xl font-bold leading-none tracking-wide sm:text-3xl">
                Liste de Noël
              </h1>
              <p className="mt-0.5 text-xs text-[#d9e2dc]">
                {activeHousehold ? `Foyer ${activeHousehold.name}` : 'Espace familial temps réel'}
              </p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 rounded-2xl bg-white/10 p-1 md:flex" aria-label="Navigation principale">
            {navItems.map((nav) => {
              const Icon = nav.icon;
              const active = activeTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveTab(nav.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-white text-[#153328] shadow-xs'
                      : 'text-[#d9e2dc] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{nav.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right tools */}
          <div className="flex items-center gap-2">
            {/* Year selector */}
            <div className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-2 py-1 text-xs">
              <Calendar className="h-3.5 w-3.5 text-[#c69c46]" />
              <select
                aria-label="Année de Noël"
                value={activeYear}
                onChange={(e) => setActiveYear(Number(e.target.value))}
                className="bg-transparent font-bold text-white focus:outline-none"
              >
                {years.map((y) => (
                  <option key={y} value={y} className="text-[#153328]">
                    Noël {y}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddYear}
                title="Ajouter l'année suivante"
                aria-label="Ajouter l'année suivante"
                className="rounded-md p-0.5 text-[#c69c46] hover:bg-white/15"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCloudModalOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                isCloudMode
                  ? 'border border-emerald-400/40 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                  : 'border border-[#c69c46]/50 bg-white/10 text-[#fdfaf5] hover:bg-white/20'
              }`}
            >
              {isCloudMode ? <Cloud className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">
                {isCloudMode ? 'Cloud actif' : user ? 'Accès requis' : 'Connexion Cloud'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              aria-label="Feedback"
              title="Envoyer un retour ou signaler un bug"
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 p-2 text-xs font-semibold text-[#fdfaf5] hover:bg-white/20"
            >
              <MessageSquarePlus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {!isCloudMode && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c69c46]/45 bg-[#f6eedb] px-4 py-3 text-xs text-[#6f5016]">
            <div>
              <strong>Mode local hors-ligne :</strong> vos listes sont enregistrées localement sur cet appareil. Connectez votre compte Cloud pour synchroniser en temps réel avec votre foyer et vos cercles familiaux.
            </div>
            <button
              type="button"
              onClick={() => setCloudModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#153328] px-3.5 py-1.5 font-semibold text-white hover:bg-[#20493a]"
            >
              <Cloud className="h-3.5 w-3.5" />
              Se connecter au Cloud
            </button>
          </div>
        )}

        {cloudError && (
          <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {cloudError}
          </div>
        )}

        {/* Cloud Onboarding when user is authenticated & authorized, but has no household yet */}
        {isCloudMode && !householdLoaded ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#626b66]">
            <RefreshCw className="h-4 w-4 animate-spin text-[#153328]" />
            <span>Chargement de votre foyer…</span>
          </div>
        ) : isCloudMode && householdLoaded && !cloudHousehold ? (
          <div className="mx-auto max-w-3xl space-y-6">
            <div className="rounded-2xl border border-[#e5dccf] bg-white p-6 shadow-sm">
              <div className="mb-2 flex items-center gap-2 text-[#153328]">
                <Home className="h-5 w-5 text-[#8c2736]" />
                <h2 className="text-lg font-bold">Configurer votre foyer de Noël</h2>
              </div>
              <p className="text-xs text-[#626b66]">
                Créez votre foyer ou rejoignez celui créé par votre conjoint(e) grâce à son code d&apos;invitation.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
                <form
                  onSubmit={handleCreateCloudHousehold}
                  className="space-y-3 rounded-xl border border-[#e5dccf] bg-[#faf6f0] p-4"
                >
                  <h3 className="text-sm font-bold text-[#153328]">Créer un nouveau foyer</h3>
                  <div>
                    <label htmlFor="onb-name" className="mb-1 block text-xs font-semibold text-[#626b66]">
                      Nom du foyer
                    </label>
                    <input
                      id="onb-name"
                      type="text"
                      required
                      maxLength={120}
                      value={onboardingName}
                      onChange={(e) => setOnboardingName(e.target.value)}
                      placeholder="Ex. Mon Foyer"
                      className="w-full rounded-xl border border-[#e5dccf] bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={onboardingBusy}
                    className="w-full rounded-xl bg-[#153328] px-4 py-2 text-xs font-semibold text-white hover:bg-[#20493a] disabled:opacity-50"
                  >
                    {onboardingBusy ? 'Création...' : 'Créer le foyer'}
                  </button>
                </form>

                <form
                  onSubmit={handleJoinCloudHousehold}
                  className="space-y-3 rounded-xl border border-[#e5dccf] bg-[#faf6f0] p-4"
                >
                  <h3 className="text-sm font-bold text-[#153328]">Rejoindre un foyer existant</h3>
                  <div>
                    <label htmlFor="onb-code" className="mb-1 block text-xs font-semibold text-[#626b66]">
                      Code d&apos;invitation foyer
                    </label>
                    <input
                      id="onb-code"
                      type="text"
                      required
                      maxLength={40}
                      value={onboardingJoinCode}
                      onChange={(e) => setOnboardingJoinCode(e.target.value.toUpperCase())}
                      placeholder="FOYER-XXXXXX"
                      className="w-full rounded-xl border border-[#e5dccf] bg-white px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={onboardingBusy || !onboardingJoinCode.trim()}
                    className="w-full rounded-xl bg-[#8c2736] px-4 py-2 text-xs font-semibold text-white hover:bg-[#741f2c] disabled:opacity-50"
                  >
                    {onboardingBusy ? 'Connexion...' : 'Rejoindre le foyer'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : authReady && activeHousehold ? (
          <>
            {activeTab === 'household' && (
              <MyHouseholdListsView
                household={activeHousehold}
                wishlists={activeWishlists}
                circles={activeCircles}
                itemsByWishlist={activeItemsByWishlist}
                reservationsByWishlist={activeReservationsByWishlist}
                activeYear={activeYear}
                currentUid={currentUid}
                onAddItem={(wl) => setItemModalState({ open: true, wishlist: wl, item: null })}
                onEditItem={(wl, it) => setItemModalState({ open: true, wishlist: wl, item: it })}
                onDeleteItem={(wl, it) => void handleDeleteItem(wl, it)}
                onToggleReceived={(wl, it) => void handleToggleReceived(wl, it)}
                onReserveAndTrack={(wl, it) => void handleReserveAndTrack(wl, it)}
                onUnreserve={(wl, it) => void handleUnreserve(wl, it)}
                onOpenAddVirtualMember={() => setVmModalOpen(true)}
                onOpenShareModal={() => setShareModalOpen(true)}
                onOpenPublicShareModal={() => setPublicShareModalOpen(true)}
              />
            )}

            {activeTab === 'circles' && (
              <CirclesView
                household={activeHousehold}
                circles={activeCircles}
                wishlists={activeWishlists}
                itemsByWishlist={activeItemsByWishlist}
                reservationsByWishlist={activeReservationsByWishlist}
                activeYear={activeYear}
                currentUid={currentUid}
                isCloudMode={isCloudMode}
                onCreateCircle={handleCreateCircle}
                onJoinCircle={async (code) => {
                  if (!db || !user) return;
                  const c = await joinCircleByCode(db, code, activeHousehold, user);
                  showToast(`Cercle "${c.name}" rejoint !`);
                }}
                onCreateCircleInvite={async (circle) => {
                  if (!db || !user) throw new Error('Connexion Cloud requise.');
                  return createCircleInvite(db, circle, user);
                }}
                onOpenImportTextModal={(circle) => setImportModalState({ open: true, circle })}
                onAddItem={(wl) => setItemModalState({ open: true, wishlist: wl, item: null })}
                onEditItem={(wl, it) => setItemModalState({ open: true, wishlist: wl, item: it })}
                onDeleteItem={(wl, it) => void handleDeleteItem(wl, it)}
                onToggleReceived={(wl, it) => void handleToggleReceived(wl, it)}
                onReserveAndTrack={(wl, it, c) => void handleReserveAndTrack(wl, it, c)}
                onUnreserve={(wl, it) => void handleUnreserve(wl, it)}
              />
            )}

            {activeTab === 'budget' && (
              <BudgetTrackerView
                household={activeHousehold}
                circles={activeCircles}
                purchases={activePurchases}
                activeYear={activeYear}
                currentUid={currentUid}
                onUpdateTargetBudget={async (year, amount) => {
                  if (isCloudMode && db) {
                    await updateHouseholdBudget(
                      db,
                      activeHousehold.id,
                      activeHousehold.budgetsByYear,
                      year,
                      amount,
                    );
                  } else {
                    setLocalState((prev) => ({
                      ...prev,
                      household: {
                        ...prev.household,
                        budgetsByYear: {
                          ...prev.household.budgetsByYear,
                          [String(year)]: amount,
                        },
                      },
                    }));
                  }
                }}
                onOpenAddPurchase={() => setPurchaseModalState({ open: true, entry: null })}
                onOpenEditPurchase={(entry) => setPurchaseModalState({ open: true, entry })}
                onSavePurchase={handleSavePurchase}
                onDeletePurchase={handleDeletePurchase}
              />
            )}

            {activeTab === 'settings' && (
              <HouseholdSettingsView
                household={activeHousehold}
                circles={activeCircles}
                wishlists={activeWishlists}
                isCloudMode={isCloudMode}
                publicShareConfig={activePublicShareConfig}
                onOpenPublicShareModal={() => setPublicShareModalOpen(true)}
                onRenameHousehold={async (newName) => {
                  if (isCloudMode && db) {
                    await renameHousehold(db, activeHousehold, newName);
                  } else {
                    setLocalState((prev) => ({
                      ...prev,
                      household: { ...prev.household, name: newName },
                    }));
                  }
                }}
                onCreateHouseholdInvite={async () => {
                  if (!db || !user) throw new Error('Connexion Cloud requise.');
                  return createHouseholdInvite(db, activeHousehold, user);
                }}
                onJoinHousehold={async (code) => {
                  if (!db || !user) throw new Error('Connexion Cloud requise.');
                  await joinHouseholdByCode(db, code, user);
                }}
                onOpenAddVirtualMember={() => setVmModalOpen(true)}
                onRemoveVirtualMember={handleRemoveVirtualMember}
                onToggleWishlistCircle={handleToggleWishlistCircle}
                onExportJson={handleExportJson}
                onImportJson={(f) => void handleImportJson(f)}
              />
            )}
          </>
        ) : null}
      </main>

      {/* Mobile bottom bar */}
      <nav
        aria-label="Navigation mobile"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-4 border-t border-[#e5dccf] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        {navItems.map((nav) => {
          const Icon = nav.icon;
          const active = activeTab === nav.id;
          return (
            <button
              key={nav.id}
              type="button"
              onClick={() => setActiveTab(nav.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-semibold transition ${
                active ? 'text-[#8c2736]' : 'text-[#626b66]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{nav.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <CloudModal
        open={cloudModalOpen}
        user={user}
        db={db}
        isAdmin={isAdmin}
        hasAccess={hasAccess}
        syncError={cloudError}
        onClose={() => setCloudModalOpen(false)}
      />

      <FeedbackModal
        open={feedbackOpen}
        user={user}
        db={db}
        context={`tab=${activeTab};year=${activeYear};cloud=${isCloudMode}`}
        onClose={() => setFeedbackOpen(false)}
      />

      <ItemFormModal
        open={itemModalState.open}
        recipientName={itemModalState.wishlist?.recipientName || ''}
        activeYear={activeYear}
        initialItem={itemModalState.item}
        existingCategories={Array.from(
          new Set(
            (itemModalState.wishlist ? activeItemsByWishlist[itemModalState.wishlist.id] || [] : [])
              .map((i) => i.category)
              .filter(Boolean),
          ),
        )}
        onSave={(it) => {
          if (itemModalState.wishlist) {
            return handleSaveItem(itemModalState.wishlist, it);
          }
        }}
        onClose={() => setItemModalState({ open: false, wishlist: null, item: null })}
      />

      <ShareListModal
        open={shareModalOpen}
        wishlists={householdOwnWishlists}
        itemsByWishlist={activeItemsByWishlist}
        activeYear={activeYear}
        householdName={activeHousehold?.name}
        onClose={() => setShareModalOpen(false)}
      />

      {activeHousehold && (
        <PublicShareModal
          open={publicShareModalOpen}
          household={activeHousehold}
          wishlists={householdOwnWishlists}
          itemsByWishlist={activeItemsByWishlist}
          activeYear={activeYear}
          existingConfig={activePublicShareConfig}
          isCloudMode={isCloudMode}
          onSaveConfig={handleSavePublicShare}
          onToggleActive={handleTogglePublicShareActive}
          onRevokeShare={handleRevokePublicShare}
          onOpenPreview={navigateToSharePreview}
          onClose={() => setPublicShareModalOpen(false)}
        />
      )}

      <VirtualMemberModal
        open={vmModalOpen}
        circles={activeCircles}
        onAdd={handleAddVirtualMember}
        onClose={() => setVmModalOpen(false)}
      />

      <ImportTextListModal
        open={importModalState.open}
        circleName={importModalState.circle?.name}
        existingSubfamilies={existingSubfamilies}
        onImport={async (payload) => {
          if (importModalState.circle) {
            await handleImportTextToCircle(importModalState.circle, payload);
          }
        }}
        onClose={() => setImportModalState({ open: false, circle: null })}
      />

      <PurchaseFormModal
        open={purchaseModalState.open}
        activeYear={activeYear}
        currentUid={currentUid}
        currentUserName={currentUserName}
        familyOptions={familyOptions}
        initialEntry={purchaseModalState.entry}
        onSave={handleSavePurchase}
        onClose={() => setPurchaseModalState({ open: false, entry: null })}
      />

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#153328] px-4 py-2 text-xs font-semibold text-white shadow-lg md:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
