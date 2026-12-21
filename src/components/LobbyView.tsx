import React, { useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Link2,
  Play,
  Settings2,
  Share2,
  Sparkles,
  UserPlus,
  X,
  AlertTriangle,
  Flame,
  Shield,
} from 'lucide-react';
import { HostConnectionStatus } from '../game/network';
import { EXTRA_ROLE_ORDER, ROLES, RoleId } from '../game/roles';
import {
  EscapeStealMode,
  EscapeTargetMode,
  GuesserRole,
  PublicGameState,
  RoomSettings,
} from '../game/types';
import { AvatarBubble } from './AvatarBubble';

interface LobbyViewProps {
  state: PublicGameState;
  myPlayerId: string;
  isHost: boolean;
  hostStatus?: HostConnectionStatus;
  onAddBot: () => void;
  onAddLocalPlayer: (name: string) => void;
  onRemovePlayer: (playerId: string) => void;
  onUpdateSettings: (patch: Partial<RoomSettings>) => void;
  onStartGame: () => void;
  onLeave: () => void;
  onOpenRules: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  state,
  myPlayerId,
  isHost,
  hostStatus = 'online',
  onAddBot,
  onAddLocalPlayer,
  onRemovePlayer,
  onUpdateSettings,
  onStartGame,
  onLeave,
  onOpenRules,
}) => {
  const [localName, setLocalName] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showCustomDeck, setShowCustomDeck] = useState(state.settings.useCustomDeck);

  const playerCount = state.players.length;
  const canStart = playerCount >= 4 && isHost;
  const extrasNeeded = Math.max(0, playerCount - 4);
  const isPassPlay = state.mode === 'passplay';

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?room=${state.roomCode}`
      : '';

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(state.roomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  const copyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const shareInvite = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join Chor Sipahi Royale!',
          text: `Join my Raja Mantri Chor Sipahi room! Code: ${state.roomCode}`,
          url: inviteUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    copyInviteLink();
  };

  const handleAddLocal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!localName.trim() || playerCount >= 10) return;
    onAddLocalPlayer(localName.trim());
    setLocalName('');
  };

  const toggleExtraRole = (roleId: RoleId) => {
    const current = state.settings.customExtras;
    let next: RoleId[];
    if (current.includes(roleId)) {
      next = current.filter((r) => r !== roleId);
    } else {
      next = [...current, roleId];
    }
    onUpdateSettings({ useCustomDeck: true, customExtras: next });
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-20">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/70 px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          ← Leave
        </button>

        <div className="flex items-center gap-2">
          {!isPassPlay && (
            <>
              <button
                type="button"
                onClick={shareInvite}
                className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600/90 px-3.5 py-2 text-xs font-bold text-white shadow transition hover:bg-indigo-500 active:scale-95"
              >
                <Share2 className="h-3.5 w-3.5" /> INVITE
              </button>
              <button
                type="button"
                onClick={copyInviteLink}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied!
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" /> Link
                  </>
                )}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onOpenRules}
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20"
          >
            Rules
          </button>
        </div>
      </div>

      {/* Main Lobby Card */}
      <div className="rounded-3xl border border-slate-700/70 bg-[#10132a]/90 p-5 sm:p-6 shadow-2xl backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-violet-400/40 bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-300">
                {isPassPlay ? 'Pass & Play · 1 Device' : 'Online Multiplayer'}
              </span>
              <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                {playerCount} / 10 Players
              </span>
            </div>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl tracking-wide text-white">
              {isPassPlay ? 'GATHER YOUR COURT' : 'WAITING LOBBY'}
            </h2>
          </div>

          {!isPassPlay && (
            <button
              type="button"
              onClick={copyCode}
              className="group flex items-center gap-3 rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-500/15 to-orange-500/10 px-4 py-2.5 transition hover:border-amber-300"
              title="Click to copy room code"
            >
              <div className="text-left">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-amber-200/80">
                    Room Code
                  </span>
                  {isHost && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                        hostStatus === 'online'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : hostStatus === 'error'
                            ? 'bg-red-500/20 text-red-300'
                            : 'bg-amber-500/20 text-amber-200'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          hostStatus === 'online'
                            ? 'bg-emerald-400'
                            : hostStatus === 'error'
                              ? 'bg-red-400'
                              : 'bg-amber-300 animate-pulse'
                        }`}
                      />
                      {hostStatus === 'online'
                        ? 'Online'
                        : hostStatus === 'error'
                          ? 'Offline'
                          : hostStatus === 'reconnecting'
                            ? 'Retrying'
                            : 'Connecting'}
                    </span>
                  )}
                </div>
                <div className="font-mono text-2xl font-bold tracking-[0.2em] text-amber-300">
                  {state.roomCode}
                </div>
              </div>
              {copiedCode ? (
                <Check className="h-5 w-5 text-emerald-400" />
              ) : (
                <Copy className="h-4 w-4 text-amber-300/70 transition group-hover:text-amber-200" />
              )}
            </button>
          )}
        </div>

        {/* Add players bar (Host only) */}
        {isHost && playerCount < 10 && (
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {isPassPlay && (
              <form onSubmit={handleAddLocal} className="flex flex-1 min-w-[210px] gap-2">
                <input
                  type="text"
                  value={localName}
                  onChange={(e) => setLocalName(e.target.value)}
                  placeholder="Friend's name (e.g. Priya)"
                  maxLength={18}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-500 active:scale-95"
                >
                  <UserPlus className="h-4 w-4" /> ADD
                </button>
              </form>
            )}
            <button
              type="button"
              onClick={onAddBot}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/50 bg-violet-600/25 px-4 py-2.5 text-xs font-bold text-violet-200 transition hover:bg-violet-600/40 active:scale-95"
            >
              <Bot className="h-4 w-4" /> ADD BOT
            </button>
          </div>
        )}

        {/* Player Grid */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
          {state.players.map((p) => (
            <div
              key={p.id}
              className="relative flex flex-col items-center rounded-2xl border border-slate-800/90 bg-slate-900/55 px-2 py-3.5"
            >
              {isHost && !p.isHost && (
                <button
                  type="button"
                  onClick={() => onRemovePlayer(p.id)}
                  className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 text-slate-400 transition hover:bg-red-500/30 hover:text-red-300"
                  title={`Remove ${p.name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <AvatarBubble player={p} isMe={p.id === myPlayerId} size="md" />
            </div>
          ))}

          {/* Show up to 2 inviting empty slots */}
          {Array.from({ length: Math.max(0, Math.min(2, 10 - playerCount, Math.max(1, 5 - playerCount))) }).map(
            (_, idx) => (
              <div
                key={`empty-${idx}`}
                className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-700/80 bg-slate-900/25 px-2 py-5 text-slate-500"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-slate-700 text-lg font-bold">
                  ?
                </div>
                <div className="text-[11px] font-medium">
                  {playerCount < 4 ? 'Need 4+ players' : 'Open seat'}
                </div>
              </div>
            )
          )}
        </div>

        {/* Start Button */}
        <div className="mt-6">
          <button
            type="button"
            onClick={onStartGame}
            disabled={!canStart}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-bold tracking-wide transition ${
              canStart
                ? 'bg-gradient-to-r from-violet-600 via-fuchsia-600 to-purple-600 text-white shadow-[0_10px_28px_rgba(168,85,247,0.45)] hover:brightness-110 active:scale-[0.99]'
                : 'cursor-not-allowed border border-slate-700/80 bg-slate-800/80 text-slate-400'
            }`}
          >
            {canStart ? (
              <>
                <Play className="h-5 w-5 fill-current" /> START ROUND 1 ({playerCount} PLAYERS)
              </>
            ) : !isHost ? (
              <>Waiting for host to start the game...</>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4 text-amber-400" /> Need at least 4 players to start
              </>
            )}
          </button>
          <p className="mt-2 text-center text-xs text-slate-400">
            {playerCount < 4
              ? `Add ${4 - playerCount} more player${4 - playerCount === 1 ? '' : 's'} or bot${
                  4 - playerCount === 1 ? '' : 's'
                } to deal chits.`
              : `Playing with the ${playerCount}-player custom deck — ${
                  extrasNeeded === 0
                    ? 'classic 4 roles.'
                    : `${extrasNeeded} extra hidden role${extrasNeeded === 1 ? '' : 's'} added!`
                }`}
          </p>
        </div>
      </div>

      {/* Active Chit Deck Preview + House Rules Settings */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Active Deck Card */}
        <div className="rounded-3xl border border-slate-700/70 bg-[#10132a]/85 p-5 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-sky-300">
                <Settings2 className="h-4 w-4" /> Chits In Play ({state.activeDeck.length})
              </h3>
              <p className="text-[11px] text-slate-400">
                {playerCount < 4 ? 'Previewing 5-player deck' : `Matched to ${playerCount} players`}
              </p>
            </div>
            {isHost && extrasNeeded > 0 && (
              <button
                type="button"
                onClick={() => {
                  const nextCustom = !showCustomDeck;
                  setShowCustomDeck(nextCustom);
                  if (!nextCustom) onUpdateSettings({ useCustomDeck: false });
                }}
                className="rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-[11px] font-bold text-sky-300 transition hover:bg-sky-500/25"
              >
                {showCustomDeck ? 'Use Auto' : 'Customize'}
              </button>
            )}
          </div>

          <div className="mt-3.5 flex flex-wrap gap-2">
            {state.activeDeck.map((rid) => {
              const r = ROLES[rid];
              return (
                <div
                  key={rid}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${r.pillClass}`}
                >
                  <span>{r.emoji}</span>
                  <span>{r.name}</span>
                  <span className="font-mono text-[10px] opacity-85">{r.points}</span>
                </div>
              );
            })}
          </div>

          {isHost && showCustomDeck && extrasNeeded > 0 && (
            <div className="mt-4 rounded-2xl border border-slate-700/70 bg-slate-900/60 p-3">
              <div className="mb-2 text-[11px] font-semibold text-slate-300">
                Pick up to {extrasNeeded} extra role{extrasNeeded === 1 ? '' : 's'} (core Raja,
                Mantri, Sipahi &amp; Chor are always included):
              </div>
              <div className="flex flex-wrap gap-2">
                {EXTRA_ROLE_ORDER.map((rid) => {
                  const r = ROLES[rid];
                  const active = state.settings.customExtras.includes(rid);
                  return (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => toggleExtraRole(rid)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? r.pillClass + ' ring-1 ring-white/40'
                          : 'border-slate-700 bg-slate-800/50 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>{r.emoji}</span>
                      <span>{r.name}</span>
                      <span className="font-mono text-[10px]">{r.points}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2nd Thief toggle */}
          <div className="mt-4 flex items-center justify-between rounded-2xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5">
            <div>
              <div className="text-xs font-bold text-rose-200">🎭 Add 2nd Thief (Daku)</div>
              <div className="text-[11px] text-rose-200/75">
                Great for 8+ players! Splits stolen points if missed.
              </div>
            </div>
            <button
              type="button"
              disabled={!isHost}
              onClick={() =>
                onUpdateSettings({
                  useSecondThief: !state.settings.useSecondThief,
                  useCustomDeck: false,
                })
              }
              className={`h-7 w-12 rounded-full p-0.5 transition ${
                state.settings.useSecondThief ? 'bg-rose-500' : 'bg-slate-700'
              } ${!isHost ? 'opacity-60' : 'cursor-pointer'}`}
              aria-label="Toggle 2nd thief Daku"
            >
              <div
                className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${
                  state.settings.useSecondThief ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* House Rules Card */}
        <div className="rounded-3xl border border-slate-700/70 bg-[#10132a]/85 p-5 shadow-xl space-y-4">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-300">
            <Flame className="h-4 w-4" /> House Rules
          </h3>

          {/* Who Guesses */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-300">Who Hunts the Chor?</div>
            <div className="grid grid-cols-2 gap-2">
              {(['sipahi', 'mantri'] as GuesserRole[]).map((gr) => {
                const active = state.settings.guesserRole === gr;
                const r = ROLES[gr];
                return (
                  <button
                    key={gr}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ guesserRole: gr })}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      active
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.2)]'
                        : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:text-white'
                    }`}
                  >
                    {r.emoji} {r.name} ({r.points})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Winning Target */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-300">Winning Target Score</div>
            <div className="grid grid-cols-4 gap-2">
              {[3000, 5000, 10000, 0].map((target) => {
                const active = state.settings.winningScore === target;
                return (
                  <button
                    key={target}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ winningScore: target })}
                    className={`rounded-xl border py-1.5 font-mono text-[11px] font-bold transition ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:text-white'
                    }`}
                  >
                    {target === 0 ? 'Endless' : target.toLocaleString()}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chor Escape toggle */}
          <div className="rounded-2xl border border-pink-500/25 bg-pink-500/10 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-pink-200">
                  <Shield className="h-3.5 w-3.5" /> Chor “Escape” Rule
                </div>
                <div className="text-[11px] text-pink-100/70">
                  Caught Chor gets 1 guess to spot the Milkman/Rani!
                </div>
              </div>
              <button
                type="button"
                disabled={!isHost}
                onClick={() =>
                  onUpdateSettings({ chorEscapeEnabled: !state.settings.chorEscapeEnabled })
                }
                className={`h-7 w-12 shrink-0 rounded-full p-0.5 transition ${
                  state.settings.chorEscapeEnabled ? 'bg-pink-500' : 'bg-slate-700'
                }`}
                aria-label="Toggle Chor Escape rule"
              >
                <div
                  className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${
                    state.settings.chorEscapeEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            {state.settings.chorEscapeEnabled && isHost && (
              <div className="flex flex-wrap gap-1.5">
                {(['milkman_or_rani', 'rani', 'any_civilian'] as EscapeTargetMode[]).map((tm) => (
                  <button
                    key={tm}
                    type="button"
                    onClick={() => onUpdateSettings({ escapeTargetMode: tm })}
                    className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                      state.settings.escapeTargetMode === tm
                        ? 'bg-pink-500 text-white'
                        : 'bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {tm === 'milkman_or_rani'
                      ? 'Milkman / Rani'
                      : tm === 'rani'
                        ? 'Rani'
                        : 'Any Civilian'}
                  </button>
                ))}
                {(['half', 'full'] as EscapeStealMode[]).map((sm) => (
                  <button
                    key={sm}
                    type="button"
                    onClick={() => onUpdateSettings({ escapeStealMode: sm })}
                    className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                      state.settings.escapeStealMode === sm
                        ? 'bg-amber-400 text-[#070815]'
                        : 'bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    Steal {sm === 'half' ? '50%' : '100%'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Special Powers toggle */}
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-cyan-500/25 bg-cyan-500/10 p-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-200">
                <Sparkles className="h-3.5 w-3.5" /> Special Role Powers
              </div>
              <div className="text-[11px] text-cyan-100/70">
                Doctor shields 1 player, Postman peeks Safe/Thief, Daku +200 loot.
              </div>
            </div>
            <button
              type="button"
              disabled={!isHost}
              onClick={() =>
                onUpdateSettings({ specialPowersEnabled: !state.settings.specialPowersEnabled })
              }
              className={`h-7 w-12 shrink-0 rounded-full p-0.5 transition ${
                state.settings.specialPowersEnabled ? 'bg-cyan-500' : 'bg-slate-700'
              }`}
              aria-label="Toggle special role powers"
            >
              <div
                className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${
                  state.settings.specialPowersEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
