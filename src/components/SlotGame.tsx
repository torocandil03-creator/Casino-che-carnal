import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bell,
  Cherry,
  Crown,
  Gem,
  Gift,
  Star,
  Ticket,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { playReelStop, playWinChime } from '../lib/audio';
import { type CasinoPrize } from '../types/casino';

interface SlotGameProps {
  prizes: CasinoPrize[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  disabled?: boolean;
  disabledMessage?: string;
  onRequestSpinPrize: () => CasinoPrize;
  onSpinComplete: (prize: CasinoPrize) => void;
}

const SLOT_ICONS = [Crown, Cherry, Gem, Bell, Star, Gift, Award, Ticket];

function renderPrizeIcon(index: number, className = 'w-8 h-8') {
  const Icon = SLOT_ICONS[index % SLOT_ICONS.length];
  return <Icon className={className} />;
}

export function SlotGame({
  prizes,
  soundEnabled,
  onToggleSound,
  disabled = false,
  disabledMessage,
  onRequestSpinPrize,
  onSpinComplete,
}: SlotGameProps) {
  const visiblePrizes = useMemo(() => {
    const active = prizes.filter((p) => p.active);
    return active.length >= 2 ? active : prizes.slice(0, 12);
  }, [prizes]);

  const [reelIndices, setReelIndices] = useState<[number, number, number]>([0, 1, 2 % Math.max(visiblePrizes.length, 1)]);
  const [spinningReels, setSpinningReels] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [hasWonFlash, setHasWonFlash] = useState(false);
  const intervalsRef = useRef<number[]>([]);
  const timeoutsRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      intervalsRef.current.forEach((id) => window.clearInterval(id));
      timeoutsRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const handlePull = () => {
    if (isSpinning || disabled || visiblePrizes.length < 2) return;

    const targetPrize = onRequestSpinPrize();
    let targetIdx = visiblePrizes.findIndex((p) => p.id === targetPrize.id);
    if (targetIdx === -1) targetIdx = 0;

    setIsSpinning(true);
    setHasWonFlash(false);
    setSpinningReels([true, true, true]);

    const len = visiblePrizes.length;
    const stopTimes = [1100, 1850, 2650];

    [0, 1, 2].forEach((reelNum) => {
      const iv = window.setInterval(() => {
        setReelIndices((prev) => {
          const next: [number, number, number] = [...prev] as [number, number, number];
          next[reelNum] = (next[reelNum] + 1) % len;
          return next;
        });
      }, 75 + reelNum * 12);
      intervalsRef.current.push(iv);

      const to = window.setTimeout(() => {
        window.clearInterval(iv);
        setReelIndices((prev) => {
          const next: [number, number, number] = [...prev] as [number, number, number];
          next[reelNum] = targetIdx;
          return next;
        });
        setSpinningReels((prev) => {
          const next: [boolean, boolean, boolean] = [...prev] as [boolean, boolean, boolean];
          next[reelNum] = false;
          return next;
        });
        playReelStop(soundEnabled, reelNum);

        if (reelNum === 2) {
          setIsSpinning(false);
          setHasWonFlash(true);
          playWinChime(soundEnabled);
          window.setTimeout(() => {
            onSpinComplete(targetPrize);
          }, 520);
        }
      }, stopTimes[reelNum]);
      timeoutsRef.current.push(to);
    });
  };

  return (
    <div className="flex flex-col items-center w-full">
      <div className="w-full flex items-center justify-between gap-4 mb-6 pb-4 border-b border-[#24322B]">
        <div>
          <h3 className="font-display text-2xl text-[#F5F2EB]">
            Tragamonedas Clásica
          </h3>
          <p className="text-sm text-[#A6B3AB] mt-0.5">
            Alinea tres símbolos para descubrir tu premio
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleSound}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#2C3C34] bg-[#121B16] text-xs font-medium text-[#D8DFDB] hover:border-[#C99B3B]/60 hover:text-[#F5F2EB] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          aria-label={soundEnabled ? 'Silenciar sonido' : 'Activar sonido'}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          <span>{soundEnabled ? 'Sonido' : 'Silencio'}</span>
        </button>
      </div>

      {/* Brass and mahogany cabinet */}
      <div className="w-full max-w-[490px] rounded-2xl bg-[#261912] border-2 border-[#C99B3B]/75 p-5 sm:p-7 shadow-[0_24px_48px_rgba(0,0,0,0.5)]">
        <div className="text-center mb-5">
          <div className="font-display text-xl text-[#E2BC6B] tracking-wide">
            Che Carnal · Tres Carretes
          </div>
          <div className="h-px bg-[#C99B3B]/30 mt-3" />
        </div>

        {/* Reels frame */}
        <div
          className={`grid grid-cols-3 gap-3 sm:gap-4 p-3 sm:p-4 rounded-xl bg-[#0B110E] border transition-colors duration-200 ${
            hasWonFlash ? 'border-[#E2BC6B]' : 'border-[#3A2B1D]'
          }`}
        >
          {reelIndices.map((prizeIndex, reelIdx) => {
            const currentPrize = visiblePrizes[prizeIndex] || visiblePrizes[0];
            const spinning = spinningReels[reelIdx];
            return (
              <div
                key={reelIdx}
                className={`h-[146px] sm:h-[164px] rounded-lg bg-[#F5F0E4] text-[#141A16] flex flex-col items-center justify-center px-2 text-center border-y-4 border-[#B8862B]/60 overflow-hidden transition-transform duration-150 ${
                  spinning ? 'scale-[0.98] opacity-90' : 'scale-100 opacity-100'
                }`}
              >
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center mb-2.5 text-[#F7F4EC] shadow-inner transition-transform duration-150"
                  style={{
                    backgroundColor: currentPrize?.color || '#0F4C3A',
                    transform: spinning ? 'translateY(-4px)' : 'translateY(0)',
                  }}
                >
                  {renderPrizeIcon(prizeIndex, 'w-7 h-7')}
                </div>
                <span className="text-[11px] sm:text-xs font-semibold leading-tight line-clamp-2 px-1 text-[#1B231E]">
                  {currentPrize?.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Subtle legend */}
        <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-[#C6C0B4]">
          {visiblePrizes.slice(0, 6).map((p, idx) => (
            <div key={p.id} className="flex items-center gap-2 truncate">
              <span
                className="w-5 h-5 rounded flex items-center justify-center text-[#F5F2EB] shrink-0"
                style={{ backgroundColor: p.color }}
              >
                {renderPrizeIcon(idx, 'w-3 h-3')}
              </span>
              <span className="truncate">{p.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-8 w-full max-w-sm flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={handlePull}
          disabled={isSpinning || disabled}
          className="w-full py-3.5 px-6 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] font-semibold text-base transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
        >
          {isSpinning ? 'Girando carretes…' : 'Tirar de la palanca'}
        </button>
        {disabled && disabledMessage && (
          <p className="text-xs text-[#C6A969] text-center">{disabledMessage}</p>
        )}
      </div>
    </div>
  );
}
