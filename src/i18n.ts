import type {
  BallSkinId,
  CharacterSkinId,
  CourtThemeId,
  HatStyle,
  Lang,
  PowerUpType,
  VisorStyle,
} from './types';

export interface Strings {
  title: string;
  tagline: string;
  playerCountLabel: string;
  you: string;
  bot: (n: number) => string;
  modeCourt: string;
  modeShot: string;
  modeHunt: string;
  btnShoot: string;
  btnHunt: string;
  btnSlap: string;
  btnSprint: string;
  btnStart: string;
  btnReplay: string;
  btnBackMenu: string;
  soundOn: string;
  soundOff: string;
  staminaLabel: string;
  hintShootReady: string;
  hintMoveOutside: string;
  hintGetBall: string;
  hintSwipeSteer: string;
  hintHuntSwipe: string;
  hintOutOfBounds: string;
  hintFlightExpired: string;
  hintInsideLine: string;
  hintFrozen: string;
  hintStunned: string;
  hintSlapEmptyOnly: string;
  enragedName: string;
  calloutEnraged: string;
  calloutStun: string;
  skillBoost: string;
  skillBrake: string;
  skillTurbo: string;
  chargesShot: (boostLeft: number, brakeLeft: number) => string;
  chargesHunt: (turboLeft: number) => string;
  winText: (name: string) => string;
  calloutBasket: string;
  calloutHit: string;
  calloutBonk: string;
  calloutSlap: string;
  calloutHaloZap: string;
  calloutHaloDeflect: string;
  calloutFreeze: string;
  calloutLightning: string;
  calloutHalo: string;
  targetAligned: string;
  targetTrack: string;
  targetNone: string;
  radarTitle: string;
  radarBehind: string;
  radarOffscreen: string;
  pointsShort: string;
  camAction: string;
  powerUpNames: Record<PowerUpType, string>;
  powerUpDesc: Record<PowerUpType, string>;
  courtNames: Record<CourtThemeId, string>;
  charSkinNames: Record<CharacterSkinId, string>;
  ballSkinNames: Record<BallSkinId, string>;
  hatNames: Record<HatStyle, string>;
  visorNames: Record<VisorStyle, string>;
  presetsAndSavedLabel: string;
  saveLookBtn: string;
  saveLookPlaceholder: string;
  partHat: string;
  partVisor: string;
  partSkin: string;
  partShirt: string;
  partShorts: string;
  partShoes: string;
  savedTag: string;
  // Menu / Customization / Multiplayer Lobby
  tabSolo: string;
  tabMulti: string;
  tabCustomize: string;
  usernameLabel: string;
  usernamePlaceholder: string;
  charSkinLabel: string;
  ballSkinLabel: string;
  createRoom: string;
  joinRoom: string;
  roomCodePlaceholder: string;
  publicRoomsTitle: string;
  noPublicRooms: string;
  refreshRooms: string;
  connecting: string;
  serverOffline: string;
  roomCodeLabel: string;
  copyCode: string;
  copied: string;
  leaveRoom: string;
  startMatch: string;
  waitingHost: string;
  fillBotsLabel: string;
  hostTag: string;
  readyTag: string;
  botTag: string;
  waitingOthers: string;
  courtRandomNote: string;
  rules: Array<{ icon: string; title: string; desc: string }>;
}

