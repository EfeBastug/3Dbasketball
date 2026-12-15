import './style.css';
import { StatusBar } from '@capacitor/status-bar';
import { SoundFX } from './audio';
import {
  appearanceKey,
  BALL_SKIN_IDS,
  BALL_SKINS,
  CHARACTER_PRESETS,
  CHARACTER_SKIN_IDS,
  cloneAppearance,
  GEAR_COLOR_SWATCHES,
  HAT_STYLES,
  POWERUP_META,
  SKIN_COLOR_SWATCHES,
  TUNING,
  VISOR_STYLES,
} from './game/constants';
import { GameEngine } from './game/engine';
import { Overlay2D } from './game/overlay2d';
import { GameScene3D } from './game/scene3d';
import { I18n } from './i18n';
import { getSavedServerUrl, MultiplayerClient, saveServerUrl } from './net/client';
import type { LobbyState, RoomSummary } from './net/protocol';
import {
  deleteCustomLook,
  loadProfile,
  loadSavedLooks,
  sanitizeUsername,
  saveCustomLook,
  saveProfile,
} from './profile';
import type {
  CharacterAppearance,
  HatStyle,
  InputState,
  PlayerProfile,
  SavedCustomLook,
  VisorStyle,
} from './types';

StatusBar.hide().catch(() => {});

const i18n = new I18n();
const sound = new SoundFX();
let profile: PlayerProfile = loadProfile();
let savedLooks: SavedCustomLook[] = loadSavedLooks();

const engine = new GameEngine(3);
engine.applyPreviewProfile(profile.name, profile.charSkin, profile.appearance, profile.ballSkin);

const glCanvas = document.getElementById('gl') as HTMLCanvasElement;
const overlayCanvas = document.getElementById('overlay') as HTMLCanvasElement;
const scene3d = new GameScene3D(glCanvas);
const overlay2d = new Overlay2D(overlayCanvas);

// DOM elements
const scoresEl = document.getElementById('scores') as HTMLDivElement;
const modePillEl = document.getElementById('mode-pill') as HTMLDivElement;
const courtPillEl = document.getElementById('court-pill') as HTMLDivElement;
const pingPillEl = document.getElementById('ping-pill') as HTMLDivElement;
const langBtn = document.getElementById('lang-btn') as HTMLButtonElement;
const soundBtn = document.getElementById('sound-btn') as HTMLButtonElement;
const resetBtn = document.getElementById('reset-btn') as HTMLButtonElement;
const powerupHudEl = document.getElementById('powerup-hud') as HTMLDivElement;
const hintEl = document.getElementById('hint') as HTMLDivElement;

const leftControlsEl = document.getElementById('left-controls') as HTMLDivElement;
const staminaWrapEl = document.getElementById('stamina-wrap') as HTMLDivElement;
const staminaLabelEl = document.getElementById('stamina-label') as HTMLSpanElement;
const staminaFillEl = document.getElementById('stamina-fill') as HTMLDivElement;
const joyEl = document.getElementById('joy') as HTMLDivElement;
const knobEl = document.getElementById('knob') as HTMLDivElement;

const actionsEl = document.getElementById('actions') as HTMLDivElement;
const slapBtn = document.getElementById('slap-btn') as HTMLButtonElement;
const slapSubEl = document.getElementById('slap-sub') as HTMLSpanElement;
const shootBtn = document.getElementById('shoot-btn') as HTMLButtonElement;
const huntBtn = document.getElementById('hunt-btn') as HTMLButtonElement;

const skillsEl = document.getElementById('skills') as HTMLDivElement;
const skillBoostBtn = document.getElementById('skill-boost-btn') as HTMLButtonElement;
const skillBrakeBtn = document.getElementById('skill-brake-btn') as HTMLButtonElement;
const chargesEl = document.getElementById('charges') as HTMLSpanElement;

const introEl = document.getElementById('intro') as HTMLElement;
const introLangBtn = document.getElementById('intro-lang-btn') as HTMLButtonElement;
const introTitleEl = document.getElementById('intro-title') as HTMLHeadingElement;
const introTaglineEl = document.getElementById('intro-tagline') as HTMLParagraphElement;
const menuTabsEl = document.getElementById('menu-tabs') as HTMLDivElement;

const pickerLabelEl = document.getElementById('picker-label') as HTMLSpanElement;
const playerPickerEl = document.getElementById('player-picker') as HTMLDivElement;
const introRulesEl = document.getElementById('intro-rules') as HTMLDivElement;
const courtRandomNoteEl = document.getElementById('court-random-note') as HTMLParagraphElement;
const startBtn = document.getElementById('start-btn') as HTMLButtonElement;

// Multiplayer DOM
const netStatusEl = document.getElementById('net-status') as HTMLDivElement;
const multiBrowserEl = document.getElementById('multi-browser') as HTMLDivElement;
const multiLobbyEl = document.getElementById('multi-lobby') as HTMLDivElement;
const createRoomBtn = document.getElementById('create-room-btn') as HTMLButtonElement;
const roomCodeInput = document.getElementById('room-code-input') as HTMLInputElement;
const joinRoomBtn = document.getElementById('join-room-btn') as HTMLButtonElement;
const publicRoomsTitleEl = document.getElementById('public-rooms-title') as HTMLSpanElement;
const refreshRoomsBtn = document.getElementById('refresh-rooms-btn') as HTMLButtonElement;
const publicRoomsListEl = document.getElementById('public-rooms-list') as HTMLDivElement;
const lobbyCodeLabelEl = document.getElementById('lobby-code-label') as HTMLDivElement;
const lobbyCodeValEl = document.getElementById('lobby-code-val') as HTMLDivElement;
const copyCodeBtn = document.getElementById('copy-code-btn') as HTMLButtonElement;
const lobbyPlayersEl = document.getElementById('lobby-players') as HTMLDivElement;
const fillBotsRowEl = document.getElementById('fill-bots-row') as HTMLLabelElement;
const fillBotsCheck = document.getElementById('fill-bots-check') as HTMLInputElement;
const fillBotsLabelEl = document.getElementById('fill-bots-label') as HTMLSpanElement;
const leaveRoomBtn = document.getElementById('leave-room-btn') as HTMLButtonElement;
const startRoomBtn = document.getElementById('start-room-btn') as HTMLButtonElement;
const lobbyWaitMsgEl = document.getElementById('lobby-wait-msg') as HTMLDivElement;

