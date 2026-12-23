# Krikbuzz Live

Real-time cricket match centre with a persistent ball-by-ball engine, WebSocket live updates with sequence-based replay, over predictions, live leaderboard, moderated fan chat, async AI commentary, and a grounded **Ask Match AI** assistant.

## Features

- **Authentication & Roles**: Signup, login, bcrypt password hashing, JWT authentication, and `fan` / `admin` role-based access control.
- **Persistent Cricket Engine**: Pure calculation engine deriving runs, wickets, overs, legal balls, extras, run rate, and active players directly from stored deliveries.
- **Auto-Simulator**: Independent server-side interval simulator for the `demo` match plus admin-only `start`, `stop`, `step`, and `status` controls.
- **Real-Time WebSocket Streaming**: `ws` server at `/ws?matchId=<id>&since=<seq>` with per-match rooms, store-before-broadcast guarantee, live buffering during replay, heartbeat ping/pong, and exponential-backoff reconnection.
- **Over Predictions & Leaderboard**: One prediction per fan per over (`0-5`, `6-10`, `11+`), locked when the over starts, automatically scored on over completion (`10` exact, `3` adjacent, `0` miss), and ranked on the live leaderboard.
- **Fan Chat**: Real-time match-specific chat with a **5 messages / 10 seconds** per-user rate limit, local abuse rules + optional AI moderation (HTTP `422` on abusive content), and safe provider-failure fallback.
- **AI Commentary & Ask Match AI**: Non-blocking per-ball commentary (with safe fallback) and grounded match Q&A that refuses unavailable statistics and private user info questions.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite 6, Tailwind CSS v4, React Router 7, Axios, Lucide Icons |
| Backend | Node.js (ESM), Express 5, `ws`, Mongoose 9, JWT, `bcrypt`, `cors`, `dotenv`, Axios |
| Database | MongoDB Atlas |
| AI Providers | Gemini API or OpenRouter (backend-only keys, safe local fallback when unconfigured) |
| Testing | Vitest, Supertest, `ws` client integration tests |
| Deployment | Vercel (`client/`) + Render (`server/`) |

## Screenshots

Add screenshots from your running deployment here:

- Match Centre (Desktop `1440px` / Mobile `390px`)
- Over Predictions & Leaderboard
- Fan Chat & Ask Match AI
- Admin Simulator Controls

## Local Setup

### Prerequisites
- Node.js 20+
- MongoDB Atlas connection string (or local MongoDB URI)

### 1. Backend
```bash
cd server
npm install
cp .env.example .env
# Fill in MONGODB_URI and JWT_SECRET (AI keys are optional)
npm run dev
```

### 2. Frontend
```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Default local URLs:
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api`
- WebSocket: `ws://localhost:5000/ws?matchId=demo&since=0`

## Environment Variables

### Backend (`server/.env`)
| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | HTTP & WS port (default `5000`) |
| `NODE_ENV` | No | `development` or `production` |
| `CLIENT_URL` | Yes | Comma-separated allowed CORS origins (e.g. `https://your-app.vercel.app`) |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Long random signing secret |
| `JWT_EXPIRES_IN` | No | Token lifetime (default `7d`) |
| `AI_PROVIDER` | No | `gemini` or `openrouter` (default `gemini`) |
| `GEMINI_API_KEY` | No | Google Gemini API key (server-side only) |
| `OPENROUTER_API_KEY` | No | OpenRouter API key (server-side only) |
| `SIMULATOR_INTERVAL_MS` | No | Simulator cadence in ms (capped at `3000`) |

### Frontend (`client/.env`)
| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | Yes | Backend API base URL (e.g. `https://krikbuzz-live-api.onrender.com/api`) |
| `VITE_WS_URL` | Yes | Secure WebSocket URL in production (e.g. `wss://krikbuzz-live-api.onrender.com/ws`) |

## API Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check (`{ status: "ok" }`) |
| `POST` | `/api/auth/signup` | Public | Register a new fan account |
| `POST` | `/api/auth/login` | Public | Authenticate and return JWT |
| `GET` | `/api/matches` | Public | List matches with derived scoreboard |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | Fetch stored deliveries after `since` |
| `WS` | `/ws?matchId=<id>&since=<seq>` | Public | Replay missed balls and stream live events |
| `GET` | `/api/matches/:id/predictions` | Auth | Prediction window and user's predictions |
| `POST` | `/api/matches/:id/predictions` | Auth | Submit prediction (`0-5`, `6-10`, `11+`) |
| `GET` | `/api/matches/:id/leaderboard` | Public | Match prediction leaderboard |
| `GET` | `/api/matches/:id/chat` | Public | Recent fan chat messages |
| `POST` | `/api/matches/:id/chat` | Auth | Post moderated chat message (5 / 10s limit) |
| `POST` | `/api/matches/:id/ask` | Auth | Ask Match AI grounded in stored data |
| `POST` | `/api/matches/:id/simulate` | Admin | Simulator control (`start`, `stop`, `step`, `status`) |

## Testing

Run the backend test suite (Vitest + Supertest + WebSocket integration tests):

```bash
npm test --prefix server
```

Build the frontend production bundle:

```bash
npm run build --prefix client
```

## Deployment

### Backend (Render)
1. Push the repository to GitHub.
2. Create a new **Web Service** on Render (or use the included `render.yaml` Blueprint) pointing to `server/` as the Root Directory.
3. Configure `Build Command`: `npm install`, `Start Command`: `npm start`, and `Health Check Path`: `/api/health`.
4. Add environment variables: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (your Vercel URL), `AI_PROVIDER`, and optional `GEMINI_API_KEY` / `OPENROUTER_API_KEY`.
5. Verify `https://<your-render-service>.onrender.com/api/health` returns `{"status":"ok"}`.

### Frontend (Vercel)
1. Import the repository in Vercel and set **Root Directory** to `client`.
2. Framework preset: **Vite** (`Build Command`: `npm run build`, `Output Directory`: `dist`).
3. Add environment variables:
   - `VITE_API_URL=https://<your-render-service>.onrender.com/api`
   - `VITE_WS_URL=wss://<your-render-service>.onrender.com/ws`
4. Deploy — `client/vercel.json` handles SPA rewrites automatically.
5. Update `CLIENT_URL` on Render with the final Vercel URL (no trailing slash required, trailing slashes are normalized).
