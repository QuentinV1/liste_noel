import { useMemo, useState } from 'react';
import {
  Baby,
  BookOpen,
  Link2,
  PawPrint,
  Plus,
  Search,
  Share2,
  ShieldAlert,
  User as UserIcon,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  Circle,
  Household,
  ItemReservation,
  MemberKind,
  Wishlist,
  WishlistItem,
} from '../types';
import { canEditWishlist, canMarkReceived, isSpoilerProtected } from '../utils/permissions';
import { GiftCard } from './GiftCard';

interface MyHouseholdListsViewProps {
  household: Household;
  wishlists: Wishlist[];
  circles: Circle[];
  itemsByWishlist: Record<string, WishlistItem[]>;
  reservationsByWishlist: Record<string, Record<string, ItemReservation>>;
  activeYear: number;
  currentUid: string;
  onAddItem: (wishlist: Wishlist) => void;
  onEditItem: (wishlist: Wishlist, item: WishlistItem) => void;
  onDeleteItem: (wishlist: Wishlist, item: WishlistItem) => void;
  onToggleReceived: (wishlist: Wishlist, item: WishlistItem) => void;
  onReserveAndTrack: (wishlist: Wishlist, item: WishlistItem) => void;
  onUnreserve: (wishlist: Wishlist, item: WishlistItem) => void;
  onOpenAddVirtualMember: () => void;
  onOpenShareModal: () => void;
  onOpenPublicShareModal: () => void;
}

function getMemberIcon(kind: MemberKind) {
  switch (kind) {
    case 'child':
      return Baby;
    case 'pet':
      return PawPrint;
    case 'shared':
      return Users;
    case 'relative':
      return UserPlus;
    default:
      return UserIcon;
  }
}

