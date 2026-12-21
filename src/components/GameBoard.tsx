import React, { useEffect, useState } from 'react';
import {
  Crown,
  Eye,
  EyeOff,
  Mail,
  Search,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ROLES, RoleId } from '../game/roles';
import { sound } from '../game/sound';
import { PublicGameState } from '../game/types';
import { AvatarBubble } from './AvatarBubble';
import { RoleCard } from './RoleCard';

interface GameBoardProps {
  state: PublicGameState;
  myPlayerId: string;
  isHost: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onPickCard: (cardIndex: number, actorPlayerId?: string) => void;
  onRajaCall: (actorPlayerId?: string) => void;
  onDoctorShield: (targetId: string | null, actorPlayerId?: string) => void;
  onPostmanPeek: (targetId: string | null, actorPlayerId?: string) => void;
  onAccuse: (targetId: string, actorPlayerId?: string) => void;
  onEscapeGuess: (targetId: string, actorPlayerId?: string) => void;
  /** Used ONLY in Pass & Play mode to look up the active human's secret role for their private peek */
  getLocalPlayerRole?: (playerId: string) => RoleId | null;
  getLocalCardRole?: (cardIndex: number) => RoleId | null;
  getLocalPostmanPeek?: () => { targetId: string; targetName: string; isThief: boolean } | null;
  onLeave: () => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  state,
  myPlayerId,
  isHost,
  muted,
  onToggleMute,
  onOpenRules,
  onPickCard,
  onRajaCall,
  onDoctorShield,
  onPostmanPeek,
  onAccuse,
  onEscapeGuess,
  getLocalPlayerRole,
  getLocalCardRole,
  getLocalPostmanPeek,
  onLeave,
}) => {
  const [selectedCardIdx, setSelectedCardIdx] = useState<number | null>(null);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [curtainOpen, setCurtainOpen] = useState(false);
  const [peekedPlayerId, setPeekedPlayerId] = useState<string | null>(null);

  const isPassPlay = state.mode === 'passplay';

  // Determine whose turn it is in Pass & Play during picking phase
  const nextUnpickedHuman = isPassPlay
    ? state.players.find((p) => !p.isBot && !p.hasPicked) ?? null
    : null;

  const activePickerId = isPassPlay ? nextUnpickedHuman?.id ?? null : myPlayerId;
  const activePicker = state.players.find((p) => p.id === activePickerId) ?? null;

  // Reset local card selection when round changes or active picker changes
  useEffect(() => {
    setSelectedCardIdx(null);
    setCardFlipped(false);
    setCurtainOpen(false);
    setPeekedPlayerId(null);
  }, [state.roundNumber, activePickerId]);

  // Reset pass-play curtain when phase changes
  useEffect(() => {
    setCurtainOpen(false);
    if (state.phase !== 'picking' && !isPassPlay && state.privateRole) {
      const t = window.setTimeout(() => setCardFlipped(true), 220);
      return () => window.clearTimeout(t);
    }
  }, [state.phase, isPassPlay, state.privateRole]);

  const myPlayer = state.players.find((p) => p.id === myPlayerId);
  const myScore = myPlayer?.totalScore ?? 0;
  const topScore = Math.max(0, ...state.players.map((p) => p.totalScore));
  const guesserRoleDef = ROLES[state.settings.guesserRole];
  const rajaPlayer = state.players.find((p) => p.id === state.rajaPlayerId);
  const guesserPlayer = state.players.find((p) => p.id === state.guesserPlayerId);
  const caughtChorPlayer = state.players.find((p) => p.id === state.thiefCaughtPlayerId);

  // In Pass & Play, find the human player for powers/escape/guessing
  const passPlayPowerRole: 'doctor' | 'postman' | null =
    state.phase === 'powers'
      ? !state.powerProgress.doctorDone
        ? 'doctor'
        : !state.powerProgress.postmanDone
          ? 'postman'
          : null
      : null;

  const powerActor = isPassPlay && passPlayPowerRole
    ? state.players.find((p) => !p.isBot && getLocalPlayerRole?.(p.id) === passPlayPowerRole) ?? null
    : null;

  const myRole: RoleId | null = isPassPlay
    ? activePickerId
      ? getLocalPlayerRole?.(activePickerId) ?? null
      : null
    : state.privateRole ?? null;

  // Can this device click "Call Guesser"?
  const canCallGuesser =
    state.phase === 'raja_call' &&
    (isPassPlay ? !rajaPlayer?.isBot || isHost : myPlayerId === state.rajaPlayerId || isHost);

  // Can this device click to accuse?
  const canAccuse =
    state.phase === 'guessing' &&
    (isPassPlay ? !guesserPlayer?.isBot : myPlayerId === state.guesserPlayerId);

  // Can this device click in Chor Escape?
  const canEscape =
    state.phase === 'chor_escape' &&
    (isPassPlay
      ? !caughtChorPlayer?.isBot
      : myPlayerId === state.escapeAttempt?.chorPlayerId);

  // Is this device the active Doctor or Postman during powers phase?
  const isMyDoctorTurn =
    state.phase === 'powers' &&
    !state.powerProgress.doctorDone &&
    (isPassPlay ? Boolean(powerActor && passPlayPowerRole === 'doctor') : myRole === 'doctor');

  const isMyPostmanTurn =
    state.phase === 'powers' &&
    state.powerProgress.doctorDone &&
    !state.powerProgress.postmanDone &&
    (isPassPlay ? Boolean(powerActor && passPlayPowerRole === 'postman') : myRole === 'postman');

  const postmanHint = isPassPlay ? getLocalPostmanPeek?.() : state.privatePostmanPeek;

  const handleConfirmCard = () => {
    if (selectedCardIdx === null || !activePickerId) return;
    sound.playCardFlip();
    setCardFlipped(true);
    if (isPassPlay) {
      setPeekedPlayerId(activePickerId);
      // Wait briefly so player can see their card before passing phone
    } else {
      onPickCard(selectedCardIdx, activePickerId);
    }
  };

  const handlePassPlayHideAndNext = () => {
    if (selectedCardIdx === null || !peekedPlayerId) return;
    sound.playClick();
    onPickCard(selectedCardIdx, peekedPlayerId);
  };

  // Hidden selectable players (excludes Raja, Guesser, and Doctor-shield-revealed safe player)
  const hiddenTargets = state.players.filter(
    (p) =>
      p.id !== state.rajaPlayerId &&
      p.id !== state.guesserPlayerId &&
      p.id !== state.wrongShieldedPlayerId
  );

  // Escape candidates exclude Raja, Guesser, and the caught Chor
  const escapeTargets = state.players.filter(
    (p) =>
      p.id !== state.rajaPlayerId &&
      p.id !== state.guesserPlayerId &&
      p.id !== state.escapeAttempt?.chorPlayerId
  );

  // Deck strip summary for quick memory during guessing!
  const deckCounts = state.activeDeck.map((rid) => ROLES[rid]);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 pb-24">
      {/* Top HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-[#0d1024]/85 px-3.5 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onLeave}
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white"
          >
            Exit
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg leading-none text-amber-300">
                ROUND {state.roundNumber}
              </span>
              {!isPassPlay && (
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                  {state.roomCode}
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-400">
              {isPassPlay
                ? `Pass & Play · ${state.players.length} Players`
                : `Your Score: ${myScore.toLocaleString()} · Top: ${topScore.toLocaleString()}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenRules}
            className="rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
          >
            Roles
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700"
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
          >
            {muted ? <VolumeX className="h-4 w-4 text-red-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
          </button>
        </div>
      </div>

      {/* Players row (shows public reveals — ONLY leaders during round!) */}
      <div className="flex flex-wrap items-start justify-center gap-3 sm:gap-5 rounded-2xl border border-slate-800/80 bg-[#0d1024]/60 px-3 py-3">
        {state.players.map((p) => {
          const publicRole = state.revealedRoles[p.id] ?? null;
          const isShieldedSafe = state.wrongShieldedPlayerId === p.id;
          const badge =
            state.phase === 'picking'
              ? p.hasPicked
                ? '✓ Picked'
                : 'Picking...'
              : publicRole
                ? undefined
                : 'Hidden';

          return (
            <AvatarBubble
              key={p.id}
              player={p}
              revealedRole={publicRole}
              isMe={!isPassPlay && p.id === myPlayerId}
              isShieldRevealed={isShieldedSafe}
              isAccused={state.thiefCaughtPlayerId === p.id}
              badgeText={badge}
              size="sm"
            />
          );
        })}
      </div>

      {/* Phase 1: PICKING CHITS */}
      {state.phase === 'picking' && (
        <div className="rounded-3xl border border-slate-700/70 bg-[#10132a]/90 p-5 sm:p-6 text-center shadow-2xl">
          {/* Pass & Play privacy handoff curtain */}
          {isPassPlay && activePicker && !curtainOpen && !peekedPlayerId ? (
            <div className="py-8 space-y-4">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/20 text-amber-300 ring-2 ring-amber-400/40">
                <EyeOff className="h-8 w-8" />
              </div>
              <div className="text-xs font-bold uppercase tracking-widest text-amber-300">
                Pass The Phone
              </div>
              <h2 className="font-display text-3xl text-white">
                {activePicker.name.toUpperCase()}’S TURN
              </h2>
              <p className="mx-auto max-w-sm text-xs text-slate-300">
                Make sure nobody else is peeking! Tap below when{' '}
                <strong>{activePicker.name}</strong> is ready to pick a folded chit.
              </p>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setCurtainOpen(true);
                }}
                className="mx-auto inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-7 py-3.5 text-sm font-bold text-[#070815] shadow-lg transition hover:brightness-110 active:scale-95"
              >
                <Eye className="h-4 w-4" /> I am {activePicker.name} — Show Chits
              </button>
            </div>
          ) : isPassPlay && peekedPlayerId && selectedCardIdx !== null ? (
            /* Pass & Play: Player just flipped and is secretly memorizing their chit */
            <div className="py-4 space-y-4 flex flex-col items-center">
              <div className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                Keep This Secret!
              </div>
              <h2 className="font-display text-2xl text-white">
                {activePicker?.name}, YOU ARE:
              </h2>
              <RoleCard
                roleId={getLocalCardRole ? getLocalCardRole(selectedCardIdx) : null}
                flipped={true}
                size="lg"
              />
              <button
                type="button"
                onClick={handlePassPlayHideAndNext}
                className="mt-2 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 px-7 py-3.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110 active:scale-95"
              >
                <EyeOff className="h-4 w-4" /> Hide Chit &amp; Next Player
              </button>
            </div>
          ) : !isPassPlay && myPlayer?.hasPicked && myRole ? (
            /* Online: I already picked — show my gorgeous flipped secret chit! */
            <div className="py-4 space-y-4 flex flex-col items-center">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                Your Secret Chit
              </div>
              <RoleCard roleId={myRole} flipped={cardFlipped || true} size="lg" />
              <div className="text-sm font-semibold text-slate-200">
                {ROLES[myRole].shortDesc}
              </div>
              <p className="text-xs text-slate-400">
                Waiting for remaining players to pick ({state.takenCardIndices.length}/
                {state.players.length})...
              </p>
            </div>
          ) : (
            /* Face-down card grid to choose from! */
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-3xl tracking-wide text-sky-300">
                  PICK YOUR CHIT
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-300">
                  {isPassPlay && activePicker
                    ? `${activePicker.name}, choose any face-down chit below.`
                    : `Select one folded chit from the ${state.activeDeck.length} cards in play.`}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                {Array.from({ length: state.players.length }).map((_, idx) => {
                  const taken = state.takenCardIndices.includes(idx);
                  const selected = selectedCardIdx === idx;
                  return (
                    <RoleCard
                      key={idx}
                      flipped={false}
                      size={state.players.length >= 8 ? 'sm' : 'md'}
                      taken={taken}
                      selected={selected}
                      onClick={() => {
                        sound.playClick();
                        setSelectedCardIdx(idx);
                      }}
                      label={taken ? 'Taken' : `Chit #${idx + 1}`}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                disabled={selectedCardIdx === null}
                onClick={handleConfirmCard}
                className={`mx-auto w-full max-w-sm rounded-2xl py-3.5 text-sm font-bold tracking-wide transition ${
                  selectedCardIdx !== null
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_8px_24px_rgba(168,85,247,0.45)] hover:brightness-110 active:scale-[0.99]'
                    : 'cursor-not-allowed bg-slate-800 text-slate-500'
                }`}
              >
                {selectedCardIdx !== null ? 'CONFIRM CHIT' : 'Select a chit above'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Phase 2: RAJA CALLS GUESSER */}
      {state.phase === 'raja_call' && (
        <div className="rounded-3xl border border-amber-400/40 bg-gradient-to-br from-[#1d1709] via-[#10132a] to-[#1a1333] p-6 text-center shadow-2xl space-y-5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/20 px-3.5 py-1 text-xs font-bold text-amber-300">
            <Crown className="h-4 w-4" /> Raja Reveals!
          </div>
          <h2 className="font-display text-3xl sm:text-4xl text-amber-300 tracking-wide">
            {rajaPlayer?.name.toUpperCase()} IS THE RAJA!
          </h2>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
            <RoleCard roleId="raja" flipped={true} size="md" label={rajaPlayer?.name} sublabel="1,000 pts" />
            {!isPassPlay && myRole && myRole !== 'raja' && (
              <div className="rounded-2xl border border-slate-700/80 bg-slate-900/70 p-4 text-center">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Your Hidden Chit
                </div>
                <RoleCard roleId={myRole} flipped={true} size="sm" />
              </div>
            )}
          </div>

          {canCallGuesser ? (
            <button
              type="button"
              onClick={() => {
                sound.playRajaFanfare();
                onRajaCall(rajaPlayer?.id);
              }}
              className="mx-auto inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-8 py-4 text-base font-bold text-[#070815] shadow-[0_0_28px_rgba(250,204,21,0.45)] transition hover:brightness-110 active:scale-95 animate-pulseGlow"
            >
              🎺 CALL THE {guesserRoleDef.name.toUpperCase()}!
            </button>
          ) : (
            <p className="text-sm text-amber-200/85">
              Waiting for {rajaPlayer?.name} to summon the {guesserRoleDef.name}...
            </p>
          )}
        </div>
      )}

      {/* Phase 3: SPECIAL POWERS (only when specialPowersEnabled is ON) */}
      {state.phase === 'powers' && (
        <div className="rounded-3xl border border-cyan-400/40 bg-[#0d162c]/92 p-6 text-center shadow-2xl space-y-5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-500/15 px-3 py-1 text-xs font-bold text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" /> Secret Village Powers
          </div>

          {isMyDoctorTurn ? (
            <>
              <h2 className="font-display text-3xl text-emerald-300">
                🩺 DOCTOR’S SHIELD
              </h2>
              <p className="mx-auto max-w-md text-xs sm:text-sm text-slate-300">
                {isPassPlay && powerActor ? <strong>{powerActor.name}, </strong> : null}
                pick 1 hidden player to shield. If the guesser wrongly accuses them, they bounce
                back safe and the guesser gets a 2nd chance!
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                {hiddenTargets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      sound.playShield();
                      onDoctorShield(p.id, powerActor?.id);
                    }}
                    className="flex flex-col items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-3 transition hover:scale-105 hover:bg-emerald-500/20"
                  >
                    <AvatarBubble player={p} size="md" badgeText="Shield?" />
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300">
                      <Shield className="h-3.5 w-3.5" /> Protect
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onDoctorShield(null, powerActor?.id)}
                className="text-xs text-slate-400 underline hover:text-white"
              >
                Skip Shield
              </button>
            </>
          ) : isMyPostmanTurn ? (
            <>
              <h2 className="font-display text-3xl text-orange-300">
                ✉️ POSTMAN’S SECRET PEEK
              </h2>
              <p className="mx-auto max-w-md text-xs sm:text-sm text-slate-300">
                {isPassPlay && powerActor ? <strong>{powerActor.name}, </strong> : null}
                peek at 1 hidden player’s letter to learn if they are Innocent or Thief!
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                {hiddenTargets
                  .filter((p) => !isPassPlay ? p.id !== myPlayerId : p.id !== powerActor?.id)
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        sound.playCardFlip();
                        onPostmanPeek(p.id, powerActor?.id);
                      }}
                      className="flex flex-col items-center gap-2 rounded-2xl border border-orange-400/40 bg-orange-500/10 p-3 transition hover:scale-105 hover:bg-orange-500/20"
                    >
                      <AvatarBubble player={p} size="md" badgeText="Peek?" />
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-300">
                        <Mail className="h-3.5 w-3.5" /> Peek
                      </span>
                    </button>
                  ))}
              </div>
              <button
                type="button"
                onClick={() => onPostmanPeek(null, powerActor?.id)}
                className="text-xs text-slate-400 underline hover:text-white"
              >
                Skip Peek
              </button>
            </>
          ) : (
            <div className="py-6 space-y-2">
              <h2 className="font-display text-2xl text-cyan-200">
                {!state.powerProgress.doctorDone
                  ? 'Doctor is quietly shielding a villager...'
                  : 'Postman is peeking a secret letter...'}
              </h2>
              <p className="text-xs text-slate-400">
                Keep your poker face ready — guessing starts right after!
              </p>
            </div>
          )}
        </div>
      )}

      {/* Phase 4: GUESSING (Find the Chor!) */}
      {state.phase === 'guessing' && (
        <div className="rounded-3xl border border-sky-400/40 bg-[#10132a]/92 p-5 sm:p-6 shadow-2xl space-y-5">
          <div className="text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-xs font-bold text-sky-300">
              <Search className="h-3.5 w-3.5" /> Only Leaders Revealed
            </div>
            <h2 className="mt-2 font-display text-3xl tracking-wide text-white">
              {canAccuse
                ? `${guesserPlayer?.name.toUpperCase()}, CATCH THE CHOR!`
                : `${guesserPlayer?.name} (${guesserRoleDef.name}) IS DECIDING...`}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-300">
              {state.powerProgress.shieldTriggered
                ? 'Doctor’s Shield saved an innocent! Pick carefully from the remaining hidden players.'
                : `Wrong guess = ${guesserRoleDef.name} gets 0 and the Chor steals ${guesserRoleDef.points} pts! Innocent townsfolk keep their own points.`}
            </p>
          </div>

          {/* Postman private hint if any */}
          {postmanHint && (
            <div className="mx-auto max-w-md rounded-2xl border border-orange-400/40 bg-orange-500/15 px-4 py-2 text-center text-xs font-semibold text-orange-200">
              ✉️ Private Postman Note: <strong>{postmanHint.targetName}</strong> is{' '}
              <span className={postmanHint.isThief ? 'text-red-300 font-bold' : 'text-emerald-300 font-bold'}>
                {postmanHint.isThief ? 'A THIEF!' : 'INNOCENT'}
              </span>
            </div>
          )}

          {/* Hidden Suspects Grid (all face-down vertical chits!) */}
          <div className="flex flex-wrap items-start justify-center gap-4 pt-2">
            {hiddenTargets.map((p) => (
              <div key={p.id} className="flex flex-col items-center gap-2">
                <RoleCard
                  flipped={false}
                  size={hiddenTargets.length >= 6 ? 'sm' : 'md'}
                  disabled={!canAccuse}
                  label={p.name}
                  sublabel={canAccuse ? 'Tap to accuse' : 'Hidden chit'}
                  onClick={
                    canAccuse
                      ? () => {
                          sound.playClick();
                          onAccuse(p.id, guesserPlayer?.id);
                        }
                      : undefined
                  }
                />
              </div>
            ))}
          </div>

          {/* Reminder of remaining hidden roles in the deck */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3 text-center">
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              All Roles In This Round
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {deckCounts.map((r) => (
                <span
                  key={r.id}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${r.pillClass} ${
                    r.category === 'leader' && (r.id === 'raja' || r.id === state.settings.guesserRole)
                      ? 'opacity-50 line-through'
                      : ''
                  }`}
                >
                  {r.emoji} {r.name} ({r.points})
                </span>
              ))}
            </div>
          </div>

          {/* Online viewer's own secret role reminder */}
          {!isPassPlay && myRole && myRole !== 'raja' && myRole !== state.settings.guesserRole && (
            <div className="mx-auto flex max-w-sm items-center justify-center gap-3 rounded-2xl border border-slate-700/80 bg-slate-900/75 px-4 py-2.5 text-xs">
              <span className="text-2xl">{ROLES[myRole].emoji}</span>
              <div className="text-left">
                <div className="font-bold text-white">
                  Your Chit: {ROLES[myRole].name} ({ROLES[myRole].points} pts)
                </div>
                <div className="text-[11px] text-slate-400">{ROLES[myRole].shortDesc}</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Phase 5: CHOR ESCAPE (Fun House Rule!) */}
      {state.phase === 'chor_escape' && state.escapeAttempt && (
        <div className="rounded-3xl border border-pink-400/50 bg-gradient-to-br from-[#3b0a22] via-[#121029] to-[#2e0b16] p-6 text-center shadow-[0_0_40px_rgba(236,72,153,0.28)] space-y-5 animate-popIn">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-pink-400/60 bg-pink-500/20 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-pink-200">
            🚨 Last Chance Escape!
          </div>
          <h2 className="font-display text-3xl sm:text-4xl text-white">
            {caughtChorPlayer?.name.toUpperCase()} GOT CAUGHT!
          </h2>
          <p className="mx-auto max-w-lg text-xs sm:text-sm text-pink-100/90">
            {canEscape ? (
              <>
                Spot the <strong>{state.escapeAttempt.targetRoleName}</strong> to ESCAPE and steal{' '}
                <strong>
                  {state.settings.escapeStealMode === 'full' ? '100%' : '50%'}
                </strong>{' '}
                of the {guesserRoleDef.name}’s points!
              </>
            ) : (
              <>
                Waiting for <strong>{caughtChorPlayer?.name}</strong> to guess who the{' '}
                <strong>{state.escapeAttempt.targetRoleName}</strong> is...
              </>
            )}
          </p>

          <div className="flex flex-wrap items-start justify-center gap-4">
            {escapeTargets.map((p) => (
              <RoleCard
                key={p.id}
                flipped={false}
                size={escapeTargets.length >= 5 ? 'sm' : 'md'}
                disabled={!canEscape}
                label={p.name}
                sublabel={canEscape ? `Is this ${state.escapeAttempt?.targetRoleName}?` : 'Hidden'}
                onClick={
                  canEscape
                    ? () => {
                        sound.playClick();
                        onEscapeGuess(p.id, caughtChorPlayer?.id);
                      }
                    : undefined
                }
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
