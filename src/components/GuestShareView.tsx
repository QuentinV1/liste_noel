import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Eye,
  Gift,
  Heart,
  KeyRound,
  Lock,
  PauseCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { auth, connexionAnonyme, db, formatSyncError } from '../firebase';
import {
  claimPublicShareItemInCloud,
  getPublicShareConfig,
  subscribePublicShareClaims,
  subscribePublicShareConfig,
  subscribePublicShareItems,
  unclaimPublicShareItemInCloud,
} from '../services/noelService';
import type { PublicShareClaim, PublicShareConfig, PublicShareItem } from '../types';
import { hashSharePin, isPublicShareExpired } from '../utils/publicShareUtils';
import {
  getLocalPublicShare,
  loadGuestProfile,
  saveGuestProfile,
  upsertLocalPublicShare,
} from '../utils/storage';

interface GuestShareViewProps {
  token: string;
  isPreview: boolean;
  onExitToApp: () => void;
  onSwitchToPreview: () => void;
}

export function GuestShareView({
  token,
  isPreview,
  onExitToApp,
  onSwitchToPreview,
}: GuestShareViewProps) {
  const [authUser, setAuthUser] = useState<User | null>(auth?.currentUser || null);
  const [authReady, setAuthReady] = useState(!auth);
  const [authError, setAuthError] = useState<string | null>(null);

  const [config, setConfig] = useState<PublicShareConfig | null>(null);
  const [items, setItems] = useState<PublicShareItem[]>([]);
  const [claims, setClaims] = useState<Record<string, PublicShareClaim>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLocalShare, setIsLocalShare] = useState(false);
  const [localDemoAsGuest, setLocalDemoAsGuest] = useState(false);

  // Guest name & claim modal
  const [guestProfile, setGuestProfile] = useState(() => loadGuestProfile());
  const [nameModalItem, setNameModalItem] = useState<PublicShareItem | null>(null);
  const [nameInput, setNameInput] = useState(guestProfile.guestName || '');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // PIN gate
  const pinStorageKey = `liste_noel_pin_ok_${token}`;
  const [pinVerified, setPinVerified] = useState(() => {
    try {
      return sessionStorage.getItem(pinStorageKey) === '1';
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  // Filters
  const [selectedWishlistId, setSelectedWishlistId] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available' | 'claimed'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  // Detect local share first so offline/local testing works instantly without requiring Anonymous Auth
  useEffect(() => {
    const localBundle = getLocalPublicShare(token);
    if (localBundle) {
      setIsLocalShare(true);
      setConfig(localBundle.config);
      setItems(localBundle.items);
      setClaims(localBundle.claims || {});
      setLoading(false);
      setAuthReady(true);
      return;
    }
    setIsLocalShare(false);

    if (!auth) {
      setLoadError('Service Cloud indisponible hors-ligne.');
      setLoading(false);
      setAuthReady(true);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u) {
        setAuthUser(u);
        setAuthReady(true);
        return;
      }
      try {
        const anon = await connexionAnonyme();
        setAuthUser(anon);
      } catch (err) {
        setAuthError((err as Error).message || 'Impossible de démarrer la session invité.');
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [token]);

  // Listen to storage events for local cross-tab updates
  useEffect(() => {
    if (!isLocalShare) return;
    const onStorage = () => {
      const updated = getLocalPublicShare(token);
      if (!updated) {
        setConfig(null);
        setItems([]);
        setClaims({});
      } else {
        setConfig(updated.config);
        setItems(updated.items);
        setClaims(updated.claims || {});
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [isLocalShare, token]);

  // Load Cloud public share config + items
  useEffect(() => {
    if (isLocalShare || !authReady) return;
    if (!db || !authUser) {
      if (authError) setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);

    let unsubConfig: (() => void) | null = null;
    let unsubItems: (() => void) | null = null;

    void getPublicShareConfig(db, token)
      .then((cfg) => {
        if (!cfg) {
          setConfig(null);
          setLoading(false);
          return;
        }
        setConfig(cfg);
        setLoading(false);

        unsubConfig = subscribePublicShareConfig(
          db!,
          token,
          (next) => setConfig(next),
          (err) => setLoadError(formatSyncError(err)),
        );
        if (cfg.active && !isPublicShareExpired(cfg.expiresAt)) {
          unsubItems = subscribePublicShareItems(
            db!,
            token,
            (list) => setItems(list),
            () => {},
          );
        }
      })
      .catch((err) => {
        setLoadError(formatSyncError(err));
        setLoading(false);
      });

    return () => {
      unsubConfig?.();
      unsubItems?.();
    };
  }, [isLocalShare, authReady, authUser, authError, token]);

  const isOwnerSession = useMemo(() => {
    if (isLocalShare) return !localDemoAsGuest;
    if (!config || !authUser || authUser.isAnonymous) return false;
    return config.ownerUids.includes(authUser.uid);
  }, [isLocalShare, localDemoAsGuest, config, authUser]);

  const isExpired = useMemo(
    () => (config ? isPublicShareExpired(config.expiresAt) : false),
    [config],
  );

  // Subscribe to claims ONLY when NOT in preview, NOT owner session, active & not expired
  useEffect(() => {
    if (isLocalShare || isPreview || isOwnerSession) return;
    if (!db || !authUser || !config || !config.active || isExpired) return;
    if (config.hasPin && !pinVerified) return;

    const unsub = subscribePublicShareClaims(
      db,
      token,
      (map) => setClaims(map),
      () => {},
    );
    return () => unsub();
  }, [isLocalShare, isPreview, isOwnerSession, authUser, config, isExpired, pinVerified, token]);

  const effectiveClaimerUid = isLocalShare ? guestProfile.guestUid : authUser?.uid || '';

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) {
      if (it.category) set.add(it.category);
    }
    return ['all', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'))];
  }, [items]);

  const visibleItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((it) => {
      if (selectedWishlistId !== 'all' && it.wishlistId !== selectedWishlistId) return false;
      if (selectedCategory !== 'all' && it.category !== selectedCategory) return false;
      if (!isPreview && availabilityFilter !== 'all') {
        const isClaimed = Boolean(claims[it.id]);
        if (availabilityFilter === 'available' && isClaimed) return false;
        if (availabilityFilter === 'claimed' && !isClaimed) return false;
      }
      if (q) {
        const hay = `${it.recipientName} ${it.title} ${it.brand || ''} ${it.note || ''} ${it.category || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, selectedWishlistId, selectedCategory, availabilityFilter, searchTerm, claims, isPreview]);

  async function handleVerifyPin(e: FormEvent) {
    e.preventDefault();
    if (!config || !config.pinHash) return;
    setPinError(null);
    const computed = await hashSharePin(token, pinInput.trim());
    if (computed === config.pinHash) {
      setPinVerified(true);
      try {
        sessionStorage.setItem(pinStorageKey, '1');
      } catch {
        // Ignore
      }
    } else {
      setPinError('Code PIN incorrect.');
    }
  }

  async function executeClaim(item: PublicShareItem, name: string) {
    const cleanName = name.trim().slice(0, 80);
    if (!cleanName || !config) return;
    setActionBusyId(item.id);
    try {
      const nextProfile = { ...guestProfile, guestName: cleanName };
      saveGuestProfile(nextProfile);
      setGuestProfile(nextProfile);

      const now = new Date().toISOString();
      const claim: PublicShareClaim = {
        id: item.id,
        wishlistId: item.wishlistId,
        itemId: item.itemId,
        claimerUid: effectiveClaimerUid,
        claimerName: cleanName,
        source: 'guest',
        status: 'reserved',
        createdAt: now,
        updatedAt: now,
      };

      if (isLocalShare) {
        const bundle = getLocalPublicShare(token);
        if (bundle) {
          const nextClaims = { ...(bundle.claims || {}), [item.id]: claim };
          upsertLocalPublicShare({ ...bundle, claims: nextClaims });
          setClaims(nextClaims);
        }
      } else if (db) {
        await claimPublicShareItemInCloud(db, token, claim);
      }
      showToast(`"${item.title}" réservé !`);
    } catch (err) {
      showToast(formatSyncError(err));
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleToggleBought(item: PublicShareItem, claim: PublicShareClaim) {
    setActionBusyId(item.id);
    try {
      const nextStatus = claim.status === 'bought' ? 'reserved' : 'bought';
      const updated: PublicShareClaim = {
        ...claim,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      if (isLocalShare) {
        const bundle = getLocalPublicShare(token);
        if (bundle) {
          const nextClaims = { ...(bundle.claims || {}), [item.id]: updated };
          upsertLocalPublicShare({ ...bundle, claims: nextClaims });
          setClaims(nextClaims);
        }
      } else if (db) {
        await claimPublicShareItemInCloud(db, token, updated);
      }
      showToast(nextStatus === 'bought' ? 'Marqué comme acheté !' : 'Repassé en réservé.');
    } catch (err) {
      showToast(formatSyncError(err));
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleUnclaim(item: PublicShareItem) {
    setActionBusyId(item.id);
    try {
      if (isLocalShare) {
        const bundle = getLocalPublicShare(token);
        if (bundle) {
          const nextClaims = { ...(bundle.claims || {}) };
          delete nextClaims[item.id];
          upsertLocalPublicShare({ ...bundle, claims: nextClaims });
          setClaims(nextClaims);
        }
      } else if (db) {
        await unclaimPublicShareItemInCloud(db, token, item.id);
      }
      showToast(`Réservation annulée pour "${item.title}".`);
    } catch (err) {
      showToast(formatSyncError(err));
    } finally {
      setActionBusyId(null);
    }
  }

  function handleClickReserve(item: PublicShareItem) {
    if (guestProfile.guestName.trim()) {
      void executeClaim(item, guestProfile.guestName);
    } else {
      setNameInput('');
      setNameModalItem(item);
    }
  }

  function handleNameModalSubmit(e: FormEvent) {
    e.preventDefault();
    if (!nameModalItem || !nameInput.trim()) return;
    const target = nameModalItem;
    setNameModalItem(null);
    void executeClaim(target, nameInput.trim());
  }

  // Loading state
  if (loading) {
    return (
      <div className="bg-festive-radial flex min-h-screen items-center justify-center p-6">
        <div className="flex items-center gap-2 rounded-2xl border border-[#e5dccf] bg-white px-5 py-4 text-sm text-[#153328] shadow-sm">
          <RefreshCw className="h-4 w-4 animate-spin text-[#c69c46]" />
          <span>Chargement de la liste partagée…</span>
        </div>
      </div>
    );
  }

  // Auth error (e.g. Anonymous Auth not enabled)
  if (!isLocalShare && authError) {
    return (
      <div className="bg-festive-radial flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-md">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#8c2736]" />
          <h1 className="mt-3 text-lg font-bold text-[#153328]">Accès invité indisponible</h1>
          <p className="mt-2 text-xs text-[#626b66]">{authError}</p>
          <button
            type="button"
            onClick={onExitToApp}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#153328] px-4 py-2 text-xs font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Revenir à l&apos;application
          </button>
        </div>
      </div>
    );
  }

  // Not found / revoked / load error
  if (loadError || !config) {
    return (
      <div className="bg-festive-radial flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-[#e5dccf] bg-white p-6 text-center shadow-md">
          <Gift className="mx-auto h-10 w-10 text-[#c69c46]" />
          <h1 className="mt-3 text-lg font-bold text-[#153328]">Lien introuvable ou révoqué</h1>
          <p className="mt-2 text-xs text-[#626b66]">
            {loadError || "Ce lien de partage n'est plus valide. Demandez le nouveau lien à vos proches."}
          </p>
          <button
            type="button"
            onClick={onExitToApp}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#153328] px-4 py-2 text-xs font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Aller à l&apos;accueil
          </button>
        </div>
      </div>
    );
  }

  // Anti-spoiler guard if household owner opens their own share link without ?preview=1
  if (!isPreview && isOwnerSession) {
    return (
      <div className="bg-festive-radial flex min-h-screen items-center justify-center p-6">
        <div className="max-w-lg rounded-2xl border border-[#c69c46] bg-white p-6 text-center shadow-lg">
          <ShieldAlert className="mx-auto h-11 w-11 text-[#c69c46]" />
          <h1 className="mt-3 text-xl font-bold text-[#153328]">
            Garde-fou anti-surprise activé
          </h1>
          <p className="mt-2 text-sm text-[#626b66]">
            Ce lien appartient à votre propre foyer (<strong>{config.householdName}</strong>). Pour ne pas gâcher les surprises, l&apos;affichage des réservations invitées est bloqué.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onSwitchToPreview}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#c69c46] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#b08839]"
            >
              <Eye className="h-4 w-4" />
              Ouvrir l&apos;aperçu invité (sans réservations)
            </button>
            <button
              type="button"
              onClick={onExitToApp}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#153328] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#20493a]"
            >
              <ArrowLeft className="h-4 w-4" />
              Revenir à mon espace foyer
            </button>
            {isLocalShare && (
              <button
                type="button"
                onClick={() => setLocalDemoAsGuest(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-4 py-2 text-xs font-semibold text-[#626b66] hover:text-[#153328]"
              >
                Tester en tant qu&apos;invité (démo locale)
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Paused or expired (only block guests, allow preview to still inspect)
  if (!isPreview && (!config.active || isExpired)) {
    return (
      <div className="bg-festive-radial flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-[#e5dccf] bg-white p-6 text-center shadow-md">
          <PauseCircle className="mx-auto h-10 w-10 text-amber-600" />
          <h1 className="mt-3 text-lg font-bold text-[#153328]">
            {isExpired ? 'Ce lien a expiré' : 'Partage temporairement en pause'}
          </h1>
          <p className="mt-2 text-xs text-[#626b66]">
            {isExpired
              ? `La date limite de consultation pour la liste de ${config.householdName} est dépassée.`
              : `${config.householdName} a mis ce lien en pause pour le moment. Revenez plus tard !`}
          </p>
        </div>
      </div>
    );
  }

  // PIN gate (for guests, skipped in owner preview)
  if (!isPreview && config.hasPin && !pinVerified) {
    return (
      <div className="bg-festive-radial flex min-h-screen items-center justify-center p-6">
        <form
          onSubmit={handleVerifyPin}
          className="w-full max-w-sm rounded-2xl border border-[#e5dccf] bg-white p-6 text-center shadow-lg"
        >
          <KeyRound className="mx-auto h-10 w-10 text-[#c69c46]" />
          <h1 className="mt-3 text-lg font-bold text-[#153328]">Liste protégée par code PIN</h1>
          <p className="mt-1 text-xs text-[#626b66]">
            Saisissez le code partagé par <strong>{config.householdName}</strong>.
          </p>
          <input
            type="text"
            autoFocus
            required
            maxLength={12}
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Code PIN"
            className="mt-4 w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-4 py-2.5 text-center font-mono text-base font-bold text-[#153328]"
          />
          {pinError && <p className="mt-2 text-xs font-medium text-rose-600">{pinError}</p>}
          <button
            type="submit"
            className="mt-4 w-full rounded-xl bg-[#153328] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#20493a]"
          >
            Accéder à la liste
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="bg-festive-radial min-h-screen pb-14">
      {/* Guest Header */}
      <header className="sticky top-0 z-30 border-b-2 border-[#c69c46] bg-gradient-to-br from-[#153328] to-[#0e241c] text-[#fdfaf5] shadow-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#c69c46]/50 bg-[#20493a] text-[#c69c46]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif-festive text-2xl font-bold leading-none sm:text-3xl">
                Liste de Noël {config.year} — {config.householdName}
              </h1>
              <p className="mt-0.5 text-xs text-[#d9e2dc]">
                {isPreview
                  ? 'Mode aperçu foyer (réservations masquées)'
                  : 'Mode invité sans compte — réservez en 1 clic pour éviter les doublons'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isPreview && guestProfile.guestName && (
              <button
                type="button"
                onClick={() => {
                  setNameInput(guestProfile.guestName);
                  setNameModalItem(null);
                  const next = window.prompt('Votre prénom affiché pour les réservations :', guestProfile.guestName);
                  if (next && next.trim()) {
                    const updated = { ...guestProfile, guestName: next.trim().slice(0, 80) };
                    saveGuestProfile(updated);
                    setGuestProfile(updated);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                <UserIcon className="h-3.5 w-3.5 text-[#c69c46]" />
                <span>{guestProfile.guestName}</span>
              </button>
            )}
            {(isPreview || isLocalShare) && (
              <button
                type="button"
                onClick={onExitToApp}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#c69c46]/60 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#fdfaf5] hover:bg-white/20"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Retour
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {isPreview && (
          <div className="flex items-center gap-2 rounded-2xl border border-[#c69c46] bg-[#f6eedb] px-4 py-3 text-xs text-[#6f5016]">
            <Eye className="h-4 w-4 shrink-0 text-[#c69c46]" />
            <span>
              <strong>Aperçu invité (sans réservations) :</strong> vous voyez exactement la présentation des listes vues par vos proches, mais aucune réservation ni statut n&apos;est affiché.
            </span>
          </div>
        )}

        {isLocalShare && !isPreview && (
          <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>
              <strong>Démo locale :</strong> les réservations testées ici sont enregistrées uniquement dans ce navigateur.
            </span>
          </div>
        )}

        {config.introMessage && (
          <div className="rounded-2xl border border-[#e5dccf] bg-white p-4 text-sm text-[#1f2421] shadow-xs">
            {config.introMessage}
          </div>
        )}

        {/* Recipient tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedWishlistId('all')}
            className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
              selectedWishlistId === 'all'
                ? 'border-[#153328] bg-[#153328] text-white'
                : 'border-[#e5dccf] bg-white text-[#153328] hover:border-[#153328]'
            }`}
          >
            Toutes les listes ({items.length})
          </button>
          {config.lists.map((l) => {
            const count = items.filter((i) => i.wishlistId === l.wishlistId).length;
            const active = selectedWishlistId === l.wishlistId;
            return (
              <button
                key={l.wishlistId}
                type="button"
                onClick={() => setSelectedWishlistId(l.wishlistId)}
                className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#153328] bg-[#153328] text-white'
                    : 'border-[#e5dccf] bg-white text-[#153328] hover:border-[#153328]'
                }`}
              >
                {l.recipientName} ({count})
              </button>
            );
          })}
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#e5dccf] bg-white/90 p-3.5">
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#626b66]" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Rechercher un cadeau..."
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] py-1.5 pl-8 pr-3 text-xs"
            />
          </div>

          <select
            aria-label="Filtrer par catégorie"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-1.5 text-xs font-semibold text-[#153328]"
          >
            <option value="all">Toutes catégories</option>
            {categories
              .filter((c) => c !== 'all')
              .map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
          </select>

          {!isPreview && (
            <select
              aria-label="Filtrer par disponibilité"
              value={availabilityFilter}
              onChange={(e) =>
                setAvailabilityFilter(e.target.value as 'all' | 'available' | 'claimed')
              }
              className="rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-1.5 text-xs font-semibold text-[#153328]"
            >
              <option value="all">Tous les cadeaux</option>
              <option value="available">Disponibles</option>
              <option value="claimed">Déjà réservés</option>
            </select>
          )}
        </div>

        {/* Gift cards grid */}
        {visibleItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#e5dccf] bg-white p-10 text-center text-sm text-[#626b66]">
            Aucune idée ne correspond à votre recherche pour le moment.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleItems.map((item) => {
              const claim = isPreview ? null : claims[item.id] || null;
              const isMine = Boolean(claim && claim.claimerUid === effectiveClaimerUid);
              const imgUrl = item.images?.[0]?.url || item.image || '';
              const priceLabel =
                item.priceText?.trim() ||
                (item.priceEstimate !== null && item.priceEstimate !== undefined
                  ? `~${item.priceEstimate} €`
                  : '');
              const busy = actionBusyId === item.id;

              return (
                <article
                  key={item.id}
                  className={`flex flex-col overflow-hidden rounded-[18px] border bg-white shadow-xs transition ${
                    claim && !isMine ? 'border-[#e5dccf] opacity-80' : 'border-[#e5dccf]'
                  }`}
                >
                  <div className="relative flex h-44 items-center justify-center border-b border-[#e5dccf] bg-white p-4">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={item.title}
                        loading="lazy"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <Gift className="h-12 w-12 text-[#153328]/30" />
                    )}

                    <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-[#153328]/90 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        {item.recipientName}
                      </span>
                      {item.priority === 'high' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#8c2736] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          <Heart className="h-3 w-3 fill-current" />
                          Coup de cœur
                        </span>
                      )}
                    </div>

                    {claim && (
                      <div className="absolute right-3 top-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-white shadow-xs ${
                            isMine ? 'bg-[#c69c46]' : 'bg-[#8c2736]'
                          }`}
                        >
                          <Lock className="h-3 w-3" />
                          {claim.status === 'bought' ? 'Acheté' : 'Déjà réservé'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {item.brand && (
                          <p className="truncate text-[11px] font-bold uppercase tracking-wider text-[#8c2736]">
                            {item.brand}
                          </p>
                        )}
                        <h2 className="text-[15px] font-bold leading-snug text-[#1f2421]">
                          {item.title}
                        </h2>
                      </div>
                      {priceLabel && (
                        <span className="shrink-0 rounded-lg bg-[#f6eedb] px-2 py-1 text-xs font-bold text-[#8a631b]">
                          {priceLabel}
                        </span>
                      )}
                    </div>

                    {item.note && (
                      <p className="rounded-xl border border-[#e5dccf]/70 bg-[#faf6f0] px-2.5 py-1.5 text-xs text-[#626b66]">
                        {item.note}
                      </p>
                    )}

                    {item.links && item.links.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {item.links.map((l, idx) => (
                          <a
                            key={`${l.url}-${idx}`}
                            href={l.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-xl bg-[#f3ece1] px-2.5 py-1.5 text-xs font-semibold text-[#153328] hover:bg-[#e5dccf]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>{l.label}</span>
                          </a>
                        ))}
                      </div>
                    )}

                    {!isPreview && (
                      <div className="mt-auto border-t border-[#e5dccf]/80 pt-3">
                        {!claim ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleClickReserve(item)}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#153328] px-3 py-2 text-xs font-semibold text-white hover:bg-[#20493a] disabled:opacity-50"
                          >
                            <Gift className="h-4 w-4" />
                            <span>Je réserve ce cadeau</span>
                          </button>
                        ) : isMine ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleToggleBought(item, claim)}
                              className={`inline-flex flex-1 items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                                claim.status === 'bought'
                                  ? 'bg-emerald-600 hover:bg-emerald-700'
                                  : 'bg-[#c69c46] hover:bg-[#b08839]'
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{claim.status === 'bought' ? 'Acheté' : 'Marquer acheté'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleUnclaim(item)}
                              className="rounded-xl border border-[#e5dccf] bg-white px-3 py-2 text-xs font-semibold text-[#8c2736] hover:bg-[#f7e9eb] disabled:opacity-50"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <p className="rounded-xl bg-[#f7e9eb] px-3 py-2 text-center text-xs font-semibold text-[#8c2736]">
                            {claim.source === 'circle'
                              ? 'Déjà pris par un proche'
                              : config.showClaimerNameToGuests && claim.claimerName
                                ? `Déjà ${claim.status === 'bought' ? 'acheté' : 'réservé'} par ${claim.claimerName}`
                                : `Déjà ${claim.status === 'bought' ? 'acheté' : 'réservé'}`}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* First name modal */}
      {nameModalItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e241c]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setNameModalItem(null)}
        >
          <form
            onSubmit={handleNameModalSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#e5dccf] bg-white p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#153328]">Réserver ce cadeau</h2>
              <button
                type="button"
                onClick={() => setNameModalItem(null)}
                aria-label="Fermer"
                className="rounded-lg p-1 text-[#626b66] hover:bg-[#f3ece1]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#626b66]">
              <strong>{nameModalItem.title}</strong> ({nameModalItem.recipientName})
            </p>
            <label htmlFor="guest-first-name" className="mt-3 mb-1 block text-xs font-semibold text-[#626b66]">
              Votre prénom (mémorisé sur cet appareil)
            </label>
            <input
              id="guest-first-name"
              type="text"
              autoFocus
              required
              maxLength={80}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Ex. Sophie, Tonton Luc..."
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm text-[#153328]"
            />
            <p className="mt-2 text-[11px] text-[#626b66]">
              Ne sera jamais visible par {config.householdName} (anti-surprise garanti).
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNameModalItem(null)}
                className="rounded-xl border border-[#e5dccf] px-3.5 py-2 text-xs font-semibold text-[#626b66]"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#153328] px-4 py-2 text-xs font-semibold text-white hover:bg-[#20493a]"
              >
                Confirmer la réservation
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#153328] px-4 py-2 text-xs font-semibold text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
