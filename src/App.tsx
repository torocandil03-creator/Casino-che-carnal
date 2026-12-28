import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { KeyRound, Lock, ShieldCheck, Ticket } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { AdminPinModal } from './components/AdminPinModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ResultModal } from './components/ResultModal';
import { RouletteGame } from './components/RouletteGame';
import { SlotGame } from './components/SlotGame';
import { playUiClick } from './lib/audio';
import {
  auth,
  fetchTicketById,
  loadPublicCasinoState,
  recordPublicPlay,
  recordQrPlayAtomic,
} from './lib/firebase';
import {
  DEFAULT_CONFIG,
  DEFAULT_COVER_IMAGE,
  ROULETTE_CARD_IMAGE,
  SLOTS_CARD_IMAGE,
  formatDateTime,
  generateRandomCode,
  pickWeightedPrize,
  sanitizeCode,
  type CasinoConfig,
  type CasinoPrize,
  type CasinoTicket,
  type GameType,
} from './types/casino';

type AccessSession =
  | { type: 'locked' }
  | { type: 'public'; code: string; playerName: string }
  | { type: 'qr'; ticket: CasinoTicket };

function CasinoApp() {
  const [config, setConfig] = useState<CasinoConfig>(DEFAULT_CONFIG);
  const [coverImageUrl, setCoverImageUrl] = useState(DEFAULT_COVER_IMAGE);
  const [isConfiguredInCloud, setIsConfiguredInCloud] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [user, setUser] = useState<User | null>(null);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);

  const [codeInput, setCodeInput] = useState('');
  const [playerNameInput, setPlayerNameInput] = useState('');
  const [accessError, setAccessError] = useState('');
  const [checkingCode, setCheckingCode] = useState(false);
  const [session, setSession] = useState<AccessSession>({ type: 'locked' });
  const [selectedGame, setSelectedGame] = useState<GameType>('ruleta');

  const [resultModal, setResultModal] = useState<{
    open: boolean;
    prize: CasinoPrize;
    game: GameType;
    folio: string;
    customerName: string;
    cloudSaved: boolean;
    canPlayAgain: boolean;
  } | null>(null);

  const gameSectionRef = useRef<HTMLElement | null>(null);
  const codeInputRef = useRef<HTMLInputElement | null>(null);
  const secretTapRef = useRef<{ count: number; lastTime: number }>({ count: 0, lastTime: 0 });

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
    });
    return unsub;
  }, []);

  // Discreet desktop shortcut: Ctrl+Shift+A / Cmd+Shift+A opens admin PIN modal, plus live #admin hash
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setShowPinModal(true);
      }
    };
    const onHashChange = () => {
      if (window.location.hash === '#admin') {
        setShowPinModal(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  const handleBrandSecretTap = () => {
    const now = Date.now();
    if (now - secretTapRef.current.lastTime > 2000) {
      secretTapRef.current = { count: 1, lastTime: now };
    } else {
      secretTapRef.current = {
        count: secretTapRef.current.count + 1,
        lastTime: now,
      };
    }
    if (secretTapRef.current.count >= 5) {
      secretTapRef.current = { count: 0, lastTime: 0 };
      setShowPinModal(true);
    }
  };

  const scrollToGames = useCallback(() => {
    gameSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const verifyAccessCode = useCallback(
    async (rawCode: string, activeConfig: CasinoConfig, playerName?: string) => {
      const cleanCode = sanitizeCode(rawCode);
      if (!cleanCode) {
        setAccessError('Ingresa tu código o ticket QR para jugar.');
        return false;
      }

      setCheckingCode(true);
      setAccessError('');
      try {
        // 1. Check if it matches the public play code
        if (
          activeConfig.publicCodeEnabled &&
          cleanCode === sanitizeCode(activeConfig.publicPlayCode)
        ) {
          setSession({
            type: 'public',
            code: cleanCode,
            playerName: (playerName || playerNameInput).trim() || 'Invitado',
          });
          setSelectedGame(
            activeConfig.activeGames === 'ambos'
              ? activeConfig.defaultGame
              : activeConfig.activeGames,
          );
          playUiClick(soundEnabled);
          window.setTimeout(scrollToGames, 120);
          return true;
        }

        // 2. Otherwise check if it is a personal QR ticket in Firestore
        const ticket = await fetchTicketById(cleanCode);
        if (!ticket) {
          setAccessError(
            activeConfig.publicCodeEnabled
              ? 'Código o ticket no válido. Revisa que esté bien escrito.'
              : 'El acceso público está cerrado. Necesitas un ticket QR personal.',
          );
          return false;
        }

        if (ticket.status !== 'active') {
          setSession({ type: 'qr', ticket });
          setAccessError(
            `Este ticket ya fue jugado el ${formatDateTime(ticket.playedAt)}. Premio: ${ticket.resultPrizeLabel || 'Registrado'} (Folio ${ticket.folio || ticket.id}).`,
          );
          return false;
        }

        setSession({ type: 'qr', ticket });
        if (ticket.allowedGame !== 'cualquiera') {
          setSelectedGame(ticket.allowedGame);
        } else {
          setSelectedGame(
            activeConfig.activeGames === 'ambos'
              ? activeConfig.defaultGame
              : activeConfig.activeGames,
          );
        }
        playUiClick(soundEnabled);
        window.setTimeout(scrollToGames, 120);
        return true;
      } catch {
        setAccessError('No se pudo validar tu código en este momento. Intenta de nuevo.');
        return false;
      } finally {
        setCheckingCode(false);
      }
    },
    [playerNameInput, scrollToGames, soundEnabled],
  );

  useEffect(() => {
    let active = true;
    const boot = async () => {
      try {
        const state = await loadPublicCasinoState();
        if (!active) return;
        setConfig(state.config);
        setCoverImageUrl(state.coverImageUrl);
        setIsConfiguredInCloud(state.isConfiguredInCloud);
        setSoundEnabled(state.config.soundEnabled);
        setSelectedGame(
          state.config.activeGames === 'ambos'
            ? state.config.defaultGame
            : state.config.activeGames,
        );

        // Automatically detect QR URL params (?ticket=... or ?codigo=...) or discreet admin trigger (?admin / #admin)
        const params = new URLSearchParams(window.location.search);
        const ticketParam = params.get('ticket');
        const publicParam = params.get('codigo');
        if (params.has('admin') || window.location.hash === '#admin') {
          setShowPinModal(true);
        } else if (ticketParam) {
          setCodeInput(sanitizeCode(ticketParam));
          void verifyAccessCode(ticketParam, state.config);
        } else if (publicParam) {
          setCodeInput(sanitizeCode(publicParam));
          void verifyAccessCode(publicParam, state.config);
        }
      } catch {
        // Keep clean local defaults if cloud is unreachable
      } finally {
        if (active) setLoadingInitial(false);
      }
    };
    void boot();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const availableGames = useMemo<GameType[]>(() => {
    if (session.type === 'qr' && session.ticket.allowedGame !== 'cualquiera') {
      return [session.ticket.allowedGame];
    }
    if (config.activeGames === 'ruleta') return ['ruleta'];
    if (config.activeGames === 'tragamonedas') return ['tragamonedas'];
    return ['ruleta', 'tragamonedas'];
  }, [config.activeGames, session]);

  useEffect(() => {
    if (!availableGames.includes(selectedGame)) {
      setSelectedGame(availableGames[0]);
    }
  }, [availableGames, selectedGame]);

  const isGameUnlocked =
    session.type === 'public' ||
    (session.type === 'qr' && session.ticket.status === 'active');

  const handleAccessSubmit = (e: FormEvent) => {
    e.preventDefault();
    void verifyAccessCode(codeInput, config, playerNameInput);
  };

  // Determines prize cleanly BEFORE spinning (exact predetermined prize for QR tickets!)
  const handleRequestSpinPrize = (): CasinoPrize => {
    if (session.type === 'qr' && session.ticket.assignedPrizeId) {
      const assigned = config.prizes.find(
        (p) => p.id === session.ticket.assignedPrizeId,
      );
      if (assigned) return assigned;
      // Fallback if admin renamed/removed the prize after creating the ticket
      return {
        id: session.ticket.assignedPrizeId,
        label: session.ticket.assignedPrizeLabel || 'Premio especial',
        description: 'Presenta tu folio en barra o caja para reclamar tu premio.',
        color: '#B8862B',
        weight: 10,
        active: true,
      };
    }
    return pickWeightedPrize(config.prizes);
  };

  const handleSpinComplete = async (prize: CasinoPrize) => {
    const folio = generateRandomCode('FL-', 6);
    const activeGame = selectedGame;
    let cloudSaved = false;
    let customerName = 'Invitado';
    let canPlayAgain = true;

    if (session.type === 'qr') {
      customerName = session.ticket.customerName;
      canPlayAgain = false;
      try {
        await recordQrPlayAtomic({
          ticket: session.ticket,
          game: activeGame,
          prize,
          folio,
        });
        cloudSaved = true;
      } catch {
        cloudSaved = false;
      }
      setSession({
        type: 'qr',
        ticket: {
          ...session.ticket,
          status: 'used',
          playedAt: new Date(),
          playedGame: activeGame,
          resultPrizeId: prize.id,
          resultPrizeLabel: prize.label,
          resultPrizeDescription: prize.description,
          folio,
        },
      });
    } else if (session.type === 'public') {
      customerName = session.playerName;
      canPlayAgain = true;
      if (isConfiguredInCloud) {
        try {
          await recordPublicPlay({
            publicCodeUsed: session.code,
            customerName,
            game: activeGame,
            prize,
            folio,
          });
          cloudSaved = true;
        } catch {
          cloudSaved = false;
        }
      }
    }

    setResultModal({
      open: true,
      prize,
      game: activeGame,
      folio,
      customerName,
      cloudSaved,
      canPlayAgain,
    });
  };

  if (showAdminPanel) {
    return (
      <AdminPanel
        config={config}
        coverImageUrl={coverImageUrl}
        onConfigUpdated={(next) => {
          setConfig(next);
          setIsConfiguredInCloud(true);
          setSoundEnabled(next.soundEnabled);
        }}
        onCoverUpdated={(nextUrl) => setCoverImageUrl(nextUrl)}
        onExit={() => setShowAdminPanel(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0B110E] text-[#F5F2EB] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 — pure casino storefront, no visible admin link */}
      <header className="sticky top-0 z-30 h-16 px-5 sm:px-8 border-b border-[#1E2B24] bg-[#0B110E]/92 backdrop-blur-md flex items-center justify-between gap-8">
        <a
          href="#inicio"
          onClick={handleBrandSecretTap}
          className="font-display text-xl sm:text-2xl font-semibold text-[#F5F2EB] whitespace-nowrap shrink-0 select-none"
        >
          {config.casinoName}
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#B8C2BC]">
          <a
            href="#inicio"
            className="hover:text-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
          >
            Inicio
          </a>
          <a
            href="#juegos"
            className="hover:text-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
          >
            Mesas
          </a>
          <a
            href="#como-jugar"
            className="hover:text-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
          >
            Cómo jugar
          </a>
        </nav>

        <button
          type="button"
          onClick={() => {
            if (isGameUnlocked) {
              scrollToGames();
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
              window.setTimeout(() => codeInputRef.current?.focus(), 250);
            }
          }}
          className="px-4 py-2 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Jugar ahora
        </button>
      </header>

      <main className="flex-1">
        {/* Hero with customizable Cover Photo */}
        <section
          id="inicio"
          className="relative w-full min-h-[540px] lg:min-h-[600px] flex items-end lg:items-center overflow-hidden border-b border-[#1E2B24]"
        >
          <img
            src={coverImageUrl}
            alt={`Portada de ${config.casinoName}`}
            className="absolute inset-0 w-full h-full object-cover object-center"
            referrerPolicy="no-referrer"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = DEFAULT_COVER_IMAGE;
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B110E] via-[#0B110E]/70 to-[#0B110E]/35 lg:bg-gradient-to-r lg:from-[#0B110E]/92 lg:via-[#0B110E]/70 lg:to-[#0B110E]/25" />

          <div className="relative z-10 max-w-6xl w-full mx-auto px-5 sm:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-14 items-center">
            <div className="max-w-xl">
              <p className="text-xs font-medium text-[#E2BC6B] mb-3 tracking-wide">
                ♠ &nbsp; ♥ &nbsp; Ruleta · Tragamonedas · Premios &nbsp; ♦ &nbsp; ♣
              </p>
              <h1
                className="font-display text-[#F5F2EB] font-semibold leading-[1.08] tracking-tight mb-4"
                style={{
                  fontSize: 'clamp(2.35rem, 4.5vw, 3.85rem)',
                  textWrap: 'balance',
                }}
              >
                {config.heroTitle}
              </h1>
              <p className="text-base text-[#D4DCD7] leading-relaxed max-w-lg">
                {config.heroSubtitle}
              </p>
            </div>

            {/* Access Code / QR Ticket Card */}
            <div className="w-full max-w-md lg:ml-auto rounded-2xl bg-[#101814]/92 backdrop-blur-md border border-[#C99B3B]/40 p-6 sm:p-7 shadow-2xl">
              {session.type === 'qr' && session.ticket.status === 'active' ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#1C2C24] border border-[#C99B3B]/40 flex items-center justify-center text-[#E2BC6B] shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-xl text-[#F5F2EB]">
                        Hola, {session.ticket.customerName}
                      </h2>
                      <p className="text-xs text-[#A6B3AB] mt-0.5">
                        Tu ticket <span className="font-mono text-[#E2BC6B]">{session.ticket.id}</span> está listo para jugar.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={scrollToGames}
                    className="w-full py-3 px-4 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Ir a jugar ahora
                  </button>
                </div>
              ) : session.type === 'public' ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#1C2C24] border border-[#C99B3B]/40 flex items-center justify-center text-[#E2BC6B] shrink-0">
                      <Ticket className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-xl text-[#F5F2EB]">
                        Acceso habilitado
                      </h2>
                      <p className="text-xs text-[#A6B3AB] mt-0.5">
                        Código <span className="font-mono text-[#E2BC6B]">{session.code}</span> · {session.playerName}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={scrollToGames}
                      className="flex-1 py-3 px-4 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Ir a la mesa
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSession({ type: 'locked' });
                        setCodeInput('');
                        setAccessError('');
                      }}
                      className="py-3 px-4 rounded-lg border border-[#2C3C34] bg-[#141E19] hover:bg-[#1C2822] text-xs font-medium text-[#D8DFDB] transition-colors cursor-pointer"
                    >
                      Cambiar
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleAccessSubmit} className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl text-[#F5F2EB]">
                      Ingresa tu código o QR
                    </h2>
                    <p className="text-xs text-[#A6B3AB] mt-1">
                      Escanea tu ticket QR con la cámara o escribe tu código aquí.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label htmlFor="access-code-input" className="sr-only">
                        Código de acceso o ticket QR
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-[#8D9992] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          ref={codeInputRef}
                          id="access-code-input"
                          type="text"
                          value={codeInput}
                          onChange={(e) => {
                            setCodeInput(sanitizeCode(e.target.value));
                            setAccessError('');
                          }}
                          placeholder="Ej. CARNAL2026 o CC-XXXXXX"
                          className="w-full pl-10 pr-4 py-3 rounded-lg bg-[#0B110E] border border-[#2C3C34] font-mono text-sm text-[#F5F2EB] placeholder:text-[#66736C] focus:outline-none focus:border-[#C99B3B]"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="player-name-input" className="sr-only">
                        Tu nombre (opcional)
                      </label>
                      <input
                        id="player-name-input"
                        type="text"
                        maxLength={80}
                        value={playerNameInput}
                        onChange={(e) => setPlayerNameInput(e.target.value)}
                        placeholder="Tu nombre (opcional)"
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B110E] border border-[#2C3C34] text-sm text-[#F5F2EB] placeholder:text-[#66736C] focus:outline-none focus:border-[#C99B3B]"
                      />
                    </div>
                  </div>

                  {accessError && (
                    <p className="text-xs text-[#F28482] leading-relaxed">{accessError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={checkingCode || loadingInitial}
                    className="w-full py-3 px-5 rounded-lg bg-[#C99B3B] hover:bg-[#D9AF56] text-[#0B110E] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {checkingCode ? 'Verificando…' : config.ctaLabel}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* Active Games Arena */}
        <section
          id="juegos"
          ref={gameSectionRef}
          className="max-w-6xl w-full mx-auto px-5 sm:px-8 py-16 lg:py-20"
        >
          <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl text-[#F5F2EB]">
                Zona de juego
              </h2>
              <p className="text-sm text-[#A6B3AB] mt-1.5">
                {isGameUnlocked
                  ? 'Todo listo. Elige tu mesa y haz tu jugada.'
                  : 'Vista previa de las mesas. Ingresa tu código o escanea tu QR arriba para jugar.'}
              </p>
            </div>

            {availableGames.length > 1 && (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#121B16] border border-[#24322B]">
                <button
                  type="button"
                  onClick={() => setSelectedGame('ruleta')}
                  className={`px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    selectedGame === 'ruleta'
                      ? 'bg-[#C99B3B] text-[#0B110E]'
                      : 'text-[#A6B3AB] hover:text-[#F5F2EB]'
                  }`}
                >
                  La Ruleta
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedGame('tragamonedas')}
                  className={`px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    selectedGame === 'tragamonedas'
                      ? 'bg-[#C99B3B] text-[#0B110E]'
                      : 'text-[#A6B3AB] hover:text-[#F5F2EB]'
                  }`}
                >
                  Tragamonedas
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-8 items-start">
            {/* Playable Table Surface */}
            <div className="rounded-2xl bg-[#101814] border border-[#24322B] p-6 sm:p-9">
              {selectedGame === 'ruleta' ? (
                <RouletteGame
                  prizes={config.prizes}
                  soundEnabled={soundEnabled}
                  onToggleSound={() => setSoundEnabled((prev) => !prev)}
                  disabled={!isGameUnlocked}
                  disabledMessage="Ingresa tu código público o escanea tu QR para habilitar el giro."
                  onRequestSpinPrize={handleRequestSpinPrize}
                  onSpinComplete={(prize) => void handleSpinComplete(prize)}
                />
              ) : (
                <SlotGame
                  prizes={config.prizes}
                  soundEnabled={soundEnabled}
                  onToggleSound={() => setSoundEnabled((prev) => !prev)}
                  disabled={!isGameUnlocked}
                  disabledMessage="Ingresa tu código público o escanea tu QR para habilitar la jugada."
                  onRequestSpinPrize={handleRequestSpinPrize}
                  onSpinComplete={(prize) => void handleSpinComplete(prize)}
                />
              )}

              {!isGameUnlocked && (
                <div className="mt-5 flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                      window.setTimeout(() => codeInputRef.current?.focus(), 350);
                    }}
                    className="inline-flex items-center gap-2 text-xs font-medium text-[#E2BC6B] hover:text-[#F5F2EB] transition-colors cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Desbloquear con código o QR</span>
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3">
                {availableGames.includes('ruleta') && (
                  <button
                    type="button"
                    onClick={() => setSelectedGame('ruleta')}
                    className={`rounded-xl overflow-hidden border text-left transition-colors cursor-pointer bg-[#101814] ${
                      selectedGame === 'ruleta'
                        ? 'border-[#C99B3B]'
                        : 'border-[#24322B] hover:border-[#4B5F54]'
                    }`}
                  >
                    <div className="aspect-4/3 overflow-hidden bg-[#16201B]">
                      <img
                        src={ROULETTE_CARD_IMAGE}
                        alt="Mesa de ruleta"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="px-3.5 py-2.5">
                      <div className="text-xs font-semibold text-[#F5F2EB] truncate">La Ruleta</div>
                    </div>
                  </button>
                )}
                {availableGames.includes('tragamonedas') && (
                  <button
                    type="button"
                    onClick={() => setSelectedGame('tragamonedas')}
                    className={`rounded-xl overflow-hidden border text-left transition-colors cursor-pointer bg-[#101814] ${
                      selectedGame === 'tragamonedas'
                        ? 'border-[#C99B3B]'
                        : 'border-[#24322B] hover:border-[#4B5F54]'
                    }`}
                  >
                    <div className="aspect-4/3 overflow-hidden bg-[#16201B]">
                      <img
                        src={SLOTS_CARD_IMAGE}
                        alt="Máquina tragamonedas"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="px-3.5 py-2.5">
                      <div className="text-xs font-semibold text-[#F5F2EB] truncate">Tragamonedas</div>
                    </div>
                  </button>
                )}
              </div>

              <div className="rounded-2xl border border-[#24322B] bg-[#101814] p-6">
                <h3 className="font-display text-xl text-[#F5F2EB] mb-3">
                  Premios en mesa
                </h3>
                <ul className="divide-y divide-[#1E2A24]">
                  {config.prizes
                    .filter((p) => p.active)
                    .slice(0, 8)
                    .map((prize) => (
                      <li
                        key={prize.id}
                        className="py-2.5 flex items-center justify-between gap-3 text-sm"
                      >
                        <span className="text-[#E6E2D8] truncate">{prize.label}</span>
                        <span
                          className="w-3 h-3 rounded-sm shrink-0"
                          style={{ backgroundColor: prize.color }}
                          aria-hidden="true"
                        />
                      </li>
                    ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="como-jugar"
          className="border-t border-[#1E2B24] bg-[#0D1411]"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
            <h2 className="font-display text-2xl sm:text-3xl text-[#F5F2EB] mb-10">
              Cómo participar
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
              <div className="border-t border-[#2C3C34] pt-5">
                <div className="font-mono text-xs text-[#E2BC6B] mb-2">01.</div>
                <h3 className="font-display text-xl text-[#F5F2EB] mb-2">
                  Recibe tu código o QR
                </h3>
                <p className="text-sm text-[#A6B3AB] leading-relaxed">
                  Escanea el ticket QR que te entreguen en mesa o escribe el código público activo del día.
                </p>
              </div>
              <div className="border-t border-[#2C3C34] pt-5">
                <div className="font-mono text-xs text-[#E2BC6B] mb-2">02.</div>
                <h3 className="font-display text-xl text-[#F5F2EB] mb-2">
                  Gira y descubre tu premio
                </h3>
                <p className="text-sm text-[#A6B3AB] leading-relaxed">
                  Juega en la ruleta o en la tragamonedas clásica. Al detenerse verás tu resultado al instante.
                </p>
              </div>
              <div className="border-t border-[#2C3C34] pt-5">
                <div className="font-mono text-xs text-[#E2BC6B] mb-2">03.</div>
                <h3 className="font-display text-xl text-[#F5F2EB] mb-2">
                  Muestra tu folio en caja
                </h3>
                <p className="text-sm text-[#A6B3AB] leading-relaxed">
                  {config.claimInstructions}
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#1E2B24] px-5 sm:px-8 py-7 bg-[#0B110E]">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-[#8D9992]">
          <span>© {new Date().getFullYear()} {config.casinoName}</span>
          <span className="tracking-widest text-[#C99B3B]/80" aria-hidden="true">
            ♠ ♥ ♦ ♣
          </span>
        </div>
      </footer>

      {/* Admin PIN Gate Modal */}
      <AdminPinModal
        open={showPinModal}
        user={user}
        onClose={() => setShowPinModal(false)}
        onUnlocked={() => {
          setShowPinModal(false);
          setShowAdminPanel(true);
        }}
      />

      {/* Winning Result Modal */}
      {resultModal && (
        <ResultModal
          open={resultModal.open}
          casinoName={config.casinoName}
          customerName={resultModal.customerName}
          game={resultModal.game}
          prize={resultModal.prize}
          folio={resultModal.folio}
          claimInstructions={config.claimInstructions}
          cloudSaved={resultModal.cloudSaved}
          canPlayAgain={resultModal.canPlayAgain}
          onPlayAgain={() => setResultModal(null)}
          onClose={() => setResultModal(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CasinoApp />
    </ErrorBoundary>
  );
}
