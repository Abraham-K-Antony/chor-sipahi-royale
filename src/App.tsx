import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Crown,
  LogIn,
  Plus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AVATARS } from './game/avatars';
import {
  InternalGameState,
  accusePlayer,
  addBot,
  addChatMessage,
  addPlayer,
  applyDoctorShield,
  applyPostmanPeek,
  createInitialState,
  getNextBotAction,
  pickCard,
  projectPublicState,
  rajaCallGuesser,
  removePlayer,
  resetMatch,
  startNewRound,
  submitEscapeGuess,
  updateSettings,
} from './game/engine';
import {
  ClientNetwork,
  HostConnectionStatus,
  HostNetwork,
  apiCreateRoom,
  apiFetchRoom,
  apiRoomAction,
  checkServerRoomBackend,
} from './game/network';
import { ALL_ROLE_LIST } from './game/roles';
import { sound } from './game/sound';
import { GameMode, PublicGameState, RoomSettings } from './game/types';
import { ChatDrawer } from './components/ChatDrawer';
import { GameBoard } from './components/GameBoard';
import { LobbyView } from './components/LobbyView';
import { RulesModal } from './components/RulesModal';
import { ScoreboardView } from './components/ScoreboardView';

type Screen = 'home' | 'create' | 'join' | 'game';

