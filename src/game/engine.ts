import { BOT_BLUFF_LINES, BOT_NAMES } from './avatars.js';
import { ROLES } from './roles.js';
import type { RoleId } from './roles.js';
import {
  buildActiveDeck,
  calculateRoundOutcome,
  computeWinners,
  generateRoomCode,
  isLeaderRole,
  isThiefRole,
  resolveEscapeTarget,
  shuffle,
} from './rules.js';
import { DEFAULT_SETTINGS } from './types.js';
import type {
  ChatMessage,
  EscapeAttempt,
  GameMode,
  GamePhase,
  Player,
  PublicGameState,
  RoomSettings,
  RoundHistoryEntry,
  RoundOutcome,
  RoundPowerInfo,
} from './types.js';

function makeId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export interface InternalGameState {
  roomCode: string;
  mode: GameMode;
  phase: GamePhase;
  roundNumber: number;
  settings: RoomSettings;
  players: Player[];
  activeDeck: RoleId[];
  shuffledCardDeck: RoleId[]; // indexed by card slot 0..N-1
  takenCardIndices: number[];
  assignedRoles: Record<string, RoleId>;
  rajaPlayerId: string | null;
  guesserPlayerId: string | null;
  rajaCalledGuesser: boolean;
  wrongShieldedPlayerId: string | null;
  accusedPlayerId: string | null;
  thiefCaughtPlayerId: string | null;
  escapeAttempt: EscapeAttempt | null;
  powerInfo: RoundPowerInfo;
  outcome: RoundOutcome | null;
  history: RoundHistoryEntry[];
  chat: ChatMessage[];
  winnerIds: string[];
  updatedAt: number;
}

function emptyPowerInfo(): RoundPowerInfo {
  return {
    doctorShieldUsed: false,
    doctorShieldTargetId: null,
    doctorShieldTriggered: false,
    postmanPeekUsed: false,
    postmanPeekTargetId: null,
    postmanPeekIsThief: null,
    pendingPowerRoles: [],
  };
}

export function createInitialState(
  hostPlayer: { id: string; name: string; avatarId: number },
  mode: GameMode,
  roomCode?: string
): InternalGameState {
  const code = (roomCode || generateRoomCode()).toUpperCase();
  const host: Player = {
    id: hostPlayer.id,
    name: hostPlayer.name.trim() || 'Player 1',
    avatarId: hostPlayer.avatarId,
    isBot: false,
    isHost: true,
    connected: true,
    totalScore: 0,
    lastRoundDelta: 0,
    hasPicked: false,
    pickedCardIndex: null,
    roleRevealedPublicly: false,
  };

  const settings: RoomSettings = { ...DEFAULT_SETTINGS };
  return {
    roomCode: code,
    mode,
    phase: 'lobby',
    roundNumber: 0,
    settings,
    players: [host],
    activeDeck: buildActiveDeck(5, settings), // Preview 5-player deck until enough join
    shuffledCardDeck: [],
    takenCardIndices: [],
    assignedRoles: {},
    rajaPlayerId: null,
    guesserPlayerId: null,
    rajaCalledGuesser: false,
    wrongShieldedPlayerId: null,
    accusedPlayerId: null,
    thiefCaughtPlayerId: null,
    escapeAttempt: null,
    powerInfo: emptyPowerInfo(),
    outcome: null,
    history: [],
    chat: [
      {
        id: makeId('sys'),
        senderId: 'system',
        senderName: 'Royal Herald',
        avatarId: 0,
        text:
          mode === 'passplay'
            ? 'Pass & Play lobby ready! Add 4–10 players (or bots) to deal chits.'
            : `Room ${code} created! Share the code with friends or add bots (4–10 players).`,
        timestamp: Date.now(),
        isSystem: true,
      },
    ],
    winnerIds: [],
    updatedAt: Date.now(),
  };
}

function addSystemMessage(state: InternalGameState, text: string): InternalGameState {
  const msg: ChatMessage = {
    id: makeId('sys'),
    senderId: 'system',
    senderName: 'Royal Herald',
    avatarId: 0,
    text,
    timestamp: Date.now(),
    isSystem: true,
  };
  return {
    ...state,
    chat: [...state.chat.slice(-79), msg],
    updatedAt: Date.now(),
  };
}

