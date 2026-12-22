import Peer, { DataConnection } from 'peerjs';
import { ClientToHostMessage, HostToClientMessage, PublicGameState } from './types';

const PEER_PREFIX = 'chorsipahi-royale-room-';

export type HostConnectionStatus = 'connecting' | 'online' | 'reconnecting' | 'error';

export function getPeerIdForRoom(roomCode: string): string {
  return `${PEER_PREFIX}${roomCode.toUpperCase()}`;
}

function getChannelName(roomCode: string): string {
  return `chorsipahi-royale-bc-${roomCode.toUpperCase()}`;
}

/**
 * Robust ICE configuration with multiple STUN servers + free Metered Open Relay TURN
 * so connections succeed across Indian mobile carriers (4G/5G symmetric NAT),
 * home Wi-Fi routers, and strict office/college firewalls.
 */
const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    {
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turns:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
  iceCandidatePoolSize: 2,
};

/** Detect whether the Vercel HTTPS room backend (/api/room + Upstash Redis) is enabled */
export async function checkServerRoomBackend(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    const res = await fetch('/api/room?health=1', {
      cache: 'no-store',
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) return false;
    const data = (await res.json()) as { configured?: boolean };
    return Boolean(data.configured);
  } catch {
    return false;
  }
}

export async function apiCreateRoom(player: {
  playerId: string;
  name: string;
  avatarId: number;
}): Promise<{ code: string; state: PublicGameState }> {
  const res = await fetch('/api/room', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'CREATE', ...player }),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    code?: string;
    state?: PublicGameState;
    error?: string;
  };
  if (!res.ok || !data.ok || !data.code || !data.state) {
    throw new Error(data.error || 'Could not create online room.');
  }
  return { code: data.code, state: data.state };
}

export async function apiRoomAction(
  payload: Record<string, unknown>
): Promise<PublicGameState> {
  const res = await fetch('/api/room', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    state?: PublicGameState;
    error?: string;
  };
  if (!res.ok || !data.ok || !data.state) {
    throw new Error(data.error || 'Action failed.');
  }
  return data.state;
}

export async function apiFetchRoom(
  code: string,
  playerId: string
): Promise<PublicGameState> {
  const res = await fetch(
    `/api/room?code=${encodeURIComponent(code.toUpperCase())}&playerId=${encodeURIComponent(playerId)}`,
    { cache: 'no-store' }
  );
  const data = (await res.json()) as {
    ok?: boolean;
    state?: PublicGameState;
    error?: string;
  };
  if (!res.ok || !data.ok || !data.state) {
    throw new Error(data.error || `Room "${code}" not found.`);
  }
  return data.state;
}

type BroadcastEnvelope =
  | { dir: 'c2h'; fromPlayerId: string; payload: ClientToHostMessage }
  | { dir: 'h2c'; toPlayerId: string; payload: HostToClientMessage }
  | { dir: 'ping'; fromPlayerId: string }
  | { dir: 'pong'; toPlayerId: string };

export class HostNetwork {
  private peer: Peer | null = null;
  private bc: BroadcastChannel | null = null;
  private connections = new Map<string, DataConnection>(); // WebRTC playerId -> conn
  private localClients = new Set<string>(); // Same-browser BroadcastChannel playerIds
  private pendingConns = new Set<DataConnection>();
  private destroyed = false;
  private reconnectTimer: number | null = null;

  public onReady?: (roomCode: string) => void;
  public onStatusChange?: (status: HostConnectionStatus, detail?: string) => void;
  public onClientMessage?: (
    msg: ClientToHostMessage,
    reply: (payload: HostToClientMessage) => void
  ) => void;
  public onClientDisconnect?: (playerId: string) => void;
  public onError?: (errMessage: string) => void;

  constructor(private roomCode: string) {}

