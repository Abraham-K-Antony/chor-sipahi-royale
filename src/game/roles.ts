export type RoleId =
  | 'raja'
  | 'rani'
  | 'mantri'
  | 'sipahi'
  | 'doctor'
  | 'master'
  | 'postman'
  | 'milkman'
  | 'chor'
  | 'daku';

export type RoleCategory = 'leader' | 'civilian' | 'thief';

export interface RoleDefinition {
  id: RoleId;
  name: string;
  hindi: string;
  altName?: string;
  points: number;
  category: RoleCategory;
  shortDesc: string;
  detailDesc: string;
  addedAt: string;
  powerName?: string;
  powerDesc?: string;
  accentHex: string;
  bgFrom: string;
  bgTo: string;
  pillClass: string;
  emoji: string;
}

export const ROLES: Record<RoleId, RoleDefinition> = {
  raja: {
    id: 'raja',
    name: 'Raja',
    altName: 'King',
    hindi: 'राजा',
    points: 1000,
    category: 'leader',
    shortDesc: 'Starts the round & calls the guesser.',
    detailDesc: 'Always included. Reveals first and commands the Mantri or Sipahi to unmask the Chor.',
    addedAt: 'Core (4+)',
    accentHex: '#facc15',
    bgFrom: '#451a03',
    bgTo: '#92400e',
    pillClass: 'border-amber-400/70 text-amber-300 bg-amber-500/15',
    emoji: '👑',
  },
  rani: {
    id: 'rani',
    name: 'Rani',
    altName: 'Queen',
    hindi: 'रानी',
    points: 900,
    category: 'civilian',
    shortDesc: 'Stays hidden with royal poise.',
    detailDesc: '1st extra role added for 5 players! Keeps her chit secret so the guesser has more faces to read.',
    addedAt: '5+ Players',
    accentHex: '#f472b6',
    bgFrom: '#500724',
    bgTo: '#9d174d',
    pillClass: 'border-pink-400/70 text-pink-300 bg-pink-500/15',
    emoji: '💎',
  },
  mantri: {
    id: 'mantri',
    name: 'Mantri',
    altName: 'Minister',
    hindi: 'मंत्री',
    points: 800,
    category: 'leader',
    shortDesc: 'Royal strategist (optional guesser).',
    detailDesc: 'Always included. Reveals when summoned if Mantri is chosen as the guesser in room rules.',
    addedAt: 'Core (4+)',
    accentHex: '#a78bfa',
    bgFrom: '#2e1065',
    bgTo: '#5b21b6',
    pillClass: 'border-violet-400/70 text-violet-300 bg-violet-500/15',
    emoji: '📜',
  },
  sipahi: {
    id: 'sipahi',
    name: 'Sipahi',
    altName: 'Police',
    hindi: 'सिपाही',
    points: 500,
    category: 'leader',
    shortDesc: 'Lawman who hunts the Chor.',
    detailDesc: 'Always included. Usually the guesser who reads everyone’s faces to catch the hidden thief.',
    addedAt: 'Core (4+)',
    accentHex: '#38bdf8',
    bgFrom: '#082f49',
    bgTo: '#0369a1',
    pillClass: 'border-sky-400/70 text-sky-300 bg-sky-500/15',
    emoji: '🛡️',
  },
  doctor: {
    id: 'doctor',
    name: 'Doctor',
    altName: 'Vaidya',
    hindi: 'डॉक्टर',
    points: 400,
    category: 'civilian',
    shortDesc: 'Trusted townsperson who stays hidden.',
    detailDesc: 'Great for 6+ players. In Special Powers mode, secretly shields 1 hidden player from a wrong accusation.',
    addedAt: '6+ Players',
    powerName: 'Town Shield',
    powerDesc: 'Secretly shields 1 hidden player. If the guesser accuses them, they bounce back safe with a re-guess!',
    accentHex: '#34d399',
    bgFrom: '#022c22',
    bgTo: '#047857',
    pillClass: 'border-emerald-400/70 text-emerald-300 bg-emerald-500/15',
    emoji: '🩺',
  },
  master: {
    id: 'master',
    name: 'Master',
    altName: 'Teacher',
    hindi: 'मास्टर',
    points: 400,
    category: 'civilian',
    shortDesc: 'Alternative 400-pt scholar role.',
    detailDesc: 'Swap in for Doctor or add for 10-player crowds. Keeps hidden and protects their 400 points.',
    addedAt: 'Swap / 10p',
    accentHex: '#2dd4bf',
    bgFrom: '#042f2e',
    bgTo: '#0f766e',
    pillClass: 'border-teal-400/70 text-teal-300 bg-teal-500/15',
    emoji: '📚',
  },
  postman: {
    id: 'postman',
    name: 'Postman',
    altName: 'Dakiya',
    hindi: 'डाकिया',
    points: 300,
    category: 'civilian',
    shortDesc: 'Carries secrets across the village.',
    detailDesc: 'Great for 7+ players. In Special Powers mode, peeks whether 1 hidden player is Safe or Suspect.',
    addedAt: '7+ Players',
    powerName: 'Secret Letter',
    powerDesc: 'Peek at 1 hidden player’s chit type (Innocent vs. Thief) — never their exact role.',
    accentHex: '#fb923c',
    bgFrom: '#431407',
    bgTo: '#c2410c',
    pillClass: 'border-orange-400/70 text-orange-300 bg-orange-500/15',
    emoji: '✉️',
  },
  milkman: {
    id: 'milkman',
    name: 'Milkman',
    altName: 'Doodhwala',
    hindi: 'दूधवाला',
    points: 200,
    category: 'civilian',
    shortDesc: 'Classic low-point civilian role.',
    detailDesc: 'Beloved innocent role (200 pts). Also a classic target for the Chor Escape house rule!',
    addedAt: '8+ Players',
    accentHex: '#e2e8f0',
    bgFrom: '#1e293b',
    bgTo: '#475569',
    pillClass: 'border-slate-300/70 text-slate-200 bg-slate-500/20',
    emoji: '🥛',
  },
  chor: {
    id: 'chor',
    name: 'Chor',
    altName: 'Thief',
    hindi: 'चोर',
    points: 0,
    category: 'thief',
    shortDesc: 'Act innocent & dodge the guesser!',
    detailDesc: 'Starts at 0 pts. If the guesser accuses the wrong townsperson, Chor steals the guesser’s points!',
    addedAt: 'Core (4+)',
    accentHex: '#f87171',
    bgFrom: '#450a0a',
    bgTo: '#991b1b',
    pillClass: 'border-red-400/70 text-red-300 bg-red-500/15',
    emoji: '🥷',
  },
  daku: {
    id: 'daku',
    name: 'Daku',
    altName: 'Bandit (2nd Thief)',
    hindi: 'डाकू',
    points: 0,
    category: 'thief',
    shortDesc: '2nd thief for big 8+ player rooms!',
    detailDesc: 'Joins the Chor as a second thief in 8+ player games. Splits or steals loot if the guesser misses!',
    addedAt: '8+ Option',
    powerName: 'Bandit Bonus',
    powerDesc: 'When Special Powers are ON, Daku grabs +200 extra loot if the guesser misses every thief!',
    accentHex: '#fb7185',
    bgFrom: '#4c0519',
    bgTo: '#be123c',
    pillClass: 'border-rose-400/80 text-rose-200 bg-rose-500/20',
    emoji: '🎭',
  },
};

