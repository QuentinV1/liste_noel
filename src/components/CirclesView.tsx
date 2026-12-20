import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  KeyRound,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import type {
  Circle,
  Household,
  ItemReservation,
  Wishlist,
  WishlistItem,
} from '../types';
import { canEditWishlist, canMarkReceived, canReserveWishlist, isSpoilerProtected } from '../utils/permissions';
import { GiftCard } from './GiftCard';

interface CirclesViewProps {
  household: Household;
  circles: Circle[];
  wishlists: Wishlist[];
  itemsByWishlist: Record<string, WishlistItem[]>;
  reservationsByWishlist: Record<string, Record<string, ItemReservation>>;
  activeYear: number;
  currentUid: string;
  isCloudMode: boolean;
  onCreateCircle: (name: string, description: string) => Promise<void>;
  onJoinCircle: (code: string) => Promise<void>;
  onCreateCircleInvite: (circle: Circle) => Promise<string>;
  onOpenImportTextModal: (circle: Circle) => void;
  onAddItem: (wishlist: Wishlist) => void;
  onEditItem: (wishlist: Wishlist, item: WishlistItem) => void;
  onDeleteItem: (wishlist: Wishlist, item: WishlistItem) => void;
  onToggleReceived: (wishlist: Wishlist, item: WishlistItem) => void;
  onReserveAndTrack: (wishlist: Wishlist, item: WishlistItem, circle: Circle) => void;
  onUnreserve: (wishlist: Wishlist, item: WishlistItem) => void;
}

