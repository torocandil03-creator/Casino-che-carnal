import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  ADMIN_EMAIL,
  DEFAULT_ADMIN_PIN,
  DEFAULT_CONFIG,
  DEFAULT_COVER_IMAGE,
  generateRandomCode,
  sanitizeCode,
  sanitizeId,
  type AllowedGame,
  type CasinoConfig,
  type CasinoPrize,
  type CasinoTicket,
  type GameType,
  type PlayRecord,
  type TicketStatus,
} from '../types/casino';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

export function isVerifiedAdmin(user: User | null): boolean {
  return Boolean(
    user && user.email === ADMIN_EMAIL && user.emailVerified === true,
  );
}

export async function signInAdminWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

export interface PublicCasinoState {
  config: CasinoConfig;
  coverImageUrl: string;
  isConfiguredInCloud: boolean;
}

export async function loadPublicCasinoState(): Promise<PublicCasinoState> {
  const configPath = 'casino_config/main';
  const mediaPath = 'casino_media/cover';
  let config: CasinoConfig = { ...DEFAULT_CONFIG };
  let coverImageUrl = DEFAULT_COVER_IMAGE;
  let isConfiguredInCloud = false;

  try {
    const [configSnap, mediaSnap] = await Promise.all([
      getDoc(doc(db, 'casino_config', 'main')),
      getDoc(doc(db, 'casino_media', 'cover')),
    ]);

    if (configSnap.exists()) {
      isConfiguredInCloud = true;
      const d = configSnap.data();
      const rawPrizes = Array.isArray(d.prizes) ? d.prizes : DEFAULT_CONFIG.prizes;
      const prizes: CasinoPrize[] = rawPrizes
        .slice(0, 12)
        .map((p: Record<string, unknown>, idx: number) => ({
          id: sanitizeId(String(p.id ?? `premio_${idx + 1}`)) || `premio_${idx + 1}`,
          label: String(p.label ?? 'Premio').slice(0, 60),
          description: String(p.description ?? '').slice(0, 160),
          color: /^#[0-9a-fA-F]{3,8}$/.test(String(p.color ?? ''))
            ? String(p.color)
            : '#0F4C3A',
          weight: Math.max(0, Number(p.weight ?? 10) || 0),
          active: p.active !== false,
        }));

      config = {
        casinoName: String(d.casinoName ?? DEFAULT_CONFIG.casinoName).slice(0, 60),
        heroTitle: String(d.heroTitle ?? DEFAULT_CONFIG.heroTitle).slice(0, 80),
        heroSubtitle: String(d.heroSubtitle ?? DEFAULT_CONFIG.heroSubtitle).slice(0, 200),
        ctaLabel: String(d.ctaLabel ?? DEFAULT_CONFIG.ctaLabel).slice(0, 40),
        claimInstructions: String(d.claimInstructions ?? DEFAULT_CONFIG.claimInstructions).slice(0, 240),
        activeGames:
          d.activeGames === 'ruleta' || d.activeGames === 'tragamonedas'
            ? d.activeGames
            : 'ambos',
        defaultGame: d.defaultGame === 'tragamonedas' ? 'tragamonedas' : 'ruleta',
        publicPlayCode:
          sanitizeCode(String(d.publicPlayCode ?? DEFAULT_CONFIG.publicPlayCode)) ||
          DEFAULT_CONFIG.publicPlayCode,
        publicCodeEnabled: Boolean(d.publicCodeEnabled),
        soundEnabled: d.soundEnabled !== false,
        prizes: prizes.length >= 2 ? prizes : DEFAULT_CONFIG.prizes,
        updatedAt: toDate(d.updatedAt),
      };
    }

    if (mediaSnap.exists()) {
      const m = mediaSnap.data();
      if (typeof m.coverImageUrl === 'string' && m.coverImageUrl.length > 0) {
        coverImageUrl = m.coverImageUrl;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${configPath} | ${mediaPath}`);
  }

  return { config, coverImageUrl, isConfiguredInCloud };
}

export async function saveCasinoConfig(config: CasinoConfig): Promise<void> {
  const path = 'casino_config/main';
  const normalizedCode = sanitizeCode(config.publicPlayCode);
  const safeCode = normalizedCode.length >= 3 ? normalizedCode : 'CARNAL2026';

  const safePrizes: CasinoPrize[] = config.prizes.slice(0, 12).map((p, idx) => ({
    id: sanitizeId(p.id) || `premio_${idx + 1}`,
    label: (p.label.trim() || `Premio ${idx + 1}`).slice(0, 60),
    description: p.description.trim().slice(0, 160),
    color: /^#[0-9a-fA-F]{3,8}$/.test(p.color) ? p.color : '#0F4C3A',
    weight: Math.max(0, Math.min(1000, Number(p.weight) || 0)),
    active: Boolean(p.active),
  }));

  if (safePrizes.length < 2) {
    throw new Error('Debes mantener al menos 2 premios configurados.');
  }

  try {
    await setDoc(doc(db, 'casino_config', 'main'), {
      casinoName: (config.casinoName.trim() || 'Che Carnal').slice(0, 60),
      heroTitle: (config.heroTitle.trim() || 'Gira la suerte en Che Carnal').slice(0, 80),
      heroSubtitle: config.heroSubtitle.trim().slice(0, 200),
      ctaLabel: (config.ctaLabel.trim() || 'Ingresar a jugar').slice(0, 40),
      claimInstructions: config.claimInstructions.trim().slice(0, 240),
      activeGames: config.activeGames,
      defaultGame: config.defaultGame,
      publicPlayCode: safeCode,
      publicCodeEnabled: Boolean(config.publicCodeEnabled),
      soundEnabled: Boolean(config.soundEnabled),
      prizes: safePrizes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCasinoCover(coverImageUrl: string): Promise<void> {
  const path = 'casino_media/cover';
  const trimmed = coverImageUrl.trim();
  if (!trimmed || trimmed.length > 495000) {
    throw new Error('La imagen es demasiado pesada o inválida. Intenta con otra imagen más pequeña.');
  }
  try {
    await setDoc(doc(db, 'casino_media', 'cover'), {
      coverImageUrl: trimmed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadAdminPin(): Promise<string> {
  const path = 'casino_admin/security';
  try {
    const snap = await getDoc(doc(db, 'casino_admin', 'security'));
    if (snap.exists()) {
      const pin = String(snap.data().adminPin ?? '');
      if (/^[0-9]{4,12}$/.test(pin)) return pin;
    }
    return DEFAULT_ADMIN_PIN;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveAdminPin(newPin: string): Promise<void> {
  const path = 'casino_admin/security';
  const clean = newPin.replace(/\D/g, '');
  if (clean.length < 4 || clean.length > 12) {
    throw new Error('El código debe tener entre 4 y 12 dígitos.');
  }
  try {
    await setDoc(doc(db, 'casino_admin', 'security'), {
      adminPin: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function initializeCloudDefaultsIfNeeded(
  currentConfig: CasinoConfig,
  currentCoverUrl: string,
): Promise<void> {
  const configSnap = await getDoc(doc(db, 'casino_config', 'main'));
  if (!configSnap.exists()) {
    await saveCasinoConfig(currentConfig);
  }
  const mediaSnap = await getDoc(doc(db, 'casino_media', 'cover'));
  if (!mediaSnap.exists()) {
    await saveCasinoCover(currentCoverUrl);
  }
  const secSnap = await getDoc(doc(db, 'casino_admin', 'security'));
  if (!secSnap.exists()) {
    await saveAdminPin(DEFAULT_ADMIN_PIN);
  }
}

function mapTicketDoc(id: string, d: Record<string, unknown>): CasinoTicket {
  return {
    id,
    customerName: String(d.customerName ?? ''),
    note: String(d.note ?? ''),
    assignedPrizeId: String(d.assignedPrizeId ?? ''),
    assignedPrizeLabel: String(d.assignedPrizeLabel ?? ''),
    allowedGame:
      d.allowedGame === 'ruleta' || d.allowedGame === 'tragamonedas'
        ? d.allowedGame
        : 'cualquiera',
    status:
      d.status === 'used' || d.status === 'delivered' ? d.status : 'active',
    createdAt: toDate(d.createdAt),
    playedAt: toDate(d.playedAt),
    deliveredAt: toDate(d.deliveredAt),
    playedGame:
      d.playedGame === 'ruleta' || d.playedGame === 'tragamonedas'
        ? d.playedGame
        : '',
    resultPrizeId: String(d.resultPrizeId ?? ''),
    resultPrizeLabel: String(d.resultPrizeLabel ?? ''),
    resultPrizeDescription: String(d.resultPrizeDescription ?? ''),
    folio: String(d.folio ?? ''),
  };
}

export async function fetchTicketById(rawCode: string): Promise<CasinoTicket | null> {
  const ticketId = sanitizeCode(rawCode);
  if (ticketId.length < 6) return null;
  const path = `tickets/${ticketId}`;
  try {
    const snap = await getDoc(doc(db, 'tickets', ticketId));
    if (!snap.exists()) return null;
    return mapTicketDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listTicketsAdmin(): Promise<CasinoTicket[]> {
  const path = 'tickets';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(150),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) =>
      mapTicketDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CreateTicketInput {
  customerName: string;
  note: string;
  assignedPrizeId: string;
  assignedPrizeLabel: string;
  allowedGame: AllowedGame;
}

export async function createTicket(input: CreateTicketInput): Promise<CasinoTicket> {
  const ticketId = generateRandomCode('CC-', 6);
  const path = `tickets/${ticketId}`;
  const safeName = (input.customerName.trim() || 'Invitado').slice(0, 80);
  const safeNote = input.note.trim().slice(0, 160);
  const safePrizeId = input.assignedPrizeId ? sanitizeId(input.assignedPrizeId) : '';
  const safePrizeLabel = input.assignedPrizeId ? input.assignedPrizeLabel.slice(0, 80) : '';

  try {
    await setDoc(doc(db, 'tickets', ticketId), {
      id: ticketId,
      customerName: safeName,
      note: safeNote,
      assignedPrizeId: safePrizeId,
      assignedPrizeLabel: safePrizeLabel,
      allowedGame: input.allowedGame,
      status: 'active',
      createdAt: serverTimestamp(),
      playedGame: '',
      resultPrizeId: '',
      resultPrizeLabel: '',
      resultPrizeDescription: '',
      folio: '',
    });

    return {
      id: ticketId,
      customerName: safeName,
      note: safeNote,
      assignedPrizeId: safePrizeId,
      assignedPrizeLabel: safePrizeLabel,
      allowedGame: input.allowedGame,
      status: 'active',
      createdAt: new Date(),
      playedAt: null,
      deliveredAt: null,
      playedGame: '',
      resultPrizeId: '',
      resultPrizeLabel: '',
      resultPrizeDescription: '',
      folio: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTicketAdmin(
  ticketId: string,
  updates: Partial<{
    assignedPrizeId: string;
    assignedPrizeLabel: string;
    status: TicketStatus;
    allowedGame: AllowedGame;
    customerName: string;
    note: string;
  }>,
): Promise<void> {
  const path = `tickets/${ticketId}`;
  const payload: Record<string, unknown> = {};
  if (updates.assignedPrizeId !== undefined) {
    payload.assignedPrizeId = updates.assignedPrizeId ? sanitizeId(updates.assignedPrizeId) : '';
  }
  if (updates.assignedPrizeLabel !== undefined) {
    payload.assignedPrizeLabel = updates.assignedPrizeLabel.slice(0, 80);
  }
  if (updates.allowedGame !== undefined) payload.allowedGame = updates.allowedGame;
  if (updates.customerName !== undefined) {
    payload.customerName = (updates.customerName.trim() || 'Invitado').slice(0, 80);
  }
  if (updates.note !== undefined) payload.note = updates.note.trim().slice(0, 160);
  if (updates.status !== undefined) {
    payload.status = updates.status;
    if (updates.status === 'delivered') {
      payload.deliveredAt = serverTimestamp();
    }
  }
  try {
    await updateDoc(doc(db, 'tickets', ticketId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTicketAdmin(ticketId: string): Promise<void> {
  const path = `tickets/${ticketId}`;
  try {
    await deleteDoc(doc(db, 'tickets', ticketId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordQrPlayAtomic(params: {
  ticket: CasinoTicket;
  game: GameType;
  prize: CasinoPrize;
  folio: string;
}): Promise<void> {
  const playId = `play_${generateRandomCode('', 10)}`;
  const batch = writeBatch(db);
  const ticketRef = doc(db, 'tickets', params.ticket.id);
  const playRef = doc(db, 'plays', playId);

  batch.update(ticketRef, {
    status: 'used',
    playedAt: serverTimestamp(),
    playedGame: params.game,
    resultPrizeId: params.prize.id,
    resultPrizeLabel: params.prize.label.slice(0, 80),
    resultPrizeDescription: params.prize.description.slice(0, 160),
    folio: params.folio,
  });

  batch.set(playRef, {
    id: playId,
    mode: 'qr',
    ticketId: params.ticket.id,
    publicCodeUsed: '',
    customerName: (params.ticket.customerName || 'Invitado').slice(0, 80),
    game: params.game,
    prizeId: params.prize.id,
    prizeLabel: params.prize.label.slice(0, 80),
    prizeDescription: params.prize.description.slice(0, 160),
    folio: params.folio,
    delivered: false,
    playedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tickets/${params.ticket.id} + plays/${playId}`);
  }
}

export async function recordPublicPlay(params: {
  publicCodeUsed: string;
  customerName: string;
  game: GameType;
  prize: CasinoPrize;
  folio: string;
}): Promise<void> {
  const playId = `play_${generateRandomCode('', 10)}`;
  const path = `plays/${playId}`;
  try {
    await setDoc(doc(db, 'plays', playId), {
      id: playId,
      mode: 'public',
      ticketId: '',
      publicCodeUsed: sanitizeCode(params.publicCodeUsed),
      customerName: (params.customerName.trim() || 'Público').slice(0, 80),
      game: params.game,
      prizeId: params.prize.id,
      prizeLabel: params.prize.label.slice(0, 80),
      prizeDescription: params.prize.description.slice(0, 160),
      folio: params.folio,
      delivered: false,
      playedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listPlaysAdmin(): Promise<PlayRecord[]> {
  const path = 'plays';
  try {
    const q = query(
      collection(db, path),
      orderBy('playedAt', 'desc'),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        mode: d.mode === 'qr' ? 'qr' : 'public',
        ticketId: String(d.ticketId ?? ''),
        publicCodeUsed: String(d.publicCodeUsed ?? ''),
        customerName: String(d.customerName ?? 'Invitado'),
        game: d.game === 'tragamonedas' ? 'tragamonedas' : 'ruleta',
        prizeId: String(d.prizeId ?? ''),
        prizeLabel: String(d.prizeLabel ?? ''),
        prizeDescription: String(d.prizeDescription ?? ''),
        folio: String(d.folio ?? ''),
        delivered: Boolean(d.delivered),
        playedAt: toDate(d.playedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function togglePlayDelivered(
  playId: string,
  delivered: boolean,
): Promise<void> {
  const path = `plays/${playId}`;
  try {
    await updateDoc(doc(db, 'plays', playId), { delivered });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePlayRecord(playId: string): Promise<void> {
  const path = `plays/${playId}`;
  try {
    await deleteDoc(doc(db, 'plays', playId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