export const EXTRA_ROLE_ORDER: RoleId[] = [
  'rani',
  'doctor',
  'postman',
  'milkman',
  'daku',
  'master',
];

export const CORE_ROLES: RoleId[] = ['raja', 'mantri', 'sipahi', 'chor'];

export const ALL_ROLE_LIST: RoleDefinition[] = [
  ROLES.raja,
  ROLES.rani,
  ROLES.mantri,
  ROLES.sipahi,
  ROLES.doctor,
  ROLES.master,
  ROLES.postman,
  ROLES.milkman,
  ROLES.chor,
  ROLES.daku,
];

/** Compute the recommended default deck for a given player count (4–10) */
export function getRecommendedDeck(playerCount: number, useSecondThief = false): RoleId[] {
  const clamped = Math.max(4, Math.min(10, playerCount));
  const extrasNeeded = clamped - 4;
  const deck: RoleId[] = [...CORE_ROLES];

  if (extrasNeeded <= 0) return deck;

  // Ordered priority matching user's exact table:
  // 5 -> Rani, 6 -> Doctor, 7 -> Postman, 8 -> Milkman (or Daku if toggled), 9 -> Daku, 10 -> Master
  const priority: RoleId[] = useSecondThief
    ? ['rani', 'doctor', 'daku', 'postman', 'milkman', 'master']
    : ['rani', 'doctor', 'postman', 'milkman', 'daku', 'master'];

  for (let i = 0; i < extrasNeeded && i < priority.length; i++) {
    deck.push(priority[i]);
  }
  return deck;
}

/** Sort roles cleanly by point value descending for rules & scoreboard displays */
export function sortRolesByPoints(roleIds: RoleId[]): RoleId[] {
  return [...roleIds].sort((a, b) => ROLES[b].points - ROLES[a].points);
}
