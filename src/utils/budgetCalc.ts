import type { PurchaseEntry, PurchaseStatus } from '../types';

export const PURCHASE_STATUS_LABELS: Record<PurchaseStatus, string> = {
  idea: 'Idée',
  to_buy: 'À acheter',
  ordered: 'Commandé',
  bought: 'Acheté',
  wrapped: 'Emballé',
  given: 'Offert',
};

export const PURCHASE_STATUS_ORDER: PurchaseStatus[] = [
  'idea',
  'to_buy',
  'ordered',
  'bought',
  'wrapped',
  'given',
];

export const COMMITTED_STATUSES: PurchaseStatus[] = ['ordered', 'bought', 'wrapped', 'given'];
export const COMPLETED_STATUSES: PurchaseStatus[] = ['bought', 'wrapped', 'given'];

export interface BudgetKPIs {
  targetBudget: number;
  totalEstimatedAll: number;
  totalCommitted: number;
  totalBought: number;
  totalSecretCommitted: number;
  remainingBudget: number;
  progressPct: number;
  totalCount: number;
  completedCount: number;
  secretCount: number;
}

export function computeBudgetKPIs(
  purchases: PurchaseEntry[],
  year: number,
  targetBudget: number,
): BudgetKPIs {
  const yearItems = purchases.filter((p) => p.year === year);
  const safeTarget = Math.max(0, Number(targetBudget) || 0);

  let totalEstimatedAll = 0;
  let totalCommitted = 0;
  let totalBought = 0;
  let totalSecretCommitted = 0;
  let completedCount = 0;
  let secretCount = 0;

  for (const item of yearItems) {
    const price = item.price !== null && !Number.isNaN(item.price) ? Math.max(0, item.price) : 0;
    totalEstimatedAll += price;

    if (COMMITTED_STATUSES.includes(item.status)) {
      totalCommitted += price;
      if (item.isSecret) {
        totalSecretCommitted += price;
      }
    }
    if (COMPLETED_STATUSES.includes(item.status)) {
      totalBought += price;
      completedCount++;
    }
    if (item.isSecret) {
      secretCount++;
    }
  }

  const remainingBudget = safeTarget - totalCommitted;
  const progressPct =
    safeTarget > 0 ? Math.min(100, Math.round((totalCommitted / safeTarget) * 100)) : 0;

  return {
    targetBudget: safeTarget,
    totalEstimatedAll: Math.round(totalEstimatedAll * 100) / 100,
    totalCommitted: Math.round(totalCommitted * 100) / 100,
    totalBought: Math.round(totalBought * 100) / 100,
    totalSecretCommitted: Math.round(totalSecretCommitted * 100) / 100,
    remainingBudget: Math.round(remainingBudget * 100) / 100,
    progressPct,
    totalCount: yearItems.length,
    completedCount,
    secretCount,
  };
}

export function formatEuro(value: number | null | undefined): string {
  const num = Number(value) || 0;
  const isWhole = Math.abs(num - Math.round(num)) < 0.005;
  return `${num.toLocaleString('fr-FR', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  })} €`;
}

export interface BudgetExportOptions {
  year: number;
  familyFilter: string;
  includePrices: boolean;
  includeStatuses: boolean;
  includeNotes: boolean;
  includeSecret: boolean;
}

export function filterPurchasesForExport(
  purchases: PurchaseEntry[],
  opts: BudgetExportOptions,
): PurchaseEntry[] {
  return purchases.filter((p) => {
    if (p.year !== opts.year) return false;
    if (!opts.includeSecret && p.isSecret) return false;
    if (opts.familyFilter !== 'all' && p.familyLabel !== opts.familyFilter) return false;
    return true;
  });
}