function getOrCreatePlayerId(): string {
  // Use sessionStorage so opening two tabs on the same browser gives each tab its own player ID!
  try {
    const existing = sessionStorage.getItem('cs_player_id');
    if (existing) return existing;
    const id = `p_${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem('cs_player_id', id);
    return id;
  } catch {
    return `p_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [createMode, setCreateMode] = useState<GameMode>('online');
  const [playerName, setPlayerName] = useState(() => {
    try {
      return localStorage.getItem('cs_player_name') || '';
    } catch {
      return '';
    }
  });
  const [avatarId, setAvatarId] = useState(() => {
    try {
      return Number(localStorage.getItem('cs_avatar_id') || '0');
    } catch {
      return 0;
    }
  });
  const [joinCode, setJoinCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [muted, setMuted] = useState(sound.muted);

  // Authoritative state (only used when THIS tab is host or Pass & Play)
  const [hostState, setHostState] = useState<InternalGameState | null>(null);
  const hostStateRef = useRef<InternalGameState | null>(null);
  hostStateRef.current = hostState;

  // Projected public state rendered for BOTH host and guest!
  const [viewState, setViewState] = useState<PublicGameState | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [hostStatus, setHostStatus] = useState<HostConnectionStatus>('connecting');
  const myPlayerIdRef = useRef<string>(getOrCreatePlayerId());

  const hostNetRef = useRef<HostNetwork | null>(null);
  const clientNetRef = useRef<ClientNetwork | null>(null);
  const serverModeRef = useRef(false);
  const serverRoomCodeRef = useRef<string | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const lastSoundKeyRef = useRef<string>('');

  // Auto-detect ?room=XXXX invite links on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code && /^[A-Za-z0-9]{4}$/.test(code.trim())) {
      setJoinCode(code.trim().toUpperCase());
      setScreen('join');
    }
  }, []);

  // Persist profile locally
  const saveProfile = (name: string, av: number) => {
    try {
      localStorage.setItem('cs_player_name', name);
      localStorage.setItem('cs_avatar_id', String(av));
    } catch {
      // ignore
    }
  };

  // Sync authoritative state updates to host view & connected PeerJS guests
  const commitHostState = useCallback((updater: (prev: InternalGameState) => InternalGameState) => {
    setHostState((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      hostStateRef.current = next;
      setViewState(projectPublicState(next, myPlayerIdRef.current, next.mode !== 'passplay'));
      if (hostNetRef.current && next.mode === 'online') {
        hostNetRef.current.broadcastPersonalized((pid) => projectPublicState(next, pid, true));
      }
      return next;
    });
  }, []);

  // Cleanup network sockets & HTTP polling
  const teardownNetwork = useCallback(() => {
    hostNetRef.current?.destroy();
    hostNetRef.current = null;
    clientNetRef.current?.destroy();
    clientNetRef.current = null;
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    serverModeRef.current = false;
    serverRoomCodeRef.current = null;
  }, []);

  const startServerPolling = useCallback((code: string) => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
    }
    pollTimerRef.current = window.setInterval(async () => {
      if (!serverModeRef.current || !serverRoomCodeRef.current) return;
      try {
        const latest = await apiFetchRoom(code, myPlayerIdRef.current);
        setViewState(latest);
        if (isHost) setHostStatus('online');
      } catch {
        // Ignore transient single poll hiccups
      }
    }, 950);
  }, [isHost]);

  const sendServerAction = useCallback(async (payload: Record<string, unknown>) => {
    const code = serverRoomCodeRef.current;
    if (!code) return;
    try {
      const next = await apiRoomAction({
        ...payload,
        code,
        playerId: payload.playerId ?? myPlayerIdRef.current,
      });
      setViewState(next);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Action failed.');
    }
  }, []);

  useEffect(() => {
    return () => teardownNetwork();
  }, [teardownNetwork]);

  // Run automated bot turns whenever hostState changes
  useEffect(() => {
    if (!hostState || !isHost) return;
    const action = getNextBotAction(hostState);
    if (!action) return;

    const timer = window.setTimeout(() => {
      commitHostState((curr) => {
        // Re-check phase hasn't shifted before firing
        if (curr.phase !== hostState.phase || curr.roundNumber !== hostState.roundNumber) {
          return curr;
        }
        return action.run(curr);
      });
    }, action.delayMs);

    return () => window.clearTimeout(timer);
  }, [hostState, isHost, commitHostState]);

  // Celebratory confetti + sound cues on phase transitions
  useEffect(() => {
    if (!viewState) return;
    const key = `${viewState.roundNumber}_${viewState.phase}_${viewState.outcome?.escaped ? 'esc' : viewState.outcome?.correctGuess ? 'ok' : 'no'}`;
    if (key === lastSoundKeyRef.current) return;
    lastSoundKeyRef.current = key;

    if (viewState.phase === 'round_result' && viewState.outcome) {
      if (viewState.outcome.escaped) {
        sound.playEscape();
        confetti({ particleCount: 95, spread: 80, origin: { y: 0.6 }, colors: ['#f472b6', '#facc15', '#c084fc'] });
      } else if (viewState.outcome.correctGuess) {
        sound.playCaught();
        confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 }, colors: ['#34d399', '#38bdf8', '#facc15'] });
      } else {
        sound.playWrong();
      }
    } else if (viewState.phase === 'game_over') {
      sound.playCaught();
      confetti({ particleCount: 150, spread: 100, origin: { y: 0.55 } });
      window.setTimeout(
        () => confetti({ particleCount: 90, spread: 90, origin: { y: 0.5, x: 0.25 } }),
        350
      );
      window.setTimeout(
        () => confetti({ particleCount: 90, spread: 90, origin: { y: 0.5, x: 0.75 } }),
        550
      );
    }
  }, [viewState?.phase, viewState?.roundNumber, viewState?.outcome]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    sound.setMuted(next);
  };

  // --- Room Entry Actions ---

  const handleStartHostRoom = async (mode: GameMode) => {
    const cleanName = playerName.trim() || 'Player 1';
    saveProfile(cleanName, avatarId);
    setErrorMsg(null);
    teardownNetwork();

    if (mode === 'online') {
      setConnecting(true);
      const useServer = await checkServerRoomBackend();
      if (useServer) {
        try {
          const created = await apiCreateRoom({
            playerId: myPlayerIdRef.current,
            name: cleanName,
            avatarId,
          });
          setConnecting(false);
          serverModeRef.current = true;
          serverRoomCodeRef.current = created.code;
          setIsHost(true);
          setHostState(null);
          hostStateRef.current = null;
          setHostStatus('online');
          setViewState(created.state);
          setScreen('game');
          sound.playClick();
          startServerPolling(created.code);
          return;
        } catch (err) {
          setConnecting(false);
          setErrorMsg(err instanceof Error ? err.message : 'Could not create online room.');
          return;
        }
      }
      setConnecting(false);
    }

    const initial = createInitialState(
      { id: myPlayerIdRef.current, name: cleanName, avatarId },
      mode
    );
    setIsHost(true);
    setHostState(initial);
    hostStateRef.current = initial;
    setViewState(projectPublicState(initial, myPlayerIdRef.current, mode !== 'passplay'));
    setScreen('game');
    sound.playClick();

    if (mode === 'online') {
      setHostStatus('connecting');
      const net = new HostNetwork(initial.roomCode);
      net.onStatusChange = (status) => {
        setHostStatus(status);
      };
      net.onClientMessage = (msg, reply) => {
        if (msg.type === 'JOIN') {
          const st = hostStateRef.current;
          if (!st) return;
          if (st.phase !== 'lobby' && !st.players.some((p) => p.id === msg.playerId)) {
            reply({ type: 'ERROR', message: 'Round already started! Wait for the next match.' });
            return;
          }
          if (st.players.length >= 10 && !st.players.some((p) => p.id === msg.playerId)) {
            reply({ type: 'ERROR', message: 'This room is full (max 10 players).' });
            return;
          }
          commitHostState((prev) =>
            addPlayer(prev, { id: msg.playerId, name: msg.name, avatarId: msg.avatarId })
          );
          return;
        }
        if (msg.type === 'PICK_CARD') {
          commitHostState((prev) => pickCard(prev, msg.playerId, msg.cardIndex));
        } else if (msg.type === 'RAJA_CALL') {
          commitHostState((prev) => rajaCallGuesser(prev, msg.playerId));
        } else if (msg.type === 'POWER_DOCTOR_SHIELD') {
          commitHostState((prev) => applyDoctorShield(prev, msg.playerId, msg.targetId));
        } else if (msg.type === 'POWER_POSTMAN_PEEK') {
          commitHostState((prev) => applyPostmanPeek(prev, msg.playerId, msg.targetId));
        } else if (msg.type === 'ACCUSE_PLAYER') {
          commitHostState((prev) => accusePlayer(prev, msg.playerId, msg.targetId));
        } else if (msg.type === 'ESCAPE_GUESS') {
          commitHostState((prev) => submitEscapeGuess(prev, msg.playerId, msg.targetId));
        } else if (msg.type === 'CHAT') {
          sound.playChat();
          commitHostState((prev) => addChatMessage(prev, msg.playerId, msg.text, msg.isEmoji));
        }
      };
      net.onClientDisconnect = (pid) => {
        commitHostState((prev) => removePlayer(prev, pid));
      };
      net.onError = (msg) => {
        setErrorMsg(msg);
      };
      net.start();
      hostNetRef.current = net;
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    const cleanName = playerName.trim() || 'Guest';
    if (code.length !== 4) {
      setErrorMsg('Please enter a valid 4-character room code.');
      return;
    }
    saveProfile(cleanName, avatarId);
    setErrorMsg(null);
    setConnecting(true);
    teardownNetwork();

    // Prefer HTTPS Vercel Serverless API (/api/room) whenever Upstash Redis is configured!
    const useServer = await checkServerRoomBackend();
    if (useServer) {
      try {
        const joinedState = await apiRoomAction({
          action: 'JOIN',
          code,
          playerId: myPlayerIdRef.current,
          name: cleanName,
          avatarId,
        });
        serverModeRef.current = true;
        serverRoomCodeRef.current = code;
        const me = joinedState.players.find((p) => p.id === myPlayerIdRef.current);
        setIsHost(Boolean(me?.isHost));
        setHostState(null);
        hostStateRef.current = null;
        setViewState(joinedState);
        setConnecting(false);
        setScreen('game');
        sound.playClick();
        startServerPolling(code);
        return;
      } catch (err) {
        setConnecting(false);
        setErrorMsg(err instanceof Error ? err.message : `Could not join room "${code}".`);
        return;
      }
    }

    const client = new ClientNetwork(code, {
      playerId: myPlayerIdRef.current,
      name: cleanName,
      avatarId,
    });
    client.onConnected = () => {
      setConnecting(false);
      setIsHost(false);
      setScreen('game');
      sound.playClick();
    };
    client.onState = (incoming) => {
      setViewState(incoming);
    };
    client.onError = (msg) => {
      setConnecting(false);
      setErrorMsg(msg);
    };
    client.onClose = () => {
      setConnecting(false);
      setErrorMsg('Disconnected from host room.');
    };
    client.connect();
    clientNetRef.current = client;
  };

  const handleLeaveGame = () => {
    if (serverModeRef.current && serverRoomCodeRef.current) {
      apiRoomAction({
        action: 'LEAVE',
        code: serverRoomCodeRef.current,
        playerId: myPlayerIdRef.current,
      }).catch(() => {});
    }
    teardownNetwork();
    setHostState(null);
    setViewState(null);
    setIsHost(false);
    setErrorMsg(null);
    setScreen('home');
    // Clear ?room query param cleanly
    if (window.location.search.includes('room=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  // --- Gameplay Action Dispatchers (Server API / Host direct / PeerJS Guest) ---

  const onUpdateSettings = (patch: Partial<RoomSettings>) => {
    if (!isHost) return;
    if (serverModeRef.current) {
      sendServerAction({ action: 'UPDATE_SETTINGS', settings: patch });
      return;
    }
    commitHostState((prev) => updateSettings(prev, patch));
  };

  const onAddBot = () => {
    if (!isHost) return;
    sound.playClick();
    if (serverModeRef.current) {
      sendServerAction({ action: 'ADD_BOT' });
      return;
    }
    commitHostState((prev) => addBot(prev));
  };

  const onAddLocalPlayer = (name: string) => {
    if (!isHost) return;
    sound.playClick();
    commitHostState((prev) =>
      addPlayer(prev, {
        id: `local_${Math.random().toString(36).slice(2, 9)}`,
        name,
        avatarId: prev.players.length % AVATARS.length,
        isBot: false,
      })
    );
  };

  const onRemovePlayer = (playerId: string) => {
    if (!isHost) return;
    if (serverModeRef.current) {
      sendServerAction({ action: 'REMOVE_PLAYER', targetId: playerId });
      return;
    }
    commitHostState((prev) => removePlayer(prev, playerId));
  };

  const onStartGame = () => {
    if (!isHost) return;
    sound.playCardFlip();
    if (serverModeRef.current) {
      sendServerAction({ action: 'START_GAME' });
      return;
    }
    commitHostState((prev) => startNewRound(prev));
  };

  const onResetMatch = () => {
    if (!isHost) return;
    sound.playClick();
    if (serverModeRef.current) {
      sendServerAction({ action: 'RESET_MATCH' });
      return;
    }
    commitHostState((prev) => resetMatch(prev));
  };

  const onPickCard = (cardIndex: number, actorPlayerId?: string) => {
    const pid = actorPlayerId || myPlayerIdRef.current;
    if (serverModeRef.current) {
      sendServerAction({ action: 'PICK_CARD', playerId: pid, cardIndex });
    } else if (isHost) {
      commitHostState((prev) => pickCard(prev, pid, cardIndex));
    } else {
      clientNetRef.current?.send({ type: 'PICK_CARD', playerId: pid, cardIndex });
    }
  };

  const onRajaCall = (actorPlayerId?: string) => {
    const pid = actorPlayerId || myPlayerIdRef.current;
    if (serverModeRef.current) {
      sendServerAction({ action: 'RAJA_CALL', playerId: pid });
    } else if (isHost) {
      commitHostState((prev) => rajaCallGuesser(prev, pid));
    } else {
      clientNetRef.current?.send({ type: 'RAJA_CALL', playerId: pid });
    }
  };

  const onDoctorShield = (targetId: string | null, actorPlayerId?: string) => {
    const pid = actorPlayerId || myPlayerIdRef.current;
    if (serverModeRef.current) {
      sendServerAction({ action: 'POWER_DOCTOR_SHIELD', playerId: pid, targetId });
    } else if (isHost) {
      commitHostState((prev) => applyDoctorShield(prev, pid, targetId));
    } else {
      clientNetRef.current?.send({ type: 'POWER_DOCTOR_SHIELD', playerId: pid, targetId });
    }
  };

  const onPostmanPeek = (targetId: string | null, actorPlayerId?: string) => {
    const pid = actorPlayerId || myPlayerIdRef.current;
    if (serverModeRef.current) {
      sendServerAction({ action: 'POWER_POSTMAN_PEEK', playerId: pid, targetId });
    } else if (isHost) {
      commitHostState((prev) => applyPostmanPeek(prev, pid, targetId));
    } else {
      clientNetRef.current?.send({ type: 'POWER_POSTMAN_PEEK', playerId: pid, targetId });
    }
  };

  const onAccuse = (targetId: string, actorPlayerId?: string) => {
    const pid = actorPlayerId || myPlayerIdRef.current;
    if (serverModeRef.current) {
      sendServerAction({ action: 'ACCUSE_PLAYER', playerId: pid, targetId });
    } else if (isHost) {
      commitHostState((prev) => accusePlayer(prev, pid, targetId));
    } else {
      clientNetRef.current?.send({ type: 'ACCUSE_PLAYER', playerId: pid, targetId });
    }
  };

  const onEscapeGuess = (targetId: string, actorPlayerId?: string) => {
    const pid = actorPlayerId || myPlayerIdRef.current;
    if (serverModeRef.current) {
      sendServerAction({ action: 'ESCAPE_GUESS', playerId: pid, targetId });
    } else if (isHost) {
      commitHostState((prev) => submitEscapeGuess(prev, pid, targetId));
    } else {
      clientNetRef.current?.send({ type: 'ESCAPE_GUESS', playerId: pid, targetId });
    }
  };

  const onSendChat = (text: string, isEmoji = false) => {
    sound.playChat();
    if (serverModeRef.current) {
      sendServerAction({ action: 'CHAT', playerId: myPlayerIdRef.current, text, isEmoji });
    } else if (isHost) {
      commitHostState((prev) => addChatMessage(prev, myPlayerIdRef.current, text, isEmoji));
    } else {
      clientNetRef.current?.send({ type: 'CHAT', playerId: myPlayerIdRef.current, text, isEmoji });
    }
  };

  // --- Shared Avatar Picker UI ---
  const renderProfilePicker = () => (
    <div className="space-y-4">
      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
          Your Name
        </label>
        <input
          type="text"
          value={playerName}
          onChange={(e) => setPlayerName(e.target.value)}
          placeholder="Enter your name"
          maxLength={18}
          className="w-full rounded-2xl border border-slate-700 bg-slate-900/90 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
          Pick Avatar
        </label>
        <div className="grid grid-cols-5 gap-2">
          {AVATARS.map((av) => {
            const active = avatarId === av.id;
            return (
              <button
                key={av.id}
                type="button"
                onClick={() => {
                  sound.playClick();
                  setAvatarId(av.id);
                }}
                className={`flex h-12 items-center justify-center rounded-2xl bg-gradient-to-br ${av.bg} text-2xl transition ${
                  active ? 'ring-2 ring-amber-300 scale-105 shadow-lg' : 'opacity-65 hover:opacity-100'
                }`}
                title={av.label}
              >
                {av.emoji}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="starfield relative min-h-[100dvh] w-full px-4 py-5 sm:px-6">
      {/* Subtle error toast */}
      {errorMsg && (
        <div className="fixed left-1/2 top-4 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-red-400/50 bg-[#2b0b14]/95 px-4 py-3 text-xs font-semibold text-red-100 shadow-2xl backdrop-blur-md">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="rounded-full p-1 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* --- SCREEN: HOME (styled directly after chorsipahi.com!) --- */}
      {screen === 'home' && (
        <div className="mx-auto flex min-h-[calc(100dvh-2.5rem)] w-full max-w-md flex-col justify-between">
          {/* Top-right Guide + Sound */}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={toggleMute}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-700/70 bg-slate-900/60 text-slate-300 transition hover:bg-slate-800 hover:text-white"
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <VolumeX className="h-4 w-4 text-red-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
            </button>
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/70 bg-slate-900/60 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              <BookOpen className="h-3.5 w-3.5 text-amber-300" /> Guide
            </button>
          </div>

          {/* Centerpiece Hero + Action Cards */}
          <div className="my-6 space-y-6">
            <div className="text-center">
              <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">
                <Crown className="h-3 w-3" /> 4 to 10 Players · Custom House Rules
              </div>
              <h1 className="hero-title font-display text-5xl sm:text-[54px] leading-none">
                CHOR SIPAHI
              </h1>
              <div className="mt-1.5 font-devanagari text-2xl font-bold tracking-wide text-white drop-shadow">
                राजा मंत्री
              </div>
              <p className="mt-2 text-xs text-slate-400">
                Rani · Doctor · Postman · Milkman · Daku &amp; Chor Escape!
              </p>
            </div>

            {/* 3 Vibrant Corner-Orb Action Cards */}
            <div className="space-y-3.5">
              {/* 1. Create New Room (Purple-Magenta) */}
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setCreateMode('online');
                  setScreen('create');
                }}
                className="action-card flex w-full items-center gap-4 rounded-[22px] border border-fuchsia-500/30 bg-gradient-to-r from-[#211548]/95 via-[#281548]/95 to-[#3d163c]/95 p-4 text-left shadow-[0_14px_34px_rgba(0,0,0,0.45)] hover:border-fuchsia-400/60"
              >
                <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-fuchsia-500/20 blur-xl" />
                <div className="pointer-events-none absolute -bottom-8 -left-4 h-20 w-20 rounded-full bg-indigo-500/25 blur-xl" />
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg">
                  <Plus className="h-7 w-7 stroke-[2.5]" />
                </div>
                <div className="relative flex-1 min-w-0">
                  <div className="text-lg font-bold text-white leading-tight">Create New Room</div>
                  <div className="mt-0.5 text-xs text-slate-300/85">
                    Start an online game &amp; invite friends with a code or add bots
                  </div>
                </div>
                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/90">
                  <ChevronRight className="h-5 w-5" />
                </div>
              </button>

              {/* 2. Join with Code (Amber-Orange) */}
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setErrorMsg(null);
                  setScreen('join');
                }}
                className="action-card flex w-full items-center gap-4 rounded-[22px] border border-amber-500/30 bg-gradient-to-r from-[#3a280e]/95 via-[#351f10]/95 to-[#3b1518]/95 p-4 text-left shadow-[0_14px_34px_rgba(0,0,0,0.45)] hover:border-amber-400/60"
              >
                <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-orange-500/20 blur-xl" />
                <div className="pointer-events-none absolute -bottom-8 -left-4 h-20 w-20 rounded-full bg-amber-500/20 blur-xl" />
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg">
                  <LogIn className="h-7 w-7 stroke-[2.3]" />
                </div>
                <div className="relative flex-1 min-w-0">
                  <div className="text-lg font-bold text-white leading-tight">Join with Code</div>
                  <div className="mt-0.5 text-xs text-slate-300/85">
                    Join an existing game using a 4-letter room code
                  </div>
                </div>
                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/90">
                  <ChevronRight className="h-5 w-5" />
                </div>
              </button>

              {/* 3. Pass & Play (Emerald-Teal) */}
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setCreateMode('passplay');
                  setScreen('create');
                }}
                className="action-card flex w-full items-center gap-4 rounded-[22px] border border-emerald-500/30 bg-gradient-to-r from-[#0e3226]/95 via-[#0c2934]/95 to-[#12203f]/95 p-4 text-left shadow-[0_14px_34px_rgba(0,0,0,0.45)] hover:border-emerald-400/60"
              >
                <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-cyan-500/20 blur-xl" />
                <div className="pointer-events-none absolute -bottom-8 -left-4 h-20 w-20 rounded-full bg-emerald-500/20 blur-xl" />
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-lg">
                  <Users className="h-7 w-7 stroke-[2.3]" />
                </div>
                <div className="relative flex-1 min-w-0">
                  <div className="text-lg font-bold text-white leading-tight">Pass &amp; Play</div>
                  <div className="mt-0.5 text-xs text-slate-300/85">
                    One phone, 4–10 friends sitting together — secret hidden chits!
                  </div>
                </div>
                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/90">
                  <ChevronRight className="h-5 w-5" />
                </div>
              </button>
            </div>
          </div>

          {/* Bottom compact Role Scale pill strip */}
          <div className="pb-2 text-center space-y-3">
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="mx-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-800 bg-slate-900/70 px-3 py-2.5 text-[10px] text-slate-300 transition hover:border-amber-400/40"
            >
              {ALL_ROLE_LIST.map((r) => (
                <span key={r.id} className="inline-flex items-center gap-0.5">
                  <span>{r.emoji}</span>
                  <span className="font-semibold text-white">{r.name}</span>
                  <span className="font-mono text-amber-300">{r.points}</span>
                </span>
              ))}
            </button>
            <div className="text-[11px] text-slate-500">
              Custom House Rules Edition · Ready for Vercel
            </div>
          </div>
        </div>
      )}

      {/* --- SCREEN: CREATE ROOM (Online or Pass & Play) --- */}
      {screen === 'create' && (
        <div className="mx-auto flex min-h-[calc(100dvh-2.5rem)] w-full max-w-md flex-col justify-center">
          <div className="rounded-3xl border border-slate-700/75 bg-[#10132a]/92 p-6 shadow-2xl space-y-5 animate-popIn">
            <button
              type="button"
              onClick={() => setScreen('home')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" /> BACK
            </button>

            <div>
              <h2 className="font-display text-3xl text-white">
                {createMode === 'passplay' ? 'PASS & PLAY SETUP' : 'CREATE NEW ROOM'}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                {createMode === 'passplay'
                  ? 'Add friends’ names or bots in the lobby — each player peeks privately!'
                  : 'Get a 4-letter code to share with friends across any phone or laptop.'}
              </p>
            </div>

            {renderProfilePicker()}

            <button
              type="button"
              onClick={() => handleStartHostRoom(createMode)}
              className="w-full rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-purple-600 py-3.5 text-sm font-bold text-white shadow-[0_10px_28px_rgba(168,85,247,0.4)] transition hover:brightness-110 active:scale-[0.99]"
            >
              {createMode === 'passplay' ? 'OPEN PASS & PLAY LOBBY' : 'CREATE ONLINE ROOM'}
            </button>
          </div>
        </div>
      )}

      {/* --- SCREEN: JOIN WITH CODE --- */}
      {screen === 'join' && (
        <div className="mx-auto flex min-h-[calc(100dvh-2.5rem)] w-full max-w-md flex-col justify-center">
          <form
            onSubmit={handleJoinRoom}
            className="rounded-3xl border border-slate-700/75 bg-[#10132a]/92 p-6 shadow-2xl space-y-5 animate-popIn"
          >
            <button
              type="button"
              onClick={() => setScreen('home')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" /> BACK
            </button>

            <div>
              <h2 className="font-display text-3xl text-amber-300">JOIN WITH CODE</h2>
              <p className="mt-1 text-xs text-slate-400">
                Enter the 4-letter room code shared by your host.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Room Code
              </label>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))}
                placeholder="ABCD"
                className="w-full rounded-2xl border border-amber-400/50 bg-slate-900/90 px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.35em] text-amber-300 placeholder-slate-600 focus:border-amber-300 focus:outline-none"
                required
              />
            </div>

            {renderProfilePicker()}

            <button
              type="submit"
              disabled={connecting || joinCode.length !== 4}
              className="w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 py-3.5 text-sm font-bold text-[#070815] shadow-lg transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
            >
              {connecting ? 'CONNECTING...' : 'JOIN ROOM'}
            </button>
          </form>
        </div>
      )}

      {/* --- SCREEN: ACTIVE GAME (Lobby / Board / Scoreboard) --- */}
      {screen === 'game' && viewState && (
        <>
          {viewState.phase === 'lobby' && (
            <LobbyView
              state={viewState}
              myPlayerId={myPlayerIdRef.current}
              isHost={isHost}
              hostStatus={hostStatus}
              onAddBot={onAddBot}
              onAddLocalPlayer={onAddLocalPlayer}
              onRemovePlayer={onRemovePlayer}
              onUpdateSettings={onUpdateSettings}
              onStartGame={onStartGame}
              onLeave={handleLeaveGame}
              onOpenRules={() => setRulesOpen(true)}
            />
          )}

          {viewState.phase !== 'lobby' &&
            viewState.phase !== 'round_result' &&
            viewState.phase !== 'game_over' && (
              <GameBoard
                state={viewState}
                myPlayerId={myPlayerIdRef.current}
                isHost={isHost}
                muted={muted}
                onToggleMute={toggleMute}
                onOpenRules={() => setRulesOpen(true)}
                onPickCard={onPickCard}
                onRajaCall={onRajaCall}
                onDoctorShield={onDoctorShield}
                onPostmanPeek={onPostmanPeek}
                onAccuse={onAccuse}
                onEscapeGuess={onEscapeGuess}
                onLeave={handleLeaveGame}
                getLocalPlayerRole={
                  viewState.mode === 'passplay' && hostState
                    ? (pid) => hostState.assignedRoles[pid] ?? null
                    : undefined
                }
                getLocalCardRole={
                  viewState.mode === 'passplay' && hostState
                    ? (idx) => hostState.shuffledCardDeck[idx] ?? null
                    : undefined
                }
                getLocalPostmanPeek={
                  viewState.mode === 'passplay' &&
                  hostState?.powerInfo.postmanPeekUsed &&
                  hostState.powerInfo.postmanPeekTargetId
                    ? () => {
                        const target = hostState.players.find(
                          (p) => p.id === hostState.powerInfo.postmanPeekTargetId
                        );
                        if (!target) return null;
                        return {
                          targetId: target.id,
                          targetName: target.name,
                          isThief: Boolean(hostState.powerInfo.postmanPeekIsThief),
                        };
                      }
                    : undefined
                }
              />
            )}

          {(viewState.phase === 'round_result' || viewState.phase === 'game_over') && (
            <ScoreboardView
              state={viewState}
              isHost={isHost}
              onNextRound={onStartGame}
              onResetMatch={onResetMatch}
              onLeave={handleLeaveGame}
            />
          )}

          {/* Persistent Floating Green Chat Drawer */}
          <ChatDrawer
            messages={viewState.chat}
            myPlayerId={myPlayerIdRef.current}
            onSend={onSendChat}
          />
        </>
      )}

      {/* Rules Modal */}
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
