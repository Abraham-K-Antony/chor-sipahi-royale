import React from 'react';
import { ROLES, RoleId } from '../game/roles';

interface RoleCardProps {
  roleId?: RoleId | null;
  flipped: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  selected?: boolean;
  taken?: boolean;
  label?: string;
  sublabel?: string;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<RoleCardProps['size']>, string> = {
  xs: 'w-[74px] h-[106px] text-[10px]',
  sm: 'w-[104px] h-[150px] text-xs',
  md: 'w-[136px] h-[196px] text-sm',
  lg: 'w-[200px] h-[288px] text-base',
};

/** Custom crisp crimson card back inspired by chorsipahi.com */
function CardBackArt({
  size,
  selected,
}: {
  size: NonNullable<RoleCardProps['size']>;
  selected?: boolean;
}) {
  const isTiny = size === 'xs';
  const isLarge = size === 'lg';
  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-between overflow-hidden rounded-[16px] border-[4px] bg-gradient-to-b from-[#b91c1c] via-[#991b1b] to-[#6b0f1a] p-2 chit-pattern shadow-[0_12px_28px_rgba(0,0,0,0.55)] ${
        selected
          ? 'border-amber-300 shadow-[0_0_28px_rgba(250,204,21,0.75)]'
          : 'border-[#f8fafc]'
      }`}
    >
      {/* Subtle golden corner stars */}
      <div className="flex w-full items-center justify-between text-amber-300/70">
        <span className={isTiny ? 'text-[8px]' : 'text-[11px]'}>✦</span>
        <span className={isTiny ? 'text-[7px] font-bold tracking-widest uppercase text-amber-200/80' : 'text-[9px] font-bold tracking-[0.2em] uppercase text-amber-200/80'}>
          {isTiny ? 'CHIT' : 'ROYAL CHIT'}
        </span>
        <span className={isTiny ? 'text-[8px]' : 'text-[11px]'}>✦</span>
      </div>

      {/* Central emblem: Chor & Sipahi silhouette illustration */}
      <div className="relative flex flex-col items-center justify-center">
        <div
          className={`flex items-center justify-center rounded-full bg-gradient-to-br from-amber-300/20 to-black/30 ring-2 ring-amber-300/40 shadow-inner ${
            isLarge ? 'h-28 w-28' : isTiny ? 'h-11 w-11' : 'h-16 w-16'
          }`}
        >
          <svg
            viewBox="0 0 100 100"
            className={isLarge ? 'h-24 w-24' : isTiny ? 'h-9 w-9' : 'h-14 w-14'}
            fill="none"
          >
            {/* Golden Crown */}
            <path
              d="M22 38L28 20L42 32L50 15L58 32L72 20L78 38H22Z"
              fill="#FACC15"
              stroke="#78350F"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <rect x="22" y="38" width="56" height="8" rx="3" fill="#F59E0B" stroke="#78350F" strokeWidth="2" />
            {/* Left half: Police Shield */}
            <path
              d="M16 54H48V69C48 80 39 88 32 91C25 88 16 80 16 69V54Z"
              fill="#38BDF8"
              stroke="#F8FAFC"
              strokeWidth="2.5"
            />
            <path d="M32 61L34.5 66.5L40.5 67.2L36 71.3L37.2 77.2L32 74.2L26.8 77.2L28 71.3L23.5 67.2L29.5 66.5L32 61Z" fill="#FEF08A" />
            {/* Right half: Thief Mask */}
            <circle cx="68" cy="71" r="18" fill="#1E293B" stroke="#F8FAFC" strokeWidth="2.5" />
            <path d="M53 67C59 63 77 63 83 67V74C77 77 59 77 53 74V67Z" fill="#0F172A" />
            <circle cx="62" cy="70.5" r="2.6" fill="#FACC15" />
            <circle cx="74" cy="70.5" r="2.6" fill="#FACC15" />
          </svg>
        </div>

        <div className="mt-1.5 text-center leading-none">
          <div
            className={`font-display tracking-wide text-amber-300 drop-shadow-[0_2px_0_rgba(120,53,15,0.9)] ${
              isLarge ? 'text-2xl' : isTiny ? 'text-[10px]' : size === 'sm' ? 'text-sm' : 'text-lg'
            }`}
          >
            CHOR SIPAHI
          </div>
          {!isTiny && (
            <div className="mt-0.5 font-devanagari text-[9px] font-bold tracking-wide text-white/85">
              राजा मंत्री
            </div>
          )}
        </div>
      </div>

      {/* Bottom flourish */}
      <div className="flex w-full items-center justify-between text-amber-300/70">
        <span className={isTiny ? 'text-[8px]' : 'text-[11px]'}>✦</span>
        <span className="h-[2px] flex-1 mx-1.5 rounded-full bg-amber-300/30" />
        <span className={isTiny ? 'text-[8px]' : 'text-[11px]'}>✦</span>
      </div>
    </div>
  );
}

/** Custom role face artwork */
function CardFrontArt({ roleId, size }: { roleId: RoleId; size: NonNullable<RoleCardProps['size']> }) {
  const role = ROLES[roleId];
  const isTiny = size === 'xs';
  const isSm = size === 'sm';
  const isLarge = size === 'lg';

  const categoryLabel =
    role.category === 'leader' ? 'LEADER' : role.category === 'thief' ? 'THIEF' : 'TOWNSPERSON';

  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-between overflow-hidden rounded-[16px] border-[4px] border-[#f8fafc] text-center shadow-[0_12px_28px_rgba(0,0,0,0.55)] ${
        isSm ? 'p-1.5' : isTiny ? 'p-1.5' : 'p-2.5'
      }`}
      style={{
        background: `linear-gradient(160deg, ${role.bgFrom} 0%, ${role.bgTo} 100%)`,
      }}
    >
      {/* Top points pill */}
      <div className="flex w-full items-center justify-between">
        <span
          className={`rounded-full font-mono font-bold leading-none ${
            isTiny ? 'px-1 py-0.5 text-[9px]' : isSm ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[11px]'
          }`}
          style={{
            backgroundColor: 'rgba(0,0,0,0.45)',
            color: role.accentHex,
            border: `1px solid ${role.accentHex}66`,
          }}
        >
          {role.points.toLocaleString()}
        </span>
        {!isTiny && !isSm && (
          <span
            className="text-[8px] font-bold uppercase tracking-wider opacity-85"
            style={{ color: role.accentHex }}
          >
            {categoryLabel}
          </span>
        )}
      </div>

