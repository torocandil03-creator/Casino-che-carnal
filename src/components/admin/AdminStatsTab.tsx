import { useMemo } from 'react';
import { Check, Download, Trash2 } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatDateTime,
  type CasinoTicket,
  type PlayRecord,
} from '../../types/casino';

interface AdminStatsTabProps {
  plays: PlayRecord[];
  tickets: CasinoTicket[];
  loading: boolean;
  onToggleDelivered: (play: PlayRecord) => Promise<void>;
  onDeletePlay: (playId: string) => Promise<void>;
  onGoToQr: () => void;
}

export function AdminStatsTab({
  plays,
  tickets,
  loading,
  onToggleDelivered,
  onDeletePlay,
  onGoToQr,
}: AdminStatsTabProps) {
  const stats = useMemo(() => {
    const totalPlays = plays.length;
    const totalTickets = tickets.length;
    const playedTickets = tickets.filter((t) => t.status !== 'active').length;
    const pendingDelivery = plays.filter((p) => !p.delivered).length;
    return { totalPlays, totalTickets, playedTickets, pendingDelivery };
  }, [plays, tickets]);

  const prizeDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    plays.forEach((p) => {
      const key = p.prizeLabel || 'Premio';
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, total]) => ({
        name: name.length > 18 ? `${name.slice(0, 17)}…` : name,
        fullName: name,
        total,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [plays]);

  const last7Days = useMemo(() => {
    const days: { key: string; label: string; jugadas: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const label = new Intl.DateTimeFormat('es-MX', {
        weekday: 'short',
        day: 'numeric',
      }).format(d);
      days.push({ key, label, jugadas: 0 });
    }
    const indexByKey = new Map(days.map((item, idx) => [item.key, idx]));
    plays.forEach((p) => {
      if (!p.playedAt) return;
      const key = `${p.playedAt.getFullYear()}-${p.playedAt.getMonth()}-${p.playedAt.getDate()}`;
      const idx = indexByKey.get(key);
      if (idx !== undefined) days[idx].jugadas += 1;
    });
    return days;
  }, [plays]);

  const handleExportCsv = () => {
    const headers = ['Fecha', 'Cliente', 'Modo', 'Juego', 'Premio', 'Folio', 'Entregado'];
    const rows = plays.map((p) => [
      formatDateTime(p.playedAt),
      `"${p.customerName.replace(/"/g, '""')}"`,
      p.mode === 'qr' ? 'QR personal' : `Código (${p.publicCodeUsed})`,
      p.game === 'ruleta' ? 'Ruleta' : 'Tragamonedas',
      `"${p.prizeLabel.replace(/"/g, '""')}"`,
      p.folio,
      p.delivered ? 'Sí' : 'No',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'estadisticas-che-carnal.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-[#121B16] border border-[#24322B] animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-xl bg-[#121B16] border border-[#24322B] animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl text-[#F5F2EB]">
            Estadísticas
          </h2>
          <p className="text-sm text-[#A6B3AB] mt-1">
            Resumen real de jugadas, tickets QR y premios por entregar.
          </p>
        </div>
        {plays.length > 0 && (
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#2C3C34] bg-[#121B16] hover:border-[#C99B3B]/60 text-xs font-medium text-[#F5F2EB] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar CSV</span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#121B16] border border-[#24322B] p-5">
          <div className="text-xs text-[#9BA69F] mb-2">Total de jugadas</div>
          <div className="font-mono text-3xl font-semibold text-[#F5F2EB] tabular-nums">
            {stats.totalPlays}
          </div>
        </div>
        <div className="rounded-xl bg-[#121B16] border border-[#24322B] p-5">
          <div className="text-xs text-[#9BA69F] mb-2">Tickets QR creados</div>
          <div className="font-mono text-3xl font-semibold text-[#F5F2EB] tabular-nums">
            {stats.totalTickets}
          </div>
        </div>
        <div className="rounded-xl bg-[#121B16] border border-[#24322B] p-5">
          <div className="text-xs text-[#9BA69F] mb-2">Tickets jugados</div>
          <div className="font-mono text-3xl font-semibold text-[#F5F2EB] tabular-nums">
            {stats.playedTickets}
          </div>
        </div>
        <div className="rounded-xl bg-[#121B16] border border-[#24322B] p-5">
          <div className="text-xs text-[#9BA69F] mb-2">Por entregar</div>
          <div className="font-mono text-3xl font-semibold text-[#E2BC6B] tabular-nums">
            {stats.pendingDelivery}
          </div>
        </div>
      </div>

      {plays.length === 0 ? (
        <div className="rounded-xl bg-[#121B16] border border-[#24322B] p-10 text-center">
          <h3 className="font-display text-xl text-[#F5F2EB] mb-2">
            Aún no hay jugadas registradas
          </h3>
          <p className="text-sm text-[#A6B3AB] max-w-md mx-auto mb-6">
            Crea tu primer ticket QR con premio asignado o comparte el código público para ver las gráficas en tiempo real.
          </p>
          <button
            type="button"
            onClick={onGoToQr}
            className="px-5 py-2.5 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] text-sm font-semibold transition-colors cursor-pointer"
          >
            Crear primer ticket QR
          </button>
        </div>
      ) : (
        <>
          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-[#121B16] border border-[#24322B] p-5 sm:p-6">
              <h3 className="text-sm font-semibold text-[#F5F2EB] mb-1">
                Premios más entregados
              </h3>
              <p className="text-xs text-[#9BA69F] mb-5">
                Distribución acumulada según las jugadas registradas
              </p>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={prizeDistribution}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1F2C25" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} stroke="#8D9992" fontSize={11} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={118}
                      stroke="#A6B3AB"
                      fontSize={11}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B110E',
                        borderColor: '#2C3C34',
                        color: '#F5F2EB',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="total" name="Jugadas" fill="#C99B3B" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-[#121B16] border border-[#24322B] p-5 sm:p-6">
              <h3 className="text-sm font-semibold text-[#F5F2EB] mb-1">
                Actividad de los últimos 7 días
              </h3>
              <p className="text-xs text-[#9BA69F] mb-5">
                Total de giros diarios entre ruleta y tragamonedas
              </p>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={last7Days} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="playsFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#C99B3B" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#C99B3B" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1F2C25" vertical={false} />
                    <XAxis dataKey="label" stroke="#8D9992" fontSize={11} tickLine={false} />
                    <YAxis allowDecimals={false} stroke="#8D9992" fontSize={11} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B110E',
                        borderColor: '#2C3C34',
                        color: '#F5F2EB',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="jugadas"
                      name="Jugadas"
                      stroke="#C99B3B"
                      strokeWidth={2}
                      fill="url(#playsFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Recent Plays Table */}
          <div className="rounded-xl bg-[#121B16] border border-[#24322B] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#24322B]">
              <h3 className="text-sm font-semibold text-[#F5F2EB]">
                Historial reciente de jugadas
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-[#9BA69F] border-b border-[#24322B]">
                  <tr>
                    <th className="py-3 px-5 font-medium">Fecha</th>
                    <th className="py-3 px-4 font-medium">Cliente</th>
                    <th className="py-3 px-4 font-medium">Acceso</th>
                    <th className="py-3 px-4 font-medium">Juego</th>
                    <th className="py-3 px-4 font-medium">Premio</th>
                    <th className="py-3 px-4 font-medium">Folio</th>
                    <th className="py-3 px-4 font-medium">Estado</th>
                    <th className="py-3 px-5 font-medium text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2A24]">
                  {plays.map((play) => (
                    <tr key={play.id} className="hover:bg-[#16211B] transition-colors">
                      <td className="py-3 px-5 text-xs text-[#A6B3AB] whitespace-nowrap tabular-nums">
                        {formatDateTime(play.playedAt)}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#F5F2EB] whitespace-nowrap">
                        {play.customerName}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#B8C2BC] whitespace-nowrap">
                        {play.mode === 'qr' ? 'QR personal' : `Código ${play.publicCodeUsed}`}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#B8C2BC] whitespace-nowrap">
                        {play.game === 'ruleta' ? 'Ruleta' : 'Tragamonedas'}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-[#E2BC6B] whitespace-nowrap">
                        {play.prizeLabel}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#D8DFDB] whitespace-nowrap tabular-nums">
                        {play.folio}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span className={play.delivered ? 'text-[#73C696]' : 'text-[#E2BC6B]'}>
                          {play.delivered ? 'Entregado' : 'Pendiente'}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void onToggleDelivered(play)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#2C3C34] bg-[#0F1713] hover:border-[#C99B3B]/60 text-xs text-[#F5F2EB] transition-colors cursor-pointer"
                            title={play.delivered ? 'Marcar como pendiente' : 'Marcar como entregado'}
                          >
                            <Check className="w-3 h-3" />
                            <span>{play.delivered ? 'Pendiente' : 'Entregar'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeletePlay(play.id)}
                            className="p-1.5 rounded-md text-[#8D9992] hover:text-[#F28482] hover:bg-[#1F2C25] transition-colors cursor-pointer"
                            aria-label="Eliminar registro"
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
          </div>
        </>
      )}
    </div>
  );
}
