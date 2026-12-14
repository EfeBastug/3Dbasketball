import {
  BALL_SKIN_IDS,
  CHARACTER_SKIN_IDS,
  cloneAppearance,
  getPresetAppearance,
  sanitizeAppearance,
} from './game/constants';
import type {
  BallSkinId,
  CharacterAppearance,
  CharacterSkinId,
  PlayerProfile,
  SavedCustomLook,
} from './types';

const PROFILE_KEY = 'basket_duello_profile_v2';
const SAVED_LOOKS_KEY = 'basket_duello_saved_looks_v1';

export function sanitizeUsername(raw: string, fallback = 'Baller'): string {
  const cleaned = raw.replace(/[^\p{L}\p{N}_\- ]/gu, '').trim().slice(0, 14);
  return cleaned || fallback;
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY) ?? localStorage.getItem('basket_duello_profile_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      const charSkin: CharacterSkinId = CHARACTER_SKIN_IDS.includes(parsed.charSkin as CharacterSkinId)
        ? (parsed.charSkin as CharacterSkinId)
        : 'street';
      const ballSkin: BallSkinId = BALL_SKIN_IDS.includes(parsed.ballSkin as BallSkinId)
        ? (parsed.ballSkin as BallSkinId)
        : 'classic';
      const name = sanitizeUsername(parsed.name ?? '', 'Baller');
      const appearance = sanitizeAppearance(parsed.appearance, charSkin);
      return { name, charSkin, appearance, ballSkin };
    }
  } catch {
    // ignore storage errors
  }
  return {
    name: 'Baller',
    charSkin: 'street',
    appearance: getPresetAppearance('street'),
    ballSkin: 'classic',
  };
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function loadSavedLooks(): SavedCustomLook[] {
  try {
    const raw = localStorage.getItem(SAVED_LOOKS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .slice(0, 12)
      .map((item, idx) => ({
        id: typeof item?.id === 'string' ? item.id : `look_${idx}`,
        name: sanitizeUsername(String(item?.name ?? ''), `Custom ${idx + 1}`),
        appearance: sanitizeAppearance(item?.appearance, 'street'),
      }));
  } catch {
    return [];
  }
}

export function saveCustomLook(name: string, appearance: CharacterAppearance): SavedCustomLook[] {
  const existing = loadSavedLooks();
  const cleanName = sanitizeUsername(name, `Custom ${existing.length + 1}`);
  const entry: SavedCustomLook = {
    id: `custom_${Date.now().toString(36)}`,
    name: cleanName,
    appearance: cloneAppearance(appearance),
  };
  const next = [entry, ...existing].slice(0, 10);
  try {
    localStorage.setItem(SAVED_LOOKS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function deleteCustomLook(id: string): SavedCustomLook[] {
  const next = loadSavedLooks().filter((x) => x.id !== id);
  try {
    localStorage.setItem(SAVED_LOOKS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
