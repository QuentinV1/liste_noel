import { useEffect, useState, type FormEvent } from 'react';
import { EyeOff, ShoppingBag, X } from 'lucide-react';
import type { PurchaseEntry, PurchaseStatus } from '../types';
import { PURCHASE_STATUS_LABELS, PURCHASE_STATUS_ORDER } from '../utils/budgetCalc';

interface PurchaseFormModalProps {
  open: boolean;
  activeYear: number;
  currentUid: string;
  currentUserName: string;
  familyOptions: string[];
  initialEntry?: PurchaseEntry | null;
  onSave: (entry: PurchaseEntry, previousWasSecret?: boolean) => Promise<void> | void;
  onClose: () => void;
}

export function PurchaseFormModal({
  open,
  activeYear,
  currentUid,
  currentUserName,
  familyOptions,
  initialEntry,
  onSave,
  onClose,
}: PurchaseFormModalProps) {
  const [recipientName, setRecipientName] = useState('');
  const [familyLabel, setFamilyLabel] = useState('');
  const [subfamilyLabel, setSubfamilyLabel] = useState('');
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [status, setStatus] = useState<PurchaseStatus>('to_buy');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [isSecret, setIsSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialEntry) {
      setRecipientName(initialEntry.recipientName);
      setFamilyLabel(initialEntry.familyLabel || '');
      setSubfamilyLabel(initialEntry.subfamilyLabel || '');
      setTitle(initialEntry.title);
      setPrice(initialEntry.price !== null ? String(initialEntry.price) : '');
      setStatus(initialEntry.status);
      setUrl(initialEntry.url || '');
      setNotes(initialEntry.notes || '');
      setIsSecret(Boolean(initialEntry.isSecret));
    } else {
      setRecipientName('');
      setFamilyLabel('');
      setSubfamilyLabel('');
      setTitle('');
      setPrice('');
      setStatus('to_buy');
      setUrl('');
      setNotes('');
      setIsSecret(false);
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, initialEntry, familyOptions, onClose]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!recipientName.trim() || !title.trim()) {
      setError('Destinataire et nom du cadeau sont requis.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const parsedPrice = price.trim() ? parseFloat(price.replace(',', '.')) : null;
      const cleanPrice =
        parsedPrice !== null && !Number.isNaN(parsedPrice) && parsedPrice >= 0
          ? Math.round(parsedPrice * 100) / 100
          : null;

      const now = new Date().toISOString();
      const entry: PurchaseEntry = {
        id: initialEntry?.id || `buy-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        year: initialEntry?.year || activeYear,
        recipientName: recipientName.trim().slice(0, 120),
        familyLabel: familyLabel.trim().slice(0, 100),
        subfamilyLabel: subfamilyLabel.trim().slice(0, 120),
        title: title.trim().slice(0, 200),
        price: cleanPrice,
        status,
        url: url.trim().slice(0, 1500),
        notes: notes.trim().slice(0, 2000),
        buyerUid: initialEntry?.buyerUid || currentUid,
        buyerName: initialEntry?.buyerName || currentUserName,
        isSecret,
        wishlistId: initialEntry?.wishlistId || null,
        wishlistItemId: initialEntry?.wishlistItemId || null,
        circleId: initialEntry?.circleId || null,
        createdAt: initialEntry?.createdAt || now,
        updatedAt: now,
      };
      await onSave(entry, initialEntry?.isSecret);
      onClose();
    } catch (err) {
      setError((err as Error).message || "Impossible d'enregistrer cet achat.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e241c]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="purchase-form-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#e5dccf] bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="purchase-form-title" className="flex items-center gap-2 text-base font-bold text-[#153328]">
            <ShoppingBag className="h-5 w-5 text-[#8c2736]" />
            <span>{initialEntry ? 'Modifier un cadeau' : 'Ajouter un cadeau au suivi'}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-[#626b66] hover:bg-[#f3ece1]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pur-recipient" className="mb-1 block text-xs font-semibold text-[#626b66]">
                Destinataire *
              </label>
              <input
                id="pur-recipient"
                type="text"
                required
                maxLength={120}
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Ex. Prénom..."
                className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="pur-family" className="mb-1 block text-xs font-semibold text-[#626b66]">
                Cercle / Famille
              </label>
              <input
                id="pur-family"
                list="pur-family-list"
                maxLength={100}
                value={familyLabel}
                onChange={(e) => setFamilyLabel(e.target.value)}
                placeholder="Ex. Famille, Foyer..."
                className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
              />
              <datalist id="pur-family-list">
                {familyOptions.map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label htmlFor="pur-title" className="mb-1 block text-xs font-semibold text-[#626b66]">
              Cadeau *
            </label>
            <input
              id="pur-title"
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex. Livre, pull, ustensile..."
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="pur-price" className="mb-1 block text-xs font-semibold text-[#626b66]">
                Prix (€)
              </label>
              <input
                id="pur-price"
                type="number"
                min={0}
                max={1000000}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="45"
                className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="pur-status" className="mb-1 block text-xs font-semibold text-[#626b66]">
                Statut
              </label>
              <select
                id="pur-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as PurchaseStatus)}
                className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
              >
                {PURCHASE_STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {PURCHASE_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pur-subfamily" className="mb-1 block text-xs font-semibold text-[#626b66]">
                Sous-groupe
              </label>
              <input
                id="pur-subfamily"
                type="text"
                maxLength={120}
                value={subfamilyLabel}
                onChange={(e) => setSubfamilyLabel(e.target.value)}
                placeholder="Optionnel"
                className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pur-url" className="mb-1 block text-xs font-semibold text-[#626b66]">
              Lien marchand (optionnel)
            </label>
            <input
              id="pur-url"
              type="url"
              maxLength={1500}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pur-notes" className="mb-1 block text-xs font-semibold text-[#626b66]">
              Notes (magasin, taille, emballage...)
            </label>
            <textarea
              id="pur-notes"
              rows={2}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#c69c46]/45 bg-[#f6eedb]/55 p-3">
            <input
              type="checkbox"
              checked={isSecret}
              onChange={(e) => setIsSecret(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#8c2736]"
            />
            <div className="text-xs">
              <div className="flex items-center gap-1.5 font-bold text-[#153328]">
                <EyeOff className="h-3.5 w-3.5 text-[#8c2736]" />
                <span>Cadeau secret (masqué au conjoint)</span>
              </div>
              <p className="mt-0.5 text-[#626b66]">
                Stocké dans votre coffre privé Firestore : visible uniquement par votre compte pour ne pas gâcher la surprise. Vous pourrez le révéler au foyer après Noël.
              </p>
            </div>
          </label>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#e5dccf] bg-white px-4 py-2 text-sm font-semibold text-[#626b66]"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#153328] px-5 py-2 text-sm font-semibold text-white hover:bg-[#20493a] disabled:opacity-50"
            >
              {busy ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
