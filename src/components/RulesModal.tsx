import React from 'react';
import { X, Crown, Shield, Users, Sparkles, Flame, HelpCircle } from 'lucide-react';
import { ALL_ROLE_LIST } from '../game/roles';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-700/80 bg-[#0f1226] p-5 sm:p-7 text-slate-100 shadow-2xl animate-popIn"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-slate-800 text-slate-300 transition hover:bg-slate-700 hover:text-white"
          aria-label="Close guide"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="mb-5 pr-10">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Crown className="h-3.5 w-3.5" /> House Rules Guide
          </div>
          <h2 className="mt-2 font-display text-3xl tracking-wide text-amber-300">
            ROLES &amp; SCORING (5–10 PLAYERS)
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            With 5 or more players, extra townspeople chits join the deck so the guesser has more
            faces to read — no more easy 50/50 guesses!
          </p>
        </div>

        {/* 1. Roles & Point Scale Table */}
        <section className="mb-6">
          <h3 className="mb-2.5 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-sky-300">
            <Users className="h-4 w-4" /> 1. Roles &amp; Point Scale
          </h3>
          <div className="overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-900/60">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-700/70 bg-slate-800/80 text-[11px] uppercase tracking-wider text-slate-300">
                <tr>
                  <th className="px-3 py-2.5">Role</th>
                  <th className="px-3 py-2.5 text-right">Points</th>
                  <th className="px-3 py-2.5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {ALL_ROLE_LIST.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.03]">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2 font-semibold text-white">
                        <span className="text-lg">{r.emoji}</span>
                        <div>
                          <div>
                            {r.name}
                            {r.altName ? (
                              <span className="ml-1 text-xs font-normal text-slate-400">
                                ({r.altName})
                              </span>
                            ) : null}
                          </div>
                          <div className="font-devanagari text-[10px] font-semibold text-slate-400">
                            {r.hindi} · {r.addedAt}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-amber-300">
                      {r.points.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-300">{r.detailDesc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. Gameplay with Extra Roles */}
        <section className="mb-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-violet-500/30 bg-violet-500/10 p-3.5">
            <div className="text-xs font-bold uppercase tracking-wider text-violet-300">
              Step 1 · Leaders Reveal
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">
              Only the <strong>Raja</strong> reveals first and calls for the{' '}
              <strong>Sipahi</strong> (or <strong>Mantri</strong>, per your room setting).
            </p>
          </div>
          <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-3.5">
            <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
              Step 2 · Civilians Hide
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">
              Rani, Doctor, Master, Postman, Milkman, and Chor (plus Daku!) keep their chits hidden
              and try to act innocent.
            </p>
          </div>
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Step 3 · Spot the Chor
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">
              The guesser studies every hidden player — separating honest townsfolk from the thief —
              and makes the accusation!
            </p>
          </div>
        </section>

        {/* 3. Scoring */}
        <section className="mb-5 space-y-2.5">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-emerald-300">
            <Shield className="h-4 w-4" /> 3. Scoring
          </h3>
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs sm:text-sm text-slate-100">
            <strong className="text-emerald-300">✅ Correct Guess:</strong> The guesser catches the
            Chor. Everyone writes down the points printed on their own chit (Chor gets{' '}
            <strong className="font-mono">0</strong>).
          </div>
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs sm:text-sm text-slate-100">
            <strong className="text-red-300">❌ Wrong Guess:</strong> If the guesser accuses an
            innocent townsperson (Rani, Doctor, Postman, Milkman…), the guesser gets{' '}
            <strong className="font-mono">0</strong> points and the Chor steals the guesser’s
            points! <strong>All innocent townspeople keep their own points.</strong>
          </div>
        </section>

        {/* Optional Fun House Rules */}
        <section className="space-y-2.5">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-pink-300">
            <Flame className="h-4 w-4" /> Optional House Rules (Toggle in Lobby)
          </h3>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-2xl border border-pink-500/25 bg-pink-500/10 p-3 text-xs text-slate-200">
              <div className="mb-1 flex items-center gap-1.5 font-bold text-pink-300">
                <HelpCircle className="h-3.5 w-3.5" /> Chor Escape Chance
              </div>
              When caught, the Chor gets <strong>1 dramatic guess</strong> to spot the Milkman (or
              Rani). Nail it to escape and steal half (or all!) of the guesser’s points.
            </div>
            <div className="rounded-2xl border border-cyan-500/25 bg-cyan-500/10 p-3 text-xs text-slate-200">
              <div className="mb-1 flex items-center gap-1.5 font-bold text-cyan-300">
                <Sparkles className="h-3.5 w-3.5" /> Special Powers Mode
              </div>
              Optional toggle: <strong>Doctor</strong> shields 1 hidden player from a wrong
              accusation, <strong>Postman</strong> peeks Safe/Thief, and <strong>Daku</strong> gets
              +200 bandit loot if missed!
            </div>
          </div>
        </section>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 py-3 text-sm font-bold text-[#070815] shadow-lg transition hover:brightness-110 active:scale-[0.99]"
        >
          Got It — Let’s Play!
        </button>
      </div>
    </div>
  );
};
