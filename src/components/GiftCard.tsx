import { useState } from 'react';
import {
  CheckCircle2,
  CircleCheck,
  ExternalLink,
  Gift,
  Heart,
  Lock,
  Pencil,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import type { ItemReservation, WishlistItem } from '../types';

interface GiftCardProps {
  item: WishlistItem;
  canEdit: boolean;
  canMarkReceived: boolean;
  canReserve: boolean;
  spoilerProtected: boolean;
  reservation?: ItemReservation | null;
  currentUid: string;
  currentHouseholdId: string;
  onToggleReceived: (item: WishlistItem) => void;
  onEdit?: (item: WishlistItem) => void;
  onDelete?: (item: WishlistItem) => void;
  onReserveAndTrack?: (item: WishlistItem) => void;
  onUnreserve?: (item: WishlistItem) => void;
}

export function GiftCard({
  item,
  canEdit,
  canMarkReceived,
  canReserve,
  spoilerProtected,
  reservation,
  currentUid,
  currentHouseholdId,
  onToggleReceived,
  onEdit,
  onDelete,
  onReserveAndTrack,
  onUnreserve,
}: GiftCardProps) {
  const [selectedImgIdx, setSelectedImgIdx] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);

  const gallery = item.images && item.images.length > 0
    ? item.images
    : item.image
      ? [{ label: item.title, url: item.image }]
      : [];

  const activeImage = gallery[selectedImgIdx]?.url || gallery[0]?.url || '';
  const priceDisplay =
    item.priceText?.trim() ||
    (item.priceEstimate !== null && item.priceEstimate !== undefined ? `~${item.priceEstimate} €` : '');

  const isReservedByMeOrHousehold = Boolean(
    reservation &&
      (reservation.reservedByUid === currentUid ||
        (currentHouseholdId && reservation.reservedByHouseholdId === currentHouseholdId)),
  );

  return (
    <article
      className={`group flex min-w-0 flex-col overflow-hidden rounded-[18px] border bg-white shadow-[0_10px_30px_-12px_rgba(21,51,40,0.12)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_38px_-14px_rgba(21,51,40,0.2)] ${
        item.received ? 'border-emerald-200 bg-emerald-50/30 opacity-85' : 'border-[#e5dccf]'
      }`}
    >
      <div className="relative flex h-48 items-center justify-center overflow-hidden border-b border-[#e5dccf] bg-white p-4">
        {activeImage && !imgFailed ? (
          <img
            src={activeImage}
            alt={item.title}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="max-h-full max-w-full object-contain transition duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-[#153328]/35">
            <Gift className="h-12 w-12 stroke-[1.5]" />
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-[#153328]/90 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs">
            {item.category || 'Idée'}
          </span>
          {item.priority === 'high' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#8c2736] px-2.5 py-0.5 text-[11px] font-semibold text-white">
              <Heart className="h-3 w-3 fill-current" />
              Coup de cœur
            </span>
          )}
        </div>

        <div className="absolute right-3 top-3 flex items-center gap-1">
          {item.received && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Reçu
            </span>
          )}
          {!item.received && !spoilerProtected && reservation && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-xs ${
                isReservedByMeOrHousehold
                  ? 'bg-[#c69c46] text-white'
                  : 'bg-[#8c2736] text-white'
              }`}
            >
              <Lock className="h-3 w-3" />
              {reservation.status === 'bought' ? 'Acheté' : 'Réservé'}
            </span>
          )}
        </div>

        {gallery.length > 1 && (
          <div className="absolute bottom-2 right-2 flex gap-1.5 rounded-xl bg-white/90 p-1 shadow-xs backdrop-blur-xs">
            {gallery.map((g, idx) => (
              <button
                key={g.url}
                type="button"
                onClick={() => {
                  setSelectedImgIdx(idx);
                  setImgFailed(false);
                }}
                className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold transition ${
                  idx === selectedImgIdx
                    ? 'bg-[#153328] text-white'
                    : 'bg-[#f3ece1] text-[#626b66] hover:text-[#153328]'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {item.brand && (
              <p className="truncate text-[11px] font-bold uppercase tracking-wider text-[#8c2736]">
                {item.brand}
              </p>
            )}
            <h3
              className={`text-[15px] font-bold leading-snug text-[#1f2421] ${
                item.received ? 'line-through decoration-[#153328]/40' : ''
              }`}
            >
              {item.title}
            </h3>
          </div>
          {priceDisplay && (
            <span className="shrink-0 rounded-lg bg-[#f6eedb] px-2 py-1 text-xs font-bold text-[#8a631b]">
              {priceDisplay}
            </span>
          )}
        </div>

        {item.note && (
          <p className="rounded-xl border border-[#e5dccf]/70 bg-[#faf6f0] px-2.5 py-1.5 text-xs text-[#626b66]">
            {item.note}
          </p>
        )}

        {item.received && item.receivedFrom && (
          <p className="text-xs font-medium text-emerald-700">
            Offert par : {item.receivedFrom}
          </p>
        )}

        {!spoilerProtected && reservation && !item.received && (
          <p className="text-xs font-medium text-[#8c2736]">
            {isReservedByMeOrHousehold
              ? `Réservé par vous / votre foyer (${reservation.reservedByName})`
              : `Déjà ${reservation.status === 'bought' ? 'acheté' : 'réservé'} par ${reservation.reservedByHouseholdName || reservation.reservedByName}`}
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
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                  l.secondary
                    ? 'border border-[#e5dccf] bg-[#faf6f0] text-[#153328] hover:bg-[#f3ece1]'
                    : 'bg-[#f3ece1] text-[#153328] hover:bg-[#e5dccf]'
                }`}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{l.label}</span>
              </a>
            ))}
          </div>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[#e5dccf]/80 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {canMarkReceived && (
              <button
                type="button"
                onClick={() => onToggleReceived(item)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  item.received
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'border border-[#e5dccf] bg-white text-[#153328] hover:border-emerald-600 hover:text-emerald-700'
                }`}
              >
                <CircleCheck className="h-3.5 w-3.5" />
                <span>{item.received ? 'Reçu' : 'Marquer reçu'}</span>
              </button>
            )}

            {canReserve && !item.received && (
              reservation ? (
                isReservedByMeOrHousehold && onUnreserve ? (
                  <button
                    type="button"
                    onClick={() => onUnreserve(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#c69c46] bg-[#f6eedb] px-3 py-1.5 text-xs font-semibold text-[#8a631b] transition hover:bg-[#efe1c0]"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Libérer</span>
                  </button>
                ) : null
              ) : (
                onReserveAndTrack && (
                  <button
                    type="button"
                    onClick={() => onReserveAndTrack(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#153328] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#20493a]"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>Réserver &amp; suivre</span>
                  </button>
                )
              )
            )}
          </div>

          {canEdit && (
            <div className="flex items-center gap-1">
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  aria-label={`Modifier ${item.title}`}
                  className="rounded-lg p-1.5 text-[#626b66] transition hover:bg-[#f3ece1] hover:text-[#153328]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(item)}
                  aria-label={`Supprimer ${item.title}`}
                  className="rounded-lg p-1.5 text-[#8c2736] transition hover:bg-[#f7e9eb]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
