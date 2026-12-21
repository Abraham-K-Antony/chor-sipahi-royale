import Peer, { DataConnection } from 'peerjs';
import { ClientToHostMessage, HostToClientMessage, PublicGameState } from './types';

const PEER_PREFIX = 'chorsipahi-royale-room-';

export function getPeerIdForRoom(roomCode: string): string {
  return `${PEER_PREFIX}${roomCode.toUpperCase()}`;
}

export class HostNetwork {
  private peer: Peer | null = null;
  private connections = new Map<string, DataConnection>(); // playerId -> conn
  private pendingConns = new Set<DataConnection>();
  public onReady?: (roomCode: string) => void;
  public onClientMessage?: (msg: ClientToHostMessage, conn: DataConnection) => void;
  public onClientDisconnect?: (playerId: string) => void;
  public onError?: (errMessage: string) => void;

  constructor(private roomCode: string) {}

  start() {
    const peerId = getPeerIdForRoom(this.roomCode);
    this.peer = new Peer(peerId, {
      debug: 0,
    });

    this.peer.on('open', () => {
      this.onReady?.(this.roomCode);
    });

    this.peer.on('connection', (conn) => {
      this.pendingConns.add(conn);

      conn.on('data', (raw) => {
        const msg = raw as ClientToHostMessage;
        if (!msg || typeof msg !== 'object' || !('type' in msg)) return;
        if (msg.type === 'JOIN') {
          this.connections.set(msg.playerId, conn);
          this.pendingConns.delete(conn);
        }
        this.onClientMessage?.(msg, conn);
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
      const msg =
        err.type === 'unavailable-id'
          ? 'That room code is already active. Please try creating a new room.'
          : err.message || 'Online connection issue (you can still add bots or play Pass & Play).';
      this.onError?.(msg);
    });
  }

  sendToPlayer(playerId: string, payload: HostToClientMessage) {
    const conn = this.connections.get(playerId);
    if (conn && conn.open) {
      conn.send(payload);
    }
  }

  broadcastPersonalized(makeState: (playerId: string) => PublicGameState) {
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
  public onState?: (state: PublicGameState) => void;
  public onConnected?: () => void;
  public onError?: (msg: string) => void;
  public onClose?: () => void;

  constructor(
    private roomCode: string,
    private joinPayload: { playerId: string; name: string; avatarId: number }
  ) {}

  connect() {
    this.peer = new Peer({ debug: 0 });

    this.peer.on('open', () => {
      if (!this.peer) return;
      const targetPeerId = getPeerIdForRoom(this.roomCode);
      const conn = this.peer.connect(targetPeerId, { reliable: true });
      this.conn = conn;

      const timeout = window.setTimeout(() => {
        if (!conn.open) {
          this.onError?.('Could not reach that room code. Make sure the host has the room open!');
        }
      }, 9000);

      conn.on('open', () => {
        window.clearTimeout(timeout);
        this.onConnected?.();
        conn.send({
          type: 'JOIN',
          playerId: this.joinPayload.playerId,
          name: this.joinPayload.name,
          avatarId: this.joinPayload.avatarId,
        } satisfies ClientToHostMessage);
      });

      conn.on('data', (raw) => {
        const msg = raw as HostToClientMessage;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'STATE') {
          this.onState?.(msg.state);
        } else if (msg.type === 'ERROR') {
          this.onError?.(msg.message);
        } else if (msg.type === 'KICKED') {
          this.onError?.(msg.reason);
        }
      });

      conn.on('close', () => {
        window.clearTimeout(timeout);
        this.onClose?.();
      });

      conn.on('error', () => {
        window.clearTimeout(timeout);
        this.onError?.('Connection to room lost.');
      });
    });

    this.peer.on('error', (err) => {
      this.onError?.(
        err.type === 'peer-unavailable'
          ? `Room "${this.roomCode}" was not found. Double-check the 4-letter code!`
          : err.message || 'Failed to connect to room.'
      );
    });
  }

  send(msg: ClientToHostMessage) {
    if (this.conn && this.conn.open) {
      this.conn.send(msg);
    }
  }

  destroy() {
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
  }
}