export function addChatMessage(
  state: InternalGameState,
  playerId: string,
  text: string,
  isEmoji = false
): InternalGameState {
  const clean = text.trim().slice(0, 220);
  if (!clean) return state;
  const sender = state.players.find((p) => p.id === playerId);
  if (!sender) return state;
  const msg: ChatMessage = {
    id: makeId('msg'),
    senderId: sender.id,
    senderName: sender.name,
    avatarId: sender.avatarId,
    text: clean,
    timestamp: Date.now(),
    isEmoji,
  };
  return {
    ...state,
    chat: [...state.chat.slice(-79), msg],
    updatedAt: Date.now(),
  };
}

export function addPlayer(
  state: InternalGameState,
  player: { id: string; name: string; avatarId: number; isBot?: boolean }
): InternalGameState {
  if (state.players.length >= 10) return state;
  // Reconnect existing player if same ID
  const existing = state.players.find((p) => p.id === player.id);
  if (existing) {
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === player.id ? { ...p, connected: true, name: player.name.trim() || p.name } : p
      ),
      updatedAt: Date.now(),
    };
  }
  if (state.phase !== 'lobby') return state;

  const newPlayer: Player = {
    id: player.id,
    name: player.name.trim().slice(0, 18) || `Player ${state.players.length + 1}`,
    avatarId: player.avatarId,
    isBot: Boolean(player.isBot),
    isHost: false,
    connected: true,
    totalScore: 0,
    lastRoundDelta: 0,
    hasPicked: false,
    pickedCardIndex: null,
    roleRevealedPublicly: false,
  };
  const nextPlayers = [...state.players, newPlayer];
  const nextState: InternalGameState = {
    ...state,
    players: nextPlayers,
    activeDeck: buildActiveDeck(Math.max(4, nextPlayers.length), state.settings),
    updatedAt: Date.now(),
  };
  return addSystemMessage(
    nextState,
    `${newPlayer.name}${newPlayer.isBot ? ' (Bot)' : ''} joined the court! (${nextPlayers.length}/10)`
  );
}

export function addBot(state: InternalGameState): InternalGameState {
  if (state.phase !== 'lobby' || state.players.length >= 10) return state;
  const usedNames = new Set(state.players.map((p) => p.name.toLowerCase()));
  const freeName =
    BOT_NAMES.find((n) => !usedNames.has(n.toLowerCase())) ||
    `Bot ${Math.floor(100 + Math.random() * 899)}`;
  const usedAvatars = new Set(state.players.map((p) => p.avatarId));
  let avatarId = Math.floor(Math.random() * 10);
  for (let i = 0; i < 10; i++) {
    if (!usedAvatars.has(i)) {
      avatarId = i;
      break;
    }
  }
  return addPlayer(state, {
    id: makeId('bot'),
    name: freeName,
    avatarId,
    isBot: true,
  });
}

export function removePlayer(state: InternalGameState, playerId: string): InternalGameState {
  const target = state.players.find((p) => p.id === playerId);
  if (!target || target.isHost) return state;
  if (state.phase !== 'lobby') {
    // During an active match mark disconnected instead of breaking round math
    return {
      ...state,
      players: state.players.map((p) => (p.id === playerId ? { ...p, connected: false } : p)),
      updatedAt: Date.now(),
    };
  }
  const nextPlayers = state.players.filter((p) => p.id !== playerId);
  const nextState: InternalGameState = {
    ...state,
    players: nextPlayers,
    activeDeck: buildActiveDeck(Math.max(4, nextPlayers.length), state.settings),
    updatedAt: Date.now(),
  };
  return addSystemMessage(nextState, `${target.name} left the lobby.`);
}

export function updateSettings(
  state: InternalGameState,
  patch: Partial<RoomSettings>
): InternalGameState {
  const nextSettings: RoomSettings = { ...state.settings, ...patch };
  // Automatically recalculate active deck if still in lobby
  const nextDeck =
    state.phase === 'lobby'
      ? buildActiveDeck(Math.max(4, state.players.length), nextSettings)
      : state.activeDeck;

  return {
    ...state,
    settings: nextSettings,
    activeDeck: nextDeck,
    updatedAt: Date.now(),
  };
}

