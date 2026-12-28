import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Image as ImageIcon,
  LogOut,
  QrCode,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  createTicket,
  deletePlayRecord,
  deleteTicketAdmin,
  initializeCloudDefaultsIfNeeded,
  listPlaysAdmin,
  listTicketsAdmin,
  loadAdminPin,
  saveAdminPin,
  saveCasinoConfig,
  saveCasinoCover,
  signOutAdmin,
  togglePlayDelivered,
  updateTicketAdmin,
} from '../lib/firebase';
import {
  DEFAULT_ADMIN_PIN,
  type AllowedGame,
  type CasinoConfig,
  type CasinoTicket,
  type PlayRecord,
  type TicketStatus,
} from '../types/casino';
import { AdminCoverTab } from './admin/AdminCoverTab';
import { AdminGameTab } from './admin/AdminGameTab';
import { AdminQrTab } from './admin/AdminQrTab';
import { AdminStatsTab } from './admin/AdminStatsTab';
import { QrTicketModal } from './admin/QrTicketModal';

type AdminTab = 'stats' | 'qr' | 'game' | 'cover';

interface AdminPanelProps {
  config: CasinoConfig;
  coverImageUrl: string;
  onConfigUpdated: (next: CasinoConfig) => void;
  onCoverUpdated: (nextUrl: string) => void;
  onExit: () => void;
}

