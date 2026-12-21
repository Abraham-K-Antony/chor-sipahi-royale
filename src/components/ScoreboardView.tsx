import React from 'react';
import { Crown, Play, RotateCcw, Shield, Trophy } from 'lucide-react';
import { getAvatar } from '../game/avatars';
import { ROLES } from '../game/roles';
import { PublicGameState } from '../game/types';

interface ScoreboardViewProps {
  state: PublicGameState;
  isHost: boolean;
  onNextRound: () => void;
  onResetMatch: () => void;
  onLeave: () => void;
}

export const ScoreboardView: React.FC<ScoreboardViewProps> = ({
  state,
  isHost,
  onNextRound,
  onResetMatch,
  onLeave,
}) => {
  const outcome = state.outcome;
  const isGameOver = state.phase === 'game_over';
  const sortedPlayers = [...state.players].sort((a, b) => b.totalScore - a.totalScore);
  const topScore = Math.max(1, ...sortedPlayers.map((p) => p.totalScore));
  const goalDenominator = state.settings.winningScore > 0 ? Math.max(state.settings.winningScore, topScore) : topScore;

  const bannerTone = outcome?.escaped
    ? 'border-pink-400/50 bg-gradient-to-br from-pink-600/25 to-purple-900/40'
    : outcome?.correctGuess
      ? 'border-emerald-400/50 bg-gradient-to-br from-emerald-600/25 to-teal-900/40'
      : 'border-red-400/50 bg-gradient-to-br from-red-600/25 to-rose-950/50';

  const winnerNames = state.players
    .filter((p) => state.winnerIds.includes(p.id))
    .map((p) => p.name)
    .join(' & ');

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 pb-20 animate-popIn">
      {/* Victory header on Game Over */}
      {isGameOver && (
        <div className="rounded-3xl border border-amber-400/60 bg-gradient-to-br from-amber-500/25 via-orange-600/15 to-purple-900/40 p-6 text-center shadow-[0_0_40px_rgba(250,204,21,0.2)]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-400 text-[#070815] shadow-lg animate-float">
            <Trophy className="h-9 w-9" />
          </div>
          <div className="mt-3 text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
            Match Champion!
          </div>
          <h2 className="mt-1 font-display text-4xl tracking-wide text-white">
            {winnerNames || 'Winner'}
          </h2>
          <p className="mt-1 font-mono text-sm font-bold text-amber-200">
            {topScore.toLocaleString()} pts in {state.roundNumber} round
            {state.roundNumber === 1 ? '' : 's'}
          </p>
        </div>
      )}

      {/* Round Result Banner */}
      {outcome && (
        <div className={`rounded-3xl border p-5 text-center shadow-2xl ${bannerTone}`}>
          <div className="text-[11px] font-bold uppercase tracking-widest text-white/80">
            Round {outcome.roundNumber} Result
          </div>
          <h3 className="mt-1 font-display text-2xl sm:text-3xl tracking-wide text-white">
            {outcome.headline}
          </h3>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-100/90">{outcome.subline}</p>

          {outcome.doctorBlockedOnce && (
            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3 py-1 text-[11px] font-semibold text-emerald-200">
              <Shield className="h-3.5 w-3.5" /> Doctor’s Shield blocked 1 wrong guess this round!
            </div>
          )}
        </div>
      )}

      {/* Scores Board (matching chorsipahi.com horizontal gradient progress bars!) */}
      <div className="rounded-3xl border border-slate-700/70 bg-[#10132a]/92 p-5 sm:p-6 shadow-2xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl tracking-wide text-sky-300">SCORES</h2>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-300">
            <Trophy className="h-3.5 w-3.5" />
            {state.settings.winningScore > 0
              ? `Winning Score ${state.settings.winningScore.toLocaleString()}`
              : `Round ${state.roundNumber} (Endless)`}
          </div>
        </div>

        <div className="space-y-3">
          {sortedPlayers.map((p, idx) => {
            const av = getAvatar(p.avatarId);
            const roleId = outcome?.roles[p.id] ?? state.revealedRoles[p.id];
            const role = roleId ? ROLES[roleId] : null;
            const delta = outcome?.deltas[p.id] ?? p.lastRoundDelta;
            const note = outcome?.notes[p.id] ?? '';
            const pct = Math.max(4, Math.min(100, Math.round((p.totalScore / goalDenominator) * 100)));

            return (
              <div
                key={p.id}
                className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 p-3"
              >
                {/* Background horizontal gradient progress bar */}
                <div
                  className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-blue-600/35 via-indigo-600/30 to-purple-600/35 transition-all duration-700"
                  style={{ width: `${pct}%` }}
                />

                <div className="relative flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-5 text-center font-mono text-xs font-bold text-slate-400">
                      {idx === 0 ? <Crown className="mx-auto h-4 w-4 text-amber-400" /> : `#${idx + 1}`}
                    </span>
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${av.bg} text-lg ring-2 ring-white/20`}
                    >
                      {av.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-white">{p.name}</span>
                        {role && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${role.pillClass}`}
                          >
                            {role.emoji} {role.name}
                          </span>
                        )}
                      </div>
                      {note && <div className="truncate text-[11px] text-slate-300/85">{note}</div>}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="font-mono text-base font-bold text-amber-300">
                      {p.totalScore.toLocaleString()}
                    </div>
                    <div
                      className={`font-mono text-[11px] font-bold ${
                        delta > 0 ? 'text-emerald-300' : 'text-red-400'
                      }`}
                    >
                      {delta > 0 ? `+${delta.toLocaleString()}` : delta}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Action buttons */}
        <div className="mt-6 flex flex-wrap gap-3">
          {isHost ? (
            <>
              <button
                type="button"
                onClick={isGameOver ? onResetMatch : onNextRound}
                className="flex flex-1 min-w-[200px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3.5 text-sm font-bold text-white shadow-[0_8px_24px_rgba(59,130,246,0.4)] transition hover:brightness-110 active:scale-[0.99]"
              >
                {isGameOver ? (
                  <>
                    <RotateCcw className="h-4 w-4" /> PLAY AGAIN
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" /> NEXT ROUND ({state.roundNumber + 1})
                  </>
                )}
              </button>
              {!isGameOver && (
                <button
                  type="button"
                  onClick={onResetMatch}
                  className="rounded-2xl border border-slate-700 bg-slate-800/80 px-5 py-3.5 text-xs font-bold text-slate-200 transition hover:bg-slate-700"
                >
                  Lobby / Rules
                </button>
              )}
            </>
          ) : (
            <div className="w-full rounded-2xl border border-slate-700/70 bg-slate-900/70 py-3 text-center text-xs font-semibold text-slate-300">
              Waiting for host to start the next round...
            </div>
          )}
          <button
            type="button"
            onClick={onLeave}
            className="rounded-2xl border border-red-500/35 bg-red-500/10 px-4 py-3.5 text-xs font-bold text-red-300 transition hover:bg-red-500/20"
          >
            Exit
          </button>
        </div>
      </div>

      {/* Compact Round History */}
      {state.history.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Match Log
          </div>
          <div className="space-y-1.5">
            {[...state.history].reverse().slice(0, 5).map((h) => (
              <div
                key={h.roundNumber}
                className="flex items-center justify-between gap-2 text-xs text-slate-300"
              >
                <span className="truncate">
                  <strong className="text-slate-100">R{h.roundNumber}:</strong> {h.headline}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    h.escaped
                      ? 'bg-pink-500/20 text-pink-300'
                      : h.correctGuess
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-red-500/20 text-red-300'
                  }`}
                >
                  {h.escaped ? 'Escaped' : h.correctGuess ? 'Caught' : 'Missed'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
