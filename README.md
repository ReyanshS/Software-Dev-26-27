# Grasp

Grasp is a speaking-first place to practise Spanish or English. It has a daily
word, spoken roleplay scenes, a phrasebook, progress tracking, and rooms for
practising with other people.

The app is currently set up as a **static Vercel preview**. There is no database
or auth backend in this deployment yet: data lives in the browser, and the
multi-person room and call features are waiting for the backend your friend will
add.

## What works in the Vercel preview

- **Onboarding** — choose English or Spanish, a pace, a daily goal and a name.
- **Today** — a daily word with pronunciation, a conversation prompt, and a
  button to save the word to your phrasebook.
- **Scenes** — six spoken roleplay scenes with missions, starter lines, browser
  speech input, reply playback and local grammar notes. The guided partner works
  entirely in the browser.
- **Phrasebook** — save, search, hear and remove words and lines.
- **Progress** — activity mosaic, pocket grammar, name/pace/goal controls,
  language reversal and reset.
- **Rooms** — create and reopen local rooms with a scene and conversation
  prompt.

Preview data is stored in `localStorage`, so it belongs to one browser. Clearing
site data resets the preview. There are no accounts or shared records.

## What is not connected yet

- Live audio rooms and calls.
- Joining a room from another device or browser.
- Accounts, sign-in and per-user server data.
- Cross-device progress, phrases and room membership.
- The optional AI partner.

Room codes in the preview are local to the browser. The room page explains this
instead of pretending another person can join.

## Run locally

Requires Node.js 22.12 or newer.

```sh
npm install
npm start                # local development app (same as npm run dev)
npm run dev              # explicit development alias
npm run build:vercel     # static production build for Vercel
npm run preview:vercel   # serve the static build locally
npm test
npm run typecheck
```

`npm start` and `npm run dev` use the existing local development server. The
Vercel deployment does **not** use that server; it builds only the static client.

## Deploying to Vercel

The repository includes a ready-to-use Vercel configuration.

1. Push the repository to GitHub.
2. Import the repository in Vercel. Leave the project root at the repository
   root; do not select a subfolder.
3. Choose **Vite** as the framework preset if Vercel asks. The checked-in
   `vercel.json` controls the real build.
4. Deploy. No environment variables or database are required for this preview.

If you set the project up manually, use:

- **Build command:** `npm run build:vercel`
- **Output directory:** `dist-vercel`

The Vercel build always uses `VITE_DEMO=true`; the checked-in `.env.vercel` is a
public non-secret copy of that flag for local preview builds. `vercel.json` also
rewrites client-side routes such as `/practice` and `/groups` back to `index.html`.

Pushing to the connected branch will trigger a new Vercel deployment.

## When the backend is added

The static preview is isolated behind `src/client/demo.ts` and the
`VITE_DEMO` flag. To connect a real backend:

1. Replace the demo API in `src/client/demo.ts`, or point the app at real API
   routes.
2. Remove `VITE_DEMO=true` from `.env.vercel` and remove the Vercel static-only
   build once server routes are available.
3. Keep secrets on the server. Never prefix credentials with `VITE_`; Vite
   exposes those values to the browser.
4. Re-test accounts, two-browser room joining and live calls with real
   participants.

The repository also contains an existing worker implementation under
`src/worker/` and the corresponding server tests. It is **not** part of the
Vercel static build; it is available as a starting point for the backend work.

## Project layout

- `src/client/` — React 19 SPA, shared UI, speech input and the local preview
  API in `src/client/demo.ts`.
- `src/shared/` — curated words, prompts, scenes, translations and the
  deterministic guided-partner/grammar logic.
- `src/worker/` — existing server implementation, not deployed by Vercel yet.
- `src/client/demo.ts` — browser-local data for the current Vercel preview.
- `vite.vercel.config.ts` — plain static build configuration for Vercel.
- `vercel.json` — Vercel build command, output directory and SPA rewrites.
- `.env.vercel` — public `VITE_DEMO` flag used by the preview build.
- `tests/` — backend and preview tests.

## Scenes and speech

Solo scenes use the browser's speech recognition to turn speech into text.
Speech recognition needs Chrome, Edge or Safari. There is deliberately no text
fallback for speaking a scene. Reply playback uses the browser's speech
synthesis.

In the current preview, the transcript and guided replies stay in the browser.
No audio is recorded or sent anywhere.

## Optional AI and other server variables

The Vercel preview does not use a model. The optional server adapter in
`src/worker/ai.ts` reads these variables when a backend is connected:

| Variable         | Default                            |
| ---------------- | ---------------------------------- |
| `OPENAI_API_KEY` | empty — guided partner and notes   |
| `AI_BASE_URL`    | `https://freebuff.com/api/v1/paid` |
| `AI_MODEL`       | `gpt-4o-mini`                      |

Keep these in a server-side environment or secret store. Do not put them in
`.env.vercel` or any other `VITE_`-prefixed variable.
