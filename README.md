# Personal Systems — Portfolio & Interactive Web Suite

A modern, high-performance web application built with **React 19**, **TypeScript**, and **Vite**. The project combines an interactive card game with voice-acting bots, Firebase-authenticated online multiplayer scaffolding, WebRTC voice chat, a 3D casino simulation, and a real-time financial analytics dashboard.

---

## 📑 Table of Contents

- [Overview](#overview)
- [Architecture & Tech Stack](#architecture--tech-stack)
- [Core Features & Modules](#core-features--modules)
  - [1. Landing Hub & Dynamic Quotes](#1-landing-hub--dynamic-quotes)
  - [2. 3D Craps Game Simulation](#2-3d-craps-game-simulation)
  - [3. Stock Analysis & Financial Intelligence Dashboard](#3-stock-analysis--financial-intelligence-dashboard)
- [🎤 Nigerian Pidgin Voice System](#-nigerian-pidgin-voice-system)
- [🔐 Authentication & Online Multiplayer](#-authentication--online-multiplayer)
- [🎙️ Voice Chat](#️-voice-chat)
- [Project Directory Structure](#project-directory-structure)
- [Data Flow & API Integration](#data-flow--api-integration)
- [Getting Started & Installation](#getting-started--installation)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [Deployment](#deployment)
- [🗺️ Roadmap](#️-roadmap)

---

## 🌟 Overview

**Personal Systems** (by TABIT-LABs) delivers distinct, deeply-engineered applications unified within a single sleek interface:

1. **Whot Card Game**: Nigerian Pidgin variant with AI bot opponents, 78 pre-recorded voice lines, and a fully scaffolded online multiplayer and WebRTC voice chat pathway.
2. **Craps Casino Experience**: A physics-driven 3D dice roller featuring realistic table betting rules, audio feedback, and state-managed wagering mechanics.
3. **Stock Analysis Dashboard**: An institutional-grade market visualization hub providing OHLCV candlestick/line charts, fundamental metrics, multi-year income statements, valuation multiples, news feeds, and sentiment analysis.

---

## 🛠 Architecture & Tech Stack

- **Frontend Core**: [React 19](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Vite](https://vitejs.dev/)
- **Routing**: [React Router DOM v7](https://reactrouter.com/) with code splitting and lazy-loaded route views
- **Auth**: [Firebase](https://firebase.google.com/) Email/Password authentication with `onAuthStateChanged` context
- **Realtime**: [Socket.io-client](https://socket.io/) for matchmaking and game event transport
- **Voice**: WebRTC `RTCPeerConnection` audio-only streams with Socket.io signaling
- **3D Graphics & Physics**: [Three.js](https://threejs.org/) custom canvas-textured 3D dice engine & `@3d-dice/dice-box-threejs`
- **Data Visualization**: [Chart.js](https://www.chartjs.org/) & [react-chartjs-2](https://react-chartjs-2.js.org/)
- **Styling**: Modular CSS3 design system with custom CSS variables, dark-mode aesthetics, and responsive mobile-first layouts
- **Audio Engine**: Web Audio API with `HTMLAudioElement` fallback; preloaded `.webm` clips for bot speech

---

## 🚀 Core Features & Modules

### 1. Landing Hub & Dynamic Quotes
- **Hero Interface**: Fast navigation portal routing to all sub-apps.
- **Resilient Quote Engine**: Multi-tiered API fallback querying API Ninjas → Quotable → DummyJSON.

### 2. 3D Craps Game Simulation
- **Realistic Rules & Phases**:
  - **Come-Out Roll**: Natural 7/11 (Pass wins), Craps 2/3/12, Point establishment.
  - **Point Phase**: Hit Point wins, Seven Out loses, Proposition bets.
  - **Multi-Bets**: Field Bet, Place 6 & Place 8 paying 7:6.
- **3D Dice Roller Engine**: Custom Three.js renderer with physics and spatial rotation.
- **Audio Integration**: Dynamic SFX for dice, chips, win/loss feedback.

### 3. Stock Analysis & Financial Intelligence Dashboard
- **Live Market Watchlist**: Real-time quote polling, price deltas, volume tracking.
- **Advanced Charts**: Timeframe toggles (1M/6M/1Y/5Y/MAX), OHLCV, moving averages.
- **Fundamental & Valuation Breakdown**: P/E, EPS, YoY Growth, EV/EBITDA, P/B, P/S, PEG.
- **Financial Statements**: Multi-year Revenue, Gross Profit, Operating Income, EBITDA.
- **News & Sentiment Engine**: Headlines + automated sentiment doughnut + keyword tags.
- **Client-Side Cache**: In-memory Map cache to minimize API roundtrips.

---

## 🎤 Nigerian Pidgin Voice System

The Whot game uses a lightweight, recorded-audio workflow instead of browser speech synthesis. The system is intentionally simple and reliable for production gameplay.

### 78 pre-recorded voice lines

Three bot personalities × 13 reaction categories × 2 variations = **78 `.webm` clips** total:

| Bot | Personality | Color |
|-----|-------------|-------|
| Kofi | Chill | Teal |
| Amaka | Sharp | Yellow |
| Tunde | Ruthless | Red |

Reaction categories: `whenPlaysCard`, `whenDefends`, `whenForcedToDraw`, `whenPenalizesPlayer`, `whenSuspendsPlayer`, `whenGeneralMarket`, `whenPlaysWhot`, `whenPlayerHasTwoCards`, `whenPlayerWins`, `whenBotWins`, `whenEliminated`, `whenPlayerPlaysCard`, `randomTrashTalk`.

### Web Audio preload engine

1. On mount, `speechEngine.preload()` fetches all 78 `.webm` files via `fetch()` and decodes them with `AudioContext.decodeAudioData()`.
2. If a browser can play WebM but cannot decode it through the Web Audio pipeline, the engine falls back to `HTMLAudioElement` using a `Blob` object URL.
3. When a bot fires an event, `speakEvent(botName, event)` picks a random reaction, cancels any currently playing clip, and starts the new one immediately from the decoded buffer.
4. The subtitle string is returned so the speech bubble renders even when audio is muted.
5. Mute state persists via `localStorage('whot-muted')`. `AudioContext` is created lazily on first user interaction to satisfy browser autoplay policies.

### Bot-dialogue event mapping

The game inspects each card played by a bot and maps it to the correct speech event before calling `speakEvent`:

| Card | Event |
|------|-------|
| Whot 20 | `whenPlaysWhot` |
| Pick 2 / Pick 3 (5) | `whenPenalizesPlayer` |
| General Market (14) | `whenGeneralMarket` |
| Hold On (1) / Suspension (8) | `whenSuspendsPlayer` |
| Defending a Pick penalty | `whenDefends` |
| Normal number | `whenPlaysCard` |
| Forced to draw from market | `whenForcedToDraw` |

### Recording pipeline

- **`record.js`** — Node.js script listing all audio file names that must be recorded.
- **`recorder.html`** — In-browser MediaRecorder UI for capturing and downloading `.webm` clips.
- **`AUDIO_RECORDING_CHECKLIST.md`** — Complete checklist of all 78 lines with expected subtitle text.

### Audio file naming convention

```
{botname}_{event_snake_case}_{number}.webm
```

Examples: `kofi_plays_whot_1.webm`, `amaka_general_market_2.webm`, `tunde_penalizes_player_1.webm`

All files live under `public/assets/audio/`. File names must exactly match the `audioFile` values in [`src/WhotGame/botPersonalities.ts`](src/WhotGame/botPersonalities.ts).

---

## 🔐 Authentication & Online Multiplayer

### Firebase Email/Password Authentication

Authentication is handled by the Firebase Auth SDK (modular v10+).

**Setup:**
1. Create a project at [console.firebase.google.com](https://console.firebase.google.com).
2. Enable **Email/Password** under Authentication → Sign-in method.
3. Copy the web app config into `.env` (see [Environment Variables](#environment-variables)).

**Key files:**

| File | Purpose |
|------|---------|
| [`src/firebase.ts`](src/firebase.ts) | `initializeApp` + `getAuth` using Vite env vars |
| [`src/auth/AuthContext.tsx`](src/auth/AuthContext.tsx) | React context; exposes `currentUser`, `loading`, `login`, `signup`, `logout` |
| [`src/auth/LoginScreen.tsx`](src/auth/LoginScreen.tsx) | Login/signup form with tab toggle, dark theme, error handling |
| [`src/auth/ProtectedRoute.tsx`](src/auth/ProtectedRoute.tsx) | Redirects unauthenticated users to `/login`; spinner while loading |
| [`src/WhotGame/ProfilePage.tsx`](src/WhotGame/ProfilePage.tsx) | Edit your public gamertag and avatar preset |
| [`src/WhotGame/leaderboard/LeaderboardPage.tsx`](src/WhotGame/leaderboard/LeaderboardPage.tsx) | Shows the top 50 players from Firestore |
| [`firestore.rules`](firestore.rules) | Restricts profile writes and prevents clients changing match stats |

Routes:
- `/login` → `LoginScreen` (public)
- `/whot` → `WhotGame` single-player (public, no login required)
- `/whot/online` → `ProtectedRoute` → `MatchmakingScreen`
- `/whot/profile` → `ProtectedRoute` → player profile editor
- `/whot/leaderboard` → `ProtectedRoute` → wins leaderboard

After sign-in, `AuthContext` creates `users/{uid}` if it does not exist. The profile stores `uid`, email, display name, avatar selection, wins, losses, current and best streaks, matches played, and timestamps. Profile edits only write `displayName`, `avatarId`, `photoURL`, and `updatedAt`. Match stats must be updated by trusted game-server code using the Firebase Admin SDK; client code and Firestore rules prohibit changing existing stats. Apply `firestore.rules` in Firebase Console or deploy it with Firebase CLI before using profile and leaderboard features.

To open the leaderboard, sign in, go to the Whot Menu at `/whot/menu`, then choose **Leaderboard**. The **Player Profile** link is beside it. Direct links are `/whot/leaderboard` and `/whot/profile`.

### Profile cosmetics and progression

The Player Profile page lets signed-in players choose from twelve built-in SVG avatar presets or DiceBear Bottts/Identicon avatars, plus a card back, table felt, avatar frame, personality mark, title, and up to three earned achievement pins. DiceBear avatars are generated from the gamertag and use the public DiceBear API; preset avatars are inline SVGs. Optional custom image uploads use a Cloudinary unsigned preset configured with `VITE_CLOUDINARY_CLOUD_NAME` and `VITE_CLOUDINARY_UPLOAD_PRESET`; configure upload size and format restrictions in Cloudinary. Cosmetic selections are stored on `users/{uid}` and shared with online room members by the game server. Wins, losses, streaks, XP, and achievement unlocks remain server-owned; profile editing cannot change progression stats. Deploy the checked-in Firestore rules before using profile edits.

### Matchmaking Queue (Socket.io)

The matchmaking system uses a Socket.io singleton ([`src/WhotGame/multiplayer/GameSocket.ts`](src/WhotGame/multiplayer/GameSocket.ts)) connecting to `VITE_GAME_SERVER_URL`.

**Flow:**
1. Authenticated player opens `/whot/online` → `MatchmakingScreen`.
2. Clicks "Find Match" → emits `join_queue` with `{ idToken, name, uid, photoURL }`.
3. Server responds with `waiting` → spinner shows.
4. Server emits `match_found` → VS screen shows with opponent info and `roomId`.
5. Both clients transition to `OnlineWhotGame` with the match payload.

**Socket events (client → server):**

| Event | Payload | Purpose |
|-------|---------|---------|
| `join_queue` | `{ idToken, name, uid, photoURL }` | Enter matchmaking with a fresh Firebase token |
| `play_card` | `{ roomId, cardId, namedSuit? }` | Play a card |
| `draw_card` | `{ roomId, count }` | Draw from market |
| `call_whot` | `{ roomId, namedSuit }` | Name suit after Whot 20 |
| `game_over` | `{ roomId, winnerId }` | Declare winner |

**Socket events (server → client):**

| Event | Payload | Purpose |
|-------|---------|---------|
| `match_found` | `MatchFoundPayload` | Opponent found, start game |
| `opponent_played` | `CardPlayData` | Relay opponent's card play |
| `opponent_drew` | `DrawCardData` | Relay opponent's draw |
| `opponent_called_whot` | `WhotCallData` | Relay opponent's suit call |
| `opponent_disconnected` | — | Opponent left the game |
| `waiting` | — | In queue, searching |

### Planned Real-Time Game State Sync

See `OnlineWhotGame.tsx` for detailed TODO comments. The planned protocol:
1. Import the same `WhotGame` core logic (pure functions from `whotDeck.ts`).
2. Both clients maintain identical local game state, updated deterministically.
3. Local player actions → emit via `gameSocket.playCard / drawCard / callWhot`.
4. Remote events → apply to local state using the same state-transition functions.
5. Room ID from `match_found` scopes all events.

---

## 🎙️ Voice Chat

WebRTC peer-to-peer audio streaming between matched players, built in [`src/WhotGame/multiplayer/VoiceChat.ts`](src/WhotGame/multiplayer/VoiceChat.ts).

### How it works

1. **Signaling**: The game server relays room-scoped WebRTC offer/answer/ICE messages (`voice_offer`, `voice_answer`, `ice_candidate`).
2. **Connection**: The match initiator creates an audio-only peer connection and emits an offer after microphone access is granted.
3. **Answer**: The other player receives the offer, captures microphone audio, and returns an answer.
4. **Audio**: Remote audio tracks play through an autoplaying `HTMLAudioElement`.
5. **STUN**: Uses Google public STUN servers (`stun.l.google.com:19302`, `stun1.l.google.com:19302`).

### Mute / Unmute

`voiceChat.mute()` / `voiceChat.unmute()` toggle `track.enabled` on the local `MediaStream` tracks — no re-negotiation needed. The preference persists in `localStorage('whot-voice-muted')`.

The game server must relay `voice_offer`, `voice_answer`, and `ice_candidate` only to the other connected peer in the same `roomId`. Each relayed payload contains that room ID and its SDP or ICE candidate. The UI starts audio when the online match view opens, offers mute/unmute and retry controls, and stops tracks and removes signaling listeners when the view closes. Microphone access requires HTTPS (or localhost) and user permission.

### Firestore Data and Security

- `users/{uid}` contains a public leaderboard/profile record. Authenticated users can read records for leaderboard ranking.
- `gamertags/{normalizedGamertag}` reserves unique display names.
- `matches/{matchId}` is reserved for trusted server-written results, with `roomId`, `players`, `winnerUid`, and `playedAt`; apply each result and its `users/{uid}` stat updates in one Admin SDK transaction.
- Wins, losses, streaks, and match totals are server-authoritative. The checked-in rules allow a client to create initial zero-valued stats, but not change existing stats.
- Apply `firestore.rules` to the Firebase project. Do not allow public unauthenticated reads or client writes to match statistics.

The server now writes matches and stat increments when it receives `game_over`. The current `OnlineWhotGame` is still a placeholder and does not emit that event, so stats remain at their initialized values until gameplay reports results. The server checks room membership and that the winner belongs to that room, but the current server relays moves instead of calculating game outcomes; winner reports are not cheat-proof until game rules and win detection are server-authoritative.

### UI

[`VoiceChatUI.tsx`](src/WhotGame/multiplayer/VoiceChatUI.tsx) renders a floating bottom-right widget with connection status, mute/unmute, retry, and voice-off controls.

---

## 📁 Project Directory Structure

```text
personal-website/
├── public/
│   ├── images/               # Hero and background assets
│   ├── sounds/               # Audio effects (dice-roll, win, lose, chip, etc.)
│   ├── assets/
│   │   └── audio/            # 78 Whot bot voice lines (.webm)
│   │       ├── kofi_plays_card_1.webm
│   │       ├── amaka_general_market_2.webm
│   │       ├── tunde_bot_wins_1.webm
│   │       └── ...
│   └── favicon.svg
├── src/
│   ├── auth/                 # Firebase auth context, login screen, protected route
│   │   ├── AuthContext.tsx
│   │   ├── LoginScreen.tsx
│   │   ├── ProtectedRoute.tsx
│   │   └── auth.css
│   ├── AboutMe/              # Profile view components and styles
│   ├── CrapsGame/            # Craps game UI, chip betting, and table styling
│   ├── StockAnalysisDashboard/ # Market dashboard views, charts, and API clients
│   │   ├── CompanyInfoView.tsx
│   │   ├── DashboardSidebar.tsx
│   │   ├── GraphView.tsx
│   │   ├── NewsSentimentDoughnut.tsx
│   │   ├── defeatbetaClient.ts
│   │   └── StockDashboard.tsx
│   ├── WhotGame/             # Whot card game — single-player
│   │   ├── multiplayer/      # Online multiplayer scaffolding
│   │   │   ├── GameSocket.ts         # Socket.io singleton client
│   │   │   ├── MatchmakingScreen.tsx # Queue UI at /whot/online
│   │   │   ├── OnlineWhotGame.tsx    # Placeholder + TODO comments for sync
│   │   │   ├── VoiceChat.ts          # WebRTC audio peer connection
│   │   │   ├── VoiceChatUI.tsx       # Floating mute/end-call widget
│   │   │   ├── multiplayer.css
│   │   │   └── voicechat.css
│   │   ├── botPersonalities.ts       # Bot data + subtitle/audio metadata
│   │   ├── speechEngine.ts           # Web Audio playback and preload logic
│   │   ├── WhotGame.tsx              # Game state and bot event triggers
│   │   ├── whotDeck.ts               # Card types, deck creation, game rules
│   │   ├── Hand.tsx                  # Card selection UI
│   │   ├── Card.tsx                  # Card display
│   │   └── whot.css                  # Game styling
│   ├── components/           # Reusable UI components (Quotes, Watchlist, Charts)
│   ├── dice/
│   │   └── DiceRoller.ts     # Three.js 3D dice physics and rendering engine
│   ├── pages/
│   │   ├── Landing.tsx       # Root landing page
│   │   ├── Craps.tsx         # Craps game page entry point
│   │   └── Dashboard.tsx     # Stock dashboard page entry point
│   ├── firebase.ts           # Firebase app init + auth export
│   ├── App.tsx               # Main routing configuration
│   ├── index.css             # Global stylesheet & design system tokens
│   └── main.tsx              # React DOM root entry point
├── record.js                 # Node.js script listing all audio file names
├── recorder.html             # In-browser MediaRecorder recording UI
├── AUDIO_RECORDING_CHECKLIST.md  # Complete list of 78 voice lines + subtitles
├── .env                      # Environment configuration (see below)
├── package.json              # Project dependencies and npm scripts
├── tsconfig.json             # TypeScript compiler configuration
└── vite.config.ts            # Vite bundler configuration
```

---

## 🎮 Whot Game Bot Audio System

The Whot game uses a lightweight, recorded-audio workflow instead of browser speech synthesis. The system is intentionally simple and reliable for production gameplay.

### How it works

1. Each bot personality is defined in [src/WhotGame/botPersonalities.ts](src/WhotGame/botPersonalities.ts).
2. Every reaction category stores entries shaped like:
   ```ts
   { audioFile: 'kofi_penalizes_player_1', subtitle: 'Draw small small!' }
   ```
3. The audio engine in [src/WhotGame/speechEngine.ts](src/WhotGame/speechEngine.ts) loads all `.webm` files from `/assets/audio/` into memory using the Web Audio API.
4. When a bot triggers an event, the engine picks a random reaction for that event, cancels any currently playing sound, and plays the matching recorded clip instantly.
5. The subtitle is returned to the UI so the speech bubble still shows what the bot said, even when audio is muted or not available.
6. The mute flag is checked through `localStorage.getItem('whot-muted') === 'true'`, and the `AudioContext` is created lazily on the first interaction to satisfy browser autoplay rules.

### Bot personality model

- `Kofi` — chill
- `Amaka` — sharp
- `Tunde` — ruthless

Each bot has reaction categories such as: `whenPlaysCard`, `whenDefends`, `whenForcedToDraw`, `whenPenalizesPlayer`, `whenSuspendsPlayer`, `whenGeneralMarket`, `whenPlaysWhot`, `whenPlayerHasTwoCards`, `whenPlayerWins`, `whenBotWins`, `whenEliminated`, `whenPlayerPlaysCard`, `randomTrashTalk`.

### Audio recording notes

- Record in `.webm` format.
- Keep file names lowercase and use underscores.
- Store all files under `public/assets/audio/`.
- Match the subtitle text exactly to what appears in the checklist so the UI and the voice line stay aligned.
- If you add new recordings, the file names must match the `audioFile` values defined in [src/WhotGame/botPersonalities.ts](src/WhotGame/botPersonalities.ts).

---

## 🔌 Data Flow & API Integration

```mermaid
graph TD
  A[User Action / Search Symbol] --> B[Dashboard Controller]
  B --> C[defeatbetaClient / API Service]
  C -->|Check Cache| D{In-Memory Cache?}
  D -->|Hit| E[Return Cached Data]
  D -->|Miss| F[Fetch from Remote API]
  F --> G[Render API / Backend Server]
  G -->|Candles / OHLCV| H[Alpha Vantage Source]
  G -->|Fundamentals / Income / Valuation| I[DefeatBeta Source]
  G -->|News & Analysis| J[Financial News Feed]
  F --> K[Store in Map Cache]
  K --> E
  E --> L[Chart.js / Metrics Grid / Sentiment Visualizer]
```

---

## 🚀 Getting Started & Installation

```bash
# 1. Clone the repository
git clone https://github.com/Tadbit-lab/personal-website.git
cd personal-website

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env .env.local
# Edit .env.local and fill in Firebase and API keys

# 4. Start the development server
npm run dev
```

---

## 🔧 Environment Variables

All environment variables are prefixed with `VITE_` to be exposed to the Vite frontend.

| Variable | Where to find it | Required for |
|----------|-----------------|--------------|
| `VITE_API_BASE_URL` | Your backend deploy URL | Stock dashboard sentiment API |
| `VITE_QUOTES_API_KEY` | [api-ninjas.com](https://api-ninjas.com) | Landing page quote fallback |
| `VITE_FIREBASE_API_KEY` | Firebase Console → Project Settings → Your apps | Auth |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Console → Project Settings | Auth |
| `VITE_FIREBASE_PROJECT_ID` | Firebase Console → Project Settings | Auth |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Console → Project Settings | Auth |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase Console → Project Settings | Auth |
| `VITE_FIREBASE_APP_ID` | Firebase Console → Project Settings | Auth |
| `VITE_ADMIN_EMAIL` | Admin account email address | Admin dashboard & ADMIN flair |
| `VITE_GAME_SERVER_URL` | Your Socket.io server URL (default: `http://localhost:3001`) | Online multiplayer |
| `VITE_ADMIN_KEY` | Optional compatibility key sent to the admin API | Only use when intentionally exposing a shared key to browser clients |
| `VITE_CLOUDINARY_CLOUD_NAME` | Cloudinary account name | Optional custom avatar uploads |
| `VITE_CLOUDINARY_UPLOAD_PRESET` | Cloudinary unsigned upload preset | Optional custom avatar uploads |

### Whot Multiplayer Auth & Admin Architecture Note
- **Frontend admin flair**: Configured via `VITE_ADMIN_EMAIL`. Matching accounts receive the `ADMIN` badge and access to `/whot/admin` (Admin Dashboard).
- **Backend admin APIs**: Accept a Firebase ID token for `ADMIN_EMAIL` (or `VITE_ADMIN_EMAIL`), or an explicitly configured `ADMIN_KEY`.
- **Queue authentication**: The client automatically retrieves and sends a fresh Firebase `idToken` on every `join_queue` event payload (`{ idToken, name, uid, photoURL }`).

> **Security note**: `VITE_ADMIN_KEY` is embedded in the public frontend bundle and is not a secret. Prefer Firebase ID-token authentication. Configure `FIREBASE_SERVICE_ACCOUNT` and `ADMIN_EMAIL` on the game server; use `ADMIN_KEY` only as a deliberately shared compatibility credential. Never commit real credentials to source control.

---

## 📜 Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server with HMR on all network interfaces |
| `npm run build` | Type-check and produce optimised production bundle |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint across all source files |
| `npm run deploy` | Build and publish to GitHub Pages via `gh-pages` |

---

## 🌐 Deployment

The app is deployed on **Vercel** via `vercel-build` (`npm ci && tsc --noEmit && vite build`).

For GitHub Pages deployment: `npm run deploy` (builds and pushes `dist/` to the `gh-pages` branch).

---

## 🗺️ Roadmap

- [x] Single-player Whot with Nigerian Pidgin voice acting (Kofi, Amaka, Tunde)
- [x] Bot dialogue event mapping (Whot 20, Pick 2/3, General Market, Suspension, Defend, Draw)
- [x] Firebase email/password authentication
- [x] Matchmaking queue scaffolding (Socket.io client singleton)
- [x] WebRTC voice chat scaffolding (offer/answer/ICE via Socket.io signaling)
- [ ] Full real-time multiplayer game state sync
- [ ] WebRTC voice chat in-game activation (audio-level speaking indicator)
- [x] Firestore leaderboard page and player profiles (rank stats require trusted server updates)
- [ ] Mobile-responsive bottom sheet for card selection
- [ ] Tournament mode
- [ ] Push notifications for match invites
