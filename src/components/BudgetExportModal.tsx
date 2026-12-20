import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, FileSpreadsheet, X } from 'lucide-react';
import type { PurchaseEntry } from '../types';
import {
  buildBudgetExportCsv,
  buildBudgetExportHtml,
  buildBudgetExportText,
  type BudgetExportOptions,
} from '../utils/budgetCalc';

interface BudgetExportModalProps {
  open: boolean;
  purchases: PurchaseEntry[];
  activeYear: number;
  targetBudget: number;
  families: string[];
  onClose: () => void;
}

export function BudgetExportModal({
  open,
  purchases,
  activeYear,
  targetBudget,
  families,
  onClose,
}: BudgetExportModalProps) {
  const [familyFilter, setFamilyFilter] = useState('all');
  const [includePrices, setIncludePrices] = useState(true);
  const [includeStatuses, setIncludeStatuses] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [includeSecret, setIncludeSecret] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const opts: BudgetExportOptions = useMemo(
    () => ({
      year: activeYear,
      familyFilter,
      includePrices,
      includeStatuses,
      includeNotes,
      includeSecret,
    }),
    [activeYear, familyFilter, includePrices, includeStatuses, includeNotes, includeSecret],
  );

  const textPreview = useMemo(
    () => buildBudgetExportText(purchases, targetBudget, opts),
    [purchases, targetBudget, opts],
  );

  if (!open) return null;

  async function handleCopyText() {
    try {
      await navigator.clipboard.writeText(textPreview);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  }

  function handleDownloadCsv() {
    const csv = buildBudgetExportCsv(purchases, opts);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `budget_noel_${activeYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleDownloadHtml() {
    const html = buildBudgetExportHtml(purchases, targetBudget, opts);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `budget_noel_${activeYear}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e241c]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="budget-export-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#e5dccf] bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="budget-export-title" className="flex items-center gap-2 text-base font-bold text-[#153328]">
            <FileSpreadsheet className="h-5 w-5 text-[#c69c46]" />
            <span>Exporter le suivi &amp; budget ({activeYear})</span>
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

        <div className="mb-3 space-y-2.5 rounded-xl border border-[#e5dccf] bg-[#faf6f0] p-3 text-xs">
          <div>
            <label htmlFor="exp-family" className="mb-1 block font-semibold text-[#626b66]">
              Famille / Cercle
            </label>
            <select
              id="exp-family"
              value={familyFilter}
              onChange={(e) => setFamilyFilter(e.target.value)}
              className="w-full rounded-lg border border-[#e5dccf] bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">Toutes les familles</option>
              {families.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-3">
            <label className="inline-flex items-center gap-1.5 font-medium text-[#1f2421]">
              <input type="checkbox" checked={includePrices} onChange={(e) => setIncludePrices(e.target.checked)} className="accent-[#153328]" />
              Prix
            </label>
            <label className="inline-flex items-center gap-1.5 font-medium text-[#1f2421]">
              <input type="checkbox" checked={includeStatuses} onChange={(e) => setIncludeStatuses(e.target.checked)} className="accent-[#153328]" />
              Statuts
            </label>
            <label className="inline-flex items-center gap-1.5 font-medium text-[#1f2421]">
              <input type="checkbox" checked={includeNotes} onChange={(e) => setIncludeNotes(e.target.checked)} className="accent-[#153328]" />
              Notes
            </label>
            <label className="inline-flex items-center gap-1.5 font-medium text-[#8c2736]">
              <input type="checkbox" checked={includeSecret} onChange={(e) => setIncludeSecret(e.target.checked)} className="accent-[#8c2736]" />
              Inclure mes cadeaux secrets
            </label>
          </div>
        </div>

        <textarea
          readOnly
          rows={8}
          value={textPreview}
          className="mb-4 w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] p-3 font-mono text-xs text-[#1f2421] focus:outline-none"
        />

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5dccf] bg-white px-3 py-2 text-xs font-semibold text-[#153328] hover:bg-[#faf6f0]"
          >
            <Download className="h-4 w-4" />
            CSV (Excel)
          </button>
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5dccf] bg-white px-3 py-2 text-xs font-semibold text-[#153328] hover:bg-[#faf6f0]"
          >
            <Download className="h-4 w-4" />
            Rapport HTML
          </button>
          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#153328] px-4 py-2 text-xs font-semibold text-white hover:bg-[#20493a]"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copié !' : 'Copier texte'}
          </button>
        </div>
      </div>
    </div>
  );
}
