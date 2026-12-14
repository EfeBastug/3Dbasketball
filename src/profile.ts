import { BALL_SKIN_IDS, CHARACTER_SKIN_IDS } from './game/constants';
import type { BallSkinId, CharacterSkinId, PlayerProfile } from './types';

const PROFILE_KEY = 'basket_duello_profile_v1';

export function sanitizeUsername(raw: string, fallback = 'Player'): string {
  const cleaned = raw.replace(/[^\p{L}\p{N}_\- ]/gu, '').trim().slice(0, 14);
  return cleaned || fallback;
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      const charSkin: CharacterSkinId = CHARACTER_SKIN_IDS.includes(parsed.charSkin as CharacterSkinId)
        ? (parsed.charSkin as CharacterSkinId)
        : 'street';
      const ballSkin: BallSkinId = BALL_SKIN_IDS.includes(parsed.ballSkin as BallSkinId)
        ? (parsed.ballSkin as BallSkinId)
        : 'classic';
      const name = sanitizeUsername(parsed.name ?? '', 'Baller');
      return { name, charSkin, ballSkin };
    }
  } catch {
    // ignore storage errors
  }
  return { name: 'Baller', charSkin: 'street', ballSkin: 'classic' };
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}
