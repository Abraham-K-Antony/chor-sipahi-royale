import type { RoleId } from './roles.js';

export type GameMode = 'online' | 'passplay';

export type GamePhase =
  | 'lobby'
  | 'picking'
  | 'raja_call'
  | 'powers'
  | 'guessing'
  | 'chor_escape'
  | 'round_result'
  | 'game_over';

export type GuesserRole = 'sipahi' | 'mantri';
export type EscapeTargetMode = 'milkman_or_rani' | 'rani' | 'any_civilian';
export type EscapeStealMode = 'half' | 'full';

export interface RoomSettings {
  guesserRole: GuesserRole;
  winningScore: number; // 0 = endless / manual rounds
  useCustomDeck: boolean;
  customExtras: RoleId[]; // Chosen extra roles (up to playerCount - 4)
  useSecondThief: boolean; // Convenience toggle for Daku at 8+ (auto-syncs deck when not custom)
  chorEscapeEnabled: boolean; // Fun house rule: caught Chor gets 1 guess to escape
  escapeTargetMode: EscapeTargetMode;
  escapeStealMode: EscapeStealMode;
  specialPowersEnabled: boolean; // Doctor Shield, Postman Peek, Daku Bonus
  maxRounds: number; // 0 = unlimited, play until winningScore
}

export const DEFAULT_SETTINGS: RoomSettings = {
  guesserRole: 'sipahi',
  winningScore: 5000,
  useCustomDeck: false,
  customExtras: ['rani', 'doctor', 'postman', 'milkman'],
  useSecondThief: false,
  chorEscapeEnabled: true,
  escapeTargetMode: 'milkman_or_rani',
  escapeStealMode: 'half',
  specialPowersEnabled: false,
  maxRounds: 0,
};

export interface Player {
  id: string;
  name: string;
  avatarId: number;
  isBot: boolean;
  isHost: boolean;
  connected: boolean;
  totalScore: number;
  lastRoundDelta: number;
  hasPicked: boolean;
  pickedCardIndex: number | null;
  roleRevealedPublicly: boolean; // true for leaders once revealed, and everyone in round_result
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  avatarId: number;
  text: string;
  timestamp: number;
  isSystem?: boolean;
  isEmoji?: boolean;
}

export interface RoundPowerInfo {
  doctorShieldUsed: boolean;
  doctorShieldTargetId: string | null;
  doctorShieldTriggered: boolean;
  postmanPeekUsed: boolean;
  postmanPeekTargetId: string | null;
  postmanPeekIsThief: boolean | null;
  pendingPowerRoles: ('doctor' | 'postman')[];
}

export interface EscapeAttempt {
  chorPlayerId: string;
  targetRoleId: RoleId;
  targetRoleName: string;
  guessedPlayerId: string | null;
  actualTargetPlayerId: string | null;
  succeeded: boolean | null;
  pointsStolen: number;
}

export interface RoundOutcome {
  roundNumber: number;
  guesserPlayerId: string;
  guesserRole: GuesserRole;
  accusedPlayerId: string;
  accusedRoleId: RoleId;
  correctGuess: boolean;
  escaped: boolean;
  escapeAttempt: EscapeAttempt | null;
  headline: string;
  subline: string;
  deltas: Record<string, number>;
  notes: Record<string, string>;
  roles: Record<string, RoleId>;
  doctorBlockedOnce: boolean;
}

export interface RoundHistoryEntry {
  roundNumber: number;
  headline: string;
  correctGuess: boolean;
  escaped: boolean;
  deltas: Record<string, number>;
}

/** Public view of game state (sent to clients without leaking secret unrevealed roles!) */
export interface PublicGameState {
  roomCode: string;
  mode: GameMode;
  phase: GamePhase;
  roundNumber: number;
  settings: RoomSettings;
  players: Player[];
  activeDeck: RoleId[]; // The exact role pool in play this round (sorted by points)
  takenCardIndices: number[]; // Which face-down cards are already picked
  rajaPlayerId: string | null;
  guesserPlayerId: string | null;
  rajaCalledGuesser: boolean;
  wrongShieldedPlayerId: string | null; // Revealed if Doctor shield saved a wrong accusation
  accusedPlayerId: string | null;
  thiefCaughtPlayerId: string | null;
  escapeAttempt: EscapeAttempt | null;
  outcome: RoundOutcome | null;
  history: RoundHistoryEntry[];
  revealedRoles: Record<string, RoleId>; // ONLY populated for publicly revealed players
  powerProgress: {
    hasDoctor: boolean;
    doctorDone: boolean;
    hasPostman: boolean;
    postmanDone: boolean;
    shieldTriggered: boolean;
  };
  chat: ChatMessage[];
  winnerIds: string[];
  updatedAt: number;
  /** Private secrets delivered ONLY to the intended recipient over WebRTC */
  privateRole?: RoleId | null;
  privatePostmanPeek?: {
    targetId: string;
    targetName: string;
    isThief: boolean;
  } | null;
}

/** Network messages sent between PeerJS Guest and Host */
export type ClientToHostMessage =
  | { type: 'JOIN'; playerId: string; name: string; avatarId: number }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<RoomSettings> }
  | { type: 'PICK_CARD'; playerId: string; cardIndex: number }
  | { type: 'RAJA_CALL'; playerId: string }
  | { type: 'POWER_DOCTOR_SHIELD'; playerId: string; targetId: string | null }
  | { type: 'POWER_POSTMAN_PEEK'; playerId: string; targetId: string | null }
  | { type: 'ACCUSE_PLAYER'; playerId: string; targetId: string }
  | { type: 'ESCAPE_GUESS'; playerId: string; targetId: string }
  | { type: 'CHAT'; playerId: string; text: string; isEmoji?: boolean }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'RESET_MATCH'; playerId: string };

export type HostToClientMessage =
  | { type: 'STATE'; state: PublicGameState }
  | { type: 'ERROR'; message: string }
  | { type: 'KICKED'; reason: string };
