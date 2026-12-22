import { ROLES, getRecommendedDeck, sortRolesByPoints } from './roles.js';
import type { RoleId } from './roles.js';
import type {
  EscapeAttempt,
  Player,
  RoomSettings,
  RoundOutcome,
} from './types.js';

/** Fisher–Yates shuffle */
export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Generate a clean, unambiguous 4-character uppercase room code */
export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

/** Resolve the exact active deck of RoleIds for a player count and settings */
export function buildActiveDeck(playerCount: number, settings: RoomSettings): RoleId[] {
  const count = Math.max(4, Math.min(10, playerCount));
  if (!settings.useCustomDeck) {
    return sortRolesByPoints(getRecommendedDeck(count, settings.useSecondThief));
  }

  const extrasNeeded = count - 4;
  const uniqueExtras: RoleId[] = [];
  for (const r of settings.customExtras) {
    if (
      r !== 'raja' &&
      r !== 'mantri' &&
      r !== 'sipahi' &&
      r !== 'chor' &&
      !uniqueExtras.includes(r)
    ) {
      uniqueExtras.push(r);
    }
  }

  // Fill or trim to exact player count
  const fallback = ['rani', 'doctor', 'postman', 'milkman', 'daku', 'master'] as RoleId[];
  for (const r of fallback) {
    if (uniqueExtras.length >= extrasNeeded) break;
    if (!uniqueExtras.includes(r)) uniqueExtras.push(r);
  }

  const deck: RoleId[] = ['raja', 'mantri', 'sipahi', 'chor', ...uniqueExtras.slice(0, extrasNeeded)];
  return sortRolesByPoints(deck);
}

export function isThiefRole(role: RoleId): boolean {
  return ROLES[role].category === 'thief';
}

export function isLeaderRole(role: RoleId): boolean {
  return ROLES[role].category === 'leader';
}

/** Determine which civilian role the Chor must guess in the Chor Escape house rule */
export function resolveEscapeTarget(
  players: Player[],
  roles: Record<string, RoleId>,
  settings: RoomSettings
): { targetRoleId: RoleId; targetPlayerId: string } | null {
  const hasRole = (rid: RoleId) => players.find((p) => roles[p.id] === rid);

  if (settings.escapeTargetMode === 'milkman_or_rani') {
    const milkman = hasRole('milkman');
    if (milkman) return { targetRoleId: 'milkman', targetPlayerId: milkman.id };
    const rani = hasRole('rani');
    if (rani) return { targetRoleId: 'rani', targetPlayerId: rani.id };
  }

  if (settings.escapeTargetMode === 'rani') {
    const rani = hasRole('rani');
    if (rani) return { targetRoleId: 'rani', targetPlayerId: rani.id };
  }

  // Fallback: any hidden civilian (Doctor, Master, Postman, Milkman, Rani)
  const civilians = players.filter((p) => ROLES[roles[p.id]].category === 'civilian');
  if (civilians.length === 0) return null;
  const pick = civilians[Math.floor(Math.random() * civilians.length)];
  return { targetRoleId: roles[pick.id], targetPlayerId: pick.id };
}