const TR: Strings = {
  title: 'BASKET DÜELLO 3D',
  tagline: 'Komik fizikli online 3D sokak basketi! Şut çek, havada avla, tokat at, güçlendirici kap!',
  playerCountLabel: 'Oyuncu Sayısı',
  you: 'SEN',
  bot: (n) => `BOT ${n}`,
  modeCourt: 'SAHA',
  modeShot: 'BASKET',
  modeHunt: 'AVCI',
  btnShoot: 'BASKET',
  btnHunt: 'AVLA',
  btnSlap: 'TOKAT',
  btnSprint: 'KOŞ',
  btnStart: 'OYUNA BAŞLA',
  btnReplay: 'TEKRAR OYNA',
  btnBackMenu: 'MENÜYE DÖN',
  soundOn: 'SES AÇ',
  soundOff: 'SES KAPAT',
  staminaLabel: 'ENERJİ',
  hintShootReady: 'Hazır! BASKET (+2) at veya rakip topu AVLA (+1)',
  hintMoveOutside: '36 m çizgisinin gerisine çık ve BASKET at!',
  hintGetBall: 'Boş topa koş veya rakibe TOKAT (Q) atıp topunu düşür!',
  hintSwipeSteer: 'Kaydırarak (veya WASD) topu yönlendir!',
  hintHuntSwipe: 'Sağa/sola kaydırarak (veya A/D) nişan al ve vur!',
  hintOutOfBounds: 'Saha dışı • uçuş sona erdi',
  hintFlightExpired: 'Uçuş süresi doldu!',
  hintInsideLine: 'Çizgi içi • 0 puan',
  hintFrozen: 'DONDUN! Buz eriyene kadar bekle!',
  hintStunned: 'SERSEMLEDİN! (1 sn)',
  hintSlapEmptyOnly: 'Tokat sadece elin boşken kullanılır!',
  enragedName: 'ÖFKELİ',
  calloutEnraged: 'ÖFKELENDİ! #!%!',
  calloutStun: 'SERSEM!',
  skillBoost: 'HIZLAN',
  skillBrake: 'FREN',
  skillTurbo: 'TURBO ×1.5',
  chargesShot: (b, f) => `HIZLAN ${b}/1 · FREN ${f}/1 · 2 parmak / Çift dokun`,
  chargesHunt: (t) => `TURBO ${t}/1 · 2 parmak / F`,
  winText: (name) => `${name} KAZANDI!`,
  calloutBasket: 'BASKET!',
  calloutHit: 'İSABET!',
  calloutBonk: 'BONK!',
  calloutSlap: 'TOKAT!',
  calloutHaloZap: 'HALE ÇARPTI!',
  calloutHaloDeflect: 'HALE SAVUNMASI!',
  calloutFreeze: 'BUZ KÜPÜ!',
  calloutLightning: 'YILDIRIM HIZI!',
  calloutHalo: 'ALTIN HALE!',
  targetAligned: 'HEDEF HİZADA',
  targetTrack: 'HEDEFİ TAKİP ET',
  targetNone: 'HEDEF YOK',
  radarTitle: 'RADAR',
  radarBehind: 'ARKANDA',
  radarOffscreen: 'GÖRÜŞ DIŞI',
  pointsShort: 'PUAN',
  camAction: 'AKSİYON KAM / 3D',
  powerUpNames: {
    freeze: 'DONDUR',
    lightning: 'YILDIRIM',
    halo: 'HALE',
  },
  powerUpDesc: {
    freeze: 'Rakipleri buz küpüne hapseder ve toplarını yavaşlatır.',
    lightning: 'Oyuncunu ve 3D topunu süper hızlandırır!',
    halo: 'Topuna altın aura verir: yakındaki topları çarpar/savurur!',
  },
  courtNames: {
    rooftop: '🌅 Gün Batımı Terası',
    island: '🏝️ Tropik İskele',
    cyber: '🌆 Neon Siber Arena',
    moon: '🌙 Ay Krateri Sahası',
  },
  charSkinNames: {
    street: 'Sokak Yıldızı',
    chill: 'Bereli',
    mint: 'Nane Şapka',
    cyber: 'Siber Vizör',
    fisher: 'Balıkçı',
    king: 'Smaç Kralı',
  },
  ballSkinNames: {
    classic: 'Klasik',
    neon: 'Neon Plazma',
    galaxy: 'Galaksi',
    gold: 'Altın Kupa',
    melon: 'Karpuz',
    beach: 'Plaj Topu',
  },
  hatNames: {
    none: 'Yok',
    headband: 'Bandana',
    beanie: 'Bere',
    cap: 'Şapka',
    bucket: 'Balıkçı',
    crown: 'Taç',
  },
  visorNames: {
    none: 'Yok',
    sport: 'Spor Vizör',
    cyber: 'Siber Vizör',
    shades: 'Gözlük',
  },
  presetsAndSavedLabel: 'Hazır & Kayıtlı Kostümler',
  saveLookBtn: '💾 Kaydet',
  saveLookPlaceholder: 'Kostüm adı...',
  partHat: 'Şapka',
  partVisor: 'Vizör',
  partSkin: 'Ten',
  partShirt: 'Forma',
  partShorts: 'Şort',
  partShoes: 'Ayakkabı',
  savedTag: 'ÖZEL',
  tabSolo: '🤖 Tek / Botlar',
  tabMulti: '🌐 Online Oda',
  tabCustomize: '🎨 Stil & İsim',
  usernameLabel: 'Kullanıcı Adı',
  usernamePlaceholder: 'Adını yaz...',
  charSkinLabel: 'Karakter Kostümü',
  ballSkinLabel: 'Top Görünümü',
  createRoom: 'YENİ ODA KUR',
  joinRoom: 'ODAYA KATIL',
  roomCodePlaceholder: 'ODA KODU',
  publicRoomsTitle: 'Açık Odalar',
  noPublicRooms: 'Şu an açık oda yok — hemen bir oda kur!',
  refreshRooms: 'Yenile',
  connecting: 'Sunucuya bağlanıyor...',
  serverOffline: 'Online sunucu çevrimdışı (npm run dev:server başlatın veya deploy edin).',
  roomCodeLabel: 'Oda Kodu',
  copyCode: 'Kopyala',
  copied: 'Kopyalandı!',
  leaveRoom: 'Odadan Çık',
  startMatch: 'MAÇI BAŞLAT',
  waitingHost: 'Oda sahibinin başlatması bekleniyor...',
  fillBotsLabel: 'Boş yerleri botla doldur',
  hostTag: 'KURUCU',
  readyTag: 'HAZIR',
  botTag: 'BOT',
  waitingOthers: 'En az 2 oyuncu gerekli (veya botları aç).',
  courtRandomNote: 'Her maçta 4 farklı 3D sahadan biri rastgele seçilir!',
  rules: [
    { icon: '💨', title: 'Koş (Ekrana Basılı Tut / Shift)', desc: 'Sahada ekrana basılı tut (PC: Shift) depar at; enerji dolar!' },
    { icon: '👋', title: 'Dev Tokat (Q · 10 sn)', desc: 'Elin boşken uzun menzilli tokat at: topu düşürür + 1 sn sersemletir!' },
    { icon: '🏀', title: 'BASKET (+2) & AVLA (+1)', desc: '36 m gerisinden at veya hızlı 3D avcı topuyla havada vur!' },
    { icon: '🤬', title: 'Öfke & Güçlendiriciler', desc: 'Topun 3 kez avlanırsa 10 sn ÖFKELİ olursun! Her 10-30 sn güçlendirici!' },
  ],
};

