# Notes: 3-cloud9-jetbrains

Decisions, requirements and lessons go here.

## Decisions (2026-12-08)
- Concept: "Callout", reacting to teammate callouts (audio + arrow) with point-and-click; fits "useful gamer skill" and "simple controls".
- No GRID data: its license allows use only to build and show the project during the hackathon and forbids making the data or derivatives available to third parties; a public booth game would do that.
- Leaderboard on a second monitor via BroadcastChannel between two pages on the same laptop: live, offline, no server.
- No Riot or Cloud9 logos or assets; original sky theme.

## Build decisions (2026-12-10)
- Game rules are a DOM-free state machine (`src/game/round.ts`) fed the clock and clicks, with a seeded RNG: the same code drives play, attract mode, unit tests and the soak test.
- Pointer position comes from clientX minus the canvas box, not offsetX: offsetX is unreliable for synthetic events and some touch paths (found when scripted clicks scored nothing).
- Staff keys use Ctrl+Alt: Ctrl+Shift+R is a hard reload on Windows browsers and cannot be blocked.
- No assets: art is drawn from shapes and sounds are synthesised, so originality is easy to show and the build is 35 KB.
- Service worker only in production builds (`npm run build` / `preview`); it is cache-first, so after a rebuild the first reload still shows the old version and the next one the new.
- Effects use fixed pools and the per-frame target map is reused, so long booth sessions do not grow memory.
