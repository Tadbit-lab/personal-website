# Personal Systems — Portfolio & Interactive Web Suite

A modern, high-performance web application built with **React 19**, **TypeScript**, and **Vite**. The project combines an interactive 3D casino gaming simulation with a comprehensive real-time financial market analytics dashboard.

---

## 📑 Table of Contents

- [Overview](#overview)
- [Architecture & Tech Stack](#architecture--tech-stack)
- [Core Features & Modules](#core-features--modules)
  - [1. Landing Hub & Dynamic Quotes](#1-landing-hub--dynamic-quotes)
  - [2. 3D Craps Game Simulation](#2-3d-craps-game-simulation)
  - [3. Stock Analysis & Financial Intelligence Dashboard](#3-stock-analysis--financial-intelligence-dashboard)
- [Project Directory Structure](#project-directory-structure)
- [Data Flow & API Integration](#data-flow--api-integration)
- [Getting Started & Installation](#getting-started--installation)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [Deployment](#deployment)

---

## 🌟 Overview

**Personal Systems** (by TABIT-LABs) delivers two distinct, deeply-engineered applications unified within a single sleek interface:

1. **Craps Casino Experience**: A physics-driven 3D dice roller featuring realistic table betting rules, audio feedback, and state-managed wagering mechanics.
2. **Stock Analysis Dashboard**: An institutional-grade market visualization hub providing OHLCV candlestick/line charts, fundamental metrics, multi-year income statements, valuation multiples, news feeds, and sentiment analysis.

---

## 🛠 Architecture & Tech Stack

- **Frontend Core**: [React 19](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Vite](https://vitejs.dev/)
- **Routing**: [React Router DOM v7](https://reactrouter.com/) with code splitting and lazy-loaded route views
- **3D Graphics & Physics**: [Three.js](https://threejs.org/) custom canvas-textured 3D dice engine & `@3d-dice/dice-box-threejs`
- **Data Visualization**: [Chart.js](https://www.chartjs.org/) & [react-chartjs-2](https://react-chartjs-2.js.org/)
- **Styling**: Modular CSS3 design system with custom CSS variables, dark-mode aesthetics, and responsive mobile-first layouts
- **Audio Engine**: Web Audio HTML5 sound effect pipeline with preload caches and mount safeguards

---

## 🚀 Core Features & Modules

### 1. Landing Hub & Dynamic Quotes
- **Hero Interface**: Fast navigation portal routing to the Craps simulator or the Market Dashboard.
- **Resilient Quote Engine**: Multi-tiered API fallback system querying:
  1. API Ninjas (`VITE_QUOTES_API_KEY`)
  2. Quotable API
  3. DummyJSON Quotes API

### 2. 3D Craps Game Simulation
- **Realistic Rules & Phases**:
  - **Come-Out Roll**:
    - Natural 7 or 11 (Pass wins, Don't Pass loses).
    - Craps 2, 3, or 12 (Pass loses; Don't Pass wins or pushes on 12).
    - Establishes Point on 4, 5, 6, 8, 9, or 10.
  - **Point Phase**:
    - Hit Point: Pass wins, Don't Pass loses.
    - Seven Out (7): Pass loses, Don't Pass wins.
    - Other numbers: Re-roll.
  - **Proposition & Multi-Bets**:
    - **Field Bet**: One-roll wager on 2, 3, 4, 9, 10, 11, 12 (Double payout on 2 & 12).
    - **Place 6 & Place 8**: Multi-roll bets paying 7:6 odds when the selected number hits before a 7.
- **3D Dice Roller Engine**: Custom Three.js renderer featuring dynamic canvas face textures, realistic roll physics, and spatial rotation animations.
- **Audio Integration**: Dynamic SFX for dice tossing, table impacts, chip movements, and win/loss feedback.

### 3. Stock Analysis & Financial Intelligence Dashboard
- **Live Market Watchlist**: Real-time quote polling with 10-second background intervals, price deltas, volume tracking, and market cap calculations.
- **Advanced Interactive Charts**:
  - Timeframe toggles (`1M`, `6M`, `1Y`, `5Y`, `MAX`).
  - Dynamic dataset rendering for historical closing trends, volume histograms, and moving averages.
- **Fundamental & Valuation Breakdown**:
  - P/E ratio, EPS, YoY Revenue Growth, YoY EPS Growth, Profit Margin, ROE.
  - Enterprise Value, EV/EBITDA, P/B, P/S, PEG ratios.
- **Financial Statements**: Multi-year income statement breakdown tracking Revenue, Gross Profit, Operating Income, and EBITDA.
- **News & Sentiment Engine**: Real-time aggregated financial headlines paired with automated sentiment analysis doughnut visualizers and keyword tag clouds.
- **Client-Side In-Memory Cache**: Automatic response caching to minimize duplicate network roundtrips and avoid rate limits.

---

## 📁 Project Directory Structure

```text
personal-website/
├── public/
│   ├── images/               # Hero and background assets
│   ├── sounds/               # Audio effects (dice-roll, win, lose, chip, etc.)
│   └── favicon.svg
├── src/
│   ├── AboutMe/              # Profile view components and styles
│   ├── CrapsGame/            # Craps game UI, chip betting, and table styling
│   ├── StockAnalysisDashboard/ # Market dashboard views, charts, and API clients
│   │   ├── CompanyInfoView.tsx       # Financial metrics, ratios, income history
│   │   ├── DashboardSidebar.tsx      # View navigation sidebar
│   │   ├── GraphView.tsx             # Interactive Chart.js graph container
│   │   ├── NewsSentimentDoughnut.tsx # Sentiment analysis chart
│   │   ├── defeatbetaClient.ts       # Typed API client with in-memory caching
│   │   └── StockDashboard.tsx        # Main dashboard state & orchestration
│   ├── components/           # Reusable UI components (Quotes, Watchlist, Charts)
│   ├── dice/
│   │   └── DiceRoller.ts     # Three.js 3D dice physics and rendering engine
│   ├── pages/
│   │   ├── Landing.tsx       # Root landing page
│   │   ├── Craps.tsx         # Craps game page entry point
│   │   └── Dashboard.tsx     # Stock dashboard page entry point
│   ├── App.tsx               # Main routing configuration
│   ├── index.css             # Global stylesheet & design system tokens
│   └── main.tsx              # React DOM root entry point
├── .env                      # Environment configuration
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
   { audioFile: 'kofi_penalizes_1', subtitle: 'Draw small small!' }
   ```
3. The audio engine in [src/WhotGame/speechEngine.ts](src/WhotGame/speechEngine.ts) loads all `.webm` files from `/assets/audio/` into memory using the Web Audio API.
4. When a bot triggers an event, the engine picks a random reaction for that event, cancels any currently playing sound, and plays the matching recorded clip instantly.
5. The subtitle is returned to the UI so the speech bubble still shows what the bot said, even when audio is muted or not available.
6. The mute flag is checked through `localStorage.getItem('whot-muted') === 'true'`, and the `AudioContext` is created lazily on the first interaction to satisfy browser autoplay rules.

### File structure for the audio system

```text
personal-website/
├── public/
│   └── assets/
│       └── audio/
│           ├── kofi_plays_card_1.webm
│           ├── amaka_general_market_2.webm
│           ├── tunde_bot_wins_1.webm
│           └── ...
├── src/
│   └── WhotGame/
│       ├── botPersonalities.ts      # bot data + subtitle/audio metadata
│       ├── speechEngine.ts           # Web Audio playback and preload logic
│       ├── WhotGame.tsx              # game state and bot event triggers
│       ├── Hand.tsx                  # card selection UI
│       ├── Card.tsx                  # card display
│       └── whot.css                  # game styling
└── AUDIO_RECORDING_CHECKLIST.md      # complete recording list for all bots
```

### Bot personality model

The bot system keeps the same three personalities:

- `Kofi` — chill
- `Amaka` — sharp
- `Tunde` — ruthless

Each bot has reaction categories such as:

- `whenPlaysCard`
- `whenDefends`
- `whenForcedToDraw`
- `whenPenalizesPlayer`
- `whenSuspendsPlayer`
- `whenGeneralMarket`
- `whenPlaysWhot`
- `whenPlayerHasTwoCards`
- `whenPlayerWins`
- `whenBotWins`
- `whenEliminated`
- `whenPlayerPlaysCard`
- `randomTrashTalk`

Every category has exactly two recorded variations per bot. The audio file naming convention is:

```text
{botname}_{event}_{number}
```

For example:

- `kofi_penalizes_1`
- `amaka_general_market_2`
- `tunde_plays_whot_1`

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

## ⚙️ Getting Started & Installation

### Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher

### 1. Clone & Install Dependencies
```bash
git clone <repository-url>
cd personal-website
npm install
```

### 2. Configure Environment
Create a `.env` file in the root directory:
```env
VITE_API_BASE_URL=https://text-analysis-tool-a0kx.onrender.com
# Optional:
VITE_QUOTES_API_KEY=your_api_ninjas_key_here
```

### 3. Run Development Server
```bash
npm run dev
```
Open your browser at `http://localhost:5173`.

---

## 📜 Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Vite development server with Hot Module Replacement (HMR) and network host exposed. |
| `npm run build` | Runs TypeScript type checking (`tsc -b`) and produces an optimized production bundle in `dist/`. |
| `npm run preview` | Locally serves the production build from `dist/` for verification. |
| `npm run lint` | Analyzes code for stylistic and syntax errors using ESLint. |
| `npm run deploy` | Builds the application and deploys the `dist/` bundle to GitHub Pages via `gh-pages`. |

---

## 🌐 Deployment

The project is pre-configured for seamless static hosting on **GitHub Pages**, **Vercel**, or **Netlify**:

- **GitHub Pages**: Run `npm run deploy`.
- **Vercel / Netlify**:
  - Build Command: `npm run build`
  - Output Directory: `dist`