export function buildBudgetExportText(
  purchases: PurchaseEntry[],
  targetBudget: number,
  opts: BudgetExportOptions,
): string {
  const entries = filterPurchasesForExport(purchases, opts);
  const kpis = computeBudgetKPIs(entries, opts.year, targetBudget);
  const lines: string[] = [];

  lines.push(`*SUIVI CADEAUX DE NOËL ${opts.year}*`);
  if (opts.familyFilter !== 'all') {
    lines.push(`Famille / Cercle : ${opts.familyFilter}`);
  }
  if (opts.includePrices && targetBudget > 0) {
    lines.push(
      `Budget cible : ${formatEuro(targetBudget)} | Engagé : ${formatEuro(kpis.totalCommitted)} | Reste : ${formatEuro(kpis.remainingBudget)}`,
    );
  }
  lines.push(`Cadeaux gérés : ${kpis.completedCount}/${kpis.totalCount} achetés/offerts`);
  lines.push('');

  const byFamily = new Map<string, PurchaseEntry[]>();
  for (const entry of entries) {
    const fam = entry.familyLabel || 'Autre';
    const arr = byFamily.get(fam) || [];
    arr.push(entry);
    byFamily.set(fam, arr);
  }

  for (const [family, list] of byFamily.entries()) {
    lines.push(`== ${family.toUpperCase()} ==`);
    for (const item of list) {
      const statusStr = opts.includeStatuses ? `[${PURCHASE_STATUS_LABELS[item.status]}] ` : '';
      const priceStr = opts.includePrices && item.price !== null ? ` — ${formatEuro(item.price)}` : '';
      const secretStr = item.isSecret ? ' (Secret)' : '';
      const noteStr = opts.includeNotes && item.notes ? ` (${item.notes})` : '';
      lines.push(`• ${statusStr}${item.recipientName} : ${item.title}${priceStr}${secretStr}${noteStr}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}

export function buildBudgetExportCsv(
  purchases: PurchaseEntry[],
  opts: BudgetExportOptions,
): string {
  const entries = filterPurchasesForExport(purchases, opts);
  const headers = [
    'Année',
    'Famille / Cercle',
    'Foyer / Sous-famille',
    'Destinataire',
    'Cadeau',
    ...(opts.includePrices ? ['Prix (€)'] : []),
    ...(opts.includeStatuses ? ['Statut'] : []),
    'Secret',
    ...(opts.includeNotes ? ['Notes'] : []),
    'Lien',
  ];

  const escapeCsv = (val: string | number | boolean | null | undefined): string => {
    const str = String(val ?? '');
    if (/[;"\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = entries.map((e) => [
    e.year,
    e.familyLabel || '',
    e.subfamilyLabel || '',
    e.recipientName,
    e.title,
    ...(opts.includePrices ? [e.price !== null ? e.price.toFixed(2).replace('.', ',') : ''] : []),
    ...(opts.includeStatuses ? [PURCHASE_STATUS_LABELS[e.status]] : []),
    e.isSecret ? 'Oui' : 'Non',
    ...(opts.includeNotes ? [e.notes || ''] : []),
    e.url || '',
  ]);

  const bom = '\uFEFF';
  return bom + [headers, ...rows].map((row) => row.map(escapeCsv).join(';')).join('\r\n');
}

export function buildBudgetExportHtml(
  purchases: PurchaseEntry[],
  targetBudget: number,
  opts: BudgetExportOptions,
): string {
  const entries = filterPurchasesForExport(purchases, opts);
  const kpis = computeBudgetKPIs(entries, opts.year, targetBudget);
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const rowsHtml = entries
    .map(
      (e) => `<tr>
      <td>${esc(e.familyLabel || '—')}</td>
      <td>${esc(e.subfamilyLabel || '—')}</td>
      <td><strong>${esc(e.recipientName)}</strong></td>
      <td>${esc(e.title)}${e.isSecret ? ' <em>(Secret)</em>' : ''}</td>
      ${opts.includePrices ? `<td style="text-align:right">${e.price !== null ? esc(formatEuro(e.price)) : '—'}</td>` : ''}
      ${opts.includeStatuses ? `<td>${esc(PURCHASE_STATUS_LABELS[e.status])}</td>` : ''}
      ${opts.includeNotes ? `<td>${esc(e.notes || '')}</td>` : ''}
    </tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>Budget Cadeaux Noël ${opts.year}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1f2421; margin: 2rem; background: #faf6f0; }
    h1 { color: #153328; margin-bottom: 0.25rem; }
    .meta { color: #626b66; margin-bottom: 1.5rem; font-size: 0.9rem; }
    .kpis { display: flex; gap: 1rem; flex-wrap: wrap; margin-bottom: 1.5rem; }
    .kpi { background: #fff; border: 1px solid #e5dccf; border-radius: 12px; padding: 0.75rem 1rem; min-width: 150px; }
    .kpi-label { font-size: 0.75rem; color: #626b66; text-transform: uppercase; }
    .kpi-val { font-size: 1.2rem; font-weight: 700; color: #153328; }
    table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #e5dccf; }
    th, td { border-bottom: 1px solid #e5dccf; padding: 0.55rem 0.75rem; text-align: left; font-size: 0.88rem; }
    th { background: #153328; color: #fff; }
    @media print { body { background: #fff; margin: 0.5cm; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:1rem;">
    <button onclick="window.print()" style="padding:0.5rem 1rem;background:#153328;color:#fff;border:none;border-radius:8px;cursor:pointer;">Imprimer / PDF</button>
  </div>
  <h1>Suivi &amp; Budget Cadeaux — Noël ${opts.year}</h1>
  <div class="meta">Exporté le ${esc(new Date().toLocaleDateString('fr-FR'))}</div>
  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Budget cible</div><div class="kpi-val">${esc(formatEuro(kpis.targetBudget))}</div></div>
    <div class="kpi"><div class="kpi-label">Engagé</div><div class="kpi-val">${esc(formatEuro(kpis.totalCommitted))}</div></div>
    <div class="kpi"><div class="kpi-label">Reste</div><div class="kpi-val">${esc(formatEuro(kpis.remainingBudget))}</div></div>
    <div class="kpi"><div class="kpi-label">Achetés</div><div class="kpi-val">${kpis.completedCount} / ${kpis.totalCount}</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Famille</th>
        <th>Foyer</th>
        <th>Destinataire</th>
        <th>Cadeau</th>
        ${opts.includePrices ? '<th style="text-align:right">Prix</th>' : ''}
        ${opts.includeStatuses ? '<th>Statut</th>' : ''}
        ${opts.includeNotes ? '<th>Notes</th>' : ''}
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;
}
