# Krikbuzz Live — Architecture

## 1. High-Level Architecture

- **Frontend (`client/`)**: React 19 SPA built with Vite 6 and Tailwind CSS v4. Uses Axios (`client/src/services/api.js`) for REST hydration/mutations and a custom `useMatchSocket` hook (`client/src/hooks/useMatchSocket.js`) for real-time WebSocket updates and automatic sequence-based replay.
- **Backend (`server/`)**: Express 5 HTTP server sharing the same Node `http.Server` instance with the `ws` WebSocket server (`server/sockets/matchSocket.js`).
- **Database (MongoDB Atlas)**: Stores users, matches, innings, players, balls, predictions, and chat messages via Mongoose.

```text
Browser Clients (React)
   ├── REST (HTTPS) ──► Express 5 API (/api/*) ──► Services ──► MongoDB Atlas
   └── WS (WSS)     ──► ws Server (/ws?matchId=...&since=...)
                              ▲
                              │ broadcastBall / broadcastMatchEvent
                     recordNextBall() ◄── Simulator Timer (independent of clients)
                              │
                              └──► Async AI Commentary (non-blocking)
```

## 2. Database Models (`server/models/`)

- **`User`**: `name`, `email` (unique), `passwordHash` (bcrypt), `role` (`fan` | `admin`). `toSafeJSON()` strips secrets.
- **`Match`**: `matchId` (unique), teams, format, venue, `oversLimit`, `status`, `currentInnings`, `simulatorRunning`, `lastSeq`, `winner`.
- **`Innings`**: `matchId`, `inningsNumber` (1/2), batting/bowling team, `status`, `targetRuns`.
- **`Player`**: Squad lists per match/team ordered by `battingOrder`.
- **`Ball`**: Delivery records with unique compound index `{ matchId: 1, seq: 1 }`. Stores over position, batter/bowler, outcome, `runsBat`, `runsExtra`, `totalRuns`, `isLegal`, `isWicket`, `commentary`, `aiCommentary`, and `aiCommentarySource`.
- **`Prediction`**: Unique compound index `{ matchId: 1, userId: 1, innings: 1, targetOver: 1 }`. Stores `bucket` (`0-5`, `6-10`, `11+`), `actualRuns`, `actualBucket`, `points`, `status`.
- **`ChatMessage`**: Match-scoped fan chat messages with `userName`, `userRole`, `message`, `moderated`, and `moderationSource`.

## 3. Cricket Engine (`server/services/cricketEngine.js`)

- Pure functions compute **all** scoreboard values (`totalRuns`, `wickets`, `legalBalls`, `overs`, `runRate`, `extras`, innings breakdown) directly from stored `Ball` records—single source of truth.
- `wide` and `noball` set `isLegal: false`, so they add runs/extras without advancing `legalBalls` or the over count.
- `getActivePlayers()` derives striker, non-striker, and bowler deterministically from innings history (odd runs, end of over, wicket replacement).
- `server/services/matchService.js` wraps `recordNextBall()` in a per-match `inFlightMatches` lock to prevent concurrent interval ticks or admin requests from racing on `seq`.

## 4. WebSocket Design (`server/sockets/matchSocket.js`)

- Mounted at `/ws` on the existing HTTP server; accepts `?matchId=<id>&since=<seq>`.
- Clients are grouped in `matchRooms` (`Map<matchId, Set<ClientState>>`).
- Delivery messages use the exact format:
  ```json
  { "type": "ball", "seq": 1, "matchId": "demo", "ball": { ... } }
  ```
- Auxiliary events (`commentary`, `chat`, `leaderboard_update`) use `broadcastMatchEvent()` so they never interfere with ball sequence state.
- **Store-before-broadcast**: `Ball.create()` and `match.save()` finish before `broadcastBall()` runs.
- A 30s ping/pong heartbeat terminates dead sockets and cleans up room entries.

## 5. Reconnection & Replay Strategy

1. On connection, the server registers the client in `matchRooms` **before** running the async MongoDB query, with `replaying: true`, `lastSentSeq: since`, and `liveBuffer: []`.
2. Any live balls broadcast while the DB query is running are appended to `client.liveBuffer`.
3. Stored missed balls (`seq > since`, sorted ascending) are sent first.
4. `client.liveBuffer` is drained sorted ascending, skipping any `seq <= client.lastSentSeq`.
5. Only then is `client.replaying` set to `false` and `{ type: "replay_complete" }` emitted.
6. On the frontend, `useMatchSocket` reconnects with exponential backoff (`1s` → `10s`) using `since=${lastSeqRef.current}`, and `MatchCentrePage` deduplicates every ball with `seenSeqsRef` (`Set`) before sorting ascending.

## 6. Prediction Locking & Scoring (`server/services/predictionService.js`)

- **Locking**: An over is open only before its first delivery is stored. Once any ball exists with `ball.over === targetOver` in that innings, submissions are rejected with HTTP `400`.
- **Uniqueness**: Checked in service logic and enforced by MongoDB's unique index (HTTP `409` on duplicate).
- **Scoring**: When the 6th legal ball of an over is stored, `scoreCompletedOverPredictions()` runs asynchronously:
  - Exact bucket match: **10 points**
  - Adjacent bucket match (`|idxA - idxB| === 1`): **3 points**
  - Otherwise: **0 points**
- Buckets: `0-5` (index 0), `6-10` (index 1), `11+` (index 2).

## 7. AI Integration (`server/services/aiService.js`)

- Supports Gemini API or OpenRouter using **backend-only** API keys.
- **Ball Commentary**: Fired asynchronously after `broadcastBall()`. Receives only the stored ball record; falls back to `buildFallbackCommentary()` if unavailable.
- **Chat Moderation**: Fast local abuse regex rules first, optional LLM check second, safe fallback on timeout/parse error so valid fan chat is never dropped.
- **Ask Match AI**: Constructs a compact JSON summary strictly from stored `Match` and `Ball` records (no private user info). Explicitly refuses unsupported topics (weather, toss, salaries, forecasts) and private-data queries.

## 8. Security Decisions

- Passwords hashed with `bcrypt`; never returned in API responses.
- JWT validated by `requireAuth`; admin routes additionally enforce `requireAdmin` (`req.user.role === 'admin'`).
- CORS restricted to `CLIENT_URL` origins (trailing slashes normalized).
- Fan chat enforces a 5 messages / 10s per-user sliding window (`429`) and moderation (`422`).
- Secrets stay in `.env` files ignored by Git.
