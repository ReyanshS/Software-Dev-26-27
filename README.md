# Grasp

Grasp is a speaking-first place to practise Spanish or English with other people.
Join a room with a code, talk through a real-life scene, and keep a daily word
and conversation prompt going on the side. There is no text practice: no
writing prompts, no room chat, and no typing yourself into a scene.

## What is inside

- **Onboarding** — English or Spanish only for now, a pace, a daily goal.
- **Today** — a word with pronunciation and a conversation prompt you can hear,
  translate locally, and take into a room or a solo scene. The right-hand rail
  tracks the word, a scene and a room call.
- **Rooms** — join with a six-character code or host your own. Each room has a
  shared scene and conversation prompt, room and personal streaks, and live
  audio calls. You can call one person, pick several people for a group call, or
  call the whole room.
- **Scenes** — six spoken roleplay setups (café, market, directions, plans,
  flat, interview). Use them solo or take the same scene into a room. Each has
  missions, starter lines you can hear, speech input and playback, and grammar
  notes under your own spoken lines.
- **Phrasebook** — keep words and lines, search them, hear them in the language
  they were saved in, and remove them. Each phrase stores its own language, so
  reversing English and Spanish does not replay an old line in the wrong voice.
- **Progress** — a five-week activity mosaic, pocket grammar notes, controls for
  your name, pace, goal and language direction, and a confirmed reset. Reversing
  the path keeps rooms and saved phrases but clears solo scenes that belonged to
  the old learning language.

## Calls

Calls are live audio only. They are not recorded and they are not transcribed.
The browser captures the microphone, peers connect directly over WebRTC, and the
small SDP/ICE handshake travels through the app's D1 database. There is no call
vendor or extra service to configure.

- One active call per room at a time.
- The starter chooses one person for a **direct** call, several people for a
  **group** call, or everyone else for a **whole-room** call.
- Invitees get a ringing card in the room. Joining asks for microphone access.
- Each participant can mute, leave, and see who is still on the call. The
  starter can end the call for everyone.
- Calls use public STUN servers. There is no TURN relay in this version, so a
  very restrictive network may block audio between two people. Add a TURN
  service if you need reliable calls across those networks.
- Headphones are recommended for group calls to avoid feedback.

Solo scenes use the browser's speech recognition to turn your speech into a
transcript. That transcript is sent to Grasp for the partner reply and grammar
notes; the audio stays in the browser. Speech recognition needs Chrome, Edge or
Safari. There is deliberately no text fallback. Room calls do not depend on
speech recognition, so a browser without it can still use live audio rooms.

The app is fully usable with **no model key**. The guided partner and local
grammar lens handle solo scenes. A model is only used when you switch on the
**AI backup** inside a solo scene. There is no AI tutor and no text translation
feature.

## Run and check

Requires Node.js 22.12 or newer.

```sh
npm install
npm run dev      # Vite prints the loopback URL; usually 127.0.0.1:5173
npm test
npm run typecheck
npm run build
```

On a loopback origin with no auth configuration, Grasp uses one clearly labelled
local preview identity. That fallback never applies on a hosted origin. Hosted
sign-in uses Sign in with Freebuff through `src/worker/index.ts`.

## Optional AI

The server reads three optional variables:

| Variable         | Default                            |
| ---------------- | ---------------------------------- |
| `OPENAI_API_KEY` | empty — guided partner and notes   |
| `AI_BASE_URL`    | `https://freebuff.com/api/v1/paid` |
| `AI_MODEL`       | `gpt-4o-mini`                      |

Copy `.env.example` to `.env`, add the key and restart the dev server. The key
stays on the server and is never sent to the browser. The guided partner is the
default even with a key; the AI backup is off until you switch it on inside a
scene. Each user gets at most 30 model calls a day; when that runs out, or the
request fails, the scene falls back to its guided script without breaking.

Hosted: put `OPENAI_API_KEY` in **Sites → Secrets** (not in the repository and
not in chat). The `AI_MODEL` name can be adjusted to a model your account
supports.

## How it is built

- `src/shared/content.ts` — curated words, conversation prompts, scenes, starter
  lines, pocket grammar, both language directions.
- `src/shared/lens.ts` — deterministic spoken-grammar lens, intent detection and
  the scene-neutral guided replies. No network, no tokens.
- `src/worker/app.ts` — session, profile, dashboard, daily word, phrasebook,
  progress, language reversal.
- `src/worker/practice.ts` — solo scenes, spoken turns, missions, guided reply
  with an opt-in AI backup.
- `src/worker/groups.ts` — room codes, membership, room detail, leaving and host
  transfer.
- `src/worker/calls.ts` — direct/group/room call lifecycle, invitations,
  participant state, cleanup and WebRTC signaling.
- `src/worker/db.ts` — idempotent D1 schema, call tables, mappers, XP, streaks
  and room queries.
- `src/worker/ai.ts` — OpenAI-compatible adapter for the optional solo partner.
- `src/client/` — React 19 SPA with a tiny History API router, shared UI kit,
  warm terracotta stylesheet, voice dock and call surfaces.
- `src/client/demo.ts` — browser-local Vercel preview data, isolated behind
  `VITE_DEMO`; the Cloudflare worker remains the real backend.

Every query is bound and scoped by the authenticated `sub`. Rooms are readable
only by members, calls are readable only by their participants, and every
mutation is checked for same-origin. Profile data is returned with
`Cache-Control: private, no-store`.

The call signaling is intentionally modest: D1 polling plus WebRTC. It is small
enough to run on Sites without another service, but it is not a replacement for
a dedicated realtime/TURN stack at larger scale.

## Vercel preview

The repository includes a static Vercel target for showing the interface before
the backend is connected:

```sh
npm run build:vercel   # plain Vite build in dist-vercel
npm run preview:vercel # serve that build locally
```

`vercel.json` uses that build and serves the SPA from `dist-vercel`. The
Vercel build runs in **preview mode** (`VITE_DEMO=true` in `.env.vercel`):
profile, words, scenes, phrases, progress and room creation are stored in the
browser's localStorage. There is no server, database, sign-in or live audio
call signaling in this mode, so data belongs to one browser. Replace the demo
API in `src/client/demo.ts` with the hosted backend when it is ready.

## Publishing with Freebuff Sites

When you want it live:

1. Create or inspect the site and target preview first.
2. Enable Sign in with Freebuff, passing the dev server's loopback origin so
   local sign-in can be tested with the returned development variables.
3. Provision D1 as `DB`.
4. Build, then deploy with `deploy.json` (`dist/grasp/index.js` and
   `dist/client`). Sites injects `FREEBUFF_CLIENT_ID`, `FREEBUFF_ISSUER` and
   `APP_ORIGIN`.
5. Inspect the environment to confirm it is actually published before saying so.

The optional AI key is a customer secret in Sites → Secrets. D1 and auth are the
only infrastructure this app needs; calls use the same D1 database and public
STUN servers.