export function CirclesView({
  household,
  circles,
  wishlists,
  itemsByWishlist,
  reservationsByWishlist,
  activeYear,
  currentUid,
  isCloudMode,
  onCreateCircle,
  onJoinCircle,
  onCreateCircleInvite,
  onOpenImportTextModal,
  onAddItem,
  onEditItem,
  onDeleteItem,
  onToggleReceived,
  onReserveAndTrack,
  onUnreserve,
}: CirclesViewProps) {
  const [selectedCircleId, setSelectedCircleId] = useState<string>('');
  const [selectedSubfamily, setSelectedSubfamily] = useState<string>('all');
  const [selectedWishlistId, setSelectedWishlistId] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Quick inline panels
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newCircleName, setNewCircleName] = useState('');
  const [newCircleDesc, setNewCircleDesc] = useState('');
  const [showJoinForm, setShowJoinForm] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const activeCircle = circles.find((c) => c.id === selectedCircleId) || circles[0] || null;
  const userCircleIds = useMemo(() => circles.map((c) => c.id), [circles]);

  const circleWishlists = useMemo(() => {
    if (!activeCircle) return [];
    return wishlists
      .filter((w) => w.sharedCircleIds.includes(activeCircle.id))
      .sort((a, b) => a.recipientName.localeCompare(b.recipientName, 'fr'));
  }, [wishlists, activeCircle]);

  const subfamilies = useMemo(() => {
    const set = new Set<string>();
    for (const w of circleWishlists) {
      if (w.subfamilyLabel) set.add(w.subfamilyLabel);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [circleWishlists]);

  const filteredWishlists = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return circleWishlists.filter((w) => {
      if (selectedSubfamily !== 'all' && w.subfamilyLabel !== selectedSubfamily) return false;
      if (selectedWishlistId !== 'all' && w.id !== selectedWishlistId) return false;
      if (q) {
        const items = (itemsByWishlist[w.id] || []).filter((i) => i.year === activeYear);
        const matchesName = w.recipientName.toLowerCase().includes(q) || w.subfamilyLabel.toLowerCase().includes(q);
        const matchesItem = items.some((i) =>
          `${i.title} ${i.brand || ''} ${i.note || ''}`.toLowerCase().includes(q),
        );
        if (!matchesName && !matchesItem) return false;
      }
      return true;
    });
  }, [circleWishlists, selectedSubfamily, selectedWishlistId, searchTerm, itemsByWishlist, activeYear]);

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newCircleName.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      await onCreateCircle(newCircleName.trim(), newCircleDesc.trim());
      setNewCircleName('');
      setNewCircleDesc('');
      setShowCreateForm(false);
    } catch (e) {
      setErr((e as Error).message || 'Erreur lors de la création du cercle.');
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      await onJoinCircle(joinCode.trim());
      setJoinCode('');
      setShowJoinForm(false);
    } catch (e) {
      setErr((e as Error).message || 'Code cercle invalide.');
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateInvite() {
    if (!activeCircle) return;
    setBusy(true);
    setErr(null);
    try {
      const code = await onCreateCircleInvite(activeCircle);
      setInviteCode(code);
    } catch (e) {
      setErr((e as Error).message || "Impossible de créer l'invitation.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyInvite() {
    if (!inviteCode) return;
    const url = `${window.location.origin}${window.location.pathname}?joinCircle=${inviteCode}`;
    try {
      await navigator.clipboard.writeText(`Rejoins notre cercle de Noël "${activeCircle?.name}" avec ce lien : ${url} (ou code : ${inviteCode})`);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // Ignore
    }
  }

  return (
    <div className="space-y-5">
      {/* Circle tabs & actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {circles.map((c) => {
            const active = activeCircle?.id === c.id;
            const listCount = wishlists.filter((w) => w.sharedCircleIds.includes(c.id)).length;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedCircleId(c.id);
                  setSelectedSubfamily('all');
                  setSelectedWishlistId('all');
                  setInviteCode(null);
                }}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? 'border-[#153328] bg-[#153328] text-white shadow-sm'
                    : 'border-[#e5dccf] bg-white text-[#153328] hover:border-[#153328]'
                }`}
              >
                <Users className="h-4 w-4" />
                <span>{c.name}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                    active ? 'bg-white/20 text-white' : 'bg-[#f3ece1] text-[#153328]'
                  }`}
                >
                  {listCount}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setShowCreateForm((v) => !v);
              setShowJoinForm(false);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#c69c46] bg-[#f6eedb]/60 px-3 py-1.5 text-xs font-bold text-[#8a631b] hover:bg-[#f6eedb]"
          >
            <Plus className="h-3.5 w-3.5" />
            Nouveau cercle
          </button>

          {isCloudMode && (
            <button
              type="button"
              onClick={() => {
                setShowJoinForm((v) => !v);
                setShowCreateForm(false);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[#e5dccf] bg-white px-3 py-1.5 text-xs font-semibold text-[#153328] hover:bg-[#f3ece1]"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#8c2736]" />
              Rejoindre un cercle
            </button>
          )}
        </div>

        {activeCircle && (
          <div className="flex flex-wrap items-center gap-2">
            {isCloudMode && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGenerateInvite()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5dccf] bg-white px-3.5 py-2 text-xs font-semibold text-[#153328] hover:bg-[#f3ece1]"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#c69c46]" />
                Inviter un foyer
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenImportTextModal(activeCircle)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8c2736] px-4 py-2 text-xs font-semibold text-white hover:bg-[#741f2c]"
            >
              <FileText className="h-4 w-4" />
              Ajouter / Importer une liste
            </button>
          </div>
        )}
      </div>

      {err && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {err}
        </div>
      )}

      {inviteCode && activeCircle && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c69c46] bg-[#f6eedb] p-4 text-xs">
          <div>
            <div className="font-bold text-[#153328]">
              Invitation pour le cercle « {activeCircle.name} » :{' '}
              <span className="rounded bg-white px-2 py-0.5 font-mono text-sm text-[#8c2736]">
                {inviteCode}
              </span>
            </div>
            <p className="mt-0.5 text-[#626b66]">
              Partagez ce code ou lien aux autres foyers de cette famille (valide 30 jours).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#153328] px-3.5 py-2 font-semibold text-white"
            >
              {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedInvite ? 'Lien copié !' : 'Copier le lien'}
            </button>
            <button
              type="button"
              onClick={() => setInviteCode(null)}
              aria-label="Fermer"
              className="rounded-lg p-1.5 text-[#626b66] hover:bg-white/60"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#e5dccf] bg-white p-4 shadow-xs"
        >
          <div className="min-w-[200px] flex-1">
            <label htmlFor="new-circle-name" className="mb-1 block text-xs font-semibold text-[#626b66]">
              Nom du cercle familial *
            </label>
            <input
              id="new-circle-name"
              type="text"
              required
              maxLength={120}
              value={newCircleName}
              onChange={(e) => setNewCircleName(e.target.value)}
              placeholder="Ex. Famille, Amis..."
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm"
            />
          </div>
          <div className="min-w-[200px] flex-1">
            <label htmlFor="new-circle-desc" className="mb-1 block text-xs font-semibold text-[#626b66]">
              Description (optionnel)
            </label>
            <input
              id="new-circle-desc"
              type="text"
              maxLength={240}
              value={newCircleDesc}
              onChange={(e) => setNewCircleDesc(e.target.value)}
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-[#153328] px-4 py-2 text-sm font-semibold text-white hover:bg-[#20493a]"
          >
            Créer
          </button>
        </form>
      )}

      {showJoinForm && (
        <form
          onSubmit={handleJoinSubmit}
          className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#e5dccf] bg-white p-4 shadow-xs"
        >
          <div className="min-w-[220px] flex-1">
            <label htmlFor="join-circle-code" className="mb-1 block text-xs font-semibold text-[#626b66]">
              Code d&apos;invitation cercle
            </label>
            <input
              id="join-circle-code"
              type="text"
              required
              maxLength={40}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="CERCLE-XXXXXX"
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 font-mono text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-[#153328] px-4 py-2 text-sm font-semibold text-white hover:bg-[#20493a]"
          >
            Rejoindre
          </button>
        </form>
      )}

      {!activeCircle ? (
        <div className="rounded-2xl border border-dashed border-[#e5dccf] bg-white p-8 text-center text-sm text-[#626b66]">
          Vous n&apos;avez pas encore de cercle familial. Créez-en un ou rejoignez celui d&apos;un proche avec son code d&apos;invitation.
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#e5dccf] bg-white/85 p-3.5">
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#626b66]" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Rechercher une personne ou un cadeau..."
                className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] py-1.5 pl-8 pr-3 text-xs"
              />
            </div>

            <select
              aria-label="Filtrer par foyer"
              value={selectedSubfamily}
              onChange={(e) => {
                setSelectedSubfamily(e.target.value);
                setSelectedWishlistId('all');
              }}
              className="rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-1.5 text-xs font-semibold text-[#153328]"
            >
              <option value="all">Tous les foyers ({subfamilies.length})</option>
              {subfamilies.map((sf) => (
                <option key={sf} value={sf}>
                  {sf}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrer par personne"
              value={selectedWishlistId}
              onChange={(e) => setSelectedWishlistId(e.target.value)}
              className="rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-1.5 text-xs font-semibold text-[#153328]"
            >
              <option value="all">Toutes les personnes ({circleWishlists.length})</option>
              {circleWishlists.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.recipientName}
                </option>
              ))}
            </select>
          </div>

          {/* Wishlists grouped */}
          {filteredWishlists.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#e5dccf] bg-white p-8 text-center text-sm text-[#626b66]">
              Aucune liste ne correspond à ces filtres dans ce cercle.
            </div>
          ) : (
            <div className="space-y-6">
              {filteredWishlists.map((wl) => {
                const items = (itemsByWishlist[wl.id] || []).filter((i) => i.year === activeYear);
                const spoilerProtected = isSpoilerProtected(wl, currentUid);
                const canEdit = canEditWishlist(wl, currentUid);
                const canReceived = canMarkReceived(wl, currentUid);
                const canReserve = canReserveWishlist(wl, currentUid, userCircleIds);
                const reservations = reservationsByWishlist[wl.id] || {};

                return (
                  <section
                    key={wl.id}
                    className="rounded-2xl border border-[#e5dccf] bg-white/85 p-4 shadow-xs"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dccf] pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-[#153328]">{wl.recipientName}</h3>
                          <span className="rounded-full bg-[#f3ece1] px-2.5 py-0.5 text-[11px] font-semibold text-[#626b66]">
                            {wl.subfamilyLabel || wl.ownerHouseholdName}
                          </span>
                          <span className="rounded-full bg-[#153328]/10 px-2 py-0.5 text-[11px] font-bold text-[#153328]">
                            {items.length} idée{items.length > 1 ? 's' : ''}
                          </span>
                        </div>
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onAddItem(wl)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-1.5 text-xs font-semibold text-[#153328] hover:bg-[#f3ece1]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Ajouter une idée
                        </button>
                      )}
                    </div>

                    {items.length === 0 ? (
                      <p className="text-xs italic text-[#626b66]">
                        Aucune idée renseignée pour {activeYear} pour le moment.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {items.map((item) => (
                          <GiftCard
                            key={item.id}
                            item={item}
                            canEdit={canEdit}
                            canMarkReceived={canReceived}
                            canReserve={canReserve}
                            spoilerProtected={spoilerProtected}
                            reservation={reservations[item.id] || null}
                            currentUid={currentUid}
                            currentHouseholdId={household.id}
                            onToggleReceived={(it) => onToggleReceived(wl, it)}
                            onEdit={(it) => onEditItem(wl, it)}
                            onDelete={(it) => onDeleteItem(wl, it)}
                            onReserveAndTrack={(it) => onReserveAndTrack(wl, it, activeCircle)}
                            onUnreserve={(it) => onUnreserve(wl, it)}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