  start() {
    this.destroyed = false;
    this.onStatusChange?.('connecting', 'Registering room code...');

    // 1. Same-browser multi-tab fast path (instant, 0ms latency!)
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.bc = new BroadcastChannel(getChannelName(this.roomCode));
        this.bc.onmessage = (ev) => {
          const env = ev.data as BroadcastEnvelope;
          if (!env || typeof env !== 'object') return;
          if (env.dir === 'ping') {
            this.bc?.postMessage({ dir: 'pong', toPlayerId: env.fromPlayerId } satisfies BroadcastEnvelope);
            return;
          }
          if (env.dir === 'c2h') {
            const msg = env.payload;
            if (msg.type === 'JOIN') {
              this.localClients.add(msg.playerId);
            }
            this.onClientMessage?.(msg, (replyPayload) => {
              this.bc?.postMessage({
                dir: 'h2c',
                toPlayerId: env.fromPlayerId,
                payload: replyPayload,
              } satisfies BroadcastEnvelope);
            });
          }
        };
      } catch {
        this.bc = null;
      }
    }

    // 2. PeerJS WebRTC signaling for cross-device / online multiplayer
    const peerId = getPeerIdForRoom(this.roomCode);
    this.peer = new Peer(peerId, {
      debug: 0,
      secure: true,
      config: RTC_CONFIG,
    });

    this.peer.on('open', () => {
      if (this.destroyed) return;
      this.onStatusChange?.('online', 'Online & ready for friends');
      this.onReady?.(this.roomCode);
    });

    this.peer.on('disconnected', () => {
      if (this.destroyed) return;
      this.onStatusChange?.('reconnecting', 'Reconnecting signaling...');
      this.scheduleReconnect();
    });

    this.peer.on('connection', (conn) => {
      this.pendingConns.add(conn);

      conn.on('data', (raw) => {
        const msg = raw as ClientToHostMessage;
        if (!msg || typeof msg !== 'object' || !('type' in msg)) return;
        if (msg.type === 'JOIN') {
          // Close any stale connection for the same playerId
          const prev = this.connections.get(msg.playerId);
          if (prev && prev !== conn) {
            try {
              prev.close();
            } catch {
              // ignore
            }
          }
          this.connections.set(msg.playerId, conn);
          this.pendingConns.delete(conn);
        }
        this.onClientMessage?.(msg, (replyPayload) => {
          if (conn.open) {
            conn.send(replyPayload);
          }
        });
      });

      conn.on('close', () => {
        this.pendingConns.delete(conn);
        for (const [pid, c] of this.connections.entries()) {
          if (c === conn) {
            this.connections.delete(pid);
            this.onClientDisconnect?.(pid);
            break;
          }
        }
      });

      conn.on('error', () => {
        this.pendingConns.delete(conn);
      });
    });

    this.peer.on('error', (err) => {
      if (this.destroyed) return;
      if (err.type === 'unavailable-id') {
        this.onStatusChange?.('error', 'Room code already in use');
        this.onError?.('That room code is already active. Please try creating a new room.');
      } else if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error') {
        this.onStatusChange?.('reconnecting', 'Signaling busy — retrying...');
        this.scheduleReconnect();
      } else {
        this.onStatusChange?.('error', 'Online signaling issue');
        this.onError?.(err.message || 'Online connection issue (Pass & Play and Bots still work!).');
      }
    });
  }

  private scheduleReconnect() {
    if (this.destroyed || this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.destroyed || !this.peer || this.peer.destroyed) return;
      try {
        if (this.peer.disconnected) {
          this.peer.reconnect();
        }
      } catch {
        // ignore
      }
    }, 2000);
  }

  sendToPlayer(playerId: string, payload: HostToClientMessage) {
    if (this.localClients.has(playerId) && this.bc) {
      this.bc.postMessage({ dir: 'h2c', toPlayerId: playerId, payload } satisfies BroadcastEnvelope);
    }
    const conn = this.connections.get(playerId);
    if (conn && conn.open) {
      conn.send(payload);
    }
  }

  broadcastPersonalized(makeState: (playerId: string) => PublicGameState) {
    for (const playerId of this.localClients) {
      this.bc?.postMessage({
        dir: 'h2c',
        toPlayerId: playerId,
        payload: {
          type: 'STATE',
          state: makeState(playerId),
        },
      } satisfies BroadcastEnvelope);
    }
    for (const [playerId, conn] of this.connections.entries()) {
      if (conn.open) {
        conn.send({
          type: 'STATE',
          state: makeState(playerId),
        } satisfies HostToClientMessage);
      }
    }
  }

  destroy() {
    this.destroyed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    try {
      this.bc?.close();
    } catch {
      // ignore
    }
    this.bc = null;
    this.localClients.clear();
    for (const conn of this.connections.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.connections.clear();
    for (const conn of this.pendingConns) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.pendingConns.clear();
    try {
      this.peer?.destroy();
    } catch {
      // ignore
    }
    this.peer = null;
  }
}

