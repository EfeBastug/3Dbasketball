import type {
  BallSkinId,
  CharacterAppearance,
  CharacterSkinId,
  CourtThemeId,
  EngineSnapshot,
  FlightKind,
  PlayerProfile,
} from '../types';

export interface LobbyPlayer {
  clientId: string;
  slot: number;
  name: string;
  charSkin: CharacterSkinId;
  appearance: CharacterAppearance;
  ballSkin: BallSkinId;
  isHost: boolean;
}

export interface RoomSummary {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  inGame: boolean;
}

export interface LobbyState {
  code: string;
  hostId: string;
  maxPlayers: number;
  fillBots: boolean;
  inGame: boolean;
  courtTheme: CourtThemeId;
  players: LobbyPlayer[];
}

export type ClientMessage =
  | { type: 'ping'; t: number }
  | { type: 'list_rooms' }
  | { type: 'create_room'; profile: PlayerProfile; maxPlayers: number; fillBots: boolean }
  | { type: 'join_room'; code: string; profile: PlayerProfile }
  | { type: 'leave_room' }
  | { type: 'update_profile'; profile: PlayerProfile }
  | { type: 'update_room_settings'; fillBots?: boolean; maxPlayers?: number }
  | { type: 'start_match' }
  | { type: 'rematch' }
  | { type: 'input'; joyX: number; joyZ: number; sprint: boolean; steerLR: number; steerUD: number }
  | { type: 'action'; action: 'shoot' | 'hunt' | 'slap' | 'boost' | 'feint' | 'turbo' }
  | { type: 'steer_shot'; angle: number }
  | { type: 'steer_hunt'; delta: number };

export type ServerMessage =
  | { type: 'pong'; t: number }
  | { type: 'welcome'; clientId: string; rooms: RoomSummary[] }
  | { type: 'rooms'; rooms: RoomSummary[] }
  | { type: 'lobby'; lobby: LobbyState; yourSlot: number }
  | { type: 'match_start'; lobby: LobbyState; yourSlot: number; snapshot: EngineSnapshot }
  | { type: 'state'; snapshot: EngineSnapshot }
  | { type: 'error'; message: string };

export type { FlightKind };
