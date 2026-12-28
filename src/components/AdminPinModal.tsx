import { useState, type FormEvent } from 'react';
import { Delete, Lock, LogIn, X } from 'lucide-react';
import { type User } from 'firebase/auth';
import {
  isVerifiedAdmin,
  loadAdminPin,
  signInAdminWithGoogle,
  signOutAdmin,
} from '../lib/firebase';
import { ADMIN_EMAIL, DEFAULT_ADMIN_PIN } from '../types/casino';

interface AdminPinModalProps {
  open: boolean;
  user: User | null;
  onClose: () => void;
  onUnlocked: () => void;
}

export function AdminPinModal({
  open,
  user,
  onClose,
  onUnlocked,
}: AdminPinModalProps) {
  const [pin, setPin] = useState('');
  const [pinVerified, setPinVerified] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const isAdminUser = isVerifiedAdmin(user);

  const resetAndClose = () => {
    setPin('');
    setError('');
    setPinVerified(false);
    onClose();
  };

  const verifyPinValue = async (candidate: string) => {
    setError('');
    setBusy(true);
    try {
      let expectedPin = DEFAULT_ADMIN_PIN;
      if (isAdminUser) {
        expectedPin = await loadAdminPin();
      }
      if (candidate.trim() === expectedPin) {
        if (isAdminUser) {
          setPin('');
          setPinVerified(false);
          onUnlocked();
        } else {
          setPinVerified(true);
        }
      } else {
        setError('Código incorrecto. Intenta nuevamente.');
        setPin('');
      }
    } catch {
      setError('No se pudo verificar el código. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Ingresa el código de 6 dígitos.');
      return;
    }
    void verifyPinValue(pin);
  };

  const handleDigit = (digit: string) => {
    if (pin.length >= 12) return;
    const next = `${pin}${digit}`;
    setPin(next);
    setError('');
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
    setError('');
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setBusy(true);
    try {
      const signedIn = await signInAdminWithGoogle();
      if (isVerifiedAdmin(signedIn)) {
        const storedPin = await loadAdminPin();
        if (pin.trim() === storedPin || pin.trim() === DEFAULT_ADMIN_PIN) {
          setPin('');
          setPinVerified(false);
          onUnlocked();
        } else {
          setPinVerified(false);
          setPin('');
          setError('Tu PIN guardado en la nube es distinto. Ingrésalo nuevamente.');
        }
      } else {
        await signOutAdmin();
        setError(`Inicia sesión con la cuenta propietaria (${ADMIN_EMAIL}).`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message.includes('popup-closed-by-user')) {
        setError('Se cerró la ventana de acceso antes de terminar.');
      } else {
        setError('No se pudo iniciar sesión con Google. Intenta de nuevo.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-pin-title"
    >
      <div className="relative w-full max-w-sm rounded-2xl bg-[#111915] border border-[#2C3C34] p-7 shadow-2xl">
        <button
          type="button"
          onClick={resetAndClose}
          className="absolute right-4 top-4 p-2 rounded-lg text-[#9BA69F] hover:text-[#F5F2EB] hover:bg-[#1C2822] transition-colors cursor-pointer"
          aria-label="Cerrar panel de acceso"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-11 h-11 rounded-full bg-[#1C2822] border border-[#C99B3B]/40 flex items-center justify-center text-[#D4A64A] mb-3">
            <Lock className="w-5 h-5" />
          </div>
          <h2 id="admin-pin-title" className="font-display text-2xl text-[#F5F2EB]">
            Panel de control
          </h2>
          <p className="text-sm text-[#A6B3AB] mt-1">
            {pinVerified
              ? 'Código correcto. Confirma tu cuenta para guardar cambios en la nube.'
              : 'Ingresa tu código de acceso para administrar el casino.'}
          </p>
        </div>

        {!pinVerified ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <input
                type="password"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, '').slice(0, 12));
                  setError('');
                }}
                placeholder="••••••"
                className="w-full text-center font-mono text-2xl tracking-[0.45em] py-3 px-4 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-[#F5F2EB] focus:outline-none focus:border-[#C99B3B] tabular-nums"
                aria-label="Código de acceso"
                autoFocus
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigit(digit)}
                  className="h-11 rounded-lg bg-[#16201B] hover:bg-[#1F2D26] border border-[#24322B] text-[#F5F2EB] font-mono text-base font-medium transition-colors cursor-pointer"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPin('');
                  setError('');
                }}
                className="h-11 rounded-lg bg-[#16201B] hover:bg-[#1F2D26] border border-[#24322B] text-[#A6B3AB] text-xs font-medium transition-colors cursor-pointer"
              >
                Limpiar
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="h-11 rounded-lg bg-[#16201B] hover:bg-[#1F2D26] border border-[#24322B] text-[#F5F2EB] font-mono text-base font-medium transition-colors cursor-pointer"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                className="h-11 rounded-lg bg-[#16201B] hover:bg-[#1F2D26] border border-[#24322B] text-[#A6B3AB] flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Borrar último dígito"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <p className="text-xs text-[#F28482] text-center">{error}</p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 px-4 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Verificando…' : 'Entrar al panel'}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg bg-[#0B110E] border border-[#24322B] p-4 text-xs text-[#B8C2BC] leading-relaxed">
              Para proteger tus premios, códigos QR y foto de portada, solo la cuenta{' '}
              <span className="font-mono text-[#E2BC6B]">{ADMIN_EMAIL}</span> puede editar la base de datos.
            </div>
            {error && (
              <p className="text-xs text-[#F28482] text-center">{error}</p>
            )}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={busy}
              className="w-full py-3 px-4 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              <span>{busy ? 'Conectando…' : 'Confirmar con Google'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPinVerified(false);
                setPin('');
                setError('');
              }}
              className="w-full py-2 text-xs text-[#A6B3AB] hover:text-[#F5F2EB] transition-colors cursor-pointer"
            >
              Volver atrás
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