      {/* Center emoji emblem */}
      <div className="flex flex-col items-center justify-center">
        <div
          className={`flex items-center justify-center rounded-full shadow-lg ${
            isLarge ? 'h-28 w-28 text-6xl' : isTiny ? 'h-10 w-10 text-xl' : isSm ? 'h-12 w-12 text-2xl' : 'h-20 w-20 text-5xl'
          }`}
          style={{
            background: `radial-gradient(circle, ${role.accentHex}38 0%, rgba(0,0,0,0.35) 100%)`,
            border: `2px solid ${role.accentHex}88`,
          }}
        >
          <span className="select-none drop-shadow-md">{role.emoji}</span>
        </div>

        <div
          className={`font-display tracking-wide text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.55)] ${
            isLarge
              ? 'mt-2 text-3xl leading-tight'
              : isTiny
                ? 'mt-1 text-xs leading-tight'
                : isSm
                  ? 'mt-1 text-base leading-none'
                  : 'mt-2 text-2xl leading-tight'
          }`}
        >
          {role.name.toUpperCase()}
        </div>
        {!isTiny && (
          <div
            className={`font-devanagari font-bold text-white/90 ${
              isSm ? 'mt-0.5 text-[9px] leading-tight truncate max-w-full' : 'text-xs'
            }`}
          >
            {role.hindi}
            {!isSm && role.altName ? ` · ${role.altName}` : ''}
          </div>
        )}
      </div>

      {/* Bottom tagline */}
      <div className="w-full">
        {!isTiny ? (
          <div
            className={`rounded-lg font-medium leading-tight text-white/90 ${
              isSm ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-1 text-[10px]'
            }`}
            style={{ backgroundColor: 'rgba(0,0,0,0.36)' }}
          >
            {role.points.toLocaleString()} pts
            {size === 'lg' ? ` · ${role.shortDesc}` : ''}
          </div>
        ) : (
          <div className="text-[9px] font-semibold text-white/80">{role.hindi}</div>
        )}
      </div>
    </div>
  );
}

export const RoleCard: React.FC<RoleCardProps> = ({
  roleId,
  flipped,
  size = 'md',
  selected = false,
  taken = false,
  label,
  sublabel,
  disabled = false,
  onClick,
  className = '',
}) => {
  const canClick = Boolean(onClick) && !disabled && !taken;

  return (
    <div className={`perspective-1000 flex flex-col items-center gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={canClick ? onClick : undefined}
        disabled={!canClick}
        className={`relative rounded-[16px] transition-all duration-200 focus:outline-none ${
          SIZE_CLASSES[size]
        } ${
          taken
            ? 'opacity-35 grayscale cursor-not-allowed scale-95'
            : selected
              ? '-translate-y-2 scale-[1.04]'
              : ''
        } ${canClick && !selected ? 'hover:-translate-y-1.5 cursor-pointer active:scale-95' : ''}`}
      >
        <div
          className={`relative h-full w-full preserve-3d card-flip-transition ${
            flipped ? 'rotate-y-180' : ''
          }`}
        >
          {/* Back */}
          <div
            className="absolute inset-0 backface-hidden"
            style={{ transform: 'rotateY(0deg) translateZ(1px)' }}
          >
            <CardBackArt size={size} selected={selected} />
          </div>
          {/* Front */}
          <div
            className="absolute inset-0 backface-hidden"
            style={{ transform: 'rotateY(180deg) translateZ(1px)' }}
          >
            {roleId ? (
              <CardFrontArt roleId={roleId} size={size} />
            ) : (
              <CardBackArt size={size} selected={selected} />
            )}
          </div>
        </div>
      </button>

      {label && (
        <div className="text-center leading-tight">
          <div className="text-xs font-semibold text-white">{label}</div>
          {sublabel && <div className="text-[10px] text-slate-400">{sublabel}</div>}
        </div>
      )}
    </div>
  );
};