const EN: Strings = {
  title: 'BASKET DUEL 3D',
  tagline: 'Goofy-physics online 3D streetball chaos! Shoot, snipe mid-air, slap rivals & grab rare power-ups!',
  playerCountLabel: 'Players',
  you: 'YOU',
  bot: (n) => `BOT ${n}`,
  modeCourt: 'COURT',
  modeShot: 'SHOOT',
  modeHunt: 'HUNTER',
  btnShoot: 'SHOOT',
  btnHunt: 'HUNT',
  btnSlap: 'SLAP',
  btnSprint: 'SPRINT',
  btnStart: 'PLAY SOLO',
  btnReplay: 'PLAY AGAIN',
  btnBackMenu: 'MAIN MENU',
  soundOn: 'SOUND ON',
  soundOff: 'MUTE',
  staminaLabel: 'STAMINA',
  hintShootReady: 'Ready! SHOOT (+2) from outside the arc or HUNT (+1)!',
  hintMoveOutside: 'Step behind the 36m arc to SHOOT!',
  hintGetBall: 'Grab a loose ball or SLAP (Q) a rival to knock theirs loose!',
  hintSwipeSteer: 'Drag/swipe (or WASD) to steer your 3D ball!',
  hintHuntSwipe: 'Swipe left/right (or A/D) to aim & snipe!',
  hintOutOfBounds: 'Out of bounds • flight ended',
  hintFlightExpired: 'Flight time expired!',
  hintInsideLine: 'Inside the arc • 0 pts',
  hintFrozen: 'FROZEN! Thawing out...',
  hintStunned: 'STUNNED! (1s)',
  hintSlapEmptyOnly: 'Slap only works with empty hands!',
  enragedName: 'ENRAGED',
  calloutEnraged: 'ENRAGED! #!%!',
  calloutStun: 'STUNNED!',
  skillBoost: 'BOOST',
  skillBrake: 'BRAKE',
  skillTurbo: 'TURBO ×1.5',
  chargesShot: (b, f) => `BOOST ${b}/1 · BRAKE ${f}/1 · 2-finger / Double-tap`,
  chargesHunt: (t) => `TURBO ${t}/1 · 2-finger / F`,
  winText: (name) => `${name} WINS!`,
  calloutBasket: 'SWISH!',
  calloutHit: 'SNIPED!',
  calloutBonk: 'BONK!',
  calloutSlap: 'SLAP!',
  calloutHaloZap: 'HALO ZAP!',
  calloutHaloDeflect: 'HALO DEFLECT!',
  calloutFreeze: 'DEEP FREEZE!',
  calloutLightning: 'LIGHTNING!',
  calloutHalo: 'GOLDEN HALO!',
  targetAligned: 'LOCKED ON',
  targetTrack: 'TRACK TARGET',
  targetNone: 'NO TARGET',
  radarTitle: 'RADAR',
  radarBehind: 'BEHIND YOU',
  radarOffscreen: 'OFF-SCREEN',
  pointsShort: 'PTS',
  camAction: 'ACTION CAM / 3D',
  powerUpNames: {
    freeze: 'FREEZE',
    lightning: 'LIGHTNING',
    halo: 'HALO',
  },
  powerUpDesc: {
    freeze: 'Traps rival players in giant ice cubes & chills their flying balls!',
    lightning: 'Supercharges your speed on the court and in 3D ball flight!',
    halo: 'Wraps your ball in a golden shockwave aura that smacks nearby balls!',
  },
  courtNames: {
    rooftop: '🌅 Sunset Rooftop',
    island: '🏝️ Tropical Island Pier',
    cyber: '🌆 Neon Cyber Dome',
    moon: '🌙 Moon Crater Court',
  },
  charSkinNames: {
    street: 'Street Ace',
    chill: 'Cozy Beanie',
    mint: 'Mint Cap',
    cyber: 'Cyber Visor',
    fisher: 'Bucket Fisher',
    king: 'Dunk King',
  },
  ballSkinNames: {
    classic: 'Classic',
    neon: 'Neon Plasma',
    galaxy: 'Galaxy',
    gold: 'Gold Trophy',
    melon: 'Watermelon',
    beach: 'Beach Ball',
  },
  hatNames: {
    none: 'None',
    headband: 'Headband',
    beanie: 'Beanie',
    cap: 'Cap',
    bucket: 'Bucket',
    crown: 'Crown',
  },
  visorNames: {
    none: 'None',
    sport: 'Sport Visor',
    cyber: 'Cyber Visor',
    shades: 'Shades',
  },
  presetsAndSavedLabel: 'Presets & Saved Looks',
  saveLookBtn: '💾 Save',
  saveLookPlaceholder: 'Custom look name...',
  partHat: 'Hat',
  partVisor: 'Visor',
  partSkin: 'Skin',
  partShirt: 'Shirt',
  partShorts: 'Shorts',
  partShoes: 'Shoes',
  savedTag: 'CUSTOM',
  tabSolo: '🤖 Solo vs Bots',
  tabMulti: '🌐 Online Room',
  tabCustomize: '🎨 Skins & Name',
  usernameLabel: 'Username',
  usernamePlaceholder: 'Enter username...',
  charSkinLabel: 'Character Skin',
  ballSkinLabel: 'Ball Skin',
  createRoom: 'CREATE ROOM',
  joinRoom: 'JOIN ROOM',
  roomCodePlaceholder: 'ROOM CODE',
  publicRoomsTitle: 'Open Rooms',
  noPublicRooms: 'No open rooms right now — create one!',
  refreshRooms: 'Refresh',
  connecting: 'Connecting to server...',
  serverOffline: 'Multiplayer server offline (run `npm run dev:server` locally or deploy to Railway/Fly.io).',
  roomCodeLabel: 'Room Code',
  copyCode: 'Copy',
  copied: 'Copied!',
  leaveRoom: 'Leave Room',
  startMatch: 'START MATCH',
  waitingHost: 'Waiting for host to start...',
  fillBotsLabel: 'Fill empty slots with bots',
  hostTag: 'HOST',
  readyTag: 'READY',
  botTag: 'BOT',
  waitingOthers: 'Need at least 2 players (or enable bots).',
  courtRandomNote: 'One of 4 stylized 3D courts is picked randomly every match!',
  rules: [
    { icon: '💨', title: 'Sprint (Hold Screen / Shift)', desc: 'Hold screen on court (PC: Shift) to sprint with refilling stamina!' },
    { icon: '👋', title: 'Giant Slap (Q · 10s CD)', desc: 'Empty-hand long-range giant slap knocks balls loose + 1s stun!' },
    { icon: '🏀', title: 'SHOOT (+2) & HUNT (+1)', desc: 'Launch from 36m or snipe rival balls with a fast 3D hunter!' },
    { icon: '🤬', title: 'Enraged & Power-Ups', desc: 'Get hunted 3 times → 10s RAGE (fast + unlimited slaps)! Power-ups every 10-30s!' },
  ],
};

const STORAGE_KEY = 'basket_duello_lang';

export class I18n {
  private lang: Lang;
  private listeners: Array<(lang: Lang) => void> = [];

  constructor() {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {
      saved = null;
    }
    this.lang = saved === 'en' ? 'en' : 'tr';
    document.documentElement.lang = this.lang;
  }

  get current(): Lang {
    return this.lang;
  }

  get t(): Strings {
    return this.lang === 'en' ? EN : TR;
  }

  toggle(): Lang {
    this.setLang(this.lang === 'tr' ? 'en' : 'tr');
    return this.lang;
  }

  setLang(lang: Lang): void {
    if (this.lang === lang) return;
    this.lang = lang;
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore
    }
    this.listeners.forEach((fn) => fn(lang));
  }

  onChange(fn: (lang: Lang) => void): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((x) => x !== fn);
    };
  }
}