export class ClientNetwork {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private bc: BroadcastChannel | null = null;
  private transport: 'none' | 'broadcast' | 'webrtc' = 'none';
  private destroyed = false;
  private settled = false;
  private timers: number[] = [];

  public onState?: (state: PublicGameState) => void;
  public onConnected?: () => void;
  public onError?: (msg: string) => void;
  public onClose?: () => void;

  constructor(
    private roomCode: string,
    private joinPayload: { playerId: string; name: string; avatarId: number }
  ) {}

  private addTimer(fn: () => void, ms: number): number {
    const id = window.setTimeout(fn, ms);
    this.timers.push(id);
    return id;
  }

  private clearTimers() {
    for (const id of this.timers) {
      window.clearTimeout(id);
    }
    this.timers = [];
  }

  private failOnce(msg: string) {
    if (this.destroyed || this.settled) return;
    this.settled = true;
    this.clearTimers();
    this.onError?.(msg);
  }

  connect() {
    this.destroyed = false;
    this.settled = false;
    this.transport = 'none';

    // 1. Try instant same-browser BroadcastChannel first!
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.bc = new BroadcastChannel(getChannelName(this.roomCode));
        this.bc.onmessage = (ev) => {
          const env = ev.data as BroadcastEnvelope;
          if (!env || typeof env !== 'object') return;
          if (env.dir === 'pong' && env.toPlayerId === this.joinPayload.playerId && !this.settled) {
            this.settled = true;
            this.transport = 'broadcast';
            this.clearTimers();
            // Tear down PeerJS attempt since local tab channel is instant
            try {
              this.conn?.close();
              this.peer?.destroy();
            } catch {
              // ignore
            }
            this.conn = null;
            this.peer = null;
            this.onConnected?.();
            this.send({
              type: 'JOIN',
              playerId: this.joinPayload.playerId,
              name: this.joinPayload.name,
              avatarId: this.joinPayload.avatarId,
            });
            return;
          }
          if (env.dir === 'h2c' && env.toPlayerId === this.joinPayload.playerId) {
            this.handleIncoming(env.payload);
          }
        };
        this.bc.postMessage({
          dir: 'ping',
          fromPlayerId: this.joinPayload.playerId,
        } satisfies BroadcastEnvelope);
      } catch {
        this.bc = null;
      }
    }

    // 2. Simultaneously initiate PeerJS WebRTC connection (with brief delay if BC might reply)
    this.addTimer(() => {
      if (this.destroyed || this.settled) return;
      this.startPeerConnection(1);
    }, 220);
  }

  private startPeerConnection(attempt: number) {
    if (this.destroyed || this.settled) return;

    if (!this.peer || this.peer.destroyed) {
      this.peer = new Peer({
        debug: 0,
        secure: true,
        config: RTC_CONFIG,
      });

      this.peer.on('open', () => {
        if (this.destroyed || this.settled) return;
        this.openDataChannel(attempt);
      });

      this.peer.on('error', (err) => {
        if (this.destroyed || this.settled) return;
        if (err.type === 'peer-unavailable') {
          this.failOnce(
            `Room "${this.roomCode}" wasn't found online. Double-check the 4-letter code and make sure the host's tab is open & showing "Online"!`
          );
        } else if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error') {
          this.failOnce(
            'Could not reach the multiplayer signaling server. Check your internet connection or try switching networks.'
          );
        } else if (err.type === 'webrtc') {
          this.failOnce(
            'Your network blocked peer-to-peer WebRTC. Try turning off a VPN or switching Wi-Fi / mobile data.'
          );
        } else {
          this.failOnce(err.message || 'Failed to connect to room.');
        }
      });
    } else if (this.peer.open) {
      this.openDataChannel(attempt);
    }
  }

  private openDataChannel(attempt: number) {
    if (this.destroyed || this.settled || !this.peer) return;
    const targetPeerId = getPeerIdForRoom(this.roomCode);

    try {
      this.conn?.close();
    } catch {
      // ignore
    }

    const conn = this.peer.connect(targetPeerId, {
      reliable: true,
      serialization: 'json',
    });
    this.conn = conn;

    const timeoutTimer = this.addTimer(() => {
      if (this.destroyed || this.settled || conn.open) return;
      this.failOnce(
        `Timed out connecting to room "${this.roomCode}". Peer-to-peer WebRTC was blocked or took too long on this network. Connect free Upstash Redis in Vercel for guaranteed HTTPS multiplayer!`
      );
    }, 20000);

    // Watch ICE connection state directly so we only retry when truly failed (never mid-handshake!)
    const pc = conn.peerConnection;
    if (pc) {
      pc.addEventListener('iceconnectionstatechange', () => {
        if (this.destroyed || this.settled || conn.open) return;
        if (pc.iceConnectionState === 'failed' && attempt < 2) {
          window.clearTimeout(timeoutTimer);
          this.openDataChannel(attempt + 1);
        }
      });
    }

    conn.on('open', () => {
      window.clearTimeout(timeoutTimer);
      if (this.destroyed || this.settled) return;
      this.settled = true;
      this.transport = 'webrtc';
      this.clearTimers();
      this.onConnected?.();
      this.send({
        type: 'JOIN',
        playerId: this.joinPayload.playerId,
        name: this.joinPayload.name,
        avatarId: this.joinPayload.avatarId,
      });
    });

    conn.on('data', (raw) => {
      this.handleIncoming(raw as HostToClientMessage);
    });

    conn.on('close', () => {
      window.clearTimeout(timeoutTimer);
      if (this.transport === 'webrtc' && !this.destroyed) {
        this.onClose?.();
      }
    });

    conn.on('error', () => {
      window.clearTimeout(timeoutTimer);
      if (this.destroyed) return;
      if (!this.settled && attempt < 2) {
        this.openDataChannel(attempt + 1);
      } else if (!this.settled) {
        this.failOnce('WebRTC connection error while joining room. Try again or check network/VPN.');
      } else {
        this.onError?.('Connection to room lost.');
      }
    });
  }

  private handleIncoming(msg: HostToClientMessage) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'STATE') {
      this.onState?.(msg.state);
    } else if (msg.type === 'ERROR') {
      this.onError?.(msg.message);
    } else if (msg.type === 'KICKED') {
      this.onError?.(msg.reason);
    }
  }

  send(msg: ClientToHostMessage) {
    if (this.transport === 'broadcast' && this.bc) {
      this.bc.postMessage({
        dir: 'c2h',
        fromPlayerId: this.joinPayload.playerId,
        payload: msg,
      } satisfies BroadcastEnvelope);
      return;
    }
    if (this.conn && this.conn.open) {
      this.conn.send(msg);
    }
  }

  destroy() {
    this.destroyed = true;
    this.settled = true;
    this.clearTimers();
    try {
      this.bc?.close();
    } catch {
      // ignore
    }
    this.bc = null;
    try {
      this.conn?.close();
    } catch {
      // ignore
    }
    try {
      this.peer?.destroy();
    } catch {
      // ignore
    }
    this.conn = null;
    this.peer = null;
    this.transport = 'none';
  }
}
