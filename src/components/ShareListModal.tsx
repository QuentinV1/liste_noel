import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Eye, EyeOff, Palette, Share2, X } from 'lucide-react';
import type { Wishlist, WishlistItem } from '../types';
import {
  buildThemedWishlistHtml,
  CHRISTMAS_HTML_THEMES,
  THEME_MOOD_LABELS,
  type ChristmasThemeMood,
} from '../utils/christmasHtmlThemes';

interface ShareListModalProps {
  open: boolean;
  wishlists: Wishlist[];
  itemsByWishlist: Record<string, WishlistItem[]>;
  activeYear: number;
  householdName?: string;
  onClose: () => void;
}

const MOOD_FILTERS: Array<'all' | ChristmasThemeMood> = [
  'all',
  'traditionnel',
  'nordique',
  'luxe',
  'moderne',
  'feerie',
];

function fallbackCopyText(text: string): boolean {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ShareListModal({
  open,
  wishlists,
  itemsByWishlist,
  activeYear,
  householdName,
  onClose,
}: ShareListModalProps) {
  const [tab, setTab] = useState<'html' | 'text'>('html');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedThemeId, setSelectedThemeId] = useState<string>(CHRISTMAS_HTML_THEMES[0].id);
  const [moodFilter, setMoodFilter] = useState<'all' | ChristmasThemeMood>('all');
  const [includeImages, setIncludeImages] = useState(true);
  const [showPreview, setShowPreview] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    setSelectedIds(wishlists.map((w) => w.id));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, wishlists, onClose]);

  const selectedWishlists = useMemo(
    () => wishlists.filter((w) => selectedIds.includes(w.id)),
    [wishlists, selectedIds],
  );

  const filteredThemes = useMemo(() => {
    if (moodFilter === 'all') return CHRISTMAS_HTML_THEMES;
    return CHRISTMAS_HTML_THEMES.filter((t) => t.mood === moodFilter);
  }, [moodFilter]);

  const activeTheme = useMemo(
    () => CHRISTMAS_HTML_THEMES.find((t) => t.id === selectedThemeId) || CHRISTMAS_HTML_THEMES[0],
    [selectedThemeId],
  );

  const previewText = useMemo(() => {
    const lines: string[] = [`*LISTE DE NOËL ${activeYear}*`, ''];

    for (const wl of selectedWishlists) {
      const items = (itemsByWishlist[wl.id] || []).filter(
        (i) => i.year === activeYear && !i.received,
      );
      lines.push(`=== ${wl.recipientName.toUpperCase()} (${items.length}) ===`);
      if (items.length === 0) {
        lines.push('Aucune envie pour le moment.');
      } else {
        for (const item of items) {
          const price = item.priceText ? ` — ${item.priceText}` : '';
          const note = item.note ? ` (${item.note})` : '';
          const url = item.links?.[0]?.url ? ` : ${item.links[0].url}` : '';
          lines.push(`• ${item.title}${price}${note}${url}`);
        }
      }
      lines.push('');
    }
    return lines.join('\n').trim();
  }, [selectedWishlists, itemsByWishlist, activeYear]);

  const generatedHtml = useMemo(() => {
    if (!open || tab !== 'html') return '';
    return buildThemedWishlistHtml({
      wishlists: selectedWishlists,
      itemsByWishlist,
      activeYear,
      themeId: selectedThemeId,
      householdName,
      includeImages,
    });
  }, [open, tab, selectedWishlists, itemsByWishlist, activeYear, selectedThemeId, householdName, includeImages]);

  if (!open) return null;

  function toggleId(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(previewText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      if (fallbackCopyText(previewText)) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    }
  }

  function handleDownloadHtml() {
    const html = buildThemedWishlistHtml({
      wishlists: selectedWishlists,
      itemsByWishlist,
      activeYear,
      themeId: selectedThemeId,
      householdName,
      includeImages,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `liste_noel_${activeYear}_${selectedThemeId}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e241c]/55 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-list-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#e5dccf] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#e5dccf] px-5 py-4">
          <h2 id="share-list-title" className="flex items-center gap-2 text-base font-bold text-[#153328]">
            <Share2 className="h-5 w-5 text-[#c69c46]" />
            <span>Partager nos listes (sans réservations ni budget)</span>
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

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Recipient pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#626b66]">
              Listes incluses :
            </span>
            {wishlists.map((w) => {
              const active = selectedIds.includes(w.id);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => toggleId(w.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? 'border-[#153328] bg-[#153328] text-white'
                      : 'border-[#e5dccf] bg-[#faf6f0] text-[#626b66]'
                  }`}
                >
                  {w.recipientName}
                </button>
              );
            })}
          </div>

          {/* Mode Tabs */}
          <div className="flex gap-1 rounded-xl bg-[#f3ece1] p-1">
            <button
              type="button"
              onClick={() => setTab('html')}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === 'html' ? 'bg-white text-[#153328] shadow-xs' : 'text-[#626b66] hover:text-[#153328]'
              }`}
            >
              <Palette className="h-4 w-4 text-[#c69c46]" />
              <span>Export HTML ({CHRISTMAS_HTML_THEMES.length} thèmes)</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('text')}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === 'text' ? 'bg-white text-[#153328] shadow-xs' : 'text-[#626b66] hover:text-[#153328]'
              }`}
            >
              <Copy className="h-4 w-4 text-[#153328]" />
              <span>Texte WhatsApp / SMS</span>
            </button>
          </div>

          {tab === 'html' ? (
            <div className="space-y-4">
              {/* Mood filter pills */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {MOOD_FILTERS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMoodFilter(m)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                        moodFilter === m
                          ? 'border-[#8c2736] bg-[#f7e9eb] text-[#8c2736]'
                          : 'border-[#e5dccf] bg-white text-[#626b66] hover:bg-[#faf6f0]'
                      }`}
                    >
                      {m === 'all'
                        ? `Tous (${CHRISTMAS_HTML_THEMES.length})`
                        : THEME_MOOD_LABELS[m]}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[#153328]">
                    <input
                      type="checkbox"
                      checked={includeImages}
                      onChange={(e) => setIncludeImages(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#153328]"
                    />
                    <span>Inclure les photos</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPreview((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#e5dccf] bg-[#faf6f0] px-2.5 py-1 font-semibold text-[#153328] hover:bg-[#f3ece1]"
                  >
                    {showPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{showPreview ? 'Masquer l’aperçu' : 'Afficher l’aperçu'}</span>
                  </button>
                </div>
              </div>

              {/* 20-theme grid */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {filteredThemes.map((theme) => {
                  const active = theme.id === selectedThemeId;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setSelectedThemeId(theme.id)}
                      className={`group flex flex-col gap-1.5 rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-[#153328] bg-[#eef3f0]/70 ring-1 ring-[#153328]'
                          : 'border-[#e5dccf] bg-white hover:border-[#c69c46] hover:bg-[#faf6f0]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center overflow-hidden rounded-full border border-black/10">
                          {theme.swatch.map((color, idx) => (
                            <span
                              key={`${theme.id}-${idx}`}
                              className="h-4 w-4"
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </div>
                        {active && (
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#153328] text-white">
                            <Check className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="truncate text-xs font-bold text-[#153328]">{theme.name}</div>
                        <div className="truncate text-[10px] text-[#626b66]">{theme.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Live iframe preview */}
              {showPreview && (
                <div className="overflow-hidden rounded-xl border border-[#e5dccf] bg-[#faf6f0]">
                  <div className="flex items-center justify-between border-b border-[#e5dccf] bg-[#f3ece1] px-3 py-1.5 text-[11px] font-semibold text-[#153328]">
                    <span>Aperçu en direct — {activeTheme.name}</span>
                    <span className="text-[#626b66]">
                      Fichier : liste_noel_{activeYear}_{activeTheme.id}.html
                    </span>
                  </div>
                  <iframe
                    title="Aperçu du thème HTML"
                    srcDoc={generatedHtml}
                    sandbox="allow-scripts"
                    className="h-[340px] w-full bg-white"
                  />
                </div>
              )}
            </div>
          ) : (
            <textarea
              readOnly
              rows={11}
              value={previewText}
              aria-label="Aperçu du texte à copier"
              className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] p-3 font-mono text-xs text-[#1f2421] focus:outline-none"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#e5dccf] bg-[#faf6f0] px-5 py-3.5">
          {tab === 'html' ? (
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#153328] px-4 py-2 text-xs font-semibold text-white hover:bg-[#20493a] disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Télécharger HTML ({activeTheme.name})
            </button>
          ) : (
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#153328] px-4 py-2 text-xs font-semibold text-white hover:bg-[#20493a] disabled:opacity-50"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copié !' : 'Copier pour WhatsApp / SMS'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
