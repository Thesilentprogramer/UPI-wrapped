import { useEffect, useState, type FormEvent } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Eye, EyeOff, KeyRound, Loader2, Lock, ShieldAlert, ShieldCheck, Trash2, X } from 'lucide-react';
import type { VaultEnvelopeMeta } from '../../security/cryptoVault';

export type VaultModalMode = 'setup' | 'unlock' | 'import';

interface VaultPassphraseModalProps {
  open: boolean;
  mode: VaultModalMode;
  meta?: VaultEnvelopeMeta | null;
  onOpenChange: (open: boolean) => void;
  onSubmitPassphrase: (passphrase: string) => Promise<void>;
  onWipeVault?: () => Promise<void>;
}

function getPassphraseStrength(value: string): { label: string; score: number; colorClass: string } {
  if (!value) return { label: 'Enter passphrase', score: 0, colorClass: 'bg-outline-variant' };
  let score = 0;
  if (value.length >= 8) score++;
  if (value.length >= 12) score++;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score++;
  if (/\d/.test(value) || /[^A-Za-z0-9]/.test(value)) score++;
  if (score <= 1) return { label: 'Weak', score: 1, colorClass: 'bg-coral' };
  if (score === 2) return { label: 'Fair', score: 2, colorClass: 'bg-secondary' };
  if (score === 3) return { label: 'Strong', score: 3, colorClass: 'bg-tertiary' };
  return { label: 'Very Strong', score: 4, colorClass: 'bg-primary' };
}

export function VaultPassphraseModal({
  open,
  mode,
  meta,
  onOpenChange,
  onSubmitPassphrase,
  onWipeVault,
}: VaultPassphraseModalProps) {
  const [passphrase, setPassphrase] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showText, setShowText] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  useEffect(() => {
    if (open) {
      setPassphrase('');
      setConfirm('');
      setShowText(false);
      setError(null);
      setSubmitting(false);
      setConfirmWipe(false);
    }
  }, [open, mode]);

  const strength = getPassphraseStrength(passphrase);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'setup') {
      if (passphrase.length < 8) {
        setError('Use at least 8 characters for your vault passphrase.');
        return;
      }
      if (passphrase !== confirm) {
        setError('Passphrases do not match.');
        return;
      }
    } else if (!passphrase) {
      setError('Enter your vault passphrase.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitPassphrase(passphrase);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unlock encrypted vault.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWipeClick = async () => {
    if (!onWipeVault) return;
    if (!confirmWipe) {
      setConfirmWipe(true);
      return;
    }
    setSubmitting(true);
    try {
      await onWipeVault();
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    mode === 'setup'
      ? 'Lock Local Vault with AES-256-GCM'
      : mode === 'import'
        ? 'Decrypt .rupeevault Backup'
        : 'Unlock Encrypted Local Vault';

  const subtitle =
    mode === 'setup'
      ? 'Your scrubbed statements are encrypted locally before hitting IndexedDB. Raw account numbers, phone numbers, VPA, and narrations are never stored.'
      : mode === 'import'
        ? `Backup contains ${meta?.txCount ?? 0} transactions from ${meta?.fileCount ?? 0} statements. Enter the passphrase used when exporting.`
        : `Encrypted vault holds ${meta?.txCount ?? 0} transactions from ${meta?.fileCount ?? 0} statements.`;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm transition-opacity duration-200 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,440px)] -translate-x-1/2 -translate-y-1/2 rounded-[24px] border border-outline-variant bg-surface-container p-6 shadow-[0_32px_96px_rgba(0,0,0,0.65)] transition-[opacity,transform] duration-200 data-[starting-style]:opacity-0 data-[starting-style]:scale-95 data-[ending-style]:opacity-0 data-[ending-style]:scale-95 focus:outline-none">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  mode === 'setup'
                    ? 'bg-primary-container text-primary'
                    : 'bg-secondary/15 text-secondary'
                }`}
              >
                {mode === 'setup' ? <ShieldCheck className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
              </span>
              <div>
                <Dialog.Title className="font-display text-lg font-extrabold text-on-surface">
                  {title}
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                  {subtitle}
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close
              aria-label="Close vault dialog"
              className="press-scale rounded-full p-1.5 text-on-surface-variant hover:bg-surface-container-high hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="vault-passphrase-input"
                className="text-xs font-semibold text-on-surface-variant"
              >
                {mode === 'setup' ? 'Create passphrase (min 8 characters)' : 'Vault passphrase'}
              </label>
              <div className="relative">
                <input
                  id="vault-passphrase-input"
                  type={showText ? 'text' : 'password'}
                  autoFocus
                  autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                  value={passphrase}
                  onChange={(e) => {
                    setPassphrase(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={mode === 'setup' ? 'Choose a strong passphrase' : 'Enter passphrase'}
                  className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest py-2.5 pl-3.5 pr-10 font-mono text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowText((v) => !v)}
                  aria-label={showText ? 'Hide passphrase' : 'Show passphrase'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white cursor-pointer"
                >
                  {showText ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {mode === 'setup' && (
                <div className="mt-1 flex items-center gap-2">
                  <div className="grid flex-1 grid-cols-4 gap-1">
                    {[1, 2, 3, 4].map((slot) => (
                      <span
                        key={slot}
                        className={`h-1 rounded-full transition-colors ${
                          slot <= strength.score ? strength.colorClass : 'bg-surface-container-highest'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-mono text-on-surface-variant">
                    {strength.label}
                  </span>
                </div>
              )}
            </div>

            {mode === 'setup' && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="vault-passphrase-confirm"
                  className="text-xs font-semibold text-on-surface-variant"
                >
                  Confirm passphrase
                </label>
                <input
                  id="vault-passphrase-confirm"
                  type={showText ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => {
                    setConfirm(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Re-enter passphrase"
                  className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-mono text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                />
              </div>
            )}

            <div className="flex items-start gap-2 rounded-xl border border-outline-variant bg-surface-container-low p-3 text-[11px] text-on-surface-variant">
              <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                AES-256-GCM • PBKDF2 600,000 rounds. Passphrase stays in RAM only and cannot be recovered if lost.
              </span>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-coral/35 bg-coral/10 px-3 py-2 text-xs text-coral">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="press-scale inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-on-primary disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {mode === 'setup' ? 'Deriving key & encrypting…' : 'Deriving key & decrypting…'}
                </>
              ) : mode === 'setup' ? (
                'Enable Encrypted Vault'
              ) : mode === 'import' ? (
                'Decrypt & Import Backup'
              ) : (
                'Unlock Vault'
              )}
            </button>

            {mode === 'unlock' && onWipeVault && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleWipeClick()}
                className={`press-scale inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  confirmWipe
                    ? 'bg-coral/20 text-coral border border-coral/40'
                    : 'text-on-surface-variant hover:text-coral'
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {confirmWipe
                  ? 'Click again to permanently wipe local vault'
                  : 'Forgot passphrase? Wipe local vault'}
              </button>
            )}
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
