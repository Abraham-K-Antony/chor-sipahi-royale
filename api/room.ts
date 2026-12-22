declare const process: { env: Record<string, string | undefined> };

import type { InternalGameState } from '../src/game/engine.js';
import {
  accusePlayer,
  addBot,
  addChatMessage,
  addPlayer,
  applyDoctorShield,
  applyPostmanPeek,
  createInitialState,
  getNextBotAction,
  pickCard,
  projectPublicState,
  rajaCallGuesser,
  removePlayer,
  resetMatch,
  startNewRound,
  submitEscapeGuess,
  updateSettings,
} from '../src/game/engine.js';
import { generateRoomCode } from '../src/game/rules.js';
import type { RoomSettings } from '../src/game/types.js';

const ROOM_TTL_SECONDS = 6 * 60 * 60; // 6 hours

interface StoredRoom {
  state: InternalGameState;
  nextBotAt: number | null;
}

function getRedisConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ''), token };
}

async function redisCommand(
  cfg: { url: string; token: string },
  command: (string | number)[]
): Promise<unknown> {
  const res = await fetch(cfg.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  });
  if (!res.ok) {
    throw new Error(`Redis REST error: ${res.status}`);
  }
  const data = (await res.json()) as { result?: unknown; error?: string };
  if (data.error) {
    throw new Error(data.error);
  }
  return data.result;
}

function roomKey(code: string): string {
  return `cs:room:${code.toUpperCase()}`;
}

async function loadRoom(
  cfg: { url: string; token: string },
  code: string
): Promise<StoredRoom | null> {
  const raw = await redisCommand(cfg, ['GET', roomKey(code)]);
  if (typeof raw !== 'string' || !raw) return null;
  try {
    return JSON.parse(raw) as StoredRoom;
  } catch {
    return null;
  }
}

async function saveRoom(cfg: { url: string; token: string }, room: StoredRoom): Promise<void> {
  // Schedule next bot turn if one is pending
  const botAction = getNextBotAction(room.state);
  const stored: StoredRoom = {
    state: room.state,
    nextBotAt: botAction
      ? room.nextBotAt && room.nextBotAt > 0
        ? room.nextBotAt
        : Date.now() + Math.min(botAction.delayMs, 2200)
      : null,
  };
  await redisCommand(cfg, ['SET', roomKey(room.state.roomCode), JSON.stringify(stored), 'EX', ROOM_TTL_SECONDS]);
}

function advanceBotIfDue(room: StoredRoom): boolean {
  const botAction = getNextBotAction(room.state);
  if (!botAction) {
    if (room.nextBotAt !== null) {
      room.nextBotAt = null;
      return true;
    }
    return false;
  }
  if (!room.nextBotAt) {
    room.nextBotAt = Date.now() + Math.min(botAction.delayMs, 2200);
    return true;
  }
  if (Date.now() >= room.nextBotAt) {
    room.state = botAction.run(room.state);
    const nextAction = getNextBotAction(room.state);
    room.nextBotAt = nextAction ? Date.now() + Math.min(nextAction.delayMs, 1800) : null;
    return true;
  }
  return false;
}

function sendJson(res: VercelRes, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.end(JSON.stringify(body));
}

interface VercelReq {
  method?: string;
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelRes {
  statusCode: number;
  setHeader: (name: string, value: string) => void;
  end: (chunk?: string) => void;
}

function readQueryParam(req: VercelReq, key: string): string {
  const qVal = req.query?.[key];
  if (typeof qVal === 'string') return qVal;
  if (Array.isArray(qVal) && typeof qVal[0] === 'string') return qVal[0];
  if (req.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      return parsed.searchParams.get(key) || '';
    } catch {
      return '';
    }
  }
  return '';
}

function parseBody(req: VercelReq): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  return {};
}

