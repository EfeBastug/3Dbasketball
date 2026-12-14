import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  BALL_SKIN_IDS,
  CHARACTER_SKIN_IDS,
  DEFAULT_SLOT_BALLS,
  DEFAULT_SLOT_SKINS,
  getPresetAppearance,
  randomCourtTheme,
  sanitizeAppearance,
} from '../src/game/constants.ts';
import { GameEngine, type PlayerSlotConfig } from '../src/game/engine.ts';
import type {
  ClientMessage,
  LobbyPlayer,
  LobbyState,
  RoomSummary,
  ServerMessage,
} from '../src/net/protocol.ts';
import type {
  BallSkinId,
  CharacterSkinId,
  CourtThemeId,
  InputState,
  PlayerProfile,
} from '../src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 3001);

interface ClientConn {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
  profile: PlayerProfile;
}

interface Room {
  code: string;
  hostId: string;
  maxPlayers: number;
  fillBots: boolean;
  inGame: boolean;
  courtTheme: CourtThemeId;
  clients: ClientConn[];
  slotByClientId: Map<string, number>;
  inputsBySlot: Record<number, InputState>;
  engine: GameEngine | null;
  tickTimer: ReturnType<typeof setInterval> | null;
  lastTickMs: number;
}

const rooms = new Map<string, Room>();
const clients = new Map<string, ClientConn>();
let nextClientSeq = 1;

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function sanitizeProfile(p?: Partial<PlayerProfile>, fallbackName = 'Baller'): PlayerProfile {
  const name =
    String(p?.name ?? '')
      .replace(/[^\p{L}\p{N}_\- ]/gu, '')
      .trim()
      .slice(0, 14) || fallbackName;
  const charSkin: CharacterSkinId = CHARACTER_SKIN_IDS.includes(p?.charSkin as CharacterSkinId)
    ? (p?.charSkin as CharacterSkinId)
    : 'street';
  const appearance = sanitizeAppearance(p?.appearance, charSkin);
  const ballSkin: BallSkinId = BALL_SKIN_IDS.includes(p?.ballSkin as BallSkinId)
    ? (p?.ballSkin as BallSkinId)
    : 'classic';
  return { name, charSkin, appearance, ballSkin };
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function send(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function getRoomSummaries(): RoomSummary[] {
  const list: RoomSummary[] = [];
  for (const r of rooms.values()) {
    const host = r.clients.find((c) => c.id === r.hostId);
    list.push({
      code: r.code,
      hostName: host?.profile.name ?? 'Host',
      playerCount: r.clients.length,
      maxPlayers: r.maxPlayers,
      inGame: r.inGame,
    });
  }
  return list;
}

function buildLobbyState(room: Room): LobbyState {
  const players: LobbyPlayer[] = room.clients.map((c, idx) => ({
    clientId: c.id,
    slot: room.slotByClientId.get(c.id) ?? idx,
    name: c.profile.name,
    charSkin: c.profile.charSkin,
    appearance: c.profile.appearance,
    ballSkin: c.profile.ballSkin,
    isHost: c.id === room.hostId,
  }));
  return {
    code: room.code,
    hostId: room.hostId,
    maxPlayers: room.maxPlayers,
    fillBots: room.fillBots,
    inGame: room.inGame,
    courtTheme: room.courtTheme,
    players,
  };
}

function broadcastLobby(room: Room): void {
  const lobby = buildLobbyState(room);
  for (const c of room.clients) {
    const slot = room.slotByClientId.get(c.id) ?? 0;
    send(c.ws, { type: 'lobby', lobby, yourSlot: slot });
  }
}

function broadcastRoomListToIdle(): void {
  const summary = getRoomSummaries();
  for (const c of clients.values()) {
    if (!c.roomCode) {
      send(c.ws, { type: 'rooms', rooms: summary });
    }
  }
}

function stopRoomLoop(room: Room): void {
  if (room.tickTimer) {
    clearInterval(room.tickTimer);
    room.tickTimer = null;
  }
}

function startRoomMatch(room: Room): void {
  stopRoomLoop(room);

  const humanCount = room.clients.length;
  const totalSlots = room.fillBots
    ? Math.max(2, Math.min(4, room.maxPlayers))
    : Math.max(2, Math.min(4, humanCount));

  if (!room.fillBots && humanCount < 2) {
    const host = room.clients.find((c) => c.id === room.hostId);
    if (host) send(host.ws, { type: 'error', message: 'Need at least 2 players or enable bots.' });
    return;
  }

  room.slotByClientId.clear();
  room.inputsBySlot = {};
  const slots: PlayerSlotConfig[] = [];

  room.clients.forEach((c, idx) => {
    room.slotByClientId.set(c.id, idx);
    room.inputsBySlot[idx] = { joyX: 0, joyZ: 0, sprint: false, keys: {} };
    slots.push({
      name: c.profile.name,
      isBot: false,
      charSkin: c.profile.charSkin,
      appearance: c.profile.appearance,
      ballSkin: c.profile.ballSkin,
    });
  });

  let botIdx = 1;
  while (slots.length < totalSlots) {
    const slotNum = slots.length;
    const botSkin = DEFAULT_SLOT_SKINS[slotNum % DEFAULT_SLOT_SKINS.length];
    slots.push({
      name: `BOT ${botIdx++}`,
      isBot: true,
      charSkin: botSkin,
      appearance: getPresetAppearance(botSkin),
      ballSkin: DEFAULT_SLOT_BALLS[slotNum % DEFAULT_SLOT_BALLS.length],
    });
  }

  // Randomize 3D court every single match!
  room.courtTheme = randomCourtTheme(room.courtTheme);
  room.inGame = true;
  room.engine = new GameEngine(slots.length);
  room.engine.reset({
    slots,
    courtTheme: room.courtTheme,
    demo: false,
    multiHuman: true,
  });

  const initialSnap = room.engine.getSnapshot([]);
  const lobby = buildLobbyState(room);
  for (const c of room.clients) {
    const slot = room.slotByClientId.get(c.id) ?? 0;
    send(c.ws, { type: 'match_start', lobby, yourSlot: slot, snapshot: initialSnap });
  }

  room.lastTickMs = Date.now();
  // Crisp 40Hz (25ms) authoritative simulation tick for lower multiplayer latency
  room.tickTimer = setInterval(() => {
    if (!room.engine || room.clients.length === 0) {
      stopRoomLoop(room);
      return;
    }
    const now = Date.now();
    const dt = Math.min(0.035, Math.max(0.005, (now - room.lastTickMs) / 1000));
    room.lastTickMs = now;

    room.engine.step(dt, room.inputsBySlot);
    const events = room.engine.drainEvents();
    const snapshot = room.engine.getSnapshot(events);
    const payload = JSON.stringify({ type: 'state', snapshot });

    for (const c of room.clients) {
      if (c.ws.readyState === WebSocket.OPEN) {
        c.ws.send(payload);
      }
    }
  }, 25);

  broadcastRoomListToIdle();
}

function leaveRoom(conn: ClientConn): void {
  if (!conn.roomCode) return;
  const room = rooms.get(conn.roomCode);
  conn.roomCode = null;
  if (!room) return;

  const slot = room.slotByClientId.get(conn.id);
  room.clients = room.clients.filter((c) => c.id !== conn.id);
  room.slotByClientId.delete(conn.id);

  // If a human leaves mid-match, smoothly let AI bot take over their slot!
  if (room.inGame && room.engine && slot !== undefined && room.engine.players[slot]) {
    room.engine.players[slot].isBot = true;
    room.engine.players[slot].name = `${room.engine.players[slot].name} (BOT)`;
    delete room.inputsBySlot[slot];
  }

  if (room.clients.length === 0) {
    stopRoomLoop(room);
    rooms.delete(room.code);
  } else {
    if (room.hostId === conn.id) {
      room.hostId = room.clients[0].id;
    }
    if (!room.inGame) {
      room.clients.forEach((c, idx) => room.slotByClientId.set(c.id, idx));
      broadcastLobby(room);
    }
  }
  broadcastRoomListToIdle();
}

function handleMessage(conn: ClientConn, msg: ClientMessage): void {
  switch (msg.type) {
    case 'ping': {
      send(conn.ws, { type: 'pong', t: msg.t });
      break;
    }

    case 'list_rooms': {
      send(conn.ws, { type: 'rooms', rooms: getRoomSummaries() });
      break;
    }

    case 'create_room': {
      leaveRoom(conn);
      conn.profile = sanitizeProfile(msg.profile, conn.profile.name);
      const code = generateRoomCode();
      const maxPlayers = Math.max(2, Math.min(4, Math.round(msg.maxPlayers || 4)));
      const room: Room = {
        code,
        hostId: conn.id,
        maxPlayers,
        fillBots: msg.fillBots !== false,
        inGame: false,
        courtTheme: randomCourtTheme(),
        clients: [conn],
        slotByClientId: new Map([[conn.id, 0]]),
        inputsBySlot: {},
        engine: null,
        tickTimer: null,
        lastTickMs: 0,
      };
      rooms.set(code, room);
      conn.roomCode = code;
      broadcastLobby(room);
      broadcastRoomListToIdle();
      break;
    }

    case 'join_room': {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        send(conn.ws, { type: 'error', message: `Room "${code}" not found.` });
        return;
      }
      if (room.inGame) {
        send(conn.ws, { type: 'error', message: `Room "${code}" is already in a match.` });
        return;
      }
      if (room.clients.length >= room.maxPlayers) {
        send(conn.ws, { type: 'error', message: `Room "${code}" is full.` });
        return;
      }
      leaveRoom(conn);
      conn.profile = sanitizeProfile(msg.profile, conn.profile.name);
      const slot = room.clients.length;
      room.clients.push(conn);
      room.slotByClientId.set(conn.id, slot);
      conn.roomCode = code;
      broadcastLobby(room);
      broadcastRoomListToIdle();
      break;
    }

    case 'leave_room': {
      leaveRoom(conn);
      send(conn.ws, { type: 'rooms', rooms: getRoomSummaries() });
      break;
    }

    case 'update_profile': {
      conn.profile = sanitizeProfile(msg.profile, conn.profile.name);
      if (conn.roomCode) {
        const room = rooms.get(conn.roomCode);
        if (room && !room.inGame) broadcastLobby(room);
      }
      break;
    }

    case 'update_room_settings': {
      if (!conn.roomCode) return;
      const room = rooms.get(conn.roomCode);
      if (!room || room.hostId !== conn.id || room.inGame) return;
      if (typeof msg.fillBots === 'boolean') room.fillBots = msg.fillBots;
      if (typeof msg.maxPlayers === 'number') {
        room.maxPlayers = Math.max(room.clients.length, Math.min(4, Math.round(msg.maxPlayers)));
      }
      broadcastLobby(room);
      broadcastRoomListToIdle();
      break;
    }

    case 'start_match':
    case 'rematch': {
      if (!conn.roomCode) return;
      const room = rooms.get(conn.roomCode);
      if (!room || room.hostId !== conn.id) return;
      startRoomMatch(room);
      break;
    }

    case 'input': {
      if (!conn.roomCode) return;
      const room = rooms.get(conn.roomCode);
      if (!room || !room.inGame) return;
      const slot = room.slotByClientId.get(conn.id);
      if (slot === undefined) return;
      const keys: Record<string, boolean> = {};
      if (msg.steerLR > 0) keys['ArrowRight'] = true;
      if (msg.steerLR < 0) keys['ArrowLeft'] = true;
      if (msg.steerUD > 0) keys['ArrowUp'] = true;
      if (msg.steerUD < 0) keys['ArrowDown'] = true;
      room.inputsBySlot[slot] = {
        joyX: Math.max(-1, Math.min(1, Number(msg.joyX) || 0)),
        joyZ: Math.max(-1, Math.min(1, Number(msg.joyZ) || 0)),
        sprint: !!msg.sprint,
        keys,
      };
      break;
    }

    case 'action': {
      if (!conn.roomCode) return;
      const room = rooms.get(conn.roomCode);
      if (!room || !room.inGame || !room.engine) return;
      const slot = room.slotByClientId.get(conn.id);
      if (slot === undefined) return;
      if (msg.action === 'shoot') room.engine.fire(slot, 'shot');
      else if (msg.action === 'hunt') room.engine.fire(slot, 'hunt');
      else if (msg.action === 'slap') room.engine.slap(slot);
      else if (msg.action === 'boost') room.engine.triggerShotBoost(slot);
      else if (msg.action === 'feint') room.engine.triggerShotFeint(slot);
      else if (msg.action === 'turbo') room.engine.triggerHuntTurbo(slot);
      break;
    }

    case 'steer_shot': {
      if (!conn.roomCode) return;
      const room = rooms.get(conn.roomCode);
      if (!room || !room.inGame || !room.engine) return;
      const slot = room.slotByClientId.get(conn.id);
      if (slot === undefined) return;
      if (Number.isFinite(msg.angle)) {
        room.engine.steerShotTowardAngle(msg.angle, slot);
      }
      break;
    }

    case 'steer_hunt': {
      if (!conn.roomCode) return;
      const room = rooms.get(conn.roomCode);
      if (!room || !room.inGame || !room.engine) return;
      const slot = room.slotByClientId.get(conn.id);
      if (slot === undefined) return;
      if (Number.isFinite(msg.delta)) {
        room.engine.steerHuntDelta(Math.max(-120, Math.min(120, msg.delta)), slot);
      }
      break;
    }
  }
}

// Unified HTTP server: serves static dist/ bundle AND healthcheck + WebSocket upgrade on /ws!
const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: clients.size }));
    return;
  }

  // Serve built Vite static files when dist/ exists
  if (fs.existsSync(DIST_DIR)) {
    const safeRel = path.normalize(urlPath === '/' ? '/index.html' : urlPath).replace(/^(\.\.[/\\])+/, '');
    let filePath = path.join(DIST_DIR, safeRel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Basket Duello 3D WebSocket server running. Run `npm run build` to serve the web client.');
});

// Disable perMessageDeflate + enable TCP_NODELAY for lowest real-time game latency
const wss = new WebSocketServer({ server, path: '/ws', perMessageDeflate: false });

wss.on('connection', (ws, req) => {
  req.socket?.setNoDelay?.(true);
  const id = `p_${nextClientSeq++}_${Math.random().toString(36).slice(2, 6)}`;
  const conn: ClientConn = {
    id,
    ws,
    roomCode: null,
    profile: {
      name: `Baller${nextClientSeq}`,
      charSkin: 'street',
      appearance: getPresetAppearance('street'),
      ballSkin: 'classic',
    },
  };
  clients.set(id, conn);

  send(ws, { type: 'welcome', clientId: id, rooms: getRoomSummaries() });

  ws.on('message', (raw) => {
    try {
      const parsed = JSON.parse(raw.toString()) as ClientMessage;
      handleMessage(conn, parsed);
    } catch {
      // ignore malformed messages
    }
  });

  ws.on('close', () => {
    leaveRoom(conn);
    clients.delete(id);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🏀 Basket Düello 3D server listening on http://0.0.0.0:${PORT} (WS: /ws)`);
});