// Modular Customize DOM
const usernameLabelEl = document.getElementById('username-label') as HTMLLabelElement;
const usernameInput = document.getElementById('username-input') as HTMLInputElement;
const presetsSavedLabelEl = document.getElementById('presets-saved-label') as HTMLDivElement;
const charSkinGridEl = document.getElementById('char-skin-grid') as HTMLDivElement;
const saveLookInput = document.getElementById('save-look-input') as HTMLInputElement;
const saveLookBtn = document.getElementById('save-look-btn') as HTMLButtonElement;

const partHatLabelEl = document.getElementById('part-hat-label') as HTMLSpanElement;
const hatStylePillsEl = document.getElementById('hat-style-pills') as HTMLDivElement;
const hatColorRowEl = document.getElementById('hat-color-row') as HTMLDivElement;
const partVisorLabelEl = document.getElementById('part-visor-label') as HTMLSpanElement;
const visorStylePillsEl = document.getElementById('visor-style-pills') as HTMLDivElement;
const visorColorRowEl = document.getElementById('visor-color-row') as HTMLDivElement;
const partSkinLabelEl = document.getElementById('part-skin-label') as HTMLSpanElement;
const skinColorRowEl = document.getElementById('skin-color-row') as HTMLDivElement;
const partShirtLabelEl = document.getElementById('part-shirt-label') as HTMLSpanElement;
const shirtColorRowEl = document.getElementById('shirt-color-row') as HTMLDivElement;
const partShortsLabelEl = document.getElementById('part-shorts-label') as HTMLSpanElement;
const shortsColorRowEl = document.getElementById('shorts-color-row') as HTMLDivElement;
const partShoesLabelEl = document.getElementById('part-shoes-label') as HTMLSpanElement;
const shoesColorRowEl = document.getElementById('shoes-color-row') as HTMLDivElement;

const ballSkinLabelEl = document.getElementById('ball-skin-label') as HTMLDivElement;
const ballSkinGridEl = document.getElementById('ball-skin-grid') as HTMLDivElement;
const serverUrlInput = document.getElementById('server-url-input') as HTMLInputElement;
const saveServerBtn = document.getElementById('save-server-btn') as HTMLButtonElement;

// Result DOM
const resultEl = document.getElementById('result') as HTMLElement;
const resultCrownEl = document.getElementById('result-crown') as HTMLDivElement;
const resultTitleEl = document.getElementById('result-title') as HTMLHeadingElement;
const resultScoresEl = document.getElementById('result-scores') as HTMLDivElement;
const replayBtn = document.getElementById('replay-btn') as HTMLButtonElement;
const menuBtn = document.getElementById('menu-btn') as HTMLButtonElement;

const input: InputState = {
  joyX: 0,
  joyZ: 0,
  sprint: false,
  keys: {},
};

let selectedPlayerCount = 3;
let onlineMode = false;
let localPlayerId = 0;
let currentLobby: LobbyState | null = null;
let openRooms: RoomSummary[] = [];
let netErrorBanner = '';
let pendingJoinCode = new URLSearchParams(window.location.search).get('room')?.toUpperCase() || '';
let scoreCardValueEls: HTMLSpanElement[] = [];
let lastScoreboardSignature = '';
let lastNetInputSig = '';

const net = new MultiplayerClient({
  onStatusChange: (status) => {
    renderNetworkStatus();
    if (status === 'connected' && pendingJoinCode) {
      const code = pendingJoinCode;
      pendingJoinCode = '';
      switchTab('multi');
      net.joinRoom(code, profile);
    }
    if (status !== 'connected') {
      pingPillEl.style.display = 'none';
    }
  },
  onPing: (rttMs) => {
    pingPillEl.style.display = onlineMode ? 'block' : 'none';
    pingPillEl.textContent = `${rttMs} ms`;
    pingPillEl.classList.toggle('mid', rttMs >= 80 && rttMs < 150);
    pingPillEl.classList.toggle('high', rttMs >= 150);
    renderNetworkStatus();
  },
  onRooms: (rooms) => {
    openRooms = rooms;
    renderOpenRooms();
  },
  onLobby: (lobby, yourSlot) => {
    currentLobby = lobby;
    localPlayerId = yourSlot;
    netErrorBanner = '';
    renderLobbyView();
  },
  onMatchStart: (lobby, yourSlot, snapshot) => {
    currentLobby = lobby;
    localPlayerId = yourSlot;
    onlineMode = true;
    scene3d.previewFocus = false;
    document.body.classList.remove('customizing');
    input.joyX = 0;
    input.joyZ = 0;
    input.sprint = false;
    input.keys = {};
    knobEl.style.transform = '';
    document.body.classList.remove('demo');
    introEl.style.display = 'none';
    resultEl.style.display = 'none';
    overlay2d.clear();
    engine.applySnapshot(snapshot);
    rebuildScoreboard();
    renderCourtPill();
    if (net.pingMs !== null) {
      pingPillEl.style.display = 'block';
      pingPillEl.textContent = `${net.pingMs} ms`;
    }
  },
  onState: (snapshot) => {
    if (!onlineMode) return;
    engine.applySnapshot(snapshot);
    if (snapshot.events.length) {
      playAudioForEvents(snapshot.events);
      scene3d.handleEvents(snapshot.events);
      overlay2d.pushEvents(snapshot.events, engine, localPlayerId, i18n);
    }
  },
  onError: (message) => {
    netErrorBanner = message;
    renderNetworkStatus();
  },
});

function switchTab(tab: 'solo' | 'multi' | 'customize'): void {
  menuTabsEl.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tab);
  });
  (['solo', 'multi', 'customize'] as const).forEach((name) => {
    const panel = document.getElementById(`panel-${name}`);
    if (panel) panel.classList.toggle('active', name === tab);
  });
  const isCust = tab === 'customize';
  scene3d.previewFocus = isCust && engine.demo;
  engine.previewPosePlayer0 = isCust && engine.demo;
  document.body.classList.toggle('customizing', isCust);

  if (tab === 'multi') {
    if (net.status === 'disconnected') net.connect();
    else if (net.status === 'connected') net.listRooms();
  }
}

menuTabsEl.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-tab]') as HTMLButtonElement | null;
  if (!btn) return;
  sound.unlock();
  switchTab(btn.dataset.tab as 'solo' | 'multi' | 'customize');
});

