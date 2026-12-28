import { useEffect, useState } from 'react';
import { Check, Copy, Download, Printer, X } from 'lucide-react';
import {
  buildTicketPlayUrl,
  downloadBrandedQrPng,
  generateQrDataUrl,
} from '../../lib/qrcode';
import { type CasinoTicket } from '../../types/casino';

interface QrTicketModalProps {
  ticket: CasinoTicket | null;
  casinoName: string;
  onClose: () => void;
}

export function QrTicketModal({ ticket, casinoName, onClose }: QrTicketModalProps) {
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!ticket) {
      setQrUrl('');
      return;
    }
    const playUrl = buildTicketPlayUrl(ticket.id);
    void generateQrDataUrl(playUrl, 340).then(setQrUrl).catch(() => setQrUrl(''));
  }, [ticket]);

  if (!ticket) return null;

  const playUrl = buildTicketPlayUrl(ticket.id);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(playUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadBrandedQrPng({
        casinoName,
        title: `Invitación para ${ticket.customerName}`,
        subtitle: 'Escanea para girar y descubrir tu premio',
        code: ticket.id,
        url: playUrl,
        filename: `ticket-${ticket.id}.png`,
      });
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
    >
      <div className="relative w-full max-w-md rounded-2xl bg-[#111915] border border-[#2C3C34] p-6 sm:p-7 shadow-2xl print-only-ticket">
        <button
          type="button"
          onClick={onClose}
          className="no-print absolute right-4 top-4 p-2 rounded-lg text-[#9BA69F] hover:text-[#F5F2EB] hover:bg-[#1C2822] transition-colors cursor-pointer"
          aria-label="Cerrar"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-5">
          <p className="text-xs font-medium text-[#D4A64A] mb-1">
            {casinoName} · Ticket con QR
          </p>
          <h3 id="qr-modal-title" className="font-display text-2xl text-[#F5F2EB]">
            {ticket.customerName}
          </h3>
          {ticket.note && (
            <p className="text-xs text-[#A6B3AB] mt-1">{ticket.note}</p>
          )}
        </div>

        <div className="mx-auto w-60 h-60 rounded-xl bg-[#F7F4EC] p-3 flex items-center justify-center mb-5">
          {qrUrl ? (
            <img
              src={qrUrl}
              alt={`Código QR para ${ticket.customerName}`}
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-full h-full bg-[#E6E0D2] rounded-lg animate-pulse" />
          )}
        </div>

        <div className="text-center mb-5">
          <div className="text-xs text-[#9BA69F] mb-1">Código manual</div>
          <div className="font-mono text-2xl font-semibold text-[#F5F2EB] tracking-wider tabular-nums">
            {ticket.id}
          </div>
        </div>

        <div className="no-print border-t border-[#24322B] pt-4 mb-5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#9BA69F]">Premio asignado (solo tú lo ves)</span>
            <span className="font-semibold text-[#E2BC6B] truncate">
              {ticket.assignedPrizeId ? ticket.assignedPrizeLabel : 'Al azar'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#9BA69F]">Juego permitido</span>
            <span className="text-[#F5F2EB]">
              {ticket.allowedGame === 'cualquiera'
                ? 'Ruleta o tragamonedas'
                : ticket.allowedGame === 'ruleta'
                  ? 'Solo ruleta'
                  : 'Solo tragamonedas'}
            </span>
          </div>
        </div>

        <div className="no-print grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="py-2.5 px-3 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="py-2.5 px-3 rounded-lg border border-[#2C3C34] bg-[#16201B] hover:bg-[#1E2C25] text-[#F5F2EB] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copiado' : 'Enlace'}</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="py-2.5 px-3 rounded-lg border border-[#2C3C34] bg-[#16201B] hover:bg-[#1E2C25] text-[#F5F2EB] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>
    </div>
  );
}
