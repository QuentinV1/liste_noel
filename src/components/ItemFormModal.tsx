import { useEffect, useState, type FormEvent } from 'react';
import { Gift, Plus, Trash2, X } from 'lucide-react';
import type { GiftLink, GiftPriority, WishlistItem } from '../types';
import { parseEstimatedPrice } from '../utils/parseTextList';

interface ItemFormModalProps {
  open: boolean;
  recipientName: string;
  activeYear: number;
  initialItem?: WishlistItem | null;
  existingCategories: string[];
  onSave: (item: WishlistItem) => Promise<void> | void;
  onClose: () => void;
}

const DEFAULT_CATEGORIES = [
  'Cuisine',
  'Mode',
  'Activités',
  'Littérature',
  'Musique',
  'High-Tech',
  'Bricolage & Jardin',
  'Domotique',
  'Bagagerie',
  'Auto',
  'Sport',
  'Collection',
  'Jouets',
  'Animal',
  'Idée',
];

export function ItemFormModal({
  open,
  recipientName,
  activeYear,
  initialItem,
  existingCategories,
  onSave,
  onClose,
}: ItemFormModalProps) {
  const [title, setTitle] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Idée');
  const [priceText, setPriceText] = useState('');
  const [priceEstimate, setPriceEstimate] = useState('');
  const [priority, setPriority] = useState<GiftPriority | ''>('');
  const [image, setImage] = useState('');
  const [note, setNote] = useState('');
  const [links, setLinks] = useState<GiftLink[]>([{ label: 'Voir le produit', url: '' }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialItem) {
      setTitle(initialItem.title);
      setBrand(initialItem.brand || '');
      setCategory(initialItem.category || 'Idée');
      setPriceText(initialItem.priceText || '');
      setPriceEstimate(
        initialItem.priceEstimate !== null && initialItem.priceEstimate !== undefined
          ? String(initialItem.priceEstimate)
          : '',
      );
      setPriority(initialItem.priority || '');
      setImage(initialItem.image || initialItem.images?.[0]?.url || '');
      setNote(initialItem.note || '');
      setLinks(
        initialItem.links && initialItem.links.length > 0
          ? initialItem.links
          : [{ label: 'Voir le produit', url: '' }],
      );
    } else {
      setTitle('');
      setBrand('');
      setCategory(existingCategories[0] || 'Idée');
      setPriceText('');
      setPriceEstimate('');
      setPriority('');
      setImage('');
      setNote('');
      setLinks([{ label: 'Voir le produit', url: '' }]);
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, initialItem, existingCategories, onClose]);

  if (!open) return null;

  const categories = Array.from(new Set([...existingCategories, ...DEFAULT_CATEGORIES]));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Veuillez indiquer le nom de l'envie.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const parsedNum = priceEstimate.trim()
        ? parseFloat(priceEstimate.replace(',', '.'))
        : parseEstimatedPrice(priceText);
      const cleanEstimate =
        parsedNum !== null && !Number.isNaN(parsedNum) && parsedNum >= 0
          ? Math.round(parsedNum * 100) / 100
          : null;

      const cleanLinks = links
        .map((l) => ({
          label: l.label.trim() || 'Voir le lien',
          url: l.url.trim(),
          ...(l.secondary ? { secondary: true } : {}),
        }))
        .filter((l) => /^https?:\/\//i.test(l.url));

      const now = new Date().toISOString();
      const nextItem: WishlistItem = {
        id: initialItem?.id || `gift-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        year: initialItem?.year || activeYear,
        title: cleanTitle.slice(0, 240),
        brand: brand.trim().slice(0, 120),
        category: category.trim().slice(0, 80) || 'Idée',
        priceText: priceText.trim().slice(0, 60) || (cleanEstimate !== null ? `~${cleanEstimate} €` : ''),
        priceEstimate: cleanEstimate,
        note: note.trim().slice(0, 2000),
        priority: priority || undefined,
        image: image.trim().slice(0, 1500) || undefined,
        images: initialItem?.images,
        links: cleanLinks,
        received: initialItem?.received || false,
        receivedAt: initialItem?.receivedAt || null,
        receivedFrom: initialItem?.receivedFrom || null,
        createdByUid: initialItem?.createdByUid || null,
        createdAt: initialItem?.createdAt || now,
        updatedAt: now,
      };
      await onSave(nextItem);
      onClose();
    } catch (err) {
      setError((err as Error).message || "Impossible d'enregistrer cet article.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e241c]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-form-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#e5dccf] bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="item-form-title" className="flex items-center gap-2 text-base font-bold text-[#153328]">
            <Gift className="h-5 w-5 text-[#8c2736]" />
            <span>{initialItem ? 'Modifier' : 'Ajouter'} une envie — {recipientName}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-[#626b66] hover:bg-[#f3ece1] hover:text-[#153328]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="item-title" className="mb-1 block text-xs font-semibold text-[#626b66]">
              Titre du cadeau *
            </label>
            <input
              id="item-title"
              type="text"
              required
              maxLength={240}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex. Wok Alchimy, Puzzle 1000 pièces, Jouet pour le chien..."
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="item-brand" className="mb-1 block text-xs font-semibold text-[#626b66]">
                Marque / Enseigne
              </label>
              <input
                id="item-brand"
                type="text"
                maxLength={120}
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Ex. De Buyer, Fnac, Librairie..."
                className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="item-category" className="mb-1 block text-xs font-semibold text-[#626b66]">
                Catégorie
              </label>
              <input
                id="item-category"
                list="item-categories-list"
                maxLength={80}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
              />
              <datalist id="item-categories-list">
                {categories.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="item-price-text" className="mb-1 block text-xs font-semibold text-[#626b66]">
                Fourchette / Prix affiché
              </label>
              <input
                id="item-price-text"
                type="text"
                maxLength={60}
                value={priceText}
                onChange={(e) => setPriceText(e.target.value)}
                placeholder="~25 - 35 €"
                className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="item-price-est" className="mb-1 block text-xs font-semibold text-[#626b66]">
                Prix estimé (€)
              </label>
              <input
                id="item-price-est"
                type="number"
                min={0}
                max={100000}
                step="0.01"
                value={priceEstimate}
                onChange={(e) => setPriceEstimate(e.target.value)}
                placeholder="30"
                className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="item-priority" className="mb-1 block text-xs font-semibold text-[#626b66]">
                Envie / Priorité
              </label>
              <select
                id="item-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as GiftPriority | '')}
                className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
              >
                <option value="">Normale</option>
                <option value="high">Coup de cœur</option>
                <option value="medium">Moyenne</option>
                <option value="low">Bonus</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="item-image" className="mb-1 block text-xs font-semibold text-[#626b66]">
              URL de l&apos;image (optionnel)
            </label>
            <input
              id="item-image"
              type="url"
              maxLength={1500}
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#626b66]">Liens marchands</span>
              <button
                type="button"
                onClick={() => setLinks((prev) => [...prev, { label: 'Autre lien', url: '', secondary: true }])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#153328] hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Ajouter un lien
              </button>
            </div>
            <div className="space-y-2">
              {links.map((link, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={link.label}
                    onChange={(e) =>
                      setLinks((prev) => prev.map((l, i) => (i === idx ? { ...l, label: e.target.value } : l)))
                    }
                    placeholder="Libellé"
                    className="w-32 rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-2.5 py-1.5 text-xs focus:border-[#153328] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="url"
                    maxLength={1500}
                    value={link.url}
                    onChange={(e) =>
                      setLinks((prev) => prev.map((l, i) => (i === idx ? { ...l, url: e.target.value } : l)))
                    }
                    placeholder="https://..."
                    className="min-w-0 flex-1 rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-2.5 py-1.5 text-xs focus:border-[#153328] focus:bg-white focus:outline-none"
                  />
                  {links.length > 1 && (
                    <button
                      type="button"
                      aria-label="Supprimer le lien"
                      onClick={() => setLinks((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-lg p-1.5 text-[#8c2736] hover:bg-[#f7e9eb]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="item-note" className="mb-1 block text-xs font-semibold text-[#626b66]">
              Précisions (taille, coloris, magasin...)
            </label>
            <textarea
              id="item-note"
              rows={2}
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex. Taille M, coloris marron, de préférence en librairie indépendante..."
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#e5dccf] bg-white px-4 py-2 text-sm font-semibold text-[#626b66] hover:bg-[#faf6f0]"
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