function rebuildScoreboard(): void {
  const sig = engine.players
    .map((p) => `${p.id}:${p.name}:${p.appearance?.shirtColor ?? ''}`)
    .join('|');
  if (sig === lastScoreboardSignature && scoreCardValueEls.length === engine.players.length) return;
  lastScoreboardSignature = sig;

  scoresEl.innerHTML = '';
  scoreCardValueEls = [];
  for (const p of engine.players) {
    const card = document.createElement('div');
    card.className = 'score-card';
    card.style.borderBottomColor = p.appearance?.shirtColor || '#48dcff';

    const name = document.createElement('span');
    name.className = 'p-name';
    name.textContent = p.name;

    const val = document.createElement('span');
    val.className = 'p-val';
    val.textContent = String(p.score);

    card.append(name, val);
    scoresEl.appendChild(card);
    scoreCardValueEls.push(val);
  }
}

function renderCourtPill(): void {
  courtPillEl.textContent = i18n.t.courtNames[engine.courtTheme];
}

function renderColorRow(
  el: HTMLDivElement,
  field: keyof CharacterAppearance,
  swatches: string[],
  currentHex: string
): void {
  const cur = currentHex.toLowerCase();
  el.innerHTML =
    swatches
      .map(
        (hex) =>
          `<button type="button" class="col-dot ${cur === hex.toLowerCase() ? 'active' : ''}" data-field="${field}" data-hex="${hex}" style="background:${hex}" aria-label="${hex}"></button>`
      )
      .join('') +
    `<input type="color" class="col-picker" data-field="${field}" value="${cur}" title="Custom Color" />`;
}

function renderModularCustomizer(): void {
  const t = i18n.t;
  const app = profile.appearance;
  const curKey = appearanceKey(app);

  // 1. Presets + User's Saved Custom Looks right alongside each other!
  const savedHtml = savedLooks
    .map((look) => {
      const active = appearanceKey(look.appearance) === curKey ? 'active' : '';
      return `<div class="preset-pill ${active}" data-saved="${look.id}">
        <span class="dot" style="background:${look.appearance.shirtColor}"></span>
        <span>⭐ ${look.name}</span>
        <button type="button" class="preset-del" data-del="${look.id}" title="Delete">×</button>
      </div>`;
    })
    .join('');

  const presetsHtml = CHARACTER_SKIN_IDS.map((id) => {
    const p = CHARACTER_PRESETS[id];
    const active = appearanceKey(p.appearance) === curKey ? 'active' : '';
    return `<button type="button" class="preset-pill ${active}" data-preset="${id}">
      <span class="dot" style="background:${p.appearance.shirtColor}"></span>
      <span>${p.icon} ${t.charSkinNames[id]}</span>
    </button>`;
  }).join('');

  charSkinGridEl.innerHTML = savedHtml + presetsHtml;

  // 2. Hat style pills + Hat color swatches
  hatStylePillsEl.innerHTML = HAT_STYLES.map(
    (h) =>
      `<button type="button" class="style-pill ${app.hat === h ? 'active' : ''}" data-hat="${h}">${t.hatNames[h]}</button>`
  ).join('');
  hatColorRowEl.style.display = app.hat === 'none' ? 'none' : 'flex';
  renderColorRow(hatColorRowEl, 'hatColor', GEAR_COLOR_SWATCHES, app.hatColor);

  // 3. Visor style pills + Visor color swatches
  visorStylePillsEl.innerHTML = VISOR_STYLES.map(
    (v) =>
      `<button type="button" class="style-pill ${app.visor === v ? 'active' : ''}" data-visor="${v}">${t.visorNames[v]}</button>`
  ).join('');
  visorColorRowEl.style.display = app.visor === 'none' ? 'none' : 'flex';
  renderColorRow(visorColorRowEl, 'visorColor', GEAR_COLOR_SWATCHES, app.visorColor);

  // 4. Skin, Shirt, Shorts, Shoes color rows
  renderColorRow(skinColorRowEl, 'skinColor', SKIN_COLOR_SWATCHES, app.skinColor);
  renderColorRow(shirtColorRowEl, 'shirtColor', GEAR_COLOR_SWATCHES, app.shirtColor);
  renderColorRow(shortsColorRowEl, 'shortsColor', GEAR_COLOR_SWATCHES, app.shortsColor);
  renderColorRow(shoesColorRowEl, 'shoesColor', GEAR_COLOR_SWATCHES, app.shoesColor);

  // 5. Ball Skins
  ballSkinGridEl.innerHTML = BALL_SKIN_IDS.map((id) => {
    const b = BALL_SKINS[id];
    const active = profile.ballSkin === id ? 'active' : '';
    return `<button type="button" class="skin-chip ${active}" data-ball="${id}">
      <span class="swatch" style="background:${b.previewHex};border-color:${b.accentHex}">${b.icon}</span>
      <span>${t.ballSkinNames[id]}</span>
    </button>`;
  }).join('');
}

function renderNetworkStatus(): void {
  const t = i18n.t;
  if (netErrorBanner) {
    netStatusEl.className = 'net-status err';
    netStatusEl.textContent = netErrorBanner;
  } else if (net.status === 'connected') {
    const pingPart = net.pingMs !== null ? ` · ${net.pingMs}ms` : '';
    netStatusEl.className = 'net-status ok';
    netStatusEl.textContent = `● Online${pingPart} (${openRooms.length} ${t.publicRoomsTitle.toLowerCase()})`;
  } else if (net.status === 'connecting') {
    netStatusEl.className = 'net-status';
    netStatusEl.textContent = t.connecting;
  } else {
    netStatusEl.className = 'net-status err';
    netStatusEl.textContent = t.serverOffline;
  }
}

function renderOpenRooms(): void {
  const t = i18n.t;
  renderNetworkStatus();
  if (!openRooms.length) {
    publicRoomsListEl.innerHTML = `<div class="room-item" style="justify-content:center;opacity:0.75">${t.noPublicRooms}</div>`;
    return;
  }
  publicRoomsListEl.innerHTML = openRooms
    .map(
      (r) => `<div class="room-item">
        <div>
          <strong>${r.code}</strong> · ${r.hostName}
          <span style="opacity:.75">(${r.playerCount}/${r.maxPlayers})</span>
        </div>
        <button type="button" class="mini-btn" data-join="${r.code}" ${r.inGame || r.playerCount >= r.maxPlayers ? 'disabled' : ''}>
          ${r.inGame ? 'LIVE' : t.joinRoom}
        </button>
      </div>`
    )
    .join('');
}

