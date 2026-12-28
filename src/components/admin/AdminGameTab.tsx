import { useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import {
  PRIZE_COLOR_PALETTE,
  sanitizeId,
  type ActiveGamesMode,
  type CasinoConfig,
  type CasinoPrize,
  type GameType,
} from '../../types/casino';

interface AdminGameTabProps {
  config: CasinoConfig;
  onSaveConfig: (next: CasinoConfig) => Promise<void>;
}

export function AdminGameTab({ config, onSaveConfig }: AdminGameTabProps) {
  const [draft, setDraft] = useState<CasinoConfig>({
    ...config,
    prizes: config.prizes.map((p) => ({ ...p })),
  });
  const [saving, setSaving] = useState(false);

  const totalWeight = draft.prizes
    .filter((p) => p.active)
    .reduce((sum, p) => sum + Math.max(0, Number(p.weight) || 0), 0);

  const handlePrizeChange = (index: number, patch: Partial<CasinoPrize>) => {
    setDraft((prev) => {
      const nextPrizes = [...prev.prizes];
      nextPrizes[index] = { ...nextPrizes[index], ...patch };
      return { ...prev, prizes: nextPrizes };
    });
  };

  const handleAddPrize = () => {
    if (draft.prizes.length >= 12) return;
    const nextIdx = draft.prizes.length;
    setDraft((prev) => ({
      ...prev,
      prizes: [
        ...prev.prizes,
        {
          id: sanitizeId(`premio_${Date.now()}_${nextIdx}`),
          label: `Premio ${nextIdx + 1}`,
          description: 'Presenta tu folio en caja para reclamarlo.',
          color: PRIZE_COLOR_PALETTE[nextIdx % PRIZE_COLOR_PALETTE.length],
          weight: 10,
          active: true,
        },
      ],
    }));
  };

  const handleRemovePrize = (index: number) => {
    if (draft.prizes.length <= 2) return;
    setDraft((prev) => ({
      ...prev,
      prizes: prev.prizes.filter((_, i) => i !== index),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveConfig(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl text-[#F5F2EB]">
            Editar juego y premios
          </h2>
          <p className="text-sm text-[#A6B3AB] mt-1">
            Personaliza los textos, los juegos activos y cada premio de la ruleta y tragamonedas.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Guardando…' : 'Guardar cambios'}</span>
        </button>
      </div>

      {/* General Settings */}
      <div className="rounded-xl bg-[#121B16] border border-[#24322B] p-6 space-y-5">
        <div className="text-sm font-semibold text-[#F5F2EB]">
          Textos y comportamiento
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="cfg-name" className="block text-xs text-[#A6B3AB]">
              Nombre del casino
            </label>
            <input
              id="cfg-name"
              type="text"
              maxLength={60}
              value={draft.casinoName}
              onChange={(e) => setDraft({ ...draft, casinoName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-sm text-[#F5F2EB] focus:outline-none focus:border-[#C99B3B]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cfg-cta" className="block text-xs text-[#A6B3AB]">
              Texto del botón principal
            </label>
            <input
              id="cfg-cta"
              type="text"
              maxLength={40}
              value={draft.ctaLabel}
              onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-sm text-[#F5F2EB] focus:outline-none focus:border-[#C99B3B]"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="cfg-title" className="block text-xs text-[#A6B3AB]">
              Título de portada
            </label>
            <input
              id="cfg-title"
              type="text"
              maxLength={80}
              value={draft.heroTitle}
              onChange={(e) => setDraft({ ...draft, heroTitle: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-sm text-[#F5F2EB] focus:outline-none focus:border-[#C99B3B]"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="cfg-subtitle" className="block text-xs text-[#A6B3AB]">
              Subtítulo de portada
            </label>
            <textarea
              id="cfg-subtitle"
              rows={2}
              maxLength={200}
              value={draft.heroSubtitle}
              onChange={(e) => setDraft({ ...draft, heroSubtitle: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-sm text-[#F5F2EB] focus:outline-none focus:border-[#C99B3B]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cfg-active-games" className="block text-xs text-[#A6B3AB]">
              Juegos disponibles
            </label>
            <select
              id="cfg-active-games"
              value={draft.activeGames}
              onChange={(e) =>
                setDraft({ ...draft, activeGames: e.target.value as ActiveGamesMode })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-sm text-[#F5F2EB] focus:outline-none focus:border-[#C99B3B]"
            >
              <option value="ambos">Ruleta y Tragamonedas</option>
              <option value="ruleta">Solo Ruleta</option>
              <option value="tragamonedas">Solo Tragamonedas</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cfg-default-game" className="block text-xs text-[#A6B3AB]">
              Juego inicial al entrar
            </label>
            <select
              id="cfg-default-game"
              value={draft.defaultGame}
              onChange={(e) =>
                setDraft({ ...draft, defaultGame: e.target.value as GameType })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-sm text-[#F5F2EB] focus:outline-none focus:border-[#C99B3B]"
            >
              <option value="ruleta">La Ruleta</option>
              <option value="tragamonedas">Tragamonedas</option>
            </select>
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="cfg-claim" className="block text-xs text-[#A6B3AB]">
              Instrucciones para reclamar el premio
            </label>
            <input
              id="cfg-claim"
              type="text"
              maxLength={240}
              value={draft.claimInstructions}
              onChange={(e) => setDraft({ ...draft, claimInstructions: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-sm text-[#F5F2EB] focus:outline-none focus:border-[#C99B3B]"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2.5 text-sm text-[#D8DFDB] cursor-pointer">
          <input
            type="checkbox"
            checked={draft.soundEnabled}
            onChange={(e) => setDraft({ ...draft, soundEnabled: e.target.checked })}
            className="w-4 h-4 accent-[#C99B3B]"
          />
          <span>Activar efectos de sonido por defecto</span>
        </label>
      </div>

      {/* Prizes Editor */}
      <div className="rounded-xl bg-[#121B16] border border-[#24322B] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#F5F2EB]">
              Premios y probabilidades ({draft.prizes.length}/12)
            </h3>
            <p className="text-xs text-[#9BA69F] mt-0.5">
              El peso define la probabilidad al jugar con código público. Con QR personal tú decides el premio exacto.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddPrize}
            disabled={draft.prizes.length >= 12}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2C3C34] bg-[#0B110E] hover:border-[#C99B3B]/60 text-xs font-medium text-[#F5F2EB] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar premio</span>
          </button>
        </div>

        {/* Live proportional strip */}
        {totalWeight > 0 && (
          <div className="w-full h-3 rounded-full overflow-hidden flex bg-[#0B110E]">
            {draft.prizes
              .filter((p) => p.active && p.weight > 0)
              .map((p) => (
                <div
                  key={p.id}
                  style={{
                    width: `${(p.weight / totalWeight) * 100}%`,
                    backgroundColor: p.color,
                  }}
                  title={`${p.label}: ${Math.round((p.weight / totalWeight) * 100)}%`}
                />
              ))}
          </div>
        )}

        <div className="divide-y divide-[#1E2A24]">
          {draft.prizes.map((prize, idx) => {
            const sharePct =
              prize.active && totalWeight > 0
                ? Math.round((Math.max(0, prize.weight) / totalWeight) * 100)
                : 0;
            return (
              <div
                key={prize.id}
                className="py-4 first:pt-1 last:pb-1 grid grid-cols-1 lg:grid-cols-[auto_1fr_1.2fr_90px_auto_auto] gap-3 items-center"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={prize.color}
                    onChange={(e) => handlePrizeChange(idx, { color: e.target.value })}
                    className="w-9 h-9 rounded-md bg-transparent border border-[#2C3C34] cursor-pointer"
                    aria-label={`Color para ${prize.label}`}
                  />
                </div>

                <input
                  type="text"
                  maxLength={60}
                  value={prize.label}
                  onChange={(e) => handlePrizeChange(idx, { label: e.target.value })}
                  placeholder="Nombre del premio"
                  className="w-full px-3 py-2 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-sm text-[#F5F2EB] focus:outline-none focus:border-[#C99B3B]"
                />

                <input
                  type="text"
                  maxLength={160}
                  value={prize.description}
                  onChange={(e) => handlePrizeChange(idx, { description: e.target.value })}
                  placeholder="Descripción breve"
                  className="w-full px-3 py-2 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-xs text-[#D8DFDB] focus:outline-none focus:border-[#C99B3B]"
                />

                <div className="flex items-center gap-2 lg:flex-col lg:items-end lg:gap-0.5">
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={prize.weight}
                    onChange={(e) =>
                      handlePrizeChange(idx, {
                        weight: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-20 px-2.5 py-1.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] font-mono text-xs text-right text-[#F5F2EB] tabular-nums focus:outline-none focus:border-[#C99B3B]"
                    aria-label={`Peso de probabilidad de ${prize.label}`}
                  />
                  <span className="text-[11px] font-mono text-[#9BA69F] tabular-nums">
                    {sharePct}%
                  </span>
                </div>

                <label className="inline-flex items-center gap-1.5 text-xs text-[#A6B3AB] cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={prize.active}
                    onChange={(e) => handlePrizeChange(idx, { active: e.target.checked })}
                    className="w-4 h-4 accent-[#C99B3B]"
                  />
                  <span>Activo</span>
                </label>

                <button
                  type="button"
                  onClick={() => handleRemovePrize(idx)}
                  disabled={draft.prizes.length <= 2}
                  className="p-2 rounded-md text-[#8D9992] hover:text-[#F28482] hover:bg-[#1F2C25] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                  aria-label={`Eliminar ${prize.label}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