export function startNewRound(state: InternalGameState): InternalGameState {
  if (state.players.length < 4) return state;
  const activeDeck = buildActiveDeck(state.players.length, state.settings);
  const shuffledCardDeck = shuffle(activeDeck);

  const resetPlayers: Player[] = state.players.map((p) => ({
    ...p,
    hasPicked: false,
    pickedCardIndex: null,
    roleRevealedPublicly: false,
    lastRoundDelta: 0,
  }));

  const roundNumber = state.roundNumber + 1;
  const nextState: InternalGameState = {
    ...state,
    phase: 'picking',
    roundNumber,
    players: resetPlayers,
    activeDeck,
    shuffledCardDeck,
    takenCardIndices: [],
    assignedRoles: {},
    rajaPlayerId: null,
    guesserPlayerId: null,
    rajaCalledGuesser: false,
    wrongShieldedPlayerId: null,
    accusedPlayerId: null,
    thiefCaughtPlayerId: null,
    escapeAttempt: null,
    powerInfo: emptyPowerInfo(),
    outcome: null,
    winnerIds: [],
    updatedAt: Date.now(),
  };
  return addSystemMessage(
    nextState,
    `Round ${roundNumber} started! Pick your folded chit (${activeDeck.length} roles in play).`
  );
}

export function resetMatch(state: InternalGameState): InternalGameState {
  const resetPlayers = state.players.map((p) => ({
    ...p,
    totalScore: 0,
    lastRoundDelta: 0,
    hasPicked: false,
    pickedCardIndex: null,
    roleRevealedPublicly: false,
  }));
  const next: InternalGameState = {
    ...state,
    phase: 'lobby',
    roundNumber: 0,
    players: resetPlayers,
    activeDeck: buildActiveDeck(Math.max(4, resetPlayers.length), state.settings),
    shuffledCardDeck: [],
    takenCardIndices: [],
    assignedRoles: {},
    rajaPlayerId: null,
    guesserPlayerId: null,
    rajaCalledGuesser: false,
    wrongShieldedPlayerId: null,
    accusedPlayerId: null,
    thiefCaughtPlayerId: null,
    escapeAttempt: null,
    powerInfo: emptyPowerInfo(),
    outcome: null,
    history: [],
    winnerIds: [],
    updatedAt: Date.now(),
  };
  return addSystemMessage(next, 'Match reset! Adjust rules or start Round 1.');
}

export function pickCard(
  state: InternalGameState,
  playerId: string,
  cardIndex: number
): InternalGameState {
  if (state.phase !== 'picking') return state;
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.hasPicked) return state;
  if (cardIndex < 0 || cardIndex >= state.shuffledCardDeck.length) return state;
  if (state.takenCardIndices.includes(cardIndex)) return state;

  const assignedRole = state.shuffledCardDeck[cardIndex];
  const nextPlayers = state.players.map((p) =>
    p.id === playerId ? { ...p, hasPicked: true, pickedCardIndex: cardIndex } : p
  );
  const nextTaken = [...state.takenCardIndices, cardIndex];
  const nextRoles = { ...state.assignedRoles, [playerId]: assignedRole };

  let nextState: InternalGameState = {
    ...state,
    players: nextPlayers,
    takenCardIndices: nextTaken,
    assignedRoles: nextRoles,
    updatedAt: Date.now(),
  };

  // Once every player has picked a chit, Raja reveals automatically & calls the guesser!
  const allPicked = nextPlayers.every((p) => p.hasPicked);
  if (allPicked) {
    const rajaPlayer = nextPlayers.find((p) => nextRoles[p.id] === 'raja') || null;
    const guesserPlayer =
      nextPlayers.find((p) => nextRoles[p.id] === nextState.settings.guesserRole) || null;

    // Reveal ONLY the Raja publicly first (then guesser reveals when called!)
    const revealedPlayers = nextPlayers.map((p) =>
      p.id === rajaPlayer?.id ? { ...p, roleRevealedPublicly: true } : p
    );

    nextState = {
      ...nextState,
      players: revealedPlayers,
      phase: 'raja_call',
      rajaPlayerId: rajaPlayer?.id ?? null,
      guesserPlayerId: guesserPlayer?.id ?? null,
      rajaCalledGuesser: false,
      updatedAt: Date.now(),
    };
    if (rajaPlayer) {
      nextState = addSystemMessage(
        nextState,
        `👑 ${rajaPlayer.name} is the Raja (1,000)! Waiting to summon the ${
          ROLES[nextState.settings.guesserRole].name
        }...`
      );
    }
  }

  return nextState;
}

