import { useMemo, useState, type FormEvent } from 'react';
import { Check, QrCode, Search, Trash2 } from 'lucide-react';
import {
  formatDateTime,
  type AllowedGame,
  type CasinoPrize,
  type CasinoTicket,
  type TicketStatus,
} from '../../types/casino';

interface AdminQrTabProps {
  prizes: CasinoPrize[];
  tickets: CasinoTicket[];
  loading: boolean;
  onCreateTicket: (input: {
    customerName: string;
    note: string;
    assignedPrizeId: string;
    assignedPrizeLabel: string;
    allowedGame: AllowedGame;
  }) => Promise<CasinoTicket>;
  onUpdateTicketPrize: (ticketId: string, prizeId: string, prizeLabel: string) => Promise<void>;
  onUpdateTicketStatus: (ticketId: string, status: TicketStatus) => Promise<void>;
  onDeleteTicket: (ticketId: string) => Promise<void>;
  onOpenQr: (ticket: CasinoTicket) => void;
}

export function AdminQrTab({
  prizes,
  tickets,
  loading,
  onCreateTicket,
  onUpdateTicketPrize,
  onUpdateTicketStatus,
  onDeleteTicket,
  onOpenQr,
}: AdminQrTabProps) {
  const [customerName, setCustomerName] = useState('');
  const [note, setNote] = useState('');
  const [selectedPrizeId, setSelectedPrizeId] = useState('');
  const [allowedGame, setAllowedGame] = useState<AllowedGame>('cualquiera');
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<'todos' | TicketStatus>('todos');
  const [search, setSearch] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) return;
    setCreating(true);
    try {
      const matchedPrize = prizes.find((p) => p.id === selectedPrizeId);
      const created = await onCreateTicket({
        customerName: customerName.trim(),
        note: note.trim(),
        assignedPrizeId: matchedPrize ? matchedPrize.id : '',
        assignedPrizeLabel: matchedPrize ? matchedPrize.label : '',
        allowedGame,
      });
      setCustomerName('');
      setNote('');
      onOpenQr(created);
    } finally {
      setCreating(false);
    }
  };

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (filter !== 'todos' && t.status !== filter) return false;
      if (!q) return true;
      return (
        t.customerName.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.note.toLowerCase().includes(q) ||
        t.assignedPrizeLabel.toLowerCase().includes(q) ||
        t.resultPrizeLabel.toLowerCase().includes(q)
      );
    });
  }, [tickets, filter, search]);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl text-[#F5F2EB]">
          Premios y códigos QR
        </h2>
        <p className="text-sm text-[#A6B3AB] mt-1">
          Elige el premio que le tocará al cliente y genera su ticket QR único para habilitarle una jugada.
        </p>
      </div>

      {/* Create Ticket Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl bg-[#121B16] border border-[#24322B] p-6 space-y-5"
      >
        <div className="text-sm font-semibold text-[#F5F2EB]">
          Nuevo ticket personalizado
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="qr-customer-name" className="block text-xs text-[#A6B3AB]">
              Nombre del cliente
            </label>
            <input
              id="qr-customer-name"
              type="text"
              required
              maxLength={80}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Ej. Carlos Méndez"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-sm text-[#F5F2EB] placeholder:text-[#66736C] focus:outline-none focus:border-[#C99B3B]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="qr-assigned-prize" className="block text-xs text-[#A6B3AB]">
              Premio que le va a tocar
            </label>
            <select
              id="qr-assigned-prize"
              value={selectedPrizeId}
              onChange={(e) => setSelectedPrizeId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-sm text-[#F5F2EB] focus:outline-none focus:border-[#C99B3B]"
            >
              <option value="">Al azar (según probabilidades)</option>
              {prizes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="qr-allowed-game" className="block text-xs text-[#A6B3AB]">
              Juego habilitado
            </label>
            <select
              id="qr-allowed-game"
              value={allowedGame}
              onChange={(e) => setAllowedGame(e.target.value as AllowedGame)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-sm text-[#F5F2EB] focus:outline-none focus:border-[#C99B3B]"
            >
              <option value="cualquiera">Cualquiera</option>
              <option value="ruleta">Solo ruleta</option>
              <option value="tragamonedas">Solo tragamonedas</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="qr-note" className="block text-xs text-[#A6B3AB]">
              Nota opcional
            </label>
            <input
              id="qr-note"
              type="text"
              maxLength={160}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ej. Mesa 4 · Cumpleaños"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-sm text-[#F5F2EB] placeholder:text-[#66736C] focus:outline-none focus:border-[#C99B3B]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <p className="text-xs text-[#8D9992]">
            El cliente no verá el premio asignado hasta que la ruleta o los carretes se detengan.
          </p>
          <button
            type="submit"
            disabled={creating || !customerName.trim()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <QrCode className="w-4 h-4" />
            <span>{creating ? 'Generando…' : 'Generar ticket y QR'}</span>
          </button>
        </div>
      </form>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#121B16] border border-[#24322B]">
          {(
            [
              { id: 'todos', label: 'Todos' },
              { id: 'active', label: 'Activos' },
              { id: 'used', label: 'Jugados' },
              { id: 'delivered', label: 'Entregados' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filter === item.id
                  ? 'bg-[#C99B3B] text-[#0B110E]'
                  : 'text-[#A6B3AB] hover:text-[#F5F2EB]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#8D9992] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente o código"
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#121B16] border border-[#24322B] text-xs text-[#F5F2EB] placeholder:text-[#6F7C75] focus:outline-none focus:border-[#C99B3B]"
          />
        </div>
      </div>

      {/* Tickets Table */}
      <div className="rounded-xl bg-[#121B16] border border-[#24322B] overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 rounded-lg bg-[#18241E] animate-pulse" />
            ))}
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#A6B3AB]">
            {tickets.length === 0
              ? 'Todavía no has generado tickets QR. Crea el primero arriba.'
              : 'No hay tickets que coincidan con tu búsqueda o filtro.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-[#9BA69F] border-b border-[#24322B]">
                <tr>
                  <th className="py-3 px-5 font-medium">Código</th>
                  <th className="py-3 px-4 font-medium">Cliente</th>
                  <th className="py-3 px-4 font-medium">Premio asignado / ganado</th>
                  <th className="py-3 px-4 font-medium">Estado</th>
                  <th className="py-3 px-4 font-medium">Creado</th>
                  <th className="py-3 px-5 font-medium text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2A24]">
                {filteredTickets.map((ticket) => (
                  <tr key={ticket.id} className="hover:bg-[#16211B] transition-colors">
                    <td className="py-3 px-5 font-mono text-xs font-semibold text-[#F5F2EB] whitespace-nowrap tabular-nums">
                      {ticket.id}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-[#F5F2EB]">
                        {ticket.customerName}
                      </div>
                      {ticket.note && (
                        <div className="text-xs text-[#8D9992] truncate max-w-[180px]">
                          {ticket.note}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {ticket.status === 'active' ? (
                        <select
                          aria-label={`Premio asignado para ${ticket.customerName}`}
                          value={ticket.assignedPrizeId}
                          onChange={(e) => {
                            const pid = e.target.value;
                            const found = prizes.find((p) => p.id === pid);
                            void onUpdateTicketPrize(
                              ticket.id,
                              found ? found.id : '',
                              found ? found.label : '',
                            );
                          }}
                          className="px-2.5 py-1.5 rounded-md bg-[#0B110E] border border-[#2C3C34] text-xs text-[#E2BC6B] focus:outline-none focus:border-[#C99B3B]"
                        >
                          <option value="">Al azar</option>
                          {prizes.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="text-xs">
                          <span className="font-medium text-[#E2BC6B]">
                            {ticket.resultPrizeLabel || ticket.assignedPrizeLabel || 'Sin dato'}
                          </span>
                          {ticket.folio && (
                            <span className="block font-mono text-[11px] text-[#8D9992]">
                              Folio {ticket.folio}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span
                        className={
                          ticket.status === 'active'
                            ? 'text-[#E2BC6B]'
                            : ticket.status === 'used'
                              ? 'text-[#F5F2EB]'
                              : 'text-[#73C696]'
                        }
                      >
                        {ticket.status === 'active'
                          ? 'Activo'
                          : ticket.status === 'used'
                            ? 'Jugado'
                            : 'Entregado'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#9BA69F] whitespace-nowrap tabular-nums">
                      {formatDateTime(ticket.createdAt)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenQr(ticket)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#2C3C34] bg-[#0F1713] hover:border-[#C99B3B]/60 text-xs text-[#F5F2EB] transition-colors cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span>QR</span>
                        </button>
                        {ticket.status === 'used' && (
                          <button
                            type="button"
                            onClick={() => void onUpdateTicketStatus(ticket.id, 'delivered')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#2C3C34] bg-[#0F1713] hover:border-[#73C696]/60 text-xs text-[#73C696] transition-colors cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Entregar</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onDeleteTicket(ticket.id)}
                          className="p-1.5 rounded-md text-[#8D9992] hover:text-[#F28482] hover:bg-[#1F2C25] transition-colors cursor-pointer"
                          aria-label={`Eliminar ticket ${ticket.id}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
