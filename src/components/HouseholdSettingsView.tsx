import { useState } from 'react';
import {
  Baby,
  Check,
  Copy,
  Download,
  Home,
  KeyRound,
  Link2,
  PawPrint,
  Plus,
  Trash2,
  Upload,
  User as UserIcon,
  UserPlus,
  Users,
} from 'lucide-react';
import type { Circle, Household, PublicShareConfig, VirtualMember, Wishlist } from '../types';

interface HouseholdSettingsViewProps {
  household: Household;
  circles: Circle[];
  wishlists: Wishlist[];
  isCloudMode: boolean;
  publicShareConfig: PublicShareConfig | null;
  onOpenPublicShareModal: () => void;
  onRenameHousehold: (name: string) => Promise<void> | void;
  onCreateHouseholdInvite: () => Promise<string>;
  onJoinHousehold: (code: string) => Promise<void>;
  onOpenAddVirtualMember: () => void;
  onRemoveVirtualMember: (vm: VirtualMember) => Promise<void> | void;
  onToggleWishlistCircle: (wishlist: Wishlist, circleId: string) => Promise<void> | void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
}

export function HouseholdSettingsView({
  household,
  circles,
  wishlists,
  isCloudMode,
  publicShareConfig,
  onOpenPublicShareModal,
  onRenameHousehold,
  onCreateHouseholdInvite,
  onJoinHousehold,
  onOpenAddVirtualMember,
  onRemoveVirtualMember,
  onToggleWishlistCircle,
  onExportJson,
  onImportJson,
}: HouseholdSettingsViewProps) {
  const [nameInput, setNameInput] = useState(household.name);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const realMembers = Object.values(household.members || {});
  const ownWishlists = wishlists.filter((w) => !w.isExternalRelative);

  async function handleRename(e: React.FormEvent) {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await onRenameHousehold(nameInput.trim());
      setMsg('Nom du foyer mis à jour.');
    } catch (e) {
      setErr((e as Error).message || 'Erreur lors du renommage.');
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateInvite() {
    setBusy(true);
    setErr(null);
    try {
      const code = await onCreateHouseholdInvite();
      setInviteCode(code);
    } catch (e) {
      setErr((e as Error).message || "Impossible de créer l'invitation.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyInvite() {
    if (!inviteCode) return;
    const url = `${window.location.origin}${window.location.pathname}?joinHousehold=${inviteCode}`;
    try {
      await navigator.clipboard.writeText(`Rejoins notre foyer de Noël "${household.name}" : ${url} (ou code : ${inviteCode})`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  }

  async function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await onJoinHousehold(joinCode.trim());
      setJoinCode('');
      setMsg('Vous avez rejoint le foyer !');
    } catch (e) {
      setErr((e as Error).message || 'Code invalide.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {err && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {err}
        </div>
      )}
      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Household identity & real members */}
        <section className="rounded-2xl border border-[#e5dccf] bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center gap-2">
            <Home className="h-5 w-5 text-[#153328]" />
            <h3 className="text-base font-bold text-[#153328]">Foyer &amp; Comptes connectés</h3>
          </div>

          <form onSubmit={handleRename} className="mb-4 flex gap-2">
            <input
              type="text"
              maxLength={120}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="flex-1 rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm font-semibold text-[#153328]"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#153328] px-4 py-2 text-xs font-semibold text-white hover:bg-[#20493a]"
            >
              Renommer
            </button>
          </form>

          <div className="mb-4 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#626b66]">
              Membres réels ({realMembers.length})
            </div>
            {realMembers.map((m) => (
              <div
                key={m.uid}
                className="flex items-center justify-between rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <UserIcon className="h-4 w-4 text-[#153328]" />
                  <div>
                    <div className="font-bold text-[#1f2421]">{m.displayName}</div>
                    <div className="text-[11px] text-[#626b66]">{m.email}</div>
                  </div>
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#153328]">
                  {m.role === 'owner' ? 'Créateur' : 'Conjoint / Membre'}
                </span>
              </div>
            ))}
          </div>

          {isCloudMode ? (
            <div className="space-y-3 border-t border-[#e5dccf] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#626b66]">
                  Inviter votre conjoint(e) dans ce foyer :
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleGenerateInvite()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#8c2736] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#741f2c]"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Générer un code foyer
                </button>
              </div>

              {inviteCode && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c69c46] bg-[#f6eedb] p-3 text-xs">
                  <span className="font-mono font-bold text-[#153328]">{inviteCode}</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite()}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#153328] px-3 py-1 font-semibold text-white"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copié' : 'Copier le lien'}
                  </button>
                </div>
              )}

              <form onSubmit={handleJoinSubmit} className="flex gap-2">
                <input
                  type="text"
                  maxLength={40}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Rejoindre un autre foyer (FOYER-...)"
                  className="flex-1 rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 font-mono text-xs"
                />
                <button
                  type="submit"
                  disabled={busy || !joinCode.trim()}
                  className="rounded-xl border border-[#153328] bg-white px-3 py-2 text-xs font-semibold text-[#153328] hover:bg-[#153328] hover:text-white disabled:opacity-50"
                >
                  Rejoindre
                </button>
              </form>
            </div>
          ) : (
            <p className="border-t border-[#e5dccf] pt-3 text-xs text-[#626b66]">
              Connectez-vous au Cloud pour inviter votre conjoint(e) et synchroniser les modifications en temps réel.
            </p>
          )}
        </section>

        {/* Virtual members */}
        <section className="rounded-2xl border border-[#e5dccf] bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#8c2736]" />
              <h3 className="text-base font-bold text-[#153328]">
                Membres fictifs ({household.virtualMembers.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={onOpenAddVirtualMember}
              className="inline-flex items-center gap-1 rounded-xl bg-[#153328] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#20493a]"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajouter
            </button>
          </div>

          <p className="mb-3 text-xs text-[#626b66]">
            Ajoutez un enfant, un animal, un proche sans compte ou une liste commune : tous les membres connectés du foyer peuvent gérer leurs listes.
          </p>

          {household.virtualMembers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#e5dccf] p-4 text-center text-xs text-[#626b66]">
              Aucun membre fictif ajouté pour le moment.
            </p>
          ) : (
            <div className="space-y-2">
              {household.virtualMembers.map((vm) => {
                const Icon =
                  vm.kind === 'child'
                    ? Baby
                    : vm.kind === 'pet'
                      ? PawPrint
                      : vm.kind === 'shared'
                        ? Users
                        : UserPlus;
                const kindLabel =
                  vm.kind === 'child'
                    ? 'Enfant'
                    : vm.kind === 'pet'
                      ? 'Animal'
                      : vm.kind === 'shared'
                        ? 'Commun'
                        : 'Proche';
                return (
                  <div
                    key={vm.id}
                    className="flex items-center justify-between rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-[#8c2736]" />
                      <div>
                        <div className="font-bold text-[#1f2421]">
                          {vm.name}{' '}
                          <span className="ml-1 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#626b66]">
                            {kindLabel}
                          </span>
                        </div>
                        {vm.note && <div className="text-[11px] text-[#626b66]">{vm.note}</div>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onRemoveVirtualMember(vm)}
                      aria-label={`Supprimer ${vm.name}`}
                      className="rounded-lg p-1.5 text-[#8c2736] hover:bg-[#f7e9eb]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Circle sharing matrix */}
      <section className="rounded-2xl border border-[#e5dccf] bg-white p-5 shadow-xs">
        <h3 className="mb-1 text-base font-bold text-[#153328]">
          Partage des listes par cercle familial
        </h3>
        <p className="mb-4 text-xs text-[#626b66]">
          Choisissez exactement quelles listes de votre foyer sont visibles dans chaque cercle familial (côté maternel, côté paternel, amis…).
        </p>

        {circles.length === 0 ? (
          <p className="text-xs text-[#626b66]">
            Créez ou rejoignez un cercle dans l&apos;onglet « Cercles » pour configurer le partage.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e5dccf] text-[#626b66]">
                  <th className="py-2 pr-4">Liste du foyer</th>
                  {circles.map((c) => (
                    <th key={c.id} className="px-3 py-2 text-center">
                      {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5dccf]/70">
                {ownWishlists.map((wl) => (
                  <tr key={wl.id}>
                    <td className="py-2.5 pr-4 font-bold text-[#153328]">{wl.recipientName}</td>
                    {circles.map((c) => {
                      const shared = wl.sharedCircleIds.includes(c.id);
                      return (
                        <td key={c.id} className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            aria-label={`Partager ${wl.recipientName} dans ${c.name}`}
                            checked={shared}
                            onChange={() => void onToggleWishlistCircle(wl, c.id)}
                            className="h-4 w-4 accent-[#153328]"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Public guest share card */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c69c46]/45 bg-[#f6eedb]/55 p-5 shadow-xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link2 className="h-4 w-4 text-[#8a631b]" />
            <h3 className="text-sm font-bold text-[#153328]">
              Partage invité — Mode Liste de naissance
            </h3>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                !publicShareConfig
                  ? 'bg-white text-[#626b66]'
                  : publicShareConfig.active
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
              }`}
            >
              {!publicShareConfig
                ? 'Non configuré'
                : publicShareConfig.active
                  ? 'Actif'
                  : 'En pause'}
            </span>
          </div>
          <p className="text-xs text-[#6f5016]">
            Créez un lien ou QR code sans inscription pour vos proches (famille élargie, amis), avec anti-spoiler total garanti côté serveur.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPublicShareModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#153328] px-4 py-2 text-xs font-semibold text-white hover:bg-[#20493a]"
        >
          <Link2 className="h-4 w-4 text-[#c69c46]" />
          {publicShareConfig ? 'Gérer le lien invité' : 'Créer un lien invité'}
        </button>
      </section>

      {/* JSON Backup & Import */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5dccf] bg-white p-5 shadow-xs">
        <div>
          <h3 className="text-sm font-bold text-[#153328]">Sauvegarde &amp; Import JSON</h3>
          <p className="text-xs text-[#626b66]">
            Exportez vos données au format JSON ou importez une sauvegarde existante ({isCloudMode ? 'ajoutée dans votre foyer Cloud' : 'restaurée localement'}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3.5 py-2 text-xs font-semibold text-[#153328] hover:bg-[#f3ece1]"
          >
            <Download className="h-4 w-4" />
            Exporter JSON
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3.5 py-2 text-xs font-semibold text-[#153328] hover:bg-[#f3ece1]">
            <Upload className="h-4 w-4" />
            {isCloudMode ? 'Importer JSON dans le Cloud' : 'Restaurer JSON'}
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportJson(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </section>
    </div>
  );
}
