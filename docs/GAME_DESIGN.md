# Callout: game design (draft, 2026-12-08)

Category 3, Event Mini Game. Built in WebStorm (the JetBrains requirement); see "JetBrains use" below.

## Pitch
A 60-second aim drill built around a skill every competitive player needs: **reacting to a teammate's callout**. A voice calls where the enemy will peek ("left", "top right", "behind the box"); you snap your crosshair there and click when the target appears. It trains crosshair placement from comms, measures your reaction time, and puts you on the booth's live leaderboard.

## What the category asks for, and how Callout meets it
| Asked for | Callout |
|---|---|
| Fast: under 3 minutes, high replayability | 60-second round; title to score screen in about 75 seconds |
| No tutorial; simple controls | Mouse or touch only: point and click. A 5-second animated hint plays on the title screen |
| A useful gamer skill | Reaction to audio and visual callouts, flick accuracy, holding angles; the score card shows median reaction time, accuracy and best streak |
| Local live leaderboard on a second monitor, no Wi-Fi | A leaderboard page opened on the second monitor of the same laptop, updated live through BroadcastChannel; scores stored in IndexedDB; daily top score |
| Booth-ready: clean reset, sustained use | Attract mode when idle, automatic return to the title screen, a staff reset key, and a soak test that plays hundreds of rounds by bot and checks memory and frame time |
| Original, not Riot content | Original names, shapes, sounds and a sky theme ("Sky's The Limit"); no Riot or team logos |

## Core loop (one round, 60 seconds)
1. **Hold** (0 to 20 s): one callout at a time; a target peeks from the called spot after a short random delay. Click it before it hides.
2. **Flick** (20 to 40 s): two spots light up, the callout names one; the other is a decoy. Hitting the decoy costs points.
3. **Clutch** (40 to 60 s): faster callouts, shorter peeks, occasional double peeks.

Scoring: hit = 100 + speed bonus (faster than 300 ms scores more); miss or decoy = -50; streak multiplier up to x3. The score screen shows score, median reaction time, accuracy, best streak and the player's rank today, then asks for three initials (arcade style; a small blocklist keeps rude words off the board).

Callouts are both **heard** (short recorded or synthesised words, played offline) and **shown** (an arrow and the word), so the game works in a loud hall and for players who cannot hear.

## Booth details
- Attract mode after 30 s idle: a demo round plays itself with the top scores overlaid.
- Score screen returns to the title after 20 s without input; no state carries over between players.
- Staff keys (Ctrl+Alt, which browsers do not use; Ctrl+Shift+R would hard-reload on Windows): B opens the leaderboard window, F fullscreen, M mutes, D starts the demo, E exports scores as CSV, R twice within 3 s clears today's board, H lists the keys.
- Works fully offline after the first load (service worker); a single laptop with a second monitor is enough.
- Privacy: only three initials and scores are stored, on the device.

## Tech
- TypeScript, HTML Canvas 2D, Web Audio. Bundled with esbuild; no runtime dependencies.
- Two pages: `index.html` (game) and `board.html` (leaderboard), talking over BroadcastChannel.
- Fixed-step game loop with requestAnimationFrame; object pools so long sessions do not build up garbage.
- Tests: scoring, phase timing, leaderboard ranking and daily reset, initials filter; a headless soak test of 500 bot rounds.
- Hosted as a static site for judges (the "working project" link), plus the booth setup steps in the README.

## JetBrains use
- WebStorm is the IDE for the build: run configurations for the dev server and tests, the debugger on the game loop, the performance profiler during the soak test, and Git from WebStorm.
- The entrant installs WebStorm (free for non-commercial use, or the hackathon's All Products Pack code) and uses it throughout; the README and video show it.

## GRID data: not used
The data is optional for Category 3. Its license forbids sharing the data or anything derived from it with third parties and ends with the hackathon, which a public booth game would break. Callout uses no GRID data.

## Open decisions
- Optional bonus prize (AI-powered workflow story): a case study of how AI or JetBrains tools helped. Entrant to decide whether to enter.
- Sound: synthesised speech (no assets, varies by browser) or a few recorded words in the entrant's own voice (consistent, original).

## Milestones (build in WebStorm)
1. Playable loop: title, 60-second round with Hold phase, score screen.
2. Flick and Clutch phases, scoring and stats.
3. Leaderboard page, IndexedDB, BroadcastChannel, initials.
4. Booth hardening: attract mode, resets, staff keys, offline, soak test.
5. Polish: sky theme art, sounds, accessibility, README, video.