function renderLobbyView(): void {
  const t = i18n.t;
  if (!currentLobby) {
    multiBrowserEl.style.display = 'block';
    multiLobbyEl.style.display = 'none';
    return;
  }
  multiBrowserEl.style.display = 'none';
  multiLobbyEl.style.display = 'block';

  lobbyCodeValEl.textContent = currentLobby.code;
  const isHost = currentLobby.hostId === net.clientId;

  const rows: string[] = currentLobby.players.map((lp) => {
    const shirtHex = lp.appearance?.shirtColor || '#48dcff';
    const ball = BALL_SKINS[lp.ballSkin];
    return `<div class="lobby-player-row" style="border-left-color:${shirtHex}">
      <span>${ball.icon} ${lp.name}</span>
      <span class="lobby-tag">${lp.isHost ? t.hostTag : t.readyTag}</span>
    </div>`;
  });

  if (currentLobby.fillBots) {
    let bNum = 1;
    for (let i = currentLobby.players.length; i < currentLobby.maxPlayers; i++) {
      rows.push(`<div class="lobby-player-row" style="opacity:0.65;border-left-color:#7c9cb8">
        <span>🤖 ${t.bot(bNum++)}</span>
        <span class="lobby-tag">${t.botTag}</span>
      </div>`);
    }
  }

  lobbyPlayersEl.innerHTML = rows.join('');
  fillBotsCheck.checked = currentLobby.fillBots;
  fillBotsCheck.disabled = !isHost;
  fillBotsRowEl.style.opacity = isHost ? '1' : '0.6';

  const canStart = isHost && (currentLobby.fillBots || currentLobby.players.length >= 2);
  startRoomBtn.style.display = isHost ? 'block' : 'none';
  startRoomBtn.disabled = !canStart;
  lobbyWaitMsgEl.textContent = !isHost
    ? t.waitingHost
    : !canStart
      ? t.waitingOthers
      : t.courtRandomNote;
}

function renderStaticText(): void {
  const t = i18n.t;
  document.title = t.title;
  langBtn.textContent = i18n.current.toUpperCase();
  introLangBtn.textContent = i18n.current === 'tr' ? 'TR → EN' : 'EN → TR';
  soundBtn.textContent = sound.muted ? t.soundOn : t.soundOff;

  introTitleEl.textContent = t.title;
  introTaglineEl.textContent = t.tagline;
  pickerLabelEl.textContent = t.playerCountLabel;
  courtRandomNoteEl.textContent = t.courtRandomNote;
  startBtn.textContent = t.btnStart;
  replayBtn.textContent = t.btnReplay;
  menuBtn.textContent = t.btnBackMenu;

  staminaLabelEl.textContent = t.staminaLabel;

  const slapLbl = slapBtn.querySelector('.act-label');
  const shootLbl = shootBtn.querySelector('.act-label');
  const huntLbl = huntBtn.querySelector('.act-label');
  if (slapLbl) slapLbl.textContent = t.btnSlap;
  if (shootLbl) shootLbl.textContent = t.btnShoot;
  if (huntLbl) huntLbl.textContent = t.btnHunt;

  const tabs = menuTabsEl.querySelectorAll('button');
  if (tabs[0]) tabs[0].textContent = t.tabSolo;
  if (tabs[1]) tabs[1].textContent = t.tabMulti;
  if (tabs[2]) tabs[2].textContent = t.tabCustomize;

  // Customize labels
  usernameLabelEl.textContent = t.usernameLabel;
  usernameInput.placeholder = t.usernamePlaceholder;
  presetsSavedLabelEl.textContent = t.presetsAndSavedLabel;
  saveLookInput.placeholder = t.saveLookPlaceholder;
  saveLookBtn.textContent = t.saveLookBtn;
  partHatLabelEl.textContent = `🎩 ${t.partHat}`;
  partVisorLabelEl.textContent = `🕶️ ${t.partVisor}`;
  partSkinLabelEl.textContent = `🧑 ${t.partSkin}`;
  partShirtLabelEl.textContent = `👕 ${t.partShirt}`;
  partShortsLabelEl.textContent = `🩳 ${t.partShorts}`;
  partShoesLabelEl.textContent = `👟 ${t.partShoes}`;
  ballSkinLabelEl.textContent = t.ballSkinLabel;

  // Multiplayer labels
  createRoomBtn.textContent = t.createRoom;
  joinRoomBtn.textContent = t.joinRoom;
  roomCodeInput.placeholder = t.roomCodePlaceholder;
  publicRoomsTitleEl.textContent = t.publicRoomsTitle;
  refreshRoomsBtn.textContent = t.refreshRooms;
  lobbyCodeLabelEl.textContent = t.roomCodeLabel;
  copyCodeBtn.textContent = t.copyCode;
  leaveRoomBtn.textContent = t.leaveRoom;
  startRoomBtn.textContent = t.startMatch;
  fillBotsLabelEl.textContent = t.fillBotsLabel;

  introRulesEl.innerHTML = t.rules
    .map((r) => `<div class="rule-box"><strong>${r.icon} ${r.title}</strong><span>${r.desc}</span></div>`)
    .join('');

  renderModularCustomizer();
  renderCourtPill();
  renderOpenRooms();
  renderLobbyView();
  lastScoreboardSignature = '';
  rebuildScoreboard();
}

usernameInput.value = profile.name;
serverUrlInput.value = getSavedServerUrl();

i18n.onChange(() => renderStaticText());
renderStaticText();

if (pendingJoinCode) {
  switchTab('multi');
}

// --- MODULAR CUSTOMIZATION EVENTS ---

function commitProfile(): void {
  saveProfile(profile);
  if (engine.demo) {
    engine.applyPreviewProfile(profile.name, profile.charSkin, profile.appearance, profile.ballSkin);
    lastScoreboardSignature = '';
    rebuildScoreboard();
  }
  if (net.status === 'connected') {
    net.updateProfile(profile);
  }
}

usernameInput.addEventListener('input', () => {
  profile = { ...profile, name: sanitizeUsername(usernameInput.value, 'Baller') };
  commitProfile();
});

// Select preset, select saved custom look, or delete saved custom look
charSkinGridEl.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  const delBtn = target.closest('button[data-del]') as HTMLButtonElement | null;
  if (delBtn) {
    e.stopPropagation();
    savedLooks = deleteCustomLook(delBtn.dataset.del || '');
    renderModularCustomizer();
    return;
  }

  const savedEl = target.closest('[data-saved]') as HTMLElement | null;
  if (savedEl) {
    const found = savedLooks.find((l) => l.id === savedEl.dataset.saved);
    if (found) {
      sound.unlock();
      profile = { ...profile, appearance: cloneAppearance(found.appearance) };
      renderModularCustomizer();
      commitProfile();
    }
    return;
  }

  const presetBtn = target.closest('button[data-preset]') as HTMLButtonElement | null;
  if (presetBtn) {
    const id = presetBtn.dataset.preset as PlayerProfile['charSkin'];
    const preset = CHARACTER_PRESETS[id];
    if (preset) {
      sound.unlock();
      profile = {
        ...profile,
        charSkin: id,
        appearance: cloneAppearance(preset.appearance),
      };
      renderModularCustomizer();
      commitProfile();
    }
  }
});

