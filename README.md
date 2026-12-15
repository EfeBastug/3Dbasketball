# Basket Düello 3D

Stylized 3D 2–4 player online & solo arcade basketball duel game built with **Three.js + TypeScript + Vite + WebSockets + Capacitor** (Web + Android).

## Features
- **4 Randomized 3D Stylized Courts**: Every match picks a random 3D arena — **Sunset Rooftop**, **Tropical Island Pier**, **Neon Cyber Dome**, or **Moon Crater Court**.
- **Sprint & Stamina**: Hold anywhere on the screen in Ground mode on mobile (or `Shift` on PC) for a burst of ground speed with an auto-refilling stamina bar (does not affect flying balls).
- **Giant Empty-Hand Slap (`Q` / `👋`)**: Extended-range cartoon giant slap (10s cooldown, usable only when empty-handed) that knocks the basketball out of a rival's hands and **stuns them for 1 second**.
- **Enraged State (`🤬 #!%!`)**: If your shots get hunted out of the air 3 times, you turn furious red for **10 seconds** with super speed (both on court and in 3D ball flight), **unlimited slaps**, and a comic swear speech bubble!
- **Online Multiplayer Rooms & Modular Customizer**: 2–4 player rooms with shareable codes & `?room=XXXX` invite links, custom usernames, **modular Hat / Visor / Skin / Shirt / Shorts / Shoes customizer** with saved looks alongside presets, and 6 ball skins.
- **Random Power-Ups (Every 10–30s)**: **❄️ Freeze**, **⚡ Lightning**, and **😇 Halo** spawn randomly on the court or mid-air every 10–30 seconds.
- **Bilingual UI**: Instant **Turkish (TR)** / **English (EN)** switch.

## Local Development
To play **Solo vs Bots**:
```bash
npm install
npm run dev
```

To test **Online Multiplayer** locally across multiple browser tabs/devices, run both terminals:
```bash
# Terminal 1 — Multiplayer WebSocket + HTTP server (port 3001)
npm run dev:server

# Terminal 2 — Vite frontend (port 5173, proxies /ws -> :3001)
npm run dev
```

Or build and run the unified production server locally:
```bash
npm run build
npm start        # Opens full web game + WebSocket multiplayer on http://localhost:3001
```

## Hosting Over the Internet

This repo serves **both** the web game (`dist/`) and the multiplayer WebSocket server (`/ws`) from a single Node container (`Dockerfile`), so you only deploy one service.

### Option A: Railway (Easiest — 2 minutes)
1. Push this folder to a GitHub repository.
2. Go to [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub repo** → select your repo.
3. Railway automatically detects [railway.json](railway.json) and [Dockerfile](Dockerfile), builds the app, and starts it. Every future `git push` automatically rebuilds & redeploys!
4. **Lower Ping Tip:** In Railway → Service **Settings → Deploy → Region**, choose the region closest to your players (e.g., **EU West / Amsterdam** for Europe & Turkey instead of the default US West).
5. In your Railway service → **Settings → Networking → Generate Domain**.
6. Share that `https://your-app.up.railway.app` link with friends! WebSockets (`wss://`) work automatically on the same domain.

### Option B: Fly.io (CLI deploy, global regions)
1. Install `flyctl` and sign in:
   ```bash
   fly auth login
   ```
2. Edit `app = "basket-duello-3d"` in [fly.toml](fly.toml) to your own unique app name (or run `fly launch --no-deploy`).
3. Deploy:
   ```bash
   fly deploy
   ```
4. Open `https://<your-app-name>.fly.dev` and share with friends!
   > Note: Because rooms are kept in server memory, keep Fly.io scaled to **1 machine** (`fly scale count 1`) so all players land in the same room registry.

## Android Release (Capacitor)
1. Deploy your server to Railway or Fly.io first (if you want online multiplayer on Android).
2. Build & sync Android:
   ```bash
   VITE_SERVER_URL=https://your-app.up.railway.app npm run cap:sync
   npm run cap:open
   ```
   *(Players can also enter or change the Server URL anytime inside the in-game **Skins & Name → Server URL** dropdown.)*
