import { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { playWheelTick, playWinChime } from '../lib/audio';
import { type CasinoPrize } from '../types/casino';

interface RouletteGameProps {
  prizes: CasinoPrize[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  disabled?: boolean;
  disabledMessage?: string;
  onRequestSpinPrize: () => CasinoPrize;
  onSpinComplete: (prize: CasinoPrize) => void;
}

function truncateLabel(label: string, maxLen = 17): string {
  const clean = label.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

export function RouletteGame({
  prizes,
  soundEnabled,
  onToggleSound,
  disabled = false,
  disabledMessage,
  onRequestSpinPrize,
  onSpinComplete,
}: RouletteGameProps) {
  const visiblePrizes = useMemo(() => {
    const active = prizes.filter((p) => p.active);
    return active.length >= 2 ? active : prizes.slice(0, 12);
  }, [prizes]);

  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [lastPointerPulse, setLastPointerPulse] = useState(false);
  const rafRef = useRef<number | null>(null);
  const lastSegmentRef = useRef<number>(-1);

  const count = visiblePrizes.length;
  const sliceAngle = 360 / Math.max(count, 1);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleSpin = () => {
    if (isSpinning || disabled || count < 2) return;

    const targetPrize = onRequestSpinPrize();
    let targetIndex = visiblePrizes.findIndex((p) => p.id === targetPrize.id);
    if (targetIndex === -1) {
      targetIndex = 0;
    }

    setIsSpinning(true);

    const startRotation = rotation;
    const normalizedCurrent = ((startRotation % 360) + 360) % 360;
    // Target angle so that center of wedge `targetIndex` lands under top pointer (0 deg / 12 o'clock)
    const wedgeCenter = targetIndex * sliceAngle + sliceAngle / 2;
    const jitter = (Math.random() - 0.5) * sliceAngle * 0.52;
    const desiredFinalMod = (360 - (wedgeCenter + jitter) + 360) % 360;
    let deltaToTarget = desiredFinalMod - normalizedCurrent;
    if (deltaToTarget < 0) deltaToTarget += 360;

    const fullSpins = 5 + Math.floor(Math.random() * 2);
    const totalDelta = fullSpins * 360 + deltaToTarget;
    const duration = 5200;
    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      // Smooth quintic deceleration for realistic casino wheel feel
      const eased = 1 - Math.pow(1 - t, 4.2);
      const currentAngle = startRotation + totalDelta * eased;
      setRotation(currentAngle);

      const segIndex = Math.floor((((360 - (currentAngle % 360)) % 360) / sliceAngle));
      if (segIndex !== lastSegmentRef.current) {
        lastSegmentRef.current = segIndex;
        playWheelTick(soundEnabled);
        setLastPointerPulse(true);
        setTimeout(() => setLastPointerPulse(false), 65);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        setIsSpinning(false);
        playWinChime(soundEnabled);
        onSpinComplete(targetPrize);
      }
    };

    rafRef.current = requestAnimationFrame(animate);
  };

  // SVG math
  const radius = 190;
  const center = 220;

  const wedges = visiblePrizes.map((prize, i) => {
    const startDeg = i * sliceAngle - 90;
    const endDeg = (i + 1) * sliceAngle - 90;
    const startRad = (startDeg * Math.PI) / 180;
    const endRad = (endDeg * Math.PI) / 180;

    const x1 = center + radius * Math.cos(startRad);
    const y1 = center + radius * Math.sin(startRad);
    const x2 = center + radius * Math.cos(endRad);
    const y2 = center + radius * Math.sin(endRad);
    const largeArc = sliceAngle > 180 ? 1 : 0;

    const d = `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
    const midDeg = startDeg + sliceAngle / 2;

    return {
      prize,
      d,
      midDeg,
      textRotate: midDeg,
    };
  });

  // Brass perimeter studs
  const studs = Array.from({ length: Math.max(count * 2, 16) }).map((_, i) => {
    const angle = ((i * 360) / Math.max(count * 2, 16) - 90) * (Math.PI / 180);
    return {
      x: center + 203 * Math.cos(angle),
      y: center + 203 * Math.sin(angle),
    };
  });

  return (
    <div className="flex flex-col items-center w-full">
      <div className="w-full flex items-center justify-between gap-4 mb-6 pb-4 border-b border-[#24322B]">
        <div>
          <h3 className="font-display text-2xl text-[#F5F2EB]">
            La Ruleta
          </h3>
          <p className="text-sm text-[#A6B3AB] mt-0.5">
            {count} premios activos en el tablero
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

      <div className="relative w-full max-w-[440px] aspect-square mx-auto select-none">
        {/* Top brass pointer */}
        <div
          className="absolute left-1/2 -top-2 z-20 -translate-x-1/2 transition-transform duration-75 origin-top"
          style={{
            transform: `translateX(-50%) rotate(${lastPointerPulse ? -10 : 0}deg)`,
          }}
          aria-hidden="true"
        >
          <svg width="34" height="44" viewBox="0 0 34 44" fill="none">
            <path
              d="M17 42L4 12C2.5 8.5 5 4 9 4H25C29 4 31.5 8.5 30 12L17 42Z"
              fill="#D4A64A"
              stroke="#0B110E"
              strokeWidth="2.5"
            />
            <circle cx="17" cy="13" r="4.2" fill="#0B110E" />
          </svg>
        </div>

        {/* Wheel SVG */}
        <svg
          viewBox="0 0 440 440"
          className="w-full h-full drop-shadow-[0_18px_40px_rgba(0,0,0,0.55)]"
          role="img"
          aria-label="Ruleta de premios Che Carnal"
        >
          {/* Outer mahogany bezel */}
          <circle cx={center} cy={center} r="214" fill="#2A1B12" stroke="#C99B3B" strokeWidth="3" />
          <circle cx={center} cy={center} r="196" fill="#0E1511" />

          {/* Brass perimeter studs */}
          {studs.map((s, idx) => (
            <circle key={idx} cx={s.x} cy={s.y} r="3.2" fill="#D4A64A" />
          ))}

          {/* Rotating wheel group */}
          <g
            style={{
              transform: `rotate(${rotation}deg)`,
              transformOrigin: `${center}px ${center}px`,
              willChange: 'transform',
            }}
          >
            {wedges.map((w) => (
              <g key={w.prize.id}>
                <path
                  d={w.d}
                  fill={w.prize.color}
                  stroke="#C99B3B"
                  strokeWidth="1.5"
                />
                <g transform={`rotate(${w.textRotate}, ${center}, ${center})`}>
                  <text
                    x={center + 118}
                    y={center + 4}
                    fill="#F7F4EC"
                    fontSize={count > 9 ? '10.5' : '12'}
                    fontWeight="600"
                    textAnchor="middle"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    style={{ textShadow: '0 1px 2px rgba(0,0,0,0.65)' }}
                  >
                    {truncateLabel(w.prize.label, count > 9 ? 14 : 17)}
                  </text>
                </g>
              </g>
            ))}

            {/* Inner decorative brass ring */}
            <circle
              cx={center}
              cy={center}
              r="38"
              fill="#141C17"
              stroke="#D4A64A"
              strokeWidth="4"
            />
            <circle cx={center} cy={center} r="26" fill="#C99B3B" />
            <circle cx={center} cy={center} r="13" fill="#0B110E" />
          </g>
        </svg>

        {/* Center spin button overlay */}
        <button
          type="button"
          onClick={handleSpin}
          disabled={isSpinning || disabled}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[74px] h-[74px] rounded-full bg-[#C99B3B] hover:bg-[#D9AF56] active:scale-95 text-[#0B110E] font-bold text-xs tracking-wide border-4 border-[#0B110E] shadow-lg transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          aria-label="Girar ruleta"
        >
          {isSpinning ? '…' : 'Girar'}
        </button>
      </div>

      <div className="mt-8 w-full max-w-sm flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={handleSpin}
          disabled={isSpinning || disabled}
          className="w-full py-3.5 px-6 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] font-semibold text-base transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
        >
          {isSpinning ? 'Girando ruleta…' : 'Girar la ruleta'}
        </button>
        {disabled && disabledMessage && (
          <p className="text-xs text-[#C6A969] text-center">{disabledMessage}</p>
        )}
      </div>
    </div>
  );
}