export function AdminPanel({
  config,
  coverImageUrl,
  onConfigUpdated,
  onCoverUpdated,
  onExit,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('stats');
  const [tickets, setTickets] = useState<CasinoTicket[]>([]);
  const [plays, setPlays] = useState<PlayRecord[]>([]);
  const [currentPin, setCurrentPin] = useState(DEFAULT_ADMIN_PIN);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [activeQrTicket, setActiveQrTicket] = useState<CasinoTicket | null>(null);

  const showToast = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      await initializeCloudDefaultsIfNeeded(config, coverImageUrl);
      const [loadedTickets, loadedPlays, loadedPin] = await Promise.all([
        listTicketsAdmin(),
        listPlaysAdmin(),
        loadAdminPin(),
      ]);
      setTickets(loadedTickets);
      setPlays(loadedPlays);
      setCurrentPin(loadedPin);
    } catch {
      showToast('No se pudieron cargar los datos de la nube.', 'err');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const handleSaveConfig = async (next: CasinoConfig) => {
    try {
      await saveCasinoConfig(next);
      onConfigUpdated(next);
      showToast('Cambios guardados y sincronizados.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo guardar.', 'err');
      throw err;
    }
  };

  const handleSaveCover = async (url: string) => {
    try {
      await saveCasinoCover(url);
      onCoverUpdated(url);
      showToast('Foto de portada actualizada.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo actualizar la portada.', 'err');
      throw err;
    }
  };

  const handleSavePin = async (newPin: string) => {
    try {
      await saveAdminPin(newPin);
      setCurrentPin(newPin);
      showToast('Código del panel actualizado.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo actualizar el PIN.', 'err');
      throw err;
    }
  };

  const handleCreateTicket = async (input: {
    customerName: string;
    note: string;
    assignedPrizeId: string;
    assignedPrizeLabel: string;
    allowedGame: AllowedGame;
  }) => {
    const created = await createTicket(input);
    setTickets((prev) => [created, ...prev]);
    showToast(`Ticket ${created.id} creado para ${created.customerName}.`);
    return created;
  };

  const handleUpdateTicketPrize = async (
    ticketId: string,
    prizeId: string,
    prizeLabel: string,
  ) => {
    try {
      await updateTicketAdmin(ticketId, {
        assignedPrizeId: prizeId,
        assignedPrizeLabel: prizeLabel,
      });
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? { ...t, assignedPrizeId: prizeId, assignedPrizeLabel: prizeLabel }
            : t,
        ),
      );
      showToast('Premio asignado actualizado.');
    } catch {
      showToast('No se pudo actualizar el premio del ticket.', 'err');
    }
  };

  const handleUpdateTicketStatus = async (ticketId: string, status: TicketStatus) => {
    try {
      await updateTicketAdmin(ticketId, { status });
      setTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, status } : t)),
      );
      showToast(status === 'delivered' ? 'Ticket marcado como entregado.' : 'Estado actualizado.');
    } catch {
      showToast('No se pudo actualizar el estado del ticket.', 'err');
    }
  };

  const handleDeleteTicket = async (ticketId: string) => {
    try {
      await deleteTicketAdmin(ticketId);
      setTickets((prev) => prev.filter((t) => t.id !== ticketId));
      showToast('Ticket eliminado.');
    } catch {
      showToast('No se pudo eliminar el ticket.', 'err');
    }
  };

  const handleTogglePlayDelivered = async (play: PlayRecord) => {
    const nextDelivered = !play.delivered;
    try {
      await togglePlayDelivered(play.id, nextDelivered);
      setPlays((prev) =>
        prev.map((p) => (p.id === play.id ? { ...p, delivered: nextDelivered } : p)),
      );
      showToast(nextDelivered ? 'Premio marcado como entregado.' : 'Marcado como pendiente.');
    } catch {
      showToast('No se pudo actualizar el estado.', 'err');
    }
  };

  const handleDeletePlay = async (playId: string) => {
    try {
      await deletePlayRecord(playId);
      setPlays((prev) => prev.filter((p) => p.id !== playId));
      showToast('Registro eliminado.');
    } catch {
      showToast('No se pudo eliminar el registro.', 'err');
    }
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    onExit();
  };

  const navItems: { id: AdminTab; label: string; icon: typeof BarChart3 }[] = [
    { id: 'stats', label: 'Estadísticas', icon: BarChart3 },
    { id: 'qr', label: 'Premios y QR', icon: QrCode },
    { id: 'game', label: 'Editar juego', icon: SlidersHorizontal },
    { id: 'cover', label: 'Portada y código', icon: ImageIcon },
  ];

  return (
    <div className="min-h-screen bg-[#0B110E] text-[#F5F2EB] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="no-print lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-[#24322B] bg-[#0E1511] flex flex-col">
        <div className="px-6 py-5 border-b border-[#24322B] flex items-center justify-between lg:block">
          <div className="font-display text-xl text-[#F5F2EB] whitespace-nowrap">
            {config.casinoName}
          </div>
          <p className="text-xs text-[#9BA69F] mt-0.5 hidden lg:block">
            Panel de administración
          </p>
          <button
            type="button"
            onClick={onExit}
            className="lg:hidden inline-flex items-center gap-1.5 text-xs text-[#D8DFDB] hover:text-[#F5F2EB] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver</span>
          </button>
        </div>

        <nav className="flex lg:flex-col gap-1 p-3 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 text-left ${
                  active
                    ? 'bg-[#19251F] text-[#E2BC6B]'
                    : 'text-[#A6B3AB] hover:text-[#F5F2EB] hover:bg-[#141E19]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:flex flex-col gap-2 mt-auto p-4 border-t border-[#24322B]">
          <button
            type="button"
            onClick={onExit}
            className="w-full inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-[#D8DFDB] hover:bg-[#16201B] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Ver casino público</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs text-[#9BA69F] hover:text-[#F28482] hover:bg-[#16201B] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="no-print flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-6 lg:px-8 border-b border-[#24322B] flex items-center justify-between gap-4 bg-[#0B110E]">
          <div className="text-xs text-[#9BA69F] truncate">
            Administración /{' '}
            <span className="text-[#F5F2EB]">
              {navItems.find((i) => i.id === tab)?.label}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void refreshData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2C3C34] bg-[#121B16] hover:border-[#C99B3B]/60 text-xs text-[#D8DFDB] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
        </header>

        <div className="flex-1 p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {tab === 'stats' && (
            <AdminStatsTab
              plays={plays}
              tickets={tickets}
              loading={loading}
              onToggleDelivered={handleTogglePlayDelivered}
              onDeletePlay={handleDeletePlay}
              onGoToQr={() => setTab('qr')}
            />
          )}
          {tab === 'qr' && (
            <AdminQrTab
              prizes={config.prizes}
              tickets={tickets}
              loading={loading}
              onCreateTicket={handleCreateTicket}
              onUpdateTicketPrize={handleUpdateTicketPrize}
              onUpdateTicketStatus={handleUpdateTicketStatus}
              onDeleteTicket={handleDeleteTicket}
              onOpenQr={(ticket) => setActiveQrTicket(ticket)}
            />
          )}
          {tab === 'game' && (
            <AdminGameTab config={config} onSaveConfig={handleSaveConfig} />
          )}
          {tab === 'cover' && (
            <AdminCoverTab
              config={config}
              coverImageUrl={coverImageUrl}
              currentPin={currentPin}
              onSaveCover={handleSaveCover}
              onSaveConfig={handleSaveConfig}
              onSavePin={handleSavePin}
            />
          )}
        </div>
      </main>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`no-print fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg border text-xs font-medium shadow-xl ${
            toast.type === 'ok'
              ? 'bg-[#122019] border-[#3C7055] text-[#D8F0E2]'
              : 'bg-[#261414] border-[#823838] text-[#F9D0CE]'
          }`}
          role="status"
        >
          {toast.text}
        </div>
      )}

      {/* QR Ticket Preview Modal */}
      <QrTicketModal
        ticket={activeQrTicket}
        casinoName={config.casinoName}
        onClose={() => setActiveQrTicket(null)}
      />
    </div>
  );
}
