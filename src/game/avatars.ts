// Playful Indian-inspired avatar styles and bot personalities

export interface AvatarStyle {
  id: number;
  bg: string;
  accent: string;
  emoji: string;
  label: string;
}

export const AVATARS: AvatarStyle[] = [
  { id: 0, bg: 'from-amber-500 to-orange-600', accent: '#fbbf24', emoji: '🦁', label: 'Sher' },
  { id: 1, bg: 'from-pink-500 to-rose-600', accent: '#f472b6', emoji: '🦚', label: 'Mor' },
  { id: 2, bg: 'from-violet-500 to-indigo-600', accent: '#a78bfa', emoji: '🐯', label: 'Bagh' },
  { id: 3, bg: 'from-sky-500 to-blue-600', accent: '#38bdf8', emoji: '🦅', label: 'Baaz' },
  { id: 4, bg: 'from-emerald-500 to-teal-600', accent: '#34d399', emoji: '🦊', label: 'Lomdi' },
  { id: 5, bg: 'from-red-500 to-rose-700', accent: '#f87171', emoji: '🐼', label: 'Panda' },
  { id: 6, bg: 'from-cyan-500 to-teal-500', accent: '#22d3ee', emoji: '🦉', label: 'Ullu' },
  { id: 7, bg: 'from-fuchsia-500 to-purple-600', accent: '#e879f9', emoji: '🐘', label: 'Hathi' },
  { id: 8, bg: 'from-lime-500 to-emerald-600', accent: '#a3e635', emoji: '🐵', label: 'Bandar' },
  { id: 9, bg: 'from-orange-500 to-red-500', accent: '#fb923c', emoji: '🐺', label: 'Bhediya' },
];

export const BOT_NAMES = [
  'Aarav',
  'Priya',
  'Rohan',
  'Ananya',
  'Kabir',
  'Meera',
  'Vikram',
  'Diya',
  'Arjun',
  'Neha',
  'Siddharth',
  'Kavya',
];

export const BOT_BLUFF_LINES = [
  'I am 100% innocent, check someone else! 😅',
  'Wait why is everyone staring at me? 👀',
  'Trust me, my chit is peaceful! 🙏',
  'Whoa that smile looks VERY suspicious...',
  'If I were Chor I would NOT be this calm 😎',
  'Sipahi ji, focus carefully!',
  'Don’t blame the honest townsfolk! 😂',
  'Ooh I have a strong feeling about this round.',
];

export const QUICK_EMOJIS = ['👀', '😂', '🤫', '😱', '👑', '🔥', '🙏', '🕵️'];

export function getAvatar(id: number): AvatarStyle {
  return AVATARS[Math.abs(id) % AVATARS.length];
}