export function rajaCallGuesser(
  state: InternalGameState,
  playerId: string
): InternalGameState {
  if (state.phase !== 'raja_call') return state;
  if (playerId !== state.rajaPlayerId && state.players.find((p) => p.id === playerId)?.isHost !== true) {
    return state;
  }

  const guesserId = state.guesserPlayerId;
  const guesserRoleName = ROLES[state.settings.guesserRole].name;

  // Reveal the guesser publicly too! All other roles stay hidden!
  const nextPlayers = state.players.map((p) =>
    p.id === state.rajaPlayerId || p.id === guesserId
      ? { ...p, roleRevealedPublicly: true }
      : p
  );

  // Check if Special Powers phase should run (Doctor Shield / Postman Peek)
  const pendingPowerRoles: ('doctor' | 'postman')[] = [];
  if (state.settings.specialPowersEnabled) {
    if (state.players.some((p) => state.assignedRoles[p.id] === 'doctor')) {
      pendingPowerRoles.push('doctor');
    }
    if (state.players.some((p) => state.assignedRoles[p.id] === 'postman')) {
      pendingPowerRoles.push('postman');
    }
  }

  const nextPhase: GamePhase = pendingPowerRoles.length > 0 ? 'powers' : 'guessing';
  let nextState: InternalGameState = {
    ...state,
    players: nextPlayers,
    rajaCalledGuesser: true,
    phase: nextPhase,
    powerInfo: {
      ...emptyPowerInfo(),
      pendingPowerRoles,
    },
    updatedAt: Date.now(),
  };

  const guesserName = state.players.find((p) => p.id === guesserId)?.name ?? guesserRoleName;
  nextState = addSystemMessage(
    nextState,
    pendingPowerRoles.length > 0
      ? `🎺 Raja summons ${guesserName} (${guesserRoleName})! Secret town powers are activating...`
      : `🎺 Raja summons ${guesserName} (${guesserRoleName})! All civilians & thieves stay hidden — find the Chor!`
  );

  return nextState;
}

export function applyDoctorShield(
  state: InternalGameState,
  playerId: string,
  targetId: string | null
): InternalGameState {
  if (state.phase !== 'powers') return state;
  if (state.assignedRoles[playerId] !== 'doctor') return state;
  if (state.powerInfo.doctorShieldUsed) return state;

  // Target must be a hidden player (not Raja or Guesser)
  const validTarget =
    targetId &&
    targetId !== state.rajaPlayerId &&
    targetId !== state.guesserPlayerId &&
    state.players.some((p) => p.id === targetId)
      ? targetId
      : null;

  const remaining = state.powerInfo.pendingPowerRoles.filter((r) => r !== 'doctor');
  let nextState: InternalGameState = {
    ...state,
    powerInfo: {
      ...state.powerInfo,
      doctorShieldUsed: true,
      doctorShieldTargetId: validTarget,
      pendingPowerRoles: remaining,
    },
    phase: remaining.length === 0 ? 'guessing' : 'powers',
    updatedAt: Date.now(),
  };

  if (remaining.length === 0) {
    nextState = addSystemMessage(
      nextState,
      `🕵️ All powers set! ${
        state.players.find((p) => p.id === state.guesserPlayerId)?.name ?? 'Guesser'
      }, find the hidden Chor!`
    );
  }
  return nextState;
}

export function applyPostmanPeek(
  state: InternalGameState,
  playerId: string,
  targetId: string | null
): InternalGameState {
  if (state.phase !== 'powers') return state;
  if (state.assignedRoles[playerId] !== 'postman') return state;
  if (state.powerInfo.postmanPeekUsed) return state;

  const validTarget =
    targetId &&
    targetId !== playerId &&
    targetId !== state.rajaPlayerId &&
    targetId !== state.guesserPlayerId &&
    state.players.some((p) => p.id === targetId)
      ? targetId
      : null;

  const isThief = validTarget ? isThiefRole(state.assignedRoles[validTarget]) : null;
  const remaining = state.powerInfo.pendingPowerRoles.filter((r) => r !== 'postman');

  let nextState: InternalGameState = {
    ...state,
    powerInfo: {
      ...state.powerInfo,
      postmanPeekUsed: true,
      postmanPeekTargetId: validTarget,
      postmanPeekIsThief: isThief,
      pendingPowerRoles: remaining,
    },
    phase: remaining.length === 0 ? 'guessing' : 'powers',
    updatedAt: Date.now(),
  };

  if (remaining.length === 0) {
    nextState = addSystemMessage(
      nextState,
      `🕵️ Secret letters delivered! ${
        state.players.find((p) => p.id === state.guesserPlayerId)?.name ?? 'Guesser'
      }, find the hidden Chor!`
    );
  }
  return nextState;
}

