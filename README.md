# MemeMind AI

AI meme studio: generate captions with Gemini, edit memes on a canvas, save private drafts, and post to a community wall.

**Live demo:** https://memermind-ai.vercel.app
**Health check:** https://memermind-ai.vercel.app/api/health

![Studio](docs/screenshots/studio.png)
![Community wall](docs/screenshots/community.png)
![My space](docs/screenshots/dashboard.png)

## Features

- AI caption lab: captions, description and hashtags from a prompt and a mood (Google Gemini)
- AI tone rewrite and image analysis for uploaded images or templates
- Meme canvas editor: templates, image upload, text controls, stickers, PNG download
- Accounts: register and login with bcrypt-hashed passwords and a JWT in an httpOnly cookie
- Private drafts per user, and a community wall with search and remix
- Admin console: totals, user list, suspend or reactivate accounts
- Zod validation on every input and on AI output

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React, Vite, React Router, Framer Motion, Canvas |
| Backend | Node.js, Express 5, Mongoose |
| Database | MongoDB Atlas (free M0) |
| AI | Google Gemini API (free tier) |
| Security | helmet, CORS allowlist, express-rate-limit, bcryptjs, jsonwebtoken, zod |
| Hosting | Vercel (static client + serverless API in `api/index.js`) |

## Architecture

```text
React + Vite + Canvas  ->  /api/*  ->  Vercel serverless handler (api/index.js)
                                          -> Express app (server/src/app.js)
                                              -> MongoDB Atlas (Mongoose)
                                              -> Gemini API (key only on the server)
```

## Run locally

```bash
git clone https://github.com/rajpatvariya-bot/Memermind.AI.git
cd Memermind.AI
npm install
cp server/.env.example server/.env   # then fill in the values below
npm run dev                          # client on :5173, API on :4000
npm test                             # server tests
```

## Environment variables

| Name | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB Atlas connection string. Without it the app runs in memory-only demo mode |
| `JWT_SECRET` | Random string, 32+ bytes, signs login cookies |
| `GEMINI_API_KEY` | Google AI Studio key |
| `AI_PROVIDER` | `gemini` |
| `GEMINI_MODEL` | Gemini model name |
| `CLIENT_ORIGIN`, `API_ORIGIN` | Allowed browser origin and API origin (local dev) |

On Vercel, set these in Project Settings > Environment Variables (Production), and allow `0.0.0.0/0` in Atlas Network Access because Vercel IPs are not fixed. Redeploy after changing variables.

## Deployment notes

- `vercel.json` rewrites `/api/*` to the serverless handler and everything else to the SPA.
- `/api/health` reports `storage: mongodb` and `database: connected` when the database is reachable.

## Known limitations

- Images are stored as Base64 in MongoDB (fine for a prototype, not for scale)
- No likes, comments, reports or moderation on the community wall yet
- No email verification or password reset yet
- Free-tier Gemini quota limits AI usage, so AI routes are rate limited per IP

## Roadmap

Likes and saved memes, remote image storage, moderation, CI with `npm test`.

## Author

Raj Birla. GitHub: https://github.com/rajpatvariya-bot
