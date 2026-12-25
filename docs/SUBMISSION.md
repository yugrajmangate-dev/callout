# Devpost submission draft (Cloud9 x JetBrains "Sky's The Limit")

Fields still open: YouTube video, how JetBrains tools were used (the entrant's own words about their WebStorm use), AI-tools answer if asked, declarations, final submit. The entrant should genuinely use WebStorm (run, debug, test, commit) before submitting, as the rules require.

- **Project name:** Callout
- **Tagline:** A 60-second booth game that trains reacting to a teammate's callout, with a live offline leaderboard on a second monitor.
- **Category:** 3, Event Mini Game
- **Try it:** https://yugrajmangate-dev.github.io/callout/ · Leaderboard: https://yugrajmangate-dev.github.io/callout/board.html · Code: https://github.com/yugrajmangate-dev/callout
- **Built with:** typescript, html5-canvas, web-audio-api, web-speech-api, indexeddb, esbuild, webstorm, github-pages

## Inspiration
At an esports booth people queue for a minute of fun, and pro players win rounds on comms: someone calls "two top right" and the team's crosshairs are already there. We wanted a booth game that is instantly playable by anyone, takes exactly 60 seconds, and still trains a real competitive skill: reacting to a callout instead of to the enemy.

## What it does
- A voice calls where the enemy will peek ("left", "top right"); the call is also shown as a word, so it works in a loud hall and for players who can't hear. Snap to the spot and click or tap the red diamond before it hides.
- Teal circles are teammates: hit one and you lose points.
- One round has three phases: **Hold** (one call, with an arrow), **Flick** (two spots light up and the call names one, a teammate peeks at the other), **Clutch** (faster calls, shorter peeks, sometimes two enemies).
- Score: 100 per hit plus a speed bonus, streak multiplier up to x3; misses, late reactions and teammate hits cost 50.
- The score card shows score, median reaction time, accuracy and best streak; players enter three initials (rude words blocked).
- A second monitor shows today's top 10, the current player's live score, best score, fastest reaction and players today.

## Built for a real booth
- One laptop, two screens, no network: the leaderboard window talks to the game over BroadcastChannel, scores live in IndexedDB, and a service worker caches everything after the first load.
- Unattended use: attract mode plays a demo round after 30 s idle, the score screen returns to the title after 20 s, and every round starts fresh.
- Staff keys (Ctrl+Alt): open the board, fullscreen, mute, demo, export CSV, clear today (press twice), help.
- No tutorial needed: the title screen shows a 4-second animated hint.
- Players who turn on "reduce motion" in their system get the same game without flying sparks, rising text or blinking.

## How we built it
- TypeScript, Canvas 2D and the Web Audio API; voices from the browser's built-in speech synthesis. No game engine, no image or audio files: all art is drawn from shapes and all sounds are synthesised.
- Game rules in a DOM-free `Round` state machine fed the clock and clicks, with a seeded random generator, so any round can be replayed in a test. A bot plays attract mode and the soak test through the same API as a player.
- Fixed-size pools for sparks and floating text, so a full day of play creates no garbage build-up.
- Set up as a WebStorm project, with shared run configurations (dev, test, soak, build, preview, typecheck) checked into the repository; esbuild for bundling; tests with Node's test runner.
- 19 tests, including a soak test of 500 bot rounds back to back that checks every round ends on time, nothing piles up and a round's logic runs in milliseconds. Every push runs the tests and publishes to GitHub Pages.

## Challenges we ran into
- Fairness at speed: peeks, decoys and double enemies had to feel fast but never impossible, so each phase has its own peek and gap timings, checked with the bot in the soak test.
- Two windows, no server: keeping the live board in sync and recovering when the game window is closed (the board goes idle after 3 s without updates).
- Pointer accuracy on scaled and high-DPI screens: hit tests use the canvas's on-screen box, so touch and mouse land exactly where the player taps.

## Accomplishments that we're proud of
A booth game staff can leave running all day: it resets itself, attracts players when idle, works offline, and the soak test proves 500 rounds in a row behave.

## What we learned
For a booth, the hard part is everything around the minute of play: reset, idle, staff controls and offline. Designing those first made the game itself simpler.

## What's next for Callout
A QR code on the score card to share a result, agent-style map layouts, a team mode where two players split the calls, and optional per-event themes.

## Original work
All art and sound are made in code. No third-party assets, logos or game content, and no GRID data (its license does not allow a public booth game to share derived data).

## Additional info answers (filled 2026-12-10)
Submitter Individual, India, Category 3, new project, repository and live demo URLs, testing instructions and methodology write-up are in the draft.

Left for the entrant (their own experience and declarations):
- "Explain how your project meets the main technology requirement" and "Which JetBrains tools did you use?": judges score how thoroughly JetBrains tools were used. Before answering, actually work in WebStorm: run **dev**, **test** and **soak** from the run configurations, debug a function with a breakpoint, commit from the IDE's Git tool. Optionally use Junie (JetBrains' AI agent, inside WebStorm) for a milestone 5 polish task, which would also allow a truthful "Yes" to the Junie question. Then describe what you did. If WebStorm becomes the main tool, the story line "Set up as a WebStorm project" can say "Developed in WebStorm".
- Junie and Air questions, the AI-tools question (answer truthfully), the two survey questions, bonus prize (needs a write-up about using JetBrains tools), three eligibility ticks.
