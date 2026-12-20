import { useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Circle, Household, PurchaseEntry, PurchaseStatus } from '../types';
import {
  computeBudgetKPIs,
  formatEuro,
  PURCHASE_STATUS_LABELS,
  PURCHASE_STATUS_ORDER,
} from '../utils/budgetCalc';
import { BudgetExportModal } from './BudgetExportModal';

interface BudgetTrackerViewProps {
  household: Household;
  circles: Circle[];
  purchases: PurchaseEntry[];
  activeYear: number;
  currentUid: string;
  onUpdateTargetBudget: (year: number, amount: number) => Promise<void> | void;
  onOpenAddPurchase: () => void;
  onOpenEditPurchase: (entry: PurchaseEntry) => void;
  onSavePurchase: (entry: PurchaseEntry, previousWasSecret?: boolean) => Promise<void> | void;
  onDeletePurchase: (entry: PurchaseEntry) => Promise<void> | void;
}

export function BudgetTrackerView({
  household,
  circles,
  purchases,
  activeYear,
  currentUid,
  onUpdateTargetBudget,
  onOpenAddPurchase,
  onOpenEditPurchase,
  onSavePurchase,
  onDeletePurchase,
}: BudgetTrackerViewProps) {
  const targetBudget = household.budgetsByYear?.[String(activeYear)] ?? 0;

  const [familyFilter, setFamilyFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PurchaseStatus>('all');
  const [secretOnly, setSecretOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [exportOpen, setExportOpen] = useState(false);

  const kpis = useMemo(
    () => computeBudgetKPIs(purchases, activeYear, targetBudget),
    [purchases, activeYear, targetBudget],
  );

  const families = useMemo(() => {
    const set = new Set<string>(circles.map((c) => c.name));
    set.add(household.name);
    for (const p of purchases) {
      if (p.year === activeYear && p.familyLabel) set.add(p.familyLabel);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [circles, household.name, purchases, activeYear]);

  const filteredPurchases = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return purchases.filter((p) => {
      if (p.year !== activeYear) return false;
      if (familyFilter !== 'all' && p.familyLabel !== familyFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (secretOnly && !p.isSecret) return false;
      if (q) {
        const hay = `${p.recipientName} ${p.title} ${p.notes} ${p.familyLabel} ${p.subfamilyLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [purchases, activeYear, familyFilter, statusFilter, secretOnly, searchTerm]);

  return (
    <div className="space-y-5">
      {/* Privacy banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#153328]/20 bg-[#153328]/5 px-4 py-2.5 text-xs text-[#153328]">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 shrink-0 text-[#153328]" />
          <span>
            <strong>Espace privé du foyer ({household.name}) :</strong> les autres cercles familiaux ne voient jamais votre budget ni vos achats. Les cadeaux marqués <strong>Secret</strong> restent strictement invisibles pour votre conjoint.
          </span>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#e5dccf] bg-white p-4 shadow-xs">
          <label htmlFor="target-budget-input" className="block text-[11px] font-bold uppercase tracking-wider text-[#626b66]">
            Budget cible {activeYear} (€)
          </label>
          <input
            id="target-budget-input"
            type="number"
            min={0}
            max={1000000}
            step="10"
            value={targetBudget}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              void onUpdateTargetBudget(activeYear, Number.isNaN(val) ? 0 : Math.max(0, val));
            }}
            className="mt-1.5 w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-1.5 text-xl font-bold text-[#153328] focus:border-[#153328] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="rounded-2xl border border-[#e5dccf] bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#626b66]">
            Engagé (commandé + acheté)
          </div>
          <div className="mt-1 text-2xl font-bold text-[#153328]">
            {formatEuro(kpis.totalCommitted)}
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#f3ece1]">
            <div
              className={`h-full rounded-full transition-all ${
                kpis.remainingBudget < 0 ? 'bg-[#8c2736]' : 'bg-[#153328]'
              }`}
              style={{ width: `${kpis.progressPct}%` }}
            />
          </div>
          <div className="mt-1 text-[11px] text-[#626b66]">
            {targetBudget > 0 ? `${kpis.progressPct}% du budget cible` : `Total estimé global : ${formatEuro(kpis.totalEstimatedAll)}`}
          </div>
        </div>

        <div className="rounded-2xl border border-[#e5dccf] bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#626b66]">
            Reste à dépenser
          </div>
          <div
            className={`mt-1 text-2xl font-bold ${
              kpis.remainingBudget < 0 ? 'text-[#8c2736]' : 'text-emerald-700'
            }`}
          >
            {formatEuro(kpis.remainingBudget)}
          </div>
          <div className="mt-1 text-xs text-[#626b66]">
            Dont {formatEuro(kpis.totalBought)} déjà payé/acheté
          </div>
        </div>

        <div className="rounded-2xl border border-[#e5dccf] bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#626b66]">
            Progression achats
          </div>
          <div className="mt-1 text-2xl font-bold text-[#153328]">
            {kpis.completedCount} / {kpis.totalCount}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-[#626b66]">
            <EyeOff className="h-3.5 w-3.5 text-[#8c2736]" />
            <span>
              {kpis.secretCount} secret{kpis.secretCount > 1 ? 's' : ''} ({formatEuro(kpis.totalSecretCommitted)})
            </span>
          </div>
        </div>
      </div>

      {/* Actions & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5dccf] bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#626b66]" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Rechercher..."
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] py-1.5 pl-8 pr-3 text-xs"
            />
          </div>

          <select
            aria-label="Filtrer par famille"
            value={familyFilter}
            onChange={(e) => setFamilyFilter(e.target.value)}
            className="rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-2.5 py-1.5 text-xs font-semibold text-[#153328]"
          >
            <option value="all">Toutes les familles</option>
            {families.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrer par statut"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | PurchaseStatus)}
            className="rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-2.5 py-1.5 text-xs font-semibold text-[#153328]"
          >
            <option value="all">Tous les statuts</option>
            {PURCHASE_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {PURCHASE_STATUS_LABELS[s]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSecretOnly((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              secretOnly
                ? 'border-[#8c2736] bg-[#f7e9eb] text-[#8c2736]'
                : 'border-[#e5dccf] bg-[#faf6f0] text-[#626b66]'
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" />
            Secrets uniquement
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5dccf] bg-white px-3 py-2 text-xs font-semibold text-[#153328] hover:bg-[#f3ece1]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#c69c46]" />
            Exporter
          </button>
          <button
            type="button"
            onClick={onOpenAddPurchase}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#8c2736] px-4 py-2 text-xs font-semibold text-white hover:bg-[#741f2c]"
          >
            <Plus className="h-4 w-4" />
            Ajouter un cadeau
          </button>
        </div>
      </div>

      {/* Purchases list */}
      {filteredPurchases.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#e5dccf] bg-white p-8 text-center text-sm text-[#626b66]">
          Aucun cadeau dans le suivi {activeYear}. Cliquez sur « Réserver &amp; suivre » depuis une liste ou ajoutez un cadeau manuellement.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#e5dccf] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e5dccf] bg-[#faf6f0] text-[11px] font-bold uppercase tracking-wider text-[#626b66]">
                  <th className="px-4 py-3">Destinataire</th>
                  <th className="px-4 py-3">Cadeau</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3 text-right">Prix</th>
                  <th className="px-4 py-3">Notes / Acheteur</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5dccf]/70">
                {filteredPurchases.map((entry) => {
                  const isMine = entry.buyerUid === currentUid;
                  return (
                    <tr key={entry.id} className="hover:bg-[#faf6f0]/65">
                      <td className="px-4 py-3 align-top">
                        <div className="font-bold text-[#153328]">{entry.recipientName}</div>
                        <div className="text-[11px] text-[#626b66]">
                          {[entry.familyLabel, entry.subfamilyLabel].filter(Boolean).join(' · ')}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[#1f2421]">
                          <span>{entry.title}</span>
                          {entry.isSecret && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#f7e9eb] px-2 py-0.5 text-[10px] font-bold text-[#8c2736]">
                              <EyeOff className="h-3 w-3" />
                              Secret
                            </span>
                          )}
                        </div>
                        {entry.url && (
                          <a
                            href={entry.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#153328] hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Lien marchand
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <select
                          aria-label={`Statut de ${entry.title}`}
                          value={entry.status}
                          onChange={(e) =>
                            void onSavePurchase({
                              ...entry,
                              status: e.target.value as PurchaseStatus,
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className="rounded-lg border border-[#e5dccf] bg-[#faf6f0] px-2 py-1 text-xs font-semibold text-[#153328]"
                        >
                          {PURCHASE_STATUS_ORDER.map((s) => (
                            <option key={s} value={s}>
                              {PURCHASE_STATUS_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right align-top">
                        <input
                          aria-label={`Prix de ${entry.title}`}
                          type="number"
                          min={0}
                          max={1000000}
                          step="0.01"
                          value={entry.price ?? ''}
                          placeholder="—"
                          onChange={(e) => {
                            const v = e.target.value.trim();
                            const num = v ? parseFloat(v) : null;
                            void onSavePurchase({
                              ...entry,
                              price: num !== null && !Number.isNaN(num) ? Math.max(0, num) : null,
                              updatedAt: new Date().toISOString(),
                            });
                          }}
                          className="w-20 rounded-lg border border-[#e5dccf] bg-[#faf6f0] px-2 py-1 text-right font-semibold text-[#1f2421]"
                        />
                      </td>
                      <td className="px-4 py-3 align-top text-[#626b66]">
                        {entry.notes && <div className="max-w-xs break-words">{entry.notes}</div>}
                        {entry.buyerName && (
                          <div className="mt-0.5 text-[11px] text-[#626b66]/80">
                            Suivi par {entry.buyerName}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right align-top">
                        <div className="inline-flex items-center gap-1">
                          {entry.isSecret && isMine && (
                            <button
                              type="button"
                              title="Révéler ce cadeau au foyer"
                              onClick={() =>
                                void onSavePurchase(
                                  {
                                    ...entry,
                                    isSecret: false,
                                    updatedAt: new Date().toISOString(),
                                  },
                                  true,
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#f6eedb] px-2 py-1 text-[11px] font-semibold text-[#8a631b] hover:bg-[#efe1c0]"
                            >
                              <Eye className="h-3 w-3" />
                              Révéler
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenEditPurchase(entry)}
                            aria-label={`Modifier ${entry.title}`}
                            className="rounded-lg p-1.5 text-[#626b66] hover:bg-[#f3ece1] hover:text-[#153328]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeletePurchase(entry)}
                            aria-label={`Supprimer ${entry.title}`}
                            className="rounded-lg p-1.5 text-[#8c2736] hover:bg-[#f7e9eb]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <BudgetExportModal
        open={exportOpen}
        purchases={purchases}
        activeYear={activeYear}
        targetBudget={targetBudget}
        families={families}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
}
