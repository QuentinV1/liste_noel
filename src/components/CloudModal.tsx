import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  connexionEmail,
  connexionGoogle,
  deconnexionFirebase,
  inscriptionEmail,
  rechargerUtilisateurFirebase,
  reinitialiserMotDePasse,
  renvoyerEmailVerification,
} from '../firebase';
import { AccessControlPanel } from './AccessControlPanel';

interface CloudModalProps {
  open: boolean;
  user: User | null;
  db: Firestore | null;
  isAdmin: boolean;
  hasAccess: boolean;
  syncError: string | null;
  onClose: () => void;
}

export function CloudModal({
  open,
  user,
  db,
  isAdmin,
  hasAccess,
  syncError,
  onClose,
}: CloudModalProps) {
  const [tab, setTab] = useState<'account' | 'access'>('account');
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErr(null);
    setInfo(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleGoogle() {
    setBusy(true);
    setErr(null);
    setInfo(null);
    try {
      await connexionGoogle();
    } catch (e) {
      setErr((e as Error).message || 'Connexion Google impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setInfo(null);
    try {
      if (mode === 'login') {
        await connexionEmail(email, password);
      } else if (mode === 'signup') {
        await inscriptionEmail(email, password, displayName);
        setInfo('Compte créé ! Vérifiez votre boîte mail pour confirmer votre adresse.');
      } else {
        await reinitialiserMotDePasse(email);
        setInfo('E-mail de réinitialisation envoyé.');
        setMode('login');
      }
    } catch (e) {
      setErr((e as Error).message || 'Opération impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResendVerification() {
    setBusy(true);
    setErr(null);
    try {
      await renvoyerEmailVerification();
      setInfo('E-mail de vérification renvoyé.');
    } catch (e) {
      setErr((e as Error).message || "Impossible de renvoyer l'e-mail.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReloadUser() {
    setBusy(true);
    setErr(null);
    try {
      const updated = await rechargerUtilisateurFirebase();
      if (updated?.emailVerified) {
        setInfo('Adresse e-mail vérifiée !');
      } else {
        setInfo('Adresse e-mail pas encore confirmée.');
      }
    } catch (e) {
      setErr((e as Error).message || 'Erreur lors de la vérification.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    try {
      await deconnexionFirebase();
      setTab('account');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e241c]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#e5dccf] bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id="cloud-modal-title" className="flex items-center gap-2 text-base font-bold text-[#153328]">
            {user ? <Cloud className="h-5 w-5 text-emerald-600" /> : <CloudOff className="h-5 w-5 text-[#626b66]" />}
            <span>Synchronisation Cloud</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-[#626b66] transition hover:bg-[#f3ece1] hover:text-[#153328]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {user && isAdmin && (
          <div className="mb-4 flex gap-2 rounded-xl bg-[#f3ece1] p-1">
            <button
              type="button"
              onClick={() => setTab('account')}
              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'account' ? 'bg-white text-[#153328] shadow-xs' : 'text-[#626b66]'
              }`}
            >
              Compte &amp; Synchro
            </button>
            <button
              type="button"
              onClick={() => setTab('access')}
              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'access' ? 'bg-white text-[#153328] shadow-xs' : 'text-[#626b66]'
              }`}
            >
              Accès &amp; Whitelist
            </button>
          </div>
        )}

        {tab === 'access' && user && isAdmin ? (
          <AccessControlPanel db={db} user={user} appId="liste-noel" appName="Liste de Noël" />
        ) : (
          <div className="space-y-4">
            {err && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {err}
              </div>
            )}
            {info && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                {info}
              </div>
            )}
            {syncError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                {syncError}
              </div>
            )}

            {user ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-[#e5dccf] bg-[#faf6f0] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[#153328]">
                        {user.displayName || user.email}
                      </div>
                      <div className="truncate text-xs text-[#626b66]">{user.email}</div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        hasAccess
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {hasAccess ? 'Accès autorisé' : 'Non autorisé'}
                    </span>
                  </div>

                  {!user.emailVerified && (
                    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      <p className="font-semibold">Adresse e-mail non vérifiée</p>
                      <p className="mt-1 text-amber-800">
                        Confirmez votre e-mail si besoin puis cliquez sur « J&apos;ai vérifié ».
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleResendVerification()}
                          className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 shadow-xs hover:bg-amber-100"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          Renvoyer
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleReloadUser()}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#153328] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#20493a]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          J&apos;ai vérifié
                        </button>
                      </div>
                    </div>
                  )}

                  {user.emailVerified && hasAccess && (
                    <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Synchronisation temps réel active (Foyer, Cercles et Budget).</span>
                    </div>
                  )}
                </div>

                {!hasAccess && (
                  <p className="text-xs text-[#626b66]">
                    Votre adresse e-mail n&apos;est pas encore dans la liste autorisée de l&apos;application. Demandez à l&apos;administrateur de l&apos;ajouter depuis la gestion des accès.
                  </p>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSignOut()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#e5dccf] bg-white px-4 py-2.5 text-sm font-semibold text-[#8c2736] transition hover:bg-[#f7e9eb]"
                >
                  <LogOut className="h-4 w-4" />
                  Se déconnecter
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-[#626b66]">
                  Connectez-vous avec votre compte Google (ou E-mail) autorisé pour partager vos listes en temps réel avec votre foyer et vos cercles familiaux.
                </p>

                <button
                  type="button"
                  disabled={busy || !db}
                  onClick={() => void handleGoogle()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#153328] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#20493a] disabled:opacity-50"
                >
                  <LogIn className="h-4 w-4" />
                  Continuer avec Google
                </button>

                <div className="relative flex items-center justify-center">
                  <div className="w-full border-t border-[#e5dccf]" />
                  <span className="bg-white px-3 text-[11px] font-semibold uppercase tracking-wider text-[#626b66]">
                    ou par e-mail
                  </span>
                  <div className="w-full border-t border-[#e5dccf]" />
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
                  {mode === 'signup' && (
                    <div>
                      <label htmlFor="cloud-name" className="mb-1 block text-xs font-semibold text-[#626b66]">
                        Prénom / Nom
                      </label>
                      <input
                        id="cloud-name"
                        type="text"
                        maxLength={80}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Ex. Prénom"
                        className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm text-[#1f2421] focus:border-[#153328] focus:bg-white focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="cloud-email" className="mb-1 block text-xs font-semibold text-[#626b66]">
                      Adresse e-mail
                    </label>
                    <input
                      id="cloud-email"
                      type="email"
                      required
                      maxLength={120}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nom@exemple.fr"
                      className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm text-[#1f2421] focus:border-[#153328] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {mode !== 'reset' && (
                    <div>
                      <label htmlFor="cloud-password" className="mb-1 block text-xs font-semibold text-[#626b66]">
                        Mot de passe
                      </label>
                      <input
                        id="cloud-password"
                        type="password"
                        required
                        minLength={6}
                        maxLength={128}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-xl border border-[#e5dccf] bg-[#faf6f0] px-3 py-2 text-sm text-[#1f2421] focus:border-[#153328] focus:bg-white focus:outline-none"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy || !db}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#153328] bg-white px-4 py-2 text-sm font-semibold text-[#153328] transition hover:bg-[#153328] hover:text-white disabled:opacity-50"
                  >
                    {mode === 'signup' ? <UserPlus className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
                    {mode === 'login'
                      ? 'Se connecter'
                      : mode === 'signup'
                        ? 'Créer un compte'
                        : 'Envoyer le lien'}
                  </button>
                </form>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#626b66]">
                  {mode !== 'login' ? (
                    <button type="button" onClick={() => setMode('login')} className="font-semibold text-[#153328] underline">
                      Déjà inscrit ? Se connecter
                    </button>
                  ) : (
                    <button type="button" onClick={() => setMode('signup')} className="font-semibold text-[#153328] underline">
                      Créer un compte e-mail
                    </button>
                  )}
                  {mode !== 'reset' && (
                    <button type="button" onClick={() => setMode('reset')} className="hover:text-[#153328] underline">
                      Mot de passe oublié ?
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