// Save current custom character alongside presets!
saveLookBtn.addEventListener('click', () => {
  sound.unlock();
  savedLooks = saveCustomLook(saveLookInput.value, profile.appearance);
  saveLookInput.value = '';
  renderModularCustomizer();
});

// Hat & Visor style pickers
hatStylePillsEl.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-hat]') as HTMLButtonElement | null;
  if (!btn) return;
  sound.unlock();
  profile = {
    ...profile,
    appearance: { ...profile.appearance, hat: btn.dataset.hat as HatStyle },
  };
  renderModularCustomizer();
  commitProfile();
});

visorStylePillsEl.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-visor]') as HTMLButtonElement | null;
  if (!btn) return;
  sound.unlock();
  profile = {
    ...profile,
    appearance: { ...profile.appearance, visor: btn.dataset.visor as VisorStyle },
  };
  renderModularCustomizer();
  commitProfile();
});

// Delegated swatch clicks & custom color picker changes across all 6 part rows!
const partsContainer = document.querySelector('.parts-builder') as HTMLDivElement;
partsContainer.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-field]') as HTMLButtonElement | null;
  if (!btn) return;
  sound.unlock();
  const field = btn.dataset.field as keyof CharacterAppearance;
  const hex = btn.dataset.hex;
  if (!field || !hex) return;
  profile = {
    ...profile,
    appearance: { ...profile.appearance, [field]: hex },
  };
  renderModularCustomizer();
  commitProfile();
});

partsContainer.addEventListener('input', (e) => {
  const picker = (e.target as HTMLElement).closest('input[data-field]') as HTMLInputElement | null;
  if (!picker) return;
  const field = picker.dataset.field as keyof CharacterAppearance;
  if (!field) return;
  profile = {
    ...profile,
    appearance: { ...profile.appearance, [field]: picker.value },
  };
  commitProfile();
});

partsContainer.addEventListener('change', (e) => {
  const picker = (e.target as HTMLElement).closest('input[data-field]') as HTMLInputElement | null;
  if (!picker) return;
  renderModularCustomizer();
});

ballSkinGridEl.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-ball]') as HTMLButtonElement | null;
  if (!btn) return;
  sound.unlock();
  profile = { ...profile, ballSkin: btn.dataset.ball as PlayerProfile['ballSkin'] };
  renderModularCustomizer();
  commitProfile();
});

saveServerBtn.addEventListener('click', () => {
  saveServerUrl(serverUrlInput.value);
  netErrorBanner = '';
  net.disconnect();
  net.connect(serverUrlInput.value);
});

// --- SOLO & ROOM LOBBY HANDLERS ---

playerPickerEl.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-count]') as HTMLButtonElement | null;
  if (!btn) return;
  sound.unlock();
  selectedPlayerCount = Number(btn.dataset.count) || 3;
  playerPickerEl.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
  engine.reset(selectedPlayerCount, true, profile);
  renderCourtPill();
  lastScoreboardSignature = '';
  rebuildScoreboard();
});

function startSoloMatch(): void {
  sound.unlock();
  onlineMode = false;
  localPlayerId = 0;
  currentLobby = null;
  scene3d.previewFocus = false;
  document.body.classList.remove('customizing');
  pingPillEl.style.display = 'none';
  input.joyX = 0;
  input.joyZ = 0;
  input.sprint = false;
  input.keys = {};
  knobEl.style.transform = '';
  document.body.classList.remove('demo');
  introEl.style.display = 'none';
  resultEl.style.display = 'none';
  overlay2d.clear();
  engine.reset(selectedPlayerCount, false, profile);
  renderCourtPill();
  lastScoreboardSignature = '';
  rebuildScoreboard();
}

function returnToMenu(): void {
  if (onlineMode && currentLobby) {
    net.leaveRoom();
    currentLobby = null;
  }
  onlineMode = false;
  localPlayerId = 0;
  pingPillEl.style.display = 'none';
  document.body.classList.add('demo');
  introEl.style.display = 'block';
  resultEl.style.display = 'none';
  overlay2d.clear();
  engine.reset(selectedPlayerCount, true, profile);
  const custTabActive = document.getElementById('panel-customize')?.classList.contains('active');
  scene3d.previewFocus = !!custTabActive;
  engine.previewPosePlayer0 = !!custTabActive;
  document.body.classList.toggle('customizing', !!custTabActive);
  renderCourtPill();
  renderLobbyView();
  lastScoreboardSignature = '';
  rebuildScoreboard();
}

startBtn.addEventListener('click', startSoloMatch);
menuBtn.addEventListener('click', returnToMenu);
resetBtn.addEventListener('click', () => {
  if (engine.demo) return;
  returnToMenu();
});

replayBtn.addEventListener('click', () => {
  sound.unlock();
  if (onlineMode && currentLobby) {
    if (currentLobby.hostId === net.clientId) net.rematch();
  } else {
    startSoloMatch();
  }
});

createRoomBtn.addEventListener('click', () => {
  sound.unlock();
  netErrorBanner = '';
  if (net.status !== 'connected') {
    net.connect();
    return;
  }
  net.createRoom(profile, 4, true);
});

joinRoomBtn.addEventListener('click', () => {
  sound.unlock();
  const code = roomCodeInput.value.trim().toUpperCase();
  if (!code) return;
  netErrorBanner = '';
  if (net.status !== 'connected') {
    pendingJoinCode = code;
    net.connect();
    return;
  }
  net.joinRoom(code, profile);
});

publicRoomsListEl.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-join]') as HTMLButtonElement | null;
  if (!btn || btn.disabled) return;
  sound.unlock();
  netErrorBanner = '';
  net.joinRoom(btn.dataset.join || '', profile);
});

refreshRoomsBtn.addEventListener('click', () => {
  netErrorBanner = '';
  if (net.status === 'connected') net.listRooms();
  else net.connect();
});

copyCodeBtn.addEventListener('click', () => {
  if (!currentLobby) return;
  const shareUrl = `${window.location.origin}${window.location.pathname}?room=${currentLobby.code}`;
  navigator.clipboard?.writeText(shareUrl).catch(() => {});
  copyCodeBtn.textContent = i18n.t.copied;
  setTimeout(() => {
    copyCodeBtn.textContent = i18n.t.copyCode;
  }, 1500);
});