function finalizeOutcome(
  state: InternalGameState,
  accusedPlayerId: string,
  escapeAttempt: EscapeAttempt | null
): InternalGameState {
  if (!state.guesserPlayerId) return state;
  const outcome = calculateRoundOutcome({
    roundNumber: state.roundNumber,
    players: state.players,
    roles: state.assignedRoles,
    settings: state.settings,
    guesserPlayerId: state.guesserPlayerId,
    accusedPlayerId,
    escapeAttempt,
    doctorBlockedOnce: state.powerInfo.doctorShieldTriggered,
  });

  // Update player totals & reveal EVERYONE's chit!
  const updatedPlayers = state.players.map((p) => ({
    ...p,
    totalScore: p.totalScore + (outcome.deltas[p.id] ?? 0),
    lastRoundDelta: outcome.deltas[p.id] ?? 0,
    roleRevealedPublicly: true,
  }));

  const winners = computeWinners(updatedPlayers, state.settings, state.roundNumber);
  const nextPhase: GamePhase = winners.length > 0 ? 'game_over' : 'round_result';

  const historyEntry: RoundHistoryEntry = {
    roundNumber: state.roundNumber,
    headline: outcome.headline,
    correctGuess: outcome.correctGuess,
    escaped: outcome.escaped,
    deltas: outcome.deltas,
  };

  let nextState: InternalGameState = {
    ...state,
    phase: nextPhase,
    players: updatedPlayers,
    outcome,
    escapeAttempt,
    history: [...state.history, historyEntry],
    winnerIds: winners,
    updatedAt: Date.now(),
  };

  nextState = addSystemMessage(nextState, `📣 ${outcome.headline}`);
  if (winners.length > 0) {
    const names = updatedPlayers
      .filter((p) => winners.includes(p.id))
      .map((p) => p.name)
      .join(' & ');
    nextState = addSystemMessage(nextState, `🏆 Victory! ${names} wins the match!`);
  }
  return nextState;
}

export function accusePlayer(
  state: InternalGameState,
  playerId: string,
  targetId: string
): InternalGameState {
  if (state.phase !== 'guessing') return state;
  if (playerId !== state.guesserPlayerId) return state;
  if (targetId === state.rajaPlayerId || targetId === state.guesserPlayerId) return state;
  if (!state.players.some((p) => p.id === targetId)) return state;

  const targetRole = state.assignedRoles[targetId];
  if (!targetRole) return state;

  // Check Doctor Shield special power! Saves an innocent (or blocks one accusation on shielded player)
  if (
    state.settings.specialPowersEnabled &&
    state.powerInfo.doctorShieldTargetId === targetId &&
    !state.powerInfo.doctorShieldTriggered &&
    !isThiefRole(targetRole)
  ) {
    const shieldedName = state.players.find((p) => p.id === targetId)?.name ?? 'Player';
    const nextPlayers = state.players.map((p) =>
      p.id === targetId ? { ...p, roleRevealedPublicly: true } : p
    );
    const nextState: InternalGameState = {
      ...state,
      players: nextPlayers,
      wrongShieldedPlayerId: targetId,
      powerInfo: {
        ...state.powerInfo,
        doctorShieldTriggered: true,
      },
      updatedAt: Date.now(),
    };
    return addSystemMessage(
      nextState,
      `🩺 DOCTOR'S SHIELD! ${shieldedName} is an innocent ${ROLES[targetRole].name}! Guesser gets ONE more try!`
    );
  }

  const stateWithAccused: InternalGameState = {
    ...state,
    accusedPlayerId: targetId,
    updatedAt: Date.now(),
  };

  // Correct guess on a Thief — check Chor Escape house rule!
  if (isThiefRole(targetRole) && state.settings.chorEscapeEnabled) {
    const escapeTarget = resolveEscapeTarget(state.players, state.assignedRoles, state.settings);
    if (escapeTarget) {
      // Reveal the caught thief publicly so everyone watches the dramatic Escape attempt!
      const nextPlayers = state.players.map((p) =>
        p.id === targetId ? { ...p, roleRevealedPublicly: true } : p
      );
      const escapeAttempt: EscapeAttempt = {
        chorPlayerId: targetId,
        targetRoleId: escapeTarget.targetRoleId,
        targetRoleName: ROLES[escapeTarget.targetRoleId].name,
        guessedPlayerId: null,
        actualTargetPlayerId: escapeTarget.targetPlayerId,
        succeeded: null,
        pointsStolen: 0,
      };
      const chorName = state.players.find((p) => p.id === targetId)?.name ?? 'Chor';
      return addSystemMessage(
        {
          ...stateWithAccused,
          players: nextPlayers,
          thiefCaughtPlayerId: targetId,
          escapeAttempt,
          phase: 'chor_escape',
          updatedAt: Date.now(),
        },
        `🚨 CAUGHT! ${chorName} is the ${ROLES[targetRole].name}! Last chance: spot the ${escapeAttempt.targetRoleName} to ESCAPE!`
      );
    }
  }

  // Otherwise finalize round immediately!
  return finalizeOutcome(stateWithAccused, targetId, null);
}

