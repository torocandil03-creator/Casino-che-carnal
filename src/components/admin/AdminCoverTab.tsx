import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, RefreshCw, Save, Upload } from 'lucide-react';
import {
  buildPublicPlayUrl,
  compressCoverImageFile,
  downloadBrandedQrPng,
  generateQrDataUrl,
} from '../../lib/qrcode';
import {
  COVER_PRESETS,
  DEFAULT_COVER_IMAGE,
  generateRandomCode,
  sanitizeCode,
  type CasinoConfig,
} from '../../types/casino';

interface AdminCoverTabProps {
  config: CasinoConfig;
  coverImageUrl: string;
  currentPin: string;
  onSaveCover: (url: string) => Promise<void>;
  onSaveConfig: (next: CasinoConfig) => Promise<void>;
  onSavePin: (newPin: string) => Promise<void>;
}

export function AdminCoverTab({
  config,
  coverImageUrl,
  currentPin,
  onSaveCover,
  onSaveConfig,
  onSavePin,
}: AdminCoverTabProps) {
  const [previewUrl, setPreviewUrl] = useState(coverImageUrl);
  const [customUrlInput, setCustomUrlInput] = useState(
    coverImageUrl.startsWith('data:') ? '' : coverImageUrl,
  );
  const [publicCode, setPublicCode] = useState(config.publicPlayCode);
  const [publicEnabled, setPublicEnabled] = useState(config.publicCodeEnabled);
  const [newPin, setNewPin] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [savingCover, setSavingCover] = useState(false);
  const [savingCode, setSavingCode] = useState(false);
  const [savingPin, setSavingPin] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const normalizedCode = sanitizeCode(publicCode) || 'CARNAL2026';
  const publicPlayUrl = buildPublicPlayUrl(normalizedCode);

  useEffect(() => {
    void generateQrDataUrl(publicPlayUrl, 260).then(setQrDataUrl).catch(() => setQrDataUrl(''));
  }, [publicPlayUrl]);

  const handleFileChange = async (file?: File | null) => {
    if (!file) return;
    setUploadError('');
    try {
      const compressed = await compressCoverImageFile(file);
      setPreviewUrl(compressed);
      setCustomUrlInput('');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    }
  };

  const handleSaveCover = async () => {
    setSavingCover(true);
    setUploadError('');
    try {
      const target = customUrlInput.trim() || previewUrl;
      await onSaveCover(target);
      setPreviewUrl(target);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Error al guardar la portada.');
    } finally {
      setSavingCover(false);
    }
  };

  const handleSaveCode = async () => {
    setSavingCode(true);
    try {
      await onSaveConfig({
        ...config,
        publicPlayCode: normalizedCode,
        publicCodeEnabled: publicEnabled,
      });
      setPublicCode(normalizedCode);
    } finally {
      setSavingCode(false);
    }
  };

  const handleCopyPublicUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicPlayUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadPublicQr = async () => {
    await downloadBrandedQrPng({
      casinoName: config.casinoName,
      title: 'Escanea para jugar',
      subtitle: 'Válido mientras el código público esté activo',
      code: normalizedCode,
      url: publicPlayUrl,
      filename: `qr-publico-${normalizedCode}.png`,
    });
  };

  const handleSavePinClick = async () => {
    const clean = newPin.replace(/\D/g, '');
    if (clean.length < 4 || clean.length > 12) return;
    setSavingPin(true);
    try {
      await onSavePin(clean);
      setNewPin('');
    } finally {
      setSavingPin(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl text-[#F5F2EB]">
          Portada y código público
        </h2>
        <p className="text-sm text-[#A6B3AB] mt-1">
          Actualiza la fotografía principal del casino, controla el código para todo el público y tu acceso de panel.
        </p>
      </div>

      {/* Cover Photo Manager */}
      <div className="rounded-xl bg-[#121B16] border border-[#24322B] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#F5F2EB]">
              Foto de portada
            </h3>
            <p className="text-xs text-[#9BA69F] mt-0.5">
              Se optimiza automáticamente para cargar rápido en celulares y computadoras.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveCover}
            disabled={savingCover}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingCover ? 'Guardando…' : 'Guardar portada'}</span>
          </button>
        </div>

        <div className="relative aspect-16/9 w-full rounded-xl overflow-hidden bg-[#0B110E] border border-[#24322B]">
          <img
            src={customUrlInput.trim() || previewUrl}
            alt="Vista previa de la foto de portada"
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = DEFAULT_COVER_IMAGE;
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B110E]/85 via-[#0B110E]/30 to-transparent flex items-end p-5">
            <div>
              <p className="text-xs text-[#D4A64A]">{config.casinoName}</p>
              <p className="font-display text-2xl text-[#F5F2EB]">{config.heroTitle}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void handleFileChange(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#2C3C34] bg-[#0B110E] hover:border-[#C99B3B]/60 text-xs font-medium text-[#F5F2EB] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Subir foto desde equipo</span>
          </button>

          <div className="flex-1 min-w-[220px]">
            <input
              type="url"
              value={customUrlInput}
              onChange={(e) => setCustomUrlInput(e.target.value)}
              placeholder="O pega el enlace https:// de tu imagen"
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-xs text-[#F5F2EB] placeholder:text-[#68756E] focus:outline-none focus:border-[#C99B3B]"
            />
          </div>
        </div>

        {uploadError && <p className="text-xs text-[#F28482]">{uploadError}</p>}

        <div>
          <p className="text-xs text-[#9BA69F] mb-2.5">Galería sugerida</p>
          <div className="grid grid-cols-3 gap-3">
            {COVER_PRESETS.map((preset) => {
              const active = (customUrlInput.trim() || previewUrl) === preset.url;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setPreviewUrl(preset.url);
                    setCustomUrlInput('');
                  }}
                  className={`relative aspect-16/9 rounded-lg overflow-hidden border-2 transition-colors cursor-pointer ${
                    active ? 'border-[#C99B3B]' : 'border-[#24322B] hover:border-[#51645A]'
                  }`}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-black/65 px-2 py-1 text-[11px] text-[#F5F2EB] text-left truncate">
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Public Code & Table QR */}
      <div className="rounded-xl bg-[#121B16] border border-[#24322B] p-6">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-6 items-start">
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#F5F2EB]">
                Código para el público
              </h3>
              <p className="text-xs text-[#9BA69F] mt-0.5">
                Cualquier cliente que ingrese este código (o escanee el QR de mesa) podrá jugar y ganar según las probabilidades configuradas.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                maxLength={32}
                value={publicCode}
                onChange={(e) => setPublicCode(sanitizeCode(e.target.value))}
                placeholder="CARNAL2026"
                className="flex-1 min-w-[180px] px-4 py-2.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] font-mono text-base font-semibold tracking-wider text-[#F5F2EB] focus:outline-none focus:border-[#C99B3B]"
              />
              <button
                type="button"
                onClick={() => setPublicCode(generateRandomCode('CC', 6))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#2C3C34] bg-[#0B110E] hover:border-[#C99B3B]/60 text-xs text-[#F5F2EB] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Generar otro</span>
              </button>
            </div>

            <label className="inline-flex items-center gap-2.5 text-sm text-[#D8DFDB] cursor-pointer">
              <input
                type="checkbox"
                checked={publicEnabled}
                onChange={(e) => setPublicEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#C99B3B]"
              />
              <span>Permitir jugar con este código público</span>
            </label>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleSaveCode}
                disabled={savingCode}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingCode ? 'Guardando…' : 'Guardar código público'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyPublicUrl}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#2C3C34] bg-[#0B110E] hover:border-[#C99B3B]/60 text-xs text-[#F5F2EB] transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Enlace copiado' : 'Copiar enlace'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center gap-3">
            <div className="w-40 h-40 rounded-xl bg-[#F7F4EC] p-2.5 flex items-center justify-center">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Código QR público"
                  className="w-full h-full object-contain"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-full h-full bg-[#E6E0D2] rounded-lg animate-pulse" />
              )}
            </div>
            <button
              type="button"
              onClick={handleDownloadPublicQr}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2C3C34] bg-[#0B110E] hover:border-[#C99B3B]/60 text-xs text-[#F5F2EB] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar QR</span>
            </button>
          </div>
        </div>
      </div>

      {/* Panel Security PIN */}
      <div className="rounded-xl bg-[#121B16] border border-[#24322B] p-6 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#F5F2EB]">
            Código del panel de control
          </h3>
          <p className="text-xs text-[#9BA69F] mt-0.5">
            PIN actual: <span className="font-mono text-[#E2BC6B] tabular-nums">{currentPin}</span>. Puedes cambiarlo por otro código de 4 a 12 dígitos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 max-w-md">
          <input
            type="text"
            inputMode="numeric"
            maxLength={12}
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 12))}
            placeholder="Nuevo código (ej. 667170)"
            className="flex-1 min-w-[180px] px-3.5 py-2.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] font-mono text-sm text-[#F5F2EB] focus:outline-none focus:border-[#C99B3B] tabular-nums"
          />
          <button
            type="button"
            onClick={handleSavePinClick}
            disabled={savingPin || newPin.replace(/\D/g, '').length < 4}
            className="px-4 py-2.5 rounded-lg border border-[#2C3C34] bg-[#0B110E] hover:border-[#C99B3B]/60 text-xs font-medium text-[#F5F2EB] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
          >
            {savingPin ? 'Guardando…' : 'Actualizar PIN'}
          </button>
        </div>
      </div>
    </div>
  );
}