fillBotsCheck.addEventListener('change', () => {
  net.updateSettings(fillBotsCheck.checked);
});

leaveRoomBtn.addEventListener('click', () => {
  net.leaveRoom();
  currentLobby = null;
  renderLobbyView();
});

startRoomBtn.addEventListener('click', () => {
  sound.unlock();
  net.startMatch();
});

langBtn.addEventListener('click', () => {
  sound.unlock();
  i18n.toggle();
});

introLangBtn.addEventListener('click', () => {
  sound.unlock();
  i18n.toggle();
});

soundBtn.addEventListener('click', () => {
  sound.toggleMute();
  renderStaticText();
});

// --- IN-GAME ACTIONS & IMMEDIATE NETWORK INPUT FLUSH ---

function flushNetInput(force = false): void {
  if (!onlineMode) return;
  const steerLR =
    (input.keys['d'] || input.keys['D'] || input.keys['ArrowRight'] ? 1 : 0) -
    (input.keys['a'] || input.keys['A'] || input.keys['ArrowLeft'] ? 1 : 0);
  const steerUD =
    (input.keys['w'] || input.keys['W'] || input.keys['ArrowUp'] ? 1 : 0) -
    (input.keys['s'] || input.keys['S'] || input.keys['ArrowDown'] ? 1 : 0);
  const joyX = Math.max(-1, Math.min(1, Number((input.joyX + steerLR).toFixed(2))));
  const joyZ = Math.max(-1, Math.min(1, Number((input.joyZ + steerUD).toFixed(2))));
  const sprint = !!(input.sprint || input.keys['Shift']);
  const sig = `${joyX}|${joyZ}|${sprint ? 1 : 0}|${steerLR}|${steerUD}`;
  if (!force && sig === lastNetInputSig) return;
  lastNetInputSig = sig;
  net.send({ type: 'input', joyX, joyZ, sprint, steerLR, steerUD });
}

function dispatchAction(action: 'shoot' | 'hunt' | 'slap' | 'boost' | 'feint' | 'turbo'): void {
  sound.unlock();
  if (onlineMode) {
    net.send({ type: 'action', action });
    return;
  }
  if (action === 'shoot') engine.fire(localPlayerId, 'shot');
  else if (action === 'hunt') engine.fire(localPlayerId, 'hunt');
  else if (action === 'slap') engine.slap(localPlayerId);
  else if (action === 'boost') engine.triggerShotBoost(localPlayerId);
  else if (action === 'feint') engine.triggerShotFeint(localPlayerId);
  else if (action === 'turbo') engine.triggerHuntTurbo(localPlayerId);
}

shootBtn.addEventListener('click', () => dispatchAction('shoot'));
huntBtn.addEventListener('click', () => dispatchAction('hunt'));
slapBtn.addEventListener('click', () => dispatchAction('slap'));

skillBoostBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const air = engine.airBall(localPlayerId);
  if (air?.kind === 'hunt') dispatchAction('turbo');
  else if (air?.kind === 'shot') dispatchAction('boost');
});

skillBrakeBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  dispatchAction('feint');
});

// Ground Hold-Screen-to-Sprint pointer tracker (mobile & touch: hold anywhere on court while in Ground Mode!)
const groundSprintPointers = new Set<number>();

function clearGroundScreenSprint(): void {
  if (groundSprintPointers.size > 0 || input.sprint) {
    groundSprintPointers.clear();
    input.sprint = false;
    flushNetInput();
  }
}

// Virtual Joystick
let joyPointerId: number | null = null;
function updateJoystick(e: PointerEvent): void {
  const rect = joyEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  const dx = e.clientX - cx;
  const dy = e.clientY - cy;
  const dist = Math.hypot(dx, dy);
  const clamped = Math.min(maxR, dist);
  const nx = dist > 0.01 ? dx / dist : 0;
  const ny = dist > 0.01 ? dy / dist : 0;
  input.joyX = (nx * clamped) / maxR;
  input.joyZ = (-ny * clamped) / maxR;
  knobEl.style.transform = `translate(${nx * clamped}px, ${ny * clamped}px)`;
}

joyEl.addEventListener('pointerdown', (e) => {
  sound.unlock();
  joyPointerId = e.pointerId;
  joyEl.setPointerCapture(e.pointerId);
  updateJoystick(e);
  flushNetInput();
});
joyEl.addEventListener('pointermove', (e) => {
  if (joyPointerId === e.pointerId) updateJoystick(e);
});
const resetJoy = (e: PointerEvent) => {
  if (joyPointerId !== e.pointerId) return;
  joyPointerId = null;
  input.joyX = 0;
  input.joyZ = 0;
  knobEl.style.transform = '';
  flushNetInput();
};
joyEl.addEventListener('pointerup', resetJoy);
joyEl.addEventListener('pointercancel', resetJoy);

// 3D Ball Touch/Mouse Steering
interface DragState {
  id: number;
  x: number;
  y: number;
  sx: number;
  sy: number;
  t: number;
  moved: boolean;
}
let drag: DragState | null = null;
let lastTap: { t: number; x: number; y: number } | null = null;

glCanvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  if (engine.demo) return;
  const a = engine.airBall(localPlayerId);

  // Ground Mode: holding anywhere on screen activates SPRINT (does NOT activate during Shoot or Hunt!)
  if (!a) {
    groundSprintPointers.add(e.pointerId);
    input.sprint = true;
    try {
      glCanvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    flushNetInput();
    return;
  }

  // Air Mode (Shoot / Hunt): steer ball & 2-finger boost/turbo
  clearGroundScreenSprint();

  if (drag && drag.id !== e.pointerId) {
    if (a.kind === 'shot') {
      dispatchAction('boost');
      drag.moved = true;
      lastTap = null;
    } else if (a.kind === 'hunt') {
      dispatchAction('turbo');
      drag.moved = true;
    }
    return;
  }

  drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    sx: e.clientX,
    sy: e.clientY,
    t: performance.now(),
    moved: false,
  };
  glCanvas.setPointerCapture(e.pointerId);
});

glCanvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const a = engine.airBall(localPlayerId);
  if (!a) return;

  if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 10) {
    drag.moved = true;
    lastTap = null;
  }

  const dx = e.clientX - drag.x;
  drag.x = e.clientX;
  drag.y = e.clientY;

  if (a.kind === 'shot') {
    const tx = e.clientX - drag.sx;
    const ty = e.clientY - drag.sy;
    if (Math.hypot(tx, ty) < 12) return;
    const targetAng = Math.atan2(ty / (15 / Math.hypot(8, 15)), tx);
    if (onlineMode) net.send({ type: 'steer_shot', angle: targetAng });
    else engine.steerShotTowardAngle(targetAng, localPlayerId);
  } else if (a.kind === 'hunt') {
    if (onlineMode) {
      engine.playerBanks[localPlayerId] = Math.max(
        -0.38,
        Math.min(0.38, (engine.playerBanks[localPlayerId] ?? 0) + dx * 0.0032)
      );
      net.send({ type: 'steer_hunt', delta: dx });
    } else {
      engine.steerHuntDelta(dx, localPlayerId);
    }
  }
});

glCanvas.addEventListener('pointerup', (e) => {
  if (groundSprintPointers.has(e.pointerId)) {
    groundSprintPointers.delete(e.pointerId);
    if (groundSprintPointers.size === 0) {
      input.sprint = false;
      flushNetInput();
    }
  }
  if (!drag || drag.id !== e.pointerId) return;
  const a = engine.airBall(localPlayerId);
  if (!drag.moved && performance.now() - drag.t < 260 && a?.kind === 'shot') {
    const now = performance.now();
    if (
      lastTap &&
      now - lastTap.t < 330 &&
      Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 70
    ) {
      dispatchAction('feint');
      lastTap = null;
    } else {
      lastTap = { t: now, x: e.clientX, y: e.clientY };
    }
  } else {
    lastTap = null;
  }
  drag = null;
});

glCanvas.addEventListener('pointercancel', (e) => {
  if (groundSprintPointers.has(e.pointerId)) {
    groundSprintPointers.delete(e.pointerId);
    if (groundSprintPointers.size === 0) {
      input.sprint = false;
      flushNetInput();
    }
  }
  if (drag?.id === e.pointerId) {
    drag = null;
    lastTap = null;
  }
});

// Keyboard Controls (PC Sprint = Shift, with immediate WS input flush!)
window.addEventListener('keydown', (e) => {
  if ((document.activeElement as HTMLElement)?.tagName === 'INPUT') return;

  input.keys[e.key] = true;
  flushNetInput();

  if (engine.demo) {
    if (e.code === 'Enter') startSoloMatch();
    return;
  }

  sound.unlock();
  if (e.code === 'Space' && !e.repeat) {
    e.preventDefault();
    const air = engine.airBall(localPlayerId);
    if (air?.kind === 'hunt') dispatchAction('turbo');
    else if (!air) dispatchAction('shoot');
  }
  if ((e.key === 'e' || e.key === 'E') && !e.repeat) dispatchAction('hunt');
  if ((e.key === 'q' || e.key === 'Q') && !e.repeat) dispatchAction('slap');
  if ((e.key === 'f' || e.key === 'F') && !e.repeat) {
    const air = engine.airBall(localPlayerId);
    if (air?.kind === 'hunt') dispatchAction('turbo');
    else dispatchAction('boost');
  }
  if ((e.key === 'g' || e.key === 'G') && !e.repeat) dispatchAction('feint');
});

window.addEventListener('keyup', (e) => {
  input.keys[e.key] = false;
  flushNetInput();
});

function handleResize(): void {
  scene3d.resize();
  overlay2d.resize();
}
window.addEventListener('resize', handleResize);
handleResize();

let shownWinModal = false;

function playAudioForEvents(events: ReturnType<GameEngine['drainEvents']>): void {
  for (const ev of events) {
    const isLocal = ev.actorId === localPlayerId;
    switch (ev.type) {
      case 'launch_shot':
        if (isLocal) sound.playLaunch(false);
        break;
      case 'launch_hunt':
        if (isLocal) sound.playLaunch(true);
        break;
      case 'score_basket':
        sound.playBasket(isLocal);
        break;
      case 'score_hunt':
        sound.playHuntHit(isLocal);
        break;
      case 'slap_hit':
        sound.playSlapHit();
        break;
      case 'slap_whiff':
        if (isLocal) sound.playSlapWhiff();
        break;
      case 'enraged_start':
        sound.playEnraged();
        break;
      case 'bonk_player':
        sound.playSoftBump();
        break;
      case 'bonk_ball':
        sound.playBonk(ev.intensity ?? 1);
        break;
      case 'floor_bounce':
        sound.playBounce(ev.intensity ?? 4);
        break;
      case 'rim_bounce':
        sound.playRim();
        break;
      case 'maneuver_boost':
        if (isLocal) sound.playBoost();
        break;
      case 'maneuver_feint':
        if (isLocal) sound.playFeint();
        break;
      case 'maneuver_turbo':
        if (isLocal) sound.playTurbo();
        break;
      case 'powerup_pickup':
        if (ev.powerUp && (isLocal || ev.powerUp === 'freeze')) sound.playPowerUp(ev.powerUp);
        break;
      case 'halo_zap':
      case 'halo_deflect':
        sound.playHaloDeflect();
        break;
      case 'win':
        sound.playWin(isLocal);
        break;
    }
  }
}

