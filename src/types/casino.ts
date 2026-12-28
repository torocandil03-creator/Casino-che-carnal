export type ActiveGamesMode = 'ambos' | 'ruleta' | 'tragamonedas';
export type GameType = 'ruleta' | 'tragamonedas';
export type AllowedGame = 'cualquiera' | 'ruleta' | 'tragamonedas';
export type TicketStatus = 'active' | 'used' | 'delivered';

export interface CasinoPrize {
  id: string;
  label: string;
  description: string;
  color: string;
  weight: number;
  active: boolean;
}

export interface CasinoConfig {
  casinoName: string;
  heroTitle: string;
  heroSubtitle: string;
  ctaLabel: string;
  claimInstructions: string;
  activeGames: ActiveGamesMode;
  defaultGame: GameType;
  publicPlayCode: string;
  publicCodeEnabled: boolean;
  soundEnabled: boolean;
  prizes: CasinoPrize[];
  updatedAt?: Date | null;
}

export interface CasinoTicket {
  id: string;
  customerName: string;
  note: string;
  assignedPrizeId: string;
  assignedPrizeLabel: string;
  allowedGame: AllowedGame;
  status: TicketStatus;
  createdAt?: Date | null;
  playedAt?: Date | null;
  deliveredAt?: Date | null;
  playedGame: '' | GameType;
  resultPrizeId: string;
  resultPrizeLabel: string;
  resultPrizeDescription: string;
  folio: string;
}

export interface PlayRecord {
  id: string;
  mode: 'qr' | 'public';
  ticketId: string;
  publicCodeUsed: string;
  customerName: string;
  game: GameType;
  prizeId: string;
  prizeLabel: string;
  prizeDescription: string;
  folio: string;
  delivered: boolean;
  playedAt?: Date | null;
}

export const ADMIN_EMAIL = 'checarnaljose@gmail.com';
export const DEFAULT_ADMIN_PIN = '667170';

export const DEFAULT_COVER_IMAGE = '/src/assets/images/hero_casino_cover_1798492641968.jpg';
export const ROULETTE_CARD_IMAGE = '/src/assets/images/game_roulette_wheel_1798492642589.jpg';
export const SLOTS_CARD_IMAGE = '/src/assets/images/game_prize_slots_1798492642386.jpg';

export const COVER_PRESETS = [
  {
    id: 'lounge',
    label: 'Salón Esmeralda',
    url: DEFAULT_COVER_IMAGE,
  },
  {
    id: 'roulette',
    label: 'Ruleta Europea',
    url: ROULETTE_CARD_IMAGE,
  },
  {
    id: 'slots',
    label: 'Tragamonedas Clásica',
    url: SLOTS_CARD_IMAGE,
  },
];

export const PRIZE_COLOR_PALETTE = [
  '#0F4C3A',
  '#8C1D28',
  '#B8862B',
  '#1C2A24',
  '#6E2133',
  '#1F4E5F',
  '#7A591E',
  '#2F3B36',
];

export const DEFAULT_PRIZES: CasinoPrize[] = [
  {
    id: 'premio_bebida',
    label: 'Bebida de cortesía',
    description: 'Válida por una bebida clásica o coctel de la casa.',
    color: '#0F4C3A',
    weight: 22,
    active: true,
  },
  {
    id: 'premio_descuento10',
    label: '10% de descuento',
    description: 'Aplica en tu consumo total del día de hoy.',
    color: '#8C1D28',
    weight: 24,
    active: true,
  },
  {
    id: 'premio_entrada',
    label: 'Botana para la mesa',
    description: 'Una orden de botana especial cortesía de la casa.',
    color: '#1C2A24',
    weight: 16,
    active: true,
  },
  {
    id: 'premio_shot',
    label: 'Ronda de bienvenida',
    description: 'Brindis especial seleccionado por la barra.',
    color: '#B8862B',
    weight: 14,
    active: true,
  },
  {
    id: 'premio_descuento20',
    label: '20% de descuento',
    description: 'Beneficio preferencial para tu siguiente cuenta.',
    color: '#6E2133',
    weight: 8,
    active: true,
  },
  {
    id: 'premio_vip',
    label: 'Premio Mayor VIP',
    description: 'Experiencia especial o cortesía estelar de Che Carnal.',
    color: '#7A591E',
    weight: 4,
    active: true,
  },
  {
    id: 'premio_giro',
    label: 'Otro intento gratis',
    description: 'Pide en barra un nuevo código para volver a girar.',
    color: '#1F4E5F',
    weight: 12,
    active: true,
  },
  {
    id: 'premio_sorpresa',
    label: 'Cortesía sorpresa',
    description: 'Presenta tu folio para descubrir el obsequio del día.',
    color: '#2F3B36',
    weight: 10,
    active: true,
  },
];

export const DEFAULT_CONFIG: CasinoConfig = {
  casinoName: 'Casino Che Carnal',
  heroTitle: 'Vive la emoción del Casino Che Carnal',
  heroSubtitle: 'Ingresa tu código de acceso o escanea tu ticket QR para girar la ruleta o tirar en la tragamonedas.',
  ctaLabel: 'Entrar a jugar',
  claimInstructions: 'Presenta tu folio ganador en barra o caja para hacer válido tu premio.',
  activeGames: 'ambos',
  defaultGame: 'ruleta',
  publicPlayCode: 'CARNAL2026',
  publicCodeEnabled: true,
  soundEnabled: true,
  prizes: DEFAULT_PRIZES,
  updatedAt: null,
};

export function sanitizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

export function generateRandomCode(prefix: string, length = 6): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return `${prefix}${out}`;
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function pickWeightedPrize(prizes: CasinoPrize[]): CasinoPrize {
  const active = prizes.filter((p) => p.active);
  const pool = active.length >= 2 ? active : prizes;
  const totalWeight = pool.reduce((sum, p) => sum + Math.max(0, Number(p.weight) || 0), 0);
  if (totalWeight <= 0) {
    return pool[0];
  }
  let r = Math.random() * totalWeight;
  for (const prize of pool) {
    r -= Math.max(0, Number(prize.weight) || 0);
    if (r <= 0) return prize;
  }
  return pool[pool.length - 1];
}

export function formatDateTime(date?: Date | null): string {
  if (!date) return 'Reciente';
  try {
    return new Intl.DateTimeFormat('es-MX', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return 'Reciente';
  }
}
