import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  Link2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { Household, PublicShareConfig, Wishlist, WishlistItem } from '../types';
import {
  buildPublicShareUrl,
  generatePublicShareToken,
  hashSharePin,
  isPublicShareExpired,
} from '../utils/publicShareUtils';

interface PublicShareModalProps {
  open: boolean;
  household: Household;
  wishlists: Wishlist[];
  itemsByWishlist: Record<string, WishlistItem[]>;
  activeYear: number;
  existingConfig: PublicShareConfig | null;
  isCloudMode: boolean;
  onSaveConfig: (
    config: PublicShareConfig,
    previousToken?: string | null,
  ) => Promise<void>;
  onToggleActive: (token: string, active: boolean) => Promise<void>;
  onRevokeShare: (token: string) => Promise<void>;
  onOpenPreview: (token: string) => void;
  onClose: () => void;
}

function fallbackCopyText(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function PublicShareModal({
  open,
  household,
  wishlists,
  itemsByWishlist,
  activeYear,
  existingConfig,
  isCloudMode,
  onSaveConfig,
  onToggleActive,
  onRevokeShare,
  onOpenPreview,
  onClose,
}: PublicShareModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [year, setYear] = useState(activeYear);
  const [showClaimerName, setShowClaimerName] = useState(true);
  const [expiresAt, setExpiresAt] = useState('');
  const [introMessage, setIntroMessage] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [clearPin, setClearPin] = useState(false);

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const qrWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setErr(null);
    setInfo(null);
    setCopiedLink(false);
    setCopiedMsg(false);
    setPinInput('');
    setClearPin(false);
    if (existingConfig) {
      setSelectedIds(existingConfig.wishlistIds || wishlists.map((w) => w.id));
      setYear(existingConfig.year || activeYear);
      setShowClaimerName(existingConfig.showClaimerNameToGuests);
      setExpiresAt(existingConfig.expiresAt || '');
      setIntroMessage(existingConfig.introMessage || '');
    } else {
      setSelectedIds(wishlists.map((w) => w.id));
      setYear(activeYear);
      setShowClaimerName(true);
      setExpiresAt('');
      setIntroMessage('');
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, existingConfig, wishlists, activeYear, onClose]);

  const shareUrl = useMemo(
    () => (existingConfig ? buildPublicShareUrl(existingConfig.token, false) : ''),
    [existingConfig],
  );

  const totalMirroredItems = useMemo(() => {
    let count = 0;
    for (const wl of wishlists) {
      if (!selectedIds.includes(wl.id)) continue;
      count += (itemsByWishlist[wl.id] || []).filter((i) => i.year === year && !i.received).length;
    }
    return count;
  }, [wishlists, selectedIds, itemsByWishlist, year]);

  if (!open) return null;

  const isExpired = existingConfig ? isPublicShareExpired(existingConfig.expiresAt) : false;

  function toggleWishlist(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function buildConfig(token: string, preserveCreatedAt?: string): Promise<PublicShareConfig> {
    const now = new Date().toISOString();
    const chosen = wishlists.filter((w) => selectedIds.includes(w.id));
    let pinHash: string | null = existingConfig?.pinHash || null;
    let hasPin = Boolean(existingConfig?.hasPin && existingConfig?.pinHash);

    if (clearPin) {
      pinHash = null;
      hasPin = false;
    } else if (pinInput.trim()) {
      pinHash = await hashSharePin(token, pinInput.trim());
      hasPin = true;
    } else if (existingConfig && token !== existingConfig.token && existingConfig.hasPin) {
      // Token rotated without re-entering PIN: clear PIN so it isn't hashed against the old token
      pinHash = null;
      hasPin = false;
    }

    const sharedCircleIds = Array.from(
      new Set([
        ...(household.circleIds || []),
        ...chosen.flatMap((w) => w.sharedCircleIds || []),
      ]),
    );

    return {
      token,
      householdId: household.id,
      householdName: household.name,
      ownerUids: household.memberUids,
      sharedCircleIds,
      year,
      wishlistIds: chosen.map((w) => w.id),
      lists: chosen.map((w) => ({
        wishlistId: w.id,
        recipientName: w.recipientName,
        memberKind: w.memberKind,
      })),
      active: existingConfig ? existingConfig.active : true,
      showClaimerNameToGuests: showClaimerName,
      pinHash,
      hasPin,
      expiresAt: expiresAt.trim() || null,
      introMessage: introMessage.trim().slice(0, 500),
      createdAt: preserveCreatedAt || now,
      updatedAt: now,
    };
  }

  async function handleSave(rotate = false) {
    if (selectedIds.length === 0) {
      setErr('Sélectionnez au moins une liste à partager.');
      return;
    }
    if (
      rotate &&
      !window.confirm(
        'Renouveler le lien désactivera immédiatement l’ancien lien envoyé aux invités. Continuer ?',
      )
    ) {
      return;
    }
    setBusy(true);
    setErr(null);
    setInfo(null);
    try {
      const nextToken = rotate || !existingConfig ? generatePublicShareToken(40) : existingConfig.token;
      const cfg = await buildConfig(
        nextToken,
        rotate ? undefined : existingConfig?.createdAt,
      );
      await onSaveConfig(cfg, rotate ? existingConfig?.token : null);
      setPinInput('');
      setClearPin(false);
      setInfo(
        rotate
          ? 'Nouveau lien généré ! L’ancien lien a été révoqué.'
          : existingConfig
            ? 'Lien invité mis à jour et idées synchronisées.'
            : 'Lien invité créé et prêt à être partagé !',
      );
    } catch (e) {
      setErr((e as Error).message || 'Erreur lors de la sauvegarde du lien invité.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive() {
    if (!existingConfig) return;
    setBusy(true);
    setErr(null);
    setInfo(null);
    try {
      await onToggleActive(existingConfig.token, !existingConfig.active);
      setInfo(existingConfig.active ? 'Lien mis en pause.' : 'Lien réactivé.');
    } catch (e) {
      setErr((e as Error).message || 'Impossible de modifier le statut.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke() {
    if (!existingConfig) return;
    if (
      !window.confirm(
        'Révoquer et supprimer ce lien invité ? Les proches ne pourront plus y accéder.',
      )
    ) {
      return;
    }
    setBusy(true);
    setErr(null);
    setInfo(null);
    try {
      await onRevokeShare(existingConfig.token);
      setInfo('Lien invité révoqué.');
    } catch (e) {
      setErr((e as Error).message || 'Impossible de révoquer le lien.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyText(text: string, kind: 'link' | 'msg') {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = fallbackCopyText(text);
    }
    if (ok) {
      if (kind === 'link') {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      } else {
        setCopiedMsg(true);
        setTimeout(() => setCopiedMsg(false), 2000);
      }
    }
  }

  function handleDownloadQr() {
    const svg = qrWrapRef.current?.querySelector('svg');
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qr_liste_noel_${year}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const whatsappInviteMessage = existingConfig
    ? `Voici le lien pour consulter nos listes de Noël ${existingConfig.year} (sans inscription) et réserver une idée cadeau : ${shareUrl}`
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e241c]/55 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="public-share-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#e5dccf] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#e5dccf] px-5 py-4">
          <div>
            <h2 id="public-share-title" className="flex items-center gap-2 text-base font-bold text-[#153328]">
              <Link2 className="h-5 w-5 text-[#c69c46]" />
              <span>Lien invité — Mode Liste de naissance</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#626b66]">
              Partagez vos listes sans inscription, avec anti-spoiler total garanti côté serveur.
            </p>
          </div>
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
          {!isCloudMode && (
            <div className="rounded-xl border border-[#c69c46]/40 bg-[#f6eedb] px-3.5 py-2.5 text-xs text-[#6f5016]">
              <strong>Mode local hors-ligne :</strong> le lien généré fonctionne sur ce navigateur pour tester l&apos;expérience invité. Connectez-vous au Cloud pour envoyer un vrai lien multi-appareils à vos proches.
            </div>
          )}

          {err && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
              {err}
            </div>
          )}
          {info && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-700">
              {info}
            </div>
          )}

          {/* Anti-spoiler assurance */}
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              <strong>Anti-spoiler strict :</strong> les réservations effectuées par vos invités ne sont jamais affichées ni lisibles depuis votre foyer. Vous pouvez vérifier le rendu avec le bouton <strong>Aperçu invité (sans réservations)</strong>.
            </span>
          </div>

          {/* Active Link Summary + QR */}
          {existingConfig && (
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#e5dccf] bg-[#faf6f0] p-4 sm:grid-cols-[1fr_auto]">
              <div className="min-w-0 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      !existingConfig.active
                        ? 'bg-amber-100 text-amber-800'
                        : isExpired
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {!existingConfig.active ? 'En pause' : isExpired ? 'Expiré' : 'Actif'}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#153328]">
                    Noël {existingConfig.year}
                  </span>
                  {existingConfig.hasPin && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#f6eedb] px-2.5 py-0.5 text-[11px] font-semibold text-[#8a631b]">
                      <KeyRound className="h-3 w-3" />
                      Protégé par code PIN
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    aria-label="Lien invité public"
                    className="min-w-0 flex-1 rounded-xl border border-[#e5dccf] bg-white px-3 py-2 font-mono text-xs text-[#153328]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyText(shareUrl, 'link')}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#153328] px-3 py-2 text-xs font-semibold text-white hover:bg-[#20493a]"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedLink ? 'Copié' : 'Copier'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyText(whatsappInviteMessage, 'msg')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5dccf] bg-white px-3 py-1.5 text-xs font-semibold text-[#153328] hover:bg-[#f3ece1]"
                  >
                    {copiedMsg ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedMsg ? 'Message copié !' : 'Copier message WhatsApp / SMS'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPreview(existingConfig.token)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#c69c46] bg-[#f6eedb] px-3 py-1.5 text-xs font-semibold text-[#8a631b] hover:bg-[#efe1c0]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Aperçu invité (sans réservations)
                  </button>
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-[#e5dccf] bg-white px-3 py-1.5 text-xs font-semibold text-[#626b66] hover:text-[#153328]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Ouvrir le lien
                  </a>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleToggleActive()}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#e5dccf] bg-white px-3 py-1.5 text-xs font-semibold text-[#153328] hover:bg-[#f3ece1] disabled:opacity-50"
                  >
                    {existingConfig.active ? (
                      <>
                        <PauseCircle className="h-3.5 w-3.5 text-amber-600" />
                        Mettre en pause
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-3.5 w-3.5 text-emerald-600" />
                        Réactiver
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSave(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#e5dccf] bg-white px-3 py-1.5 text-xs font-semibold text-[#153328] hover:bg-[#f3ece1] disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-[#153328]" />
                    Renouveler le lien
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRevoke()}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Révoquer
                  </button>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-[#e5dccf] bg-white p-3">
                <div ref={qrWrapRef} className="rounded-lg bg-white p-1">
                  <QRCodeSVG
                    value={shareUrl}
                    size={124}
                    bgColor="#ffffff"
                    fgColor="#153328"
                    level="M"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#f3ece1] px-2.5 py-1 text-[11px] font-semibold text-[#153328] hover:bg-[#e5dccf]"
                >
                  <Download className="h-3 w-3" />
                  Télécharger QR
                </button>
              </div>
            </div>
          )}

          {/* Configuration form */}
          <div className="space-y-4 rounded-2xl border border-[#e5dccf] bg-white p-4">
            <h3 className="text-sm font-bold text-[#153328]">
              {existingConfig ? 'Paramètres du partage' : 'Configurer votre lien invité'}
            </h3>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#626b66]">
                  Listes visibles par les invités ({selectedIds.length})
                </span>
                <span className="font-semibold text-[#153328]">
                  {totalMirroredItems} idée{totalMirroredItems > 1 ? 's' : ''} synchronisée{totalMirroredItems > 1 ? 's' : ''}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {wishlists.map((wl) => {
                  const checked = selectedIds.includes(wl.id);
                  const count = (itemsByWishlist[wl.id] || []).filter(
                    (i) => i.year === year && !i.received,
                  ).length;
                  return (
                    <label
                      key={wl.id}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        checked
                          ? 'border-[#153328] bg-[#153328] text-white'
                          : 'border-[#e5dccf] bg-[#faf6f0] text-[#626b66]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleWishlist(wl.id)}
                        className="sr-only"
                      />
                      <span>{wl.recipientName}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                          checked ? 'bg-white/20 text-white' : 'bg-white text-[#153328]'
                        }`}
                      >
                        {count}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="ps-year" className="mb-1 block text-xs font-semibold text-[#626b66]">
                  Année partagée
                </label>
                <input
                  id="ps-year"
                  type="number"
                  min={2020}
                  max={2100}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value) || activeYear)}
                  className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm font-semibold text-[#153328]"
                />
              </div>

              <div>
                <label htmlFor="ps-expires" className="mb-1 block text-xs font-semibold text-[#626b66]">
                  Expiration (optionnel)
                </label>
                <input
                  id="ps-expires"
                  type="date"
                  min="2020-01-01"
                  max="2100-12-31"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm text-[#153328]"
                />
              </div>

              <div>
                <label htmlFor="ps-pin" className="mb-1 block text-xs font-semibold text-[#626b66]">
                  Code PIN (optionnel)
                </label>
                <input
                  id="ps-pin"
                  type="text"
                  maxLength={12}
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    if (e.target.value) setClearPin(false);
                  }}
                  placeholder={existingConfig?.hasPin ? 'Laisser vide pour garder' : 'Ex. 2512'}
                  className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 font-mono text-sm text-[#153328]"
                />
              </div>
            </div>

            {existingConfig?.hasPin && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#626b66]">
                <input
                  type="checkbox"
                  checked={clearPin}
                  onChange={(e) => {
                    setClearPin(e.target.checked);
                    if (e.target.checked) setPinInput('');
                  }}
                  className="accent-[#8c2736]"
                />
                <span>Retirer le code PIN lors de la prochaine sauvegarde</span>
              </label>
            )}

            <div>
              <label htmlFor="ps-intro" className="mb-1 block text-xs font-semibold text-[#626b66]">
                Message d&apos;accueil pour les invités (optionnel)
              </label>
              <textarea
                id="ps-intro"
                rows={2}
                maxLength={500}
                value={introMessage}
                onChange={(e) => setIntroMessage(e.target.value)}
                placeholder="Ex. Merci pour vos attentions ! Cliquez sur « Réserver » pour éviter les doublons."
                className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-xs text-[#1f2421]"
              />
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#1f2421]">
              <input
                type="checkbox"
                checked={showClaimerName}
                onChange={(e) => setShowClaimerName(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#153328]"
              />
              <span>
                <strong>Afficher le prénom de l&apos;acheteur entre invités</strong>
                <span className="block text-[11px] text-[#626b66]">
                  Permet aux proches de savoir qui a pris un cadeau (ex. « Déjà réservé par Sophie ») pour organiser un cadeau groupé. Le foyer ne voit jamais cette information.
                </span>
              </span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#e5dccf] bg-[#faf6f0] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#e5dccf] bg-white px-4 py-2 text-xs font-semibold text-[#626b66] hover:bg-[#f3ece1]"
          >
            Fermer
          </button>
          <button
            type="button"
            disabled={busy || selectedIds.length === 0}
            onClick={() => void handleSave(false)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#153328] px-4 py-2 text-xs font-semibold text-white hover:bg-[#20493a] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
            {existingConfig ? 'Mettre à jour & synchroniser' : 'Créer le lien invité'}
          </button>
        </div>
      </div>
    </div>
  );
}
