import { Check, Copy, X } from 'lucide-react';
import { useState } from 'react';
import { formatDateTime, type CasinoPrize, type GameType } from '../types/casino';

interface ResultModalProps {
  open: boolean;
  casinoName: string;
  customerName: string;
  game: GameType;
  prize: CasinoPrize;
  folio: string;
  claimInstructions: string;
  cloudSaved: boolean;
  canPlayAgain: boolean;
  onPlayAgain: () => void;
  onClose: () => void;
}

export function ResultModal({
  open,
  casinoName,
  customerName,
  game,
  prize,
  folio,
  claimInstructions,
  cloudSaved,
  canPlayAgain,
  onPlayAgain,
  onClose,
}: ResultModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopyFolio = async () => {
    try {
      await navigator.clipboard.writeText(folio);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-modal-title"
    >
      <div className="relative w-full max-w-md rounded-2xl bg-[#111915] border border-[#C99B3B]/60 p-7 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 p-2 rounded-lg text-[#9BA69F] hover:text-[#F5F2EB] hover:bg-[#1C2822] transition-colors cursor-pointer"
          aria-label="Cerrar"
        >
          <X className="w-5 h-5" />
        </button>

        <p className="text-xs font-medium text-[#D4A64A] mb-2">
          {casinoName} · Comprobante ganador
        </p>

        <h2
          id="result-modal-title"
          className="font-display text-3xl text-[#F5F2EB] leading-tight mb-2"
        >
          {prize.label}
        </h2>

        {prize.description && (
          <p className="text-sm text-[#B8C2BC] leading-relaxed mb-6">
            {prize.description}
          </p>
        )}

        <div className="border-y border-[#24322B] py-4 space-y-2.5 text-sm mb-6">
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#9BA69F]">Jugador</span>
            <span className="font-medium text-[#F5F2EB] truncate">{customerName}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#9BA69F]">Juego</span>
            <span className="font-medium text-[#F5F2EB]">
              {game === 'ruleta' ? 'La Ruleta' : 'Tragamonedas'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#9BA69F]">Fecha</span>
            <span className="font-medium text-[#F5F2EB] tabular-nums">
              {formatDateTime(new Date())}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#1E2A24]">
            <span className="text-[#9BA69F]">Folio de premio</span>
            <button
              type="button"
              onClick={handleCopyFolio}
              className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-[#E2BC6B] hover:text-[#F5F2EB] transition-colors cursor-pointer"
              title="Copiar folio"
            >
              <span>{folio}</span>
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <p className="text-xs text-[#A6B3AB] leading-relaxed mb-6">
          {claimInstructions}
          {!cloudSaved && (
            <span className="block mt-2 text-[#D4A64A]">
              Nota: Modo de vista previa local. Guarda la configuración desde el panel para registrar jugadas en la nube.
            </span>
          )}
        </p>

        <div className="flex items-center gap-3">
          {canPlayAgain && (
            <button
              type="button"
              onClick={onPlayAgain}
              className="flex-1 py-2.5 px-4 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Volver a jugar
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-lg border border-[#2C3C34] bg-[#16201B] hover:bg-[#1E2C25] text-[#F5F2EB] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            {canPlayAgain ? 'Cerrar' : 'Listo'}
          </button>
        </div>
      </div>
    </div>
  );
}