export function submitEscapeGuess(
  state: InternalGameState,
  playerId: string,
  targetId: string
): InternalGameState {
  if (state.phase !== 'chor_escape' || !state.escapeAttempt || !state.accusedPlayerId) {
    return state;
  }
  if (playerId !== state.escapeAttempt.chorPlayerId) return state;
  if (
    targetId === state.rajaPlayerId ||
    targetId === state.guesserPlayerId ||
    targetId === state.escapeAttempt.chorPlayerId
  ) {
    return state;
  }

  const succeeded = targetId === state.escapeAttempt.actualTargetPlayerId;
  const guesserPoints = ROLES[state.settings.guesserRole].points;
  const stealAmount = succeeded
    ? state.settings.escapeStealMode === 'full'
      ? guesserPoints
      : Math.round(guesserPoints / 2)
    : 0;

  const resolvedEscape: EscapeAttempt = {
    ...state.escapeAttempt,
    guessedPlayerId: targetId,
    succeeded,
    pointsStolen: stealAmount,
  };

  return finalizeOutcome(state, state.accusedPlayerId, resolvedEscape);
}

/** Return a safe PublicGameState tailored to a single viewer (NO leaking hidden roles!) */
export function projectPublicState(
  state: InternalGameState,
  viewerId: string | null,
  includePrivateSecrets = true
): PublicGameState {
  const revealedRoles: Record<string, RoleId> = {};
  const revealAll = state.phase === 'round_result' || state.phase === 'game_over';

  for (const p of state.players) {
    const r = state.assignedRoles[p.id];
    if (!r) continue;
    if (revealAll || p.roleRevealedPublicly) {
      revealedRoles[p.id] = r;
    }
  }

  const hasDoctor = state.players.some((p) => state.assignedRoles[p.id] === 'doctor');
  const hasPostman = state.players.some((p) => state.assignedRoles[p.id] === 'postman');

  let privateRole: RoleId | null = null;
  let privatePostmanPeek: PublicGameState['privatePostmanPeek'] = null;

  if (includePrivateSecrets && viewerId && state.assignedRoles[viewerId]) {
    privateRole = state.assignedRoles[viewerId];
    if (
      privateRole === 'postman' &&
      state.powerInfo.postmanPeekUsed &&
      state.powerInfo.postmanPeekTargetId
    ) {
      const target = state.players.find((p) => p.id === state.powerInfo.postmanPeekTargetId);
      if (target) {
        privatePostmanPeek = {
          targetId: target.id,
          targetName: target.name,
          isThief: Boolean(state.powerInfo.postmanPeekIsThief),
        };
      }
    }
  }

  return {
    roomCode: state.roomCode,
    mode: state.mode,
    phase: state.phase,
    roundNumber: state.roundNumber,
    settings: state.settings,
    players: state.players,
    activeDeck: state.activeDeck,
    takenCardIndices: state.takenCardIndices,
    rajaPlayerId: state.rajaPlayerId,
    guesserPlayerId: state.guesserPlayerId,
    rajaCalledGuesser: state.rajaCalledGuesser,
    wrongShieldedPlayerId: state.wrongShieldedPlayerId,
    accusedPlayerId: state.accusedPlayerId,
    thiefCaughtPlayerId: state.thiefCaughtPlayerId,
    escapeAttempt: state.escapeAttempt,
    outcome: state.outcome,
    history: state.history,
    revealedRoles,
    powerProgress: {
      hasDoctor,
      doctorDone: !hasDoctor || state.powerInfo.doctorShieldUsed,
      hasPostman,
      postmanDone: !hasPostman || state.powerInfo.postmanPeekUsed,
      shieldTriggered: state.powerInfo.doctorShieldTriggered,
    },
    chat: state.chat,
    winnerIds: state.winnerIds,
    updatedAt: state.updatedAt,
    privateRole,
    privatePostmanPeek,
  };
}

