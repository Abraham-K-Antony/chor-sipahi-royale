import React from 'react';
import { Shield, Bot, Crown } from 'lucide-react';
import { getAvatar } from '../game/avatars';
import { ROLES, RoleId } from '../game/roles';
import { Player } from '../game/types';

interface AvatarBubbleProps {
  player: Player;
  revealedRole?: RoleId | null;
  isMe?: boolean;
  isTargetable?: boolean;
  isShieldRevealed?: boolean;
  isAccused?: boolean;
  badgeText?: string;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
}

export const AvatarBubble: React.FC<AvatarBubbleProps> = ({
  player,
  revealedRole,
  isMe = false,
  isTargetable = false,
  isShieldRevealed = false,
  isAccused = false,
  badgeText,
  size = 'md',
  onClick,
}) => {
  const avatar = getAvatar(player.avatarId);
  const roleDef = revealedRole ? ROLES[revealedRole] : null;

  const ringClass = isAccused
    ? 'ring-4 ring-red-400 shadow-[0_0_24px_rgba(248,113,113,0.65)]'
    : isShieldRevealed
      ? 'ring-4 ring-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.6)]'
      : isTargetable
        ? 'ring-2 ring-amber-400/90 hover:ring-4 hover:ring-amber-300 shadow-[0_0_18px_rgba(250,204,21,0.35)]'
        : isMe
          ? 'ring-2 ring-sky-400'
          : 'ring-2 ring-white/15';

  const dims =
    size === 'sm' ? 'h-11 w-11 text-xl' : size === 'lg' ? 'h-16 w-16 text-3xl' : 'h-14 w-14 text-2xl';

  const Comp = onClick ? 'button' : 'div';

  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`group flex flex-col items-center gap-1 text-center transition-all ${
        onClick ? 'cursor-pointer hover:-translate-y-1 active:scale-95' : ''
      }`}
    >
      {/* Top Role Pill (only shown when publicly revealed or custom badge) */}
      <div className="min-h-[20px] flex items-center justify-center">
        {roleDef ? (
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide shadow-sm ${roleDef.pillClass}`}
          >
            <span>{roleDef.emoji}</span>
            <span>{roleDef.name}</span>
          </span>
        ) : badgeText ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-600/80 bg-slate-800/80 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
            {badgeText}
          </span>
        ) : isShieldRevealed ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/70 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
            <Shield className="h-3 w-3" /> Safe
          </span>
        ) : null}
      </div>

      {/* Circle Portrait */}
      <div className="relative">
        <div
          className={`flex items-center justify-center rounded-full bg-gradient-to-br ${avatar.bg} ${dims} ${ringClass} transition-all`}
        >
          <span className="select-none drop-shadow">{avatar.emoji}</span>
        </div>

        {/* Status dot */}
        <span
          className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#0e1022] ${
            player.connected ? 'bg-emerald-400' : 'bg-slate-500'
          }`}
          title={player.connected ? 'Online' : 'Offline'}
        />

        {/* Host crown or Bot icon */}
        {player.isHost && (
          <span
            className="absolute -top-1.5 -left-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-[#070815] shadow"
            title="Host"
          >
            <Crown className="h-3 w-3 fill-current" />
          </span>
        )}
        {player.isBot && (
          <span
            className="absolute -top-1.5 -left-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-violet-500 text-white shadow"
            title="AI Bot"
          >
            <Bot className="h-3 w-3" />
          </span>
        )}
      </div>

      {/* Name + Score */}
      <div className="max-w-[92px] leading-tight">
        <div className="truncate text-xs font-semibold text-white">
          {player.name}
          {isMe ? ' (You)' : ''}
        </div>
        <div className="font-mono text-[10px] font-bold text-amber-300">
          {player.totalScore.toLocaleString()} pts
        </div>
      </div>
    </Comp>
  );
};