/** Compute exact round outcome deltas and explanatory notes under the user's rules */
export function calculateRoundOutcome(params: {
  roundNumber: number;
  players: Player[];
  roles: Record<string, RoleId>;
  settings: RoomSettings;
  guesserPlayerId: string;
  accusedPlayerId: string;
  escapeAttempt: EscapeAttempt | null;
  doctorBlockedOnce: boolean;
}): RoundOutcome {
  const {
    roundNumber,
    players,
    roles,
    settings,
    guesserPlayerId,
    accusedPlayerId,
    escapeAttempt,
    doctorBlockedOnce,
  } = params;

  const guesserRole = settings.guesserRole;
  const guesserPoints = ROLES[guesserRole].points;
  const accusedRoleId = roles[accusedPlayerId];
  const correctGuess = isThiefRole(accusedRoleId);
  const escaped = Boolean(correctGuess && escapeAttempt?.succeeded);

  const deltas: Record<string, number> = {};
  const notes: Record<string, string> = {};
  const thiefPlayers = players.filter((p) => isThiefRole(roles[p.id]));

  // Start everyone with their own printed role points
  for (const p of players) {
    const r = roles[p.id];
    deltas[p.id] = ROLES[r].points;
    notes[p.id] = 'Kept chit points';
  }

  const guesserName = players.find((p) => p.id === guesserPlayerId)?.name ?? ROLES[guesserRole].name;
  const accusedName = players.find((p) => p.id === accusedPlayerId)?.name ?? 'Player';
  const accusedRoleName = ROLES[accusedRoleId].name;

  let headline = '';
  let subline = '';

  if (correctGuess && !escaped) {
    // Everyone keeps printed points; thief gets 0
    for (const tp of thiefPlayers) {
      deltas[tp.id] = 0;
      notes[tp.id] = tp.id === accusedPlayerId ? 'Caught!' : 'Thief caught (0 pts)';
    }
    if (escapeAttempt && escapeAttempt.succeeded === false) {
      headline = `${guesserName} caught the ${accusedRoleName}!`;
      subline = `${accusedName} failed to spot the ${escapeAttempt.targetRoleName} and gets 0 pts. Everyone else keeps their chit points!`;
    } else {
      headline = `${guesserName} caught the ${accusedRoleName}!`;
      subline = `Bullseye! ${accusedName} gets 0 pts and everyone else keeps the points on their chit.`;
    }
  } else if (correctGuess && escaped && escapeAttempt) {
    // Chor escaped by guessing the target civilian!
    const stealAmount =
      settings.escapeStealMode === 'full'
        ? guesserPoints
        : Math.round(guesserPoints / 2);

    deltas[guesserPlayerId] = guesserPoints - stealAmount;
    notes[guesserPlayerId] =
      settings.escapeStealMode === 'full'
        ? 'Chor escaped! Stole all pts'
        : `Chor escaped (-${stealAmount}, kept ${guesserPoints - stealAmount})`;

    deltas[escapeAttempt.chorPlayerId] = stealAmount;
    notes[escapeAttempt.chorPlayerId] = `Escaped! +${stealAmount}`;

    if (thiefPlayers.length > 1) {
      for (const tp of thiefPlayers) {
        if (tp.id !== escapeAttempt.chorPlayerId) {
          deltas[tp.id] = 0;
          notes[tp.id] = 'Partner escaped';
        }
      }
    }

    const chorName = players.find((p) => p.id === escapeAttempt.chorPlayerId)?.name ?? 'Chor';
    headline = `GREAT ESCAPE! ${chorName} spotted the ${escapeAttempt.targetRoleName}!`;
    subline = `${chorName} steals ${stealAmount} pts from ${guesserName}! Innocent townspeople keep their own points.`;
  } else {
    // Wrong guess! Guesser gets 0, Chor steals guesser's points, ALL innocents keep their own points!
    deltas[guesserPlayerId] = 0;
    notes[guesserPlayerId] = `Wrong guess! (0 pts)`;

    if (thiefPlayers.length === 1) {
      deltas[thiefPlayers[0].id] = guesserPoints;
      notes[thiefPlayers[0].id] = `Stole ${ROLES[guesserRole].name}'s +${guesserPoints}!`;
    } else if (thiefPlayers.length > 1) {
      // Split guesser's points evenly among thieves (Chor gets any remainder)
      const baseShare = Math.floor(guesserPoints / thiefPlayers.length);
      const remainder = guesserPoints - baseShare * thiefPlayers.length;
      thiefPlayers.forEach((tp, idx) => {
        const share = baseShare + (idx === 0 ? remainder : 0);
        const dakuBonus = settings.specialPowersEnabled && roles[tp.id] === 'daku' ? 200 : 0;
        deltas[tp.id] = share + dakuBonus;
        notes[tp.id] =
          dakuBonus > 0
            ? `Stole +${share} + 200 Daku loot!`
            : `Stole +${share} from ${ROLES[guesserRole].name}!`;
      });
    }

    notes[accusedPlayerId] = `Innocent! Kept ${ROLES[accusedRoleId].points}`;
    headline = `OH NO! ${accusedName} is the innocent ${accusedRoleName}!`;
    subline = `${guesserName} gets 0 pts and the ${
      thiefPlayers.length > 1 ? 'thieves split' : 'Chor steals'
    } ${guesserPoints} pts! All townspeople keep their own points.`;
  }

  return {
    roundNumber,
    guesserPlayerId,
    guesserRole,
    accusedPlayerId,
    accusedRoleId,
    correctGuess,
    escaped,
    escapeAttempt,
    headline,
    subline,
    deltas,
    notes,
    roles: { ...roles },
    doctorBlockedOnce,
  };
}

/** Check if anyone reached the winning score (or maxRounds hit) */
export function computeWinners(players: Player[], settings: RoomSettings, roundNumber: number): string[] {
  const reachedTarget =
    settings.winningScore > 0 && players.some((p) => p.totalScore >= settings.winningScore);
  const reachedMaxRounds = settings.maxRounds > 0 && roundNumber >= settings.maxRounds;

  if (!reachedTarget && !reachedMaxRounds) return [];

  const maxScore = Math.max(...players.map((p) => p.totalScore));
  return players.filter((p) => p.totalScore === maxScore).map((p) => p.id);
}
