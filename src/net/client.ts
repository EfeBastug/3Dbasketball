import type {
  ClientMessage,
  LobbyState,
  RoomSummary,
  ServerMessage,
} from './protocol';
import type { EngineSnapshot, PlayerProfile } from '../types';

export interface NetCallbacks {
  onStatusChange: (status: 'disconnected' | 'connecting' | 'connected') => void;
  onPing?: (rttMs: number) => void;
  onRooms: (rooms: RoomSummary[]) => void;
  onLobby: (lobby: LobbyState, yourSlot: number) => void;
  onMatchStart: (lobby: LobbyState, yourSlot: number, snapshot: EngineSnapshot) => void;
  onState: (snapshot: EngineSnapshot) => void;
  onError: (message: string) => void;
}

const SERVER_URL_KEY = 'basket_duello_server_url';

export function resolveWsUrl(customUrl?: string): string {
  const saved = customUrl ?? getSavedServerUrl();
  if (saved) {
    const trimmed = saved.trim().replace(/\/+$/, '');
    if (trimmed.startsWith('ws://') || trimmed.startsWith('wss://')) {
      return trimmed.endsWith('/ws') ? trimmed : `${trimmed}/ws`;
    }
    if (trimmed.startsWith('https://')) {
      return `${trimmed.replace(/^https:/, 'wss:')}/ws`;
    }
    if (trimmed.startsWith('http://')) {
      return `${trimmed.replace(/^http:/, 'ws:')}/ws`;
    }
    return `wss://${trimmed}/ws`;
  }

  const envUrl = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_SERVER_URL;
  if (envUrl) return resolveWsUrl(envUrl);

  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export function getSavedServerUrl(): string {
  try {
    return localStorage.getItem(SERVER_URL_KEY) || '';
  } catch {
    return '';
  }
}

export function saveServerUrl(url: string): void {
  try {
    localStorage.setItem(SERVER_URL_KEY, url.trim());
  } catch {
    // ignore
  }
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private cb: NetCallbacks;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  clientId: string | null = null;
  pingMs: number | null = null;
  status: 'disconnected' | 'connecting' | 'connected' = 'disconnected';

  constructor(cb: NetCallbacks) {
    this.cb = cb;
  }

  connect(customUrl?: string): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    const url = resolveWsUrl(customUrl);
    this.setStatus('connecting');
    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.setStatus('connected');
        this.startPingLoop();
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as ServerMessage;
          if (msg.type === 'pong') {
            const rtt = Math.max(1, Math.round(performance.now() - msg.t));
            this.pingMs = this.pingMs === null ? rtt : Math.round(this.pingMs * 0.65 + rtt * 0.35);
            this.cb.onPing?.(this.pingMs);
          } else if (msg.type === 'welcome') {
            this.clientId = msg.clientId;
            this.cb.onRooms(msg.rooms);
          } else if (msg.type === 'rooms') {
            this.cb.onRooms(msg.rooms);
          } else if (msg.type === 'lobby') {
            this.cb.onLobby(msg.lobby, msg.yourSlot);
          } else if (msg.type === 'match_start') {
            this.cb.onMatchStart(msg.lobby, msg.yourSlot, msg.snapshot);
          } else if (msg.type === 'state') {
            this.cb.onState(msg.snapshot);
          } else if (msg.type === 'error') {
            this.cb.onError(msg.message);
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        if (this.ws === ws) {
          this.stopPingLoop();
          this.ws = null;
          this.pingMs = null;
          this.setStatus('disconnected');
        }
      };

      ws.onerror = () => {
        if (this.ws === ws) {
          this.stopPingLoop();
          this.pingMs = null;
          this.setStatus('disconnected');
        }
      };
    } catch {
      this.setStatus('disconnected');
    }
  }

  disconnect(): void {
    this.stopPingLoop();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.pingMs = null;
    this.setStatus('disconnected');
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.send({ type: 'ping', t: performance.now() });
    this.pingTimer = setInterval(() => {
      this.send({ type: 'ping', t: performance.now() });
    }, 2000);
  }

  private stopPingLoop(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private setStatus(s: 'disconnected' | 'connecting' | 'connected'): void {
    this.status = s;
    this.cb.onStatusChange(s);
  }

  send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  listRooms(): void {
    this.send({ type: 'list_rooms' });
  }

  createRoom(profile: PlayerProfile, maxPlayers: number, fillBots: boolean): void {
    this.send({ type: 'create_room', profile, maxPlayers, fillBots });
  }

  joinRoom(code: string, profile: PlayerProfile): void {
    this.send({ type: 'join_room', code, profile });
  }

  leaveRoom(): void {
    this.send({ type: 'leave_room' });
  }

  updateProfile(profile: PlayerProfile): void {
    this.send({ type: 'update_profile', profile });
  }

  updateSettings(fillBots?: boolean, maxPlayers?: number): void {
    this.send({ type: 'update_room_settings', fillBots, maxPlayers });
  }

  startMatch(): void {
    this.send({ type: 'start_match' });
  }

  rematch(): void {
    this.send({ type: 'rematch' });
  }
}