/** Pick the next automated Bot action (if any) so rooms feel super lively! */
export function getNextBotAction(state: InternalGameState): {
  delayMs: number;
  run: (s: InternalGameState) => InternalGameState;
} | null {
  if (state.phase === 'picking') {
    const bot = state.players.find((p) => p.isBot && !p.hasPicked);
    if (!bot) return null;
    const freeIndices = state.shuffledCardDeck
      .map((_, idx) => idx)
      .filter((idx) => !state.takenCardIndices.includes(idx));
    if (freeIndices.length === 0) return null;
    const chosenIdx = freeIndices[Math.floor(Math.random() * freeIndices.length)];
    return {
      delayMs: 520 + Math.random() * 450,
      run: (s) => pickCard(s, bot.id, chosenIdx),
    };
  }

  if (state.phase === 'raja_call' && state.rajaPlayerId) {
    const raja = state.players.find((p) => p.id === state.rajaPlayerId);
    if (!raja?.isBot) return null;
    return {
      delayMs: 1400,
      run: (s) => rajaCallGuesser(s, raja.id),
    };
  }

  if (state.phase === 'powers') {
    if (state.powerInfo.pendingPowerRoles.includes('doctor')) {
      const doc = state.players.find((p) => state.assignedRoles[p.id] === 'doctor');
      if (doc?.isBot) {
        const candidates = state.players.filter(
          (p) => p.id !== state.rajaPlayerId && p.id !== state.guesserPlayerId
        );
        // Doctor likes shielding innocents (including themselves)
        const pick =
          candidates[Math.floor(Math.random() * candidates.length)]?.id ?? null;
        return {
          delayMs: 1100,
          run: (s) => applyDoctorShield(s, doc.id, pick),
        };
      }
    }
    if (state.powerInfo.pendingPowerRoles.includes('postman')) {
      const pm = state.players.find((p) => state.assignedRoles[p.id] === 'postman');
      if (pm?.isBot) {
        const candidates = state.players.filter(
          (p) => p.id !== pm.id && p.id !== state.rajaPlayerId && p.id !== state.guesserPlayerId
        );
        const pick =
          candidates[Math.floor(Math.random() * candidates.length)]?.id ?? null;
        return {
          delayMs: 1000,
          run: (s) => applyPostmanPeek(s, pm.id, pick),
        };
      }
    }
    return null;
  }

  if (state.phase === 'guessing' && state.guesserPlayerId) {
    const guesser = state.players.find((p) => p.id === state.guesserPlayerId);
    if (!guesser?.isBot) return null;
    const candidates = state.players.filter(
      (p) =>
        p.id !== state.rajaPlayerId &&
        p.id !== state.guesserPlayerId &&
        p.id !== state.wrongShieldedPlayerId
    );
    if (candidates.length === 0) return null;

    // Occasionally drop a funny bluff message from another bot before guessing!
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    return {
      delayMs: 2400 + Math.random() * 1100,
      run: (s) => {
        let next = s;
        const talker = s.players.find((p) => p.isBot && p.id !== guesser.id && !isLeaderRole(s.assignedRoles[p.id]));
        if (talker && Math.random() < 0.65) {
          const line = BOT_BLUFF_LINES[Math.floor(Math.random() * BOT_BLUFF_LINES.length)];
          next = addChatMessage(next, talker.id, line);
        }
        return accusePlayer(next, guesser.id, pick.id);
      },
    };
  }

  if (state.phase === 'chor_escape' && state.escapeAttempt) {
    const chor = state.players.find((p) => p.id === state.escapeAttempt?.chorPlayerId);
    if (!chor?.isBot) return null;
    const candidates = state.players.filter(
      (p) =>
        p.id !== state.rajaPlayerId &&
        p.id !== state.guesserPlayerId &&
        p.id !== chor.id
    );
    if (candidates.length === 0) return null;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    return {
      delayMs: 2000 + Math.random() * 900,
      run: (s) => submitEscapeGuess(s, chor.id, pick.id),
    };
  }

  return null;
}
