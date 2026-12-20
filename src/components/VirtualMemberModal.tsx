import { useEffect, useState, type FormEvent } from 'react';
import { Baby, PawPrint, UserPlus, Users, X } from 'lucide-react';
import type { Circle, VirtualMemberKind } from '../types';

interface VirtualMemberModalProps {
  open: boolean;
  circles: Circle[];
  onAdd: (payload: {
    name: string;
    kind: VirtualMemberKind;
    note: string;
    sharedCircleIds: string[];
  }) => Promise<void> | void;
  onClose: () => void;
}

const KIND_OPTIONS: Array<{ kind: VirtualMemberKind; label: string; desc: string }> = [
  { kind: 'child', label: 'Enfant', desc: 'Liste gérée par les parents du foyer' },
  { kind: 'pet', label: 'Animal', desc: 'Chien, chat ou compagnon du foyer' },
  { kind: 'relative', label: 'Proche sans compte', desc: 'Parent ou proche géré par le foyer' },
  { kind: 'shared', label: 'Liste commune', desc: 'Cadeaux pour la maison ou le couple' },
];

export function VirtualMemberModal({
  open,
  circles,
  onAdd,
  onClose,
}: VirtualMemberModalProps) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<VirtualMemberKind>('child');
  const [note, setNote] = useState('');
  const [selectedCircles, setSelectedCircles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName('');
    setKind('child');
    setNote('');
    setSelectedCircles(circles.map((c) => c.id));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, circles, onClose]);

  if (!open) return null;

  function toggleCircle(cid: string) {
    setSelectedCircles((prev) =>
      prev.includes(cid) ? prev.filter((x) => x !== cid) : [...prev, cid],
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Indiquez un prénom ou un nom.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onAdd({
        name: name.trim(),
        kind,
        note: note.trim(),
        sharedCircleIds: selectedCircles,
      });
      onClose();
    } catch (err) {
      setError((err as Error).message || "Impossible d'ajouter ce membre.");
    } finally {
      setBusy(false);
    }
  }

  const KindIcon =
    kind === 'child' ? Baby : kind === 'pet' ? PawPrint : kind === 'shared' ? Users : UserPlus;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e241c]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vm-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#e5dccf] bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="vm-modal-title" className="flex items-center gap-2 text-base font-bold text-[#153328]">
            <KindIcon className="h-5 w-5 text-[#8c2736]" />
            <span>Ajouter un membre fictif au foyer</span>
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
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#626b66]">Type de profil</span>
            <div className="grid grid-cols-2 gap-2">
              {KIND_OPTIONS.map((opt) => (
                <button
                  key={opt.kind}
                  type="button"
                  onClick={() => setKind(opt.kind)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    kind === opt.kind
                      ? 'border-[#153328] bg-[#153328]/8 text-[#153328]'
                      : 'border-[#e5dccf] bg-[#faf6f0] text-[#626b66]'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="mt-0.5 text-[11px] opacity-80">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="vm-name" className="mb-1 block text-xs font-semibold text-[#626b66]">
              Prénom / Nom *
            </label>
            <input
              id="vm-name"
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={kind === 'pet' ? 'Ex. Pixel (Chat)' : kind === 'child' ? 'Ex. Léo' : 'Ex. Maison'}
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="vm-note" className="mb-1 block text-xs font-semibold text-[#626b66]">
              Note / Repère (taille, âge, goût...)
            </label>
            <input
              id="vm-note"
              type="text"
              maxLength={240}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex. Taille 4 ans, croquettes saumon..."
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm focus:border-[#153328] focus:bg-white focus:outline-none"
            />
          </div>

          {circles.length > 0 && (
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#626b66]">
                Partager sa liste avec ces cercles familiaux :
              </span>
              <div className="flex flex-wrap gap-1.5">
                {circles.map((c) => {
                  const active = selectedCircles.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCircle(c.id)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        active
                          ? 'border-[#153328] bg-[#153328] text-white'
                          : 'border-[#e5dccf] bg-[#faf6f0] text-[#626b66]'
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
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
              disabled={busy}
              className="rounded-xl bg-[#153328] px-4 py-2 text-sm font-semibold text-white hover:bg-[#20493a] disabled:opacity-50"
            >
              {busy ? 'Ajout...' : 'Ajouter au foyer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