function updateHud(): void {
  const t = i18n.t;
  rebuildScoreboard();
  renderCourtPill();

  for (let i = 0; i < engine.players.length; i++) {
    if (scoreCardValueEls[i]) {
      scoreCardValueEls[i].textContent = String(engine.players[i].score);
    }
  }

  const localAir = engine.demo ? undefined : engine.airBall(localPlayerId);
  const pLocal = engine.players[localPlayerId];
  document.body.classList.toggle('hunter', localAir?.kind === 'hunt');

  if (localAir) {
    const left = Math.max(0, Math.ceil(TUNING.flightMaxTime - localAir.t));
    modePillEl.textContent = `${localAir.kind === 'hunt' ? t.modeHunt : t.modeShot} · ${left}s`;
  } else {
    modePillEl.textContent = t.modeCourt;
  }

  if (!engine.demo && pLocal) {
    if (localAir) clearGroundScreenSprint();
    leftControlsEl.style.visibility = localAir ? 'hidden' : 'visible';
    actionsEl.style.visibility = localAir ? 'hidden' : 'visible';

    const stamPct = Math.max(0, Math.min(100, (pLocal.stamina / TUNING.staminaMax) * 100));
    staminaFillEl.style.width = `${stamPct.toFixed(1)}%`;
    staminaFillEl.classList.toggle('exhausted', pLocal.staminaExhausted);
    staminaWrapEl.classList.toggle('sprinting', pLocal.sprinting);

    const canS = engine.canShoot(localPlayerId);
    const canH = engine.canHunt(localPlayerId);
    const canSlapNow = engine.canSlap(localPlayerId);

    shootBtn.disabled = !canS;
    huntBtn.disabled = !canH;
    slapBtn.disabled = !canSlapNow;

    shootBtn.classList.toggle('pulse-ready', canS);
    huntBtn.classList.toggle('pulse-ready', canH);
    slapBtn.classList.toggle('pulse-ready', canSlapNow);

    if (pLocal.enragedTimer > 0) {
      slapSubEl.textContent = '∞';
    } else if (pLocal.slapCooldown > 0.05) {
      slapSubEl.textContent = `${Math.ceil(pLocal.slapCooldown)}s`;
    } else {
      slapSubEl.textContent = 'Q';
    }

    let hintText = '';
    if (engine.statusBannerTimer > 0 && engine.statusBanner) {
      hintText =
        (t as unknown as Record<string, string>)[engine.statusBanner] || engine.statusBanner;
    } else if (!localAir) {
      if (pLocal.stunTimer > 0) hintText = t.hintStunned;
      else if (pLocal.frozenTimer > 0) hintText = t.hintFrozen;
      else if (canS) hintText = t.hintShootReady;
      else if (engine.heldBall(localPlayerId)) hintText = t.hintMoveOutside;
      else hintText = t.hintGetBall;
    }
    hintEl.style.display = hintText ? 'block' : 'none';
    hintEl.textContent = hintText;

    if (localAir) {
      skillsEl.style.display = 'flex';
      if (localAir.kind === 'hunt') {
        skillBoostBtn.textContent = `🚀 ${t.skillTurbo}`;
        skillBoostBtn.disabled = localAir.huntTurboUsed;
        skillBrakeBtn.style.display = 'none';
        chargesEl.textContent = t.chargesHunt(localAir.huntTurboUsed ? 0 : 1);
      } else {
        skillBoostBtn.textContent = `⚡ ${t.skillBoost}`;
        skillBoostBtn.disabled = localAir.boostUsed || localAir.feintTime > 0;
        skillBrakeBtn.style.display = 'inline-block';
        skillBrakeBtn.textContent = `🛑 ${t.skillBrake}`;
        skillBrakeBtn.disabled = localAir.feintUsed || localAir.boostTime > 0;
        chargesEl.textContent = t.chargesShot(
          localAir.boostUsed ? 0 : 1,
          localAir.feintUsed ? 0 : 1
        );
      }
    } else {
      skillsEl.style.display = 'none';
    }

    const activePills: Array<{ icon: string; name: string; color: string; pct: number }> = [];
    const lightLeft = Math.max(pLocal.lightningTimer, localAir?.lightningTimer ?? 0);
    const haloLeft = Math.max(pLocal.haloTimer, localAir?.haloTimer ?? 0);
    const freezeLeft = Math.max(pLocal.frozenTimer, localAir?.frozenTimer ?? 0);

    if (pLocal.enragedTimer > 0) {
      activePills.push({
        icon: '🤬',
        name: t.enragedName,
        color: '#ff3333',
        pct: Math.min(100, (pLocal.enragedTimer / TUNING.enragedDuration) * 100),
      });
    }

    if (lightLeft > 0) {
      activePills.push({
        icon: POWERUP_META.lightning.icon,
        name: t.powerUpNames.lightning,
        color: POWERUP_META.lightning.hex,
        pct: Math.min(100, (lightLeft / TUNING.lightningDuration) * 100),
      });
    }
    if (haloLeft > 0) {
      activePills.push({
        icon: POWERUP_META.halo.icon,
        name: t.powerUpNames.halo,
        color: POWERUP_META.halo.hex,
        pct: Math.min(100, (haloLeft / TUNING.haloDuration) * 100),
      });
    }
    if (freezeLeft > 0) {
      activePills.push({
        icon: POWERUP_META.freeze.icon,
        name: t.powerUpNames.freeze,
        color: POWERUP_META.freeze.hex,
        pct: Math.min(100, (freezeLeft / TUNING.freezeDuration) * 100),
      });
    }

    powerupHudEl.innerHTML = activePills
      .map(
        (p) => `<div class="pu-pill" style="border-color:${p.color}">
          <span>${p.icon} ${p.name}</span>
          <div class="pu-bar"><div class="pu-bar-fill" style="width:${p.pct.toFixed(0)}%;background:${p.color}"></div></div>
        </div>`
      )
      .join('');
  }

  if (engine.winner !== null && !shownWinModal) {
    shownWinModal = true;
    const winPlayer = engine.players[engine.winner];
    resultCrownEl.textContent = engine.winner === localPlayerId ? '🏆' : '🎉';
    resultTitleEl.textContent = t.winText(winPlayer?.name ?? t.bot(engine.winner));
    const ranked = [...engine.players].sort((a, b) => b.score - a.score);
    resultScoresEl.innerHTML = ranked
      .map((p) => {
        const shirtHex = p.appearance?.shirtColor || '#48dcff';
        return `<div class="result-row" style="border-left-color:${shirtHex}">
          <span>${p.name}</span>
          <span>${p.score} ${t.pointsShort}</span>
        </div>`;
      })
      .join('');

    const canRematch = !onlineMode || (!!currentLobby && currentLobby.hostId === net.clientId);
    replayBtn.style.display = canRematch ? 'block' : 'none';
    resultEl.style.display = 'block';
  } else if (engine.winner === null) {
    shownWinModal = false;
  }
}

// --- MAIN LOOP ---
let lastTime = performance.now();
let netInputAccum = 0;

function loop(now: number): void {
  const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const sec = now / 1000;

  if (onlineMode) {
    netInputAccum += dt;
    if (netInputAccum >= 0.025) {
      netInputAccum = 0;
      flushNetInput(false);
    }
    // Smooth 60fps visual extrapolation between server snapshots!
    engine.extrapolateVisual(dt);
    engine.playerBanks[localPlayerId] =
      (engine.playerBanks[localPlayerId] ?? 0) * Math.pow(0.06, dt);
    engine.shakeEnergy = Math.max(0, engine.shakeEnergy - dt * 2.4);
  } else {
    engine.step(dt, input);
    const events = engine.drainEvents();
    if (events.length) {
      playAudioForEvents(events);
      scene3d.handleEvents(events);
      overlay2d.pushEvents(events, engine, localPlayerId, i18n);
    }
  }

  scene3d.render(engine, localPlayerId, dt, sec);
  overlay2d.render(engine, scene3d, localPlayerId, i18n, dt, sec);
  updateHud();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