export function MyHouseholdListsView({
  household,
  wishlists,
  itemsByWishlist,
  reservationsByWishlist,
  activeYear,
  currentUid,
  onAddItem,
  onEditItem,
  onDeleteItem,
  onToggleReceived,
  onReserveAndTrack,
  onUnreserve,
  onOpenAddVirtualMember,
  onOpenShareModal,
  onOpenPublicShareModal,
}: MyHouseholdListsViewProps) {
  const householdOwnLists = useMemo(() => {
    const filtered = wishlists.filter((w) => !w.isExternalRelative);
    return filtered.sort((a, b) => {
      const order: Record<MemberKind, number> = {
        real: 0,
        child: 1,
        pet: 2,
        relative: 3,
        shared: 4,
      };
      if (order[a.memberKind] !== order[b.memberKind]) {
        return order[a.memberKind] - order[b.memberKind];
      }
      return a.recipientName.localeCompare(b.recipientName, 'fr');
    });
  }, [wishlists]);

  const [selectedWishlistId, setSelectedWishlistId] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Tout');
  const [receivedFilter, setReceivedFilter] = useState<'pending' | 'received' | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const activeWishlist =
    householdOwnLists.find((w) => w.id === selectedWishlistId) || householdOwnLists[0] || null;

  const yearItems = useMemo(() => {
    if (!activeWishlist) return [];
    return (itemsByWishlist[activeWishlist.id] || []).filter((i) => i.year === activeYear);
  }, [activeWishlist, itemsByWishlist, activeYear]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of yearItems) {
      if (item.category) set.add(item.category);
    }
    return ['Tout', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'))];
  }, [yearItems]);

  const effectiveCategory = categories.includes(selectedCategory) ? selectedCategory : 'Tout';

  const visibleItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return yearItems.filter((item) => {
      if (effectiveCategory !== 'Tout' && item.category !== effectiveCategory) return false;
      if (receivedFilter === 'pending' && item.received) return false;
      if (receivedFilter === 'received' && !item.received) return false;
      if (q) {
        const hay = `${item.title} ${item.brand || ''} ${item.note || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [yearItems, effectiveCategory, receivedFilter, searchTerm]);

  const showBookNotice = useMemo(
    () =>
      visibleItems.some(
        (i) =>
          i.category.toLowerCase().includes('littérature') ||
          (i.note || '').toLowerCase().includes('librairie'),
      ),
    [visibleItems],
  );

  if (householdOwnLists.length === 0) {
    return (
      <div className="rounded-2xl border border-[#e5dccf] bg-white p-8 text-center shadow-xs">
        <p className="text-sm text-[#626b66]">
          Aucune liste dans le foyer <strong>{household.name}</strong> pour le moment.
        </p>
        <button
          type="button"
          onClick={onOpenAddVirtualMember}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#153328] px-4 py-2 text-sm font-semibold text-white hover:bg-[#20493a]"
        >
          <UserPlus className="h-4 w-4" />
          Ajouter un membre / liste
        </button>
      </div>
    );
  }

  const spoilerProtected = activeWishlist ? isSpoilerProtected(activeWishlist, currentUid) : true;
  const canEdit = activeWishlist ? canEditWishlist(activeWishlist, currentUid) : false;
  const canReceived = activeWishlist ? canMarkReceived(activeWishlist, currentUid) : false;
  const canReserveThis = Boolean(activeWishlist && !spoilerProtected);
  const activeReservations = activeWishlist ? reservationsByWishlist[activeWishlist.id] || {} : {};

  return (
    <div className="space-y-5">
      {/* Member tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {householdOwnLists.map((wl) => {
            const Icon = getMemberIcon(wl.memberKind);
            const isActive = activeWishlist?.id === wl.id;
            const count = (itemsByWishlist[wl.id] || []).filter((i) => i.year === activeYear).length;
            return (
              <button
                key={wl.id}
                type="button"
                onClick={() => {
                  setSelectedWishlistId(wl.id);
                  setSelectedCategory('Tout');
                }}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                  isActive
                    ? 'border-[#153328] bg-[#153328] text-white shadow-[0_8px_20px_-6px_rgba(21,51,40,0.45)]'
                    : 'border-[#e5dccf] bg-white text-[#153328] hover:border-[#153328]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{wl.recipientName}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                    isActive ? 'bg-white/20 text-white' : 'bg-[#f3ece1] text-[#153328]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpenAddVirtualMember}
            className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-[#c69c46] bg-[#f6eedb]/60 px-3.5 py-2 text-xs font-bold text-[#8a631b] transition hover:bg-[#f6eedb]"
          >
            <Plus className="h-3.5 w-3.5" />
            Enfant / Animal / Proche
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenPublicShareModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#c69c46]/60 bg-[#f6eedb]/70 px-3.5 py-2 text-xs font-semibold text-[#6f5016] hover:bg-[#f6eedb]"
          >
            <Link2 className="h-4 w-4 text-[#c69c46]" />
            Lien invité
          </button>
          <button
            type="button"
            onClick={onOpenShareModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5dccf] bg-white px-3.5 py-2 text-xs font-semibold text-[#153328] hover:bg-[#f3ece1]"
          >
            <Share2 className="h-4 w-4 text-[#c69c46]" />
            Partager nos listes
          </button>
          {activeWishlist && canEdit && (
            <button
              type="button"
              onClick={() => onAddItem(activeWishlist)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8c2736] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#741f2c]"
            >
              <Plus className="h-4 w-4" />
              Ajouter une envie
            </button>
          )}
        </div>
      </div>

      {/* Filters bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#e5dccf] bg-white/85 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                effectiveCategory === cat
                  ? 'bg-[#f7e9eb] text-[#8c2736] shadow-2xs'
                  : 'text-[#626b66] hover:bg-[#f3ece1] hover:text-[#153328]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-48">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#626b66]" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Rechercher..."
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] py-1.5 pl-8 pr-3 text-xs focus:border-[#153328] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            aria-label="Filtrer par statut reçu"
            value={receivedFilter}
            onChange={(e) => setReceivedFilter(e.target.value as 'pending' | 'received' | 'all')}
            className="rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-2.5 py-1.5 text-xs font-semibold text-[#153328]"
          >
            <option value="all">Tous ({yearItems.length})</option>
            <option value="pending">À recevoir ({yearItems.filter((i) => !i.received).length})</option>
            <option value="received">Reçus ({yearItems.filter((i) => i.received).length})</option>
          </select>
        </div>
      </div>

      {/* Anti-spoiler indicator */}
      {activeWishlist && spoilerProtected && (
        <div className="flex items-center gap-2 rounded-xl border border-[#c69c46]/35 bg-[#f6eedb]/70 px-3.5 py-2 text-xs text-[#6f5016]">
          <ShieldAlert className="h-4 w-4 shrink-0 text-[#c69c46]" />
          <span>
            Mode anti-surprise actif : les réservations de vos proches sur la liste{' '}
            <strong>{activeWishlist.recipientName}</strong> restent masquées. Vous pouvez ajouter/modifier des envies et cocher « Reçu » après Noël.
          </span>
        </div>
      )}

      {showBookNotice && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#8c2736]/25 border-l-4 border-l-[#8c2736] bg-[#f7e9eb] px-4 py-3 text-xs text-[#5a1822]">
          <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#8c2736]" />
          <div>
            <strong>Librairie indépendante :</strong> les liens sur les livres servent de référence (titre, édition, ISBN), privilégiez l&apos;achat en librairie indépendante.
          </div>
        </div>
      )}

      {/* Items grid */}
      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#e5dccf] bg-white/60 p-8 text-center">
          <p className="text-sm text-[#626b66]">
            Aucune envie dans cette vue pour Noël {activeYear}.
          </p>
          {activeWishlist && canEdit && (
            <button
              type="button"
              onClick={() => onAddItem(activeWishlist)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#153328] px-4 py-2 text-xs font-semibold text-white hover:bg-[#20493a]"
            >
              <Plus className="h-4 w-4" />
              Ajouter une première envie
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item) => (
            <GiftCard
              key={item.id}
              item={item}
              canEdit={canEdit}
              canMarkReceived={canReceived}
              canReserve={canReserveThis}
              spoilerProtected={spoilerProtected}
              reservation={activeReservations[item.id] || null}
              currentUid={currentUid}
              currentHouseholdId={household.id}
              onToggleReceived={(it) => activeWishlist && onToggleReceived(activeWishlist, it)}
              onEdit={(it) => activeWishlist && onEditItem(activeWishlist, it)}
              onDelete={(it) => activeWishlist && onDeleteItem(activeWishlist, it)}
              onReserveAndTrack={(it) => activeWishlist && onReserveAndTrack(activeWishlist, it)}
              onUnreserve={(it) => activeWishlist && onUnreserve(activeWishlist, it)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