export default async function handler(req: VercelReq, res: VercelRes) {
  const cfg = getRedisConfig();
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    const health = readQueryParam(req, 'health');
    if (health === '1') {
      return sendJson(res, 200, { ok: true, configured: Boolean(cfg) });
    }

    if (!cfg) {
      return sendJson(res, 503, {
        ok: false,
        configured: false,
        error: 'Cloud room storage is not configured.',
      });
    }

    const code = readQueryParam(req, 'code').trim().toUpperCase();
    const playerId = readQueryParam(req, 'playerId').trim();
    if (!/^[A-Z0-9]{4}$/.test(code)) {
      return sendJson(res, 400, { ok: false, error: 'Invalid room code.' });
    }

    try {
      const room = await loadRoom(cfg, code);
      if (!room) {
        return sendJson(res, 404, {
          ok: false,
          error: `Room "${code}" was not found or expired.`,
        });
      }

      if (advanceBotIfDue(room)) {
        await saveRoom(cfg, room);
      }

      return sendJson(res, 200, {
        ok: true,
        state: projectPublicState(room.state, playerId || null, true),
      });
    } catch (err) {
      return sendJson(res, 500, {
        ok: false,
        error: err instanceof Error ? err.message : 'Server error loading room.',
      });
    }
  }

  if (method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
  }

  if (!cfg) {
    return sendJson(res, 503, {
      ok: false,
      configured: false,
      error: 'Cloud room storage is not configured.',
    });
  }

  const body = parseBody(req);
  const action = String(body.action || '');
  const playerId = String(body.playerId || '').trim();

  try {
    if (action === 'CREATE') {
      const name = String(body.name || 'Player 1').trim().slice(0, 18) || 'Player 1';
      const avatarId = Number(body.avatarId || 0);
      if (!playerId) return sendJson(res, 400, { ok: false, error: 'Missing playerId.' });

      // Generate an unused 4-char code
      let code = generateRoomCode();
      for (let i = 0; i < 6; i++) {
        const exists = await loadRoom(cfg, code);
        if (!exists) break;
        code = generateRoomCode();
      }

      const initial = createInitialState({ id: playerId, name, avatarId }, 'online', code);
      const room: StoredRoom = { state: initial, nextBotAt: null };
      await saveRoom(cfg, room);

      return sendJson(res, 200, {
        ok: true,
        code: initial.roomCode,
        state: projectPublicState(room.state, playerId, true),
      });
    }

    const code = String(body.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(code)) {
      return sendJson(res, 400, { ok: false, error: 'Invalid room code.' });
    }

    const room = await loadRoom(cfg, code);
    if (!room) {
      return sendJson(res, 404, {
        ok: false,
        error: `Room "${code}" was not found or expired.`,
      });
    }

    // Advance any due bot move before processing the new action
    advanceBotIfDue(room);

    const prevPhase = room.state.phase;
    const isHostPlayer = room.state.players.some((p) => p.id === playerId && p.isHost);

    switch (action) {
      case 'JOIN': {
        const name = String(body.name || 'Guest').trim().slice(0, 18) || 'Guest';
        const avatarId = Number(body.avatarId || 0);
        const alreadyIn = room.state.players.some((p) => p.id === playerId);
        if (!alreadyIn && room.state.phase !== 'lobby') {
          return sendJson(res, 409, {
            ok: false,
            error: 'Round already started! Wait for the next match.',
          });
        }
        if (!alreadyIn && room.state.players.length >= 10) {
          return sendJson(res, 409, {
            ok: false,
            error: 'This room is full (max 10 players).',
          });
        }
        room.state = addPlayer(room.state, { id: playerId, name, avatarId });
        break;
      }
      case 'UPDATE_SETTINGS': {
        if (!isHostPlayer) return sendJson(res, 403, { ok: false, error: 'Host only.' });
        if (body.settings && typeof body.settings === 'object') {
          room.state = updateSettings(room.state, body.settings as Partial<RoomSettings>);
        }
        break;
      }
      case 'ADD_BOT': {
        if (!isHostPlayer) return sendJson(res, 403, { ok: false, error: 'Host only.' });
        room.state = addBot(room.state);
        break;
      }
      case 'REMOVE_PLAYER': {
        if (!isHostPlayer) return sendJson(res, 403, { ok: false, error: 'Host only.' });
        const targetId = String(body.targetId || '');
        if (targetId) room.state = removePlayer(room.state, targetId);
        break;
      }
      case 'START_GAME': {
        if (!isHostPlayer) return sendJson(res, 403, { ok: false, error: 'Host only.' });
        room.state = startNewRound(room.state);
        break;
      }
      case 'RESET_MATCH': {
        if (!isHostPlayer) return sendJson(res, 403, { ok: false, error: 'Host only.' });
        room.state = resetMatch(room.state);
        break;
      }
      case 'PICK_CARD': {
        const cardIndex = Number(body.cardIndex);
        if (!Number.isInteger(cardIndex)) {
          return sendJson(res, 400, { ok: false, error: 'Invalid card index.' });
        }
        room.state = pickCard(room.state, playerId, cardIndex);
        break;
      }
      case 'RAJA_CALL': {
        room.state = rajaCallGuesser(room.state, playerId);
        break;
      }
      case 'POWER_DOCTOR_SHIELD': {
        const targetId = body.targetId ? String(body.targetId) : null;
        room.state = applyDoctorShield(room.state, playerId, targetId);
        break;
      }
      case 'POWER_POSTMAN_PEEK': {
        const targetId = body.targetId ? String(body.targetId) : null;
        room.state = applyPostmanPeek(room.state, playerId, targetId);
        break;
      }
      case 'ACCUSE_PLAYER': {
        const targetId = String(body.targetId || '');
        room.state = accusePlayer(room.state, playerId, targetId);
        break;
      }
      case 'ESCAPE_GUESS': {
        const targetId = String(body.targetId || '');
        room.state = submitEscapeGuess(room.state, playerId, targetId);
        break;
      }
      case 'CHAT': {
        const text = String(body.text || '');
        const isEmoji = Boolean(body.isEmoji);
        room.state = addChatMessage(room.state, playerId, text, isEmoji);
        break;
      }
      case 'LEAVE': {
        room.state = removePlayer(room.state, playerId);
        break;
      }
      default:
        return sendJson(res, 400, { ok: false, error: `Unknown action: ${action}` });
    }

    if (room.state.phase !== prevPhase) {
      room.nextBotAt = null;
    }

    await saveRoom(cfg, room);

    return sendJson(res, 200, {
      ok: true,
      state: projectPublicState(room.state, playerId, true),
    });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err instanceof Error ? err.message : 'Server error processing action.',
    });
  }
}
