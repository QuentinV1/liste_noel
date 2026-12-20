import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { FileText, X } from 'lucide-react';
import { parseTextList } from '../utils/parseTextList';

interface ImportTextListModalProps {
  open: boolean;
  circleName?: string;
  existingSubfamilies: string[];
  onImport: (payload: {
    recipientName: string;
    subfamilyLabel: string;
    items: Array<{ title: string; price: number | null; url: string; note: string }>;
  }) => Promise<void> | void;
  onClose: () => void;
}

export function ImportTextListModal({
  open,
  circleName,
  existingSubfamilies,
  onImport,
  onClose,
}: ImportTextListModalProps) {
  const [recipientName, setRecipientName] = useState('');
  const [subfamilyLabel, setSubfamilyLabel] = useState('');
  const [rawText, setRawText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setRecipientName('');
    setSubfamilyLabel('');
    setRawText('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const parsedItems = useMemo(() => parseTextList(rawText), [rawText]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!recipientName.trim()) {
      setError('Indiquez le prénom ou nom de la personne.');
      return;
    }
    if (parsedItems.length === 0) {
      setError('Collez au moins une idée cadeau dans le champ texte.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onImport({
        recipientName: recipientName.trim(),
        subfamilyLabel: subfamilyLabel.trim() || recipientName.trim(),
        items: parsedItems,
      });
      onClose();
    } catch (err) {
      setError((err as Error).message || "Impossible d'importer la liste.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e241c]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-text-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#e5dccf] bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="import-text-title" className="flex items-center gap-2 text-base font-bold text-[#153328]">
            <FileText className="h-5 w-5 text-[#8c2736]" />
            <span>Importer une liste texte {circleName ? `— ${circleName}` : ''}</span>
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
              <label htmlFor="imp-name" className="mb-1 block text-xs font-semibold text-[#626b66]">
                Prénom / Personne *
              </label>
              <input
                id="imp-name"
                type="text"
                required
                maxLength={120}
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Ex. Mamie, Tonton..."
                className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="imp-subfamily" className="mb-1 block text-xs font-semibold text-[#626b66]">
                Foyer / Groupe
              </label>
              <input
                id="imp-subfamily"
                list="import-subfamilies-list"
                maxLength={120}
                value={subfamilyLabel}
                onChange={(e) => setSubfamilyLabel(e.target.value)}
                placeholder="Ex. Foyer Martin"
                className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
              />
              <datalist id="import-subfamilies-list">
                {existingSubfamilies.map((sf) => (
                  <option key={sf} value={sf} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label htmlFor="imp-raw" className="mb-1 block text-xs font-semibold text-[#626b66]">
              Collez la liste reçue (SMS, WhatsApp, PDF...) — 1 idée par ligne
            </label>
            <textarea
              id="imp-raw"
              rows={6}
              maxLength={10000}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={"- Bougie Diptyque ~58 € https://...\n- Pull laine (Taille M) 45 €"}
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-xs focus:border-[#153328] focus:bg-white focus:outline-none"
            />
          </div>

          {parsedItems.length > 0 && (
            <div className="rounded-xl border border-[#e5dccf] bg-[#faf6f0] p-3">
              <div className="mb-1.5 text-xs font-bold text-[#153328]">
                Aperçu détecté ({parsedItems.length} idée{parsedItems.length > 1 ? 's' : ''})
              </div>
              <ul className="max-h-36 space-y-1 overflow-y-auto text-xs text-[#1f2421]">
                {parsedItems.map((it, i) => (
                  <li key={i} className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">
                      • {it.title}
                      {it.note ? ` (${it.note})` : ''}
                    </span>
                    {it.price !== null && (
                      <span className="shrink-0 font-bold text-[#8c2736]">{it.price} €</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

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
              disabled={busy || parsedItems.length === 0}
              className="rounded-xl bg-[#153328] px-4 py-2 text-sm font-semibold text-white hover:bg-[#20493a] disabled:opacity-50"
            >
              {busy ? 'Import...' : 'Importer dans le cercle'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
