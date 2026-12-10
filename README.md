# Callout

**A 60-second booth game that trains the skill every team player needs: reacting to a callout.** A voice calls where the enemy will peek ("left", "top right"); you snap your crosshair there and click before it hides. Hit a teammate and you lose points. Your score, median reaction time, accuracy and best streak go on a live leaderboard on the booth's second monitor, with no Wi-Fi needed.

Built for Cloud9 × JetBrains "Sky's The Limit", Category 3 (Event Mini Game), in WebStorm.

**Play it:** https://yugrajmangate-dev.github.io/callout/ (leaderboard: https://yugrajmangate-dev.github.io/callout/board.html)

![A Callout round: the call "TOP" with the enemy peeking at the top spot](docs/media/gameplay.jpg)

## How to play
- Mouse or touch only. Point and click (or tap) the **red diamond** at the spot that was called.
- **Teal circles are teammates.** Don't shoot them.
- One round is 60 seconds in three phases:
  1. **Hold** (0–20 s): one call at a time, with an arrow to help.
  2. **Flick** (20–40 s): two spots light up, the call names one; a teammate peeks at the other.
  3. **Clutch** (40–60 s): faster calls, shorter peeks, sometimes two enemies at once.
- A hit scores 100 plus a speed bonus (full bonus at 200 ms or faster). Every 5 hits in a row adds x0.5, up to x3. A miss, a late reaction or a teammate hit costs 50 and resets the streak.
- The title screen shows a 4-second animated hint, so no tutorial is needed.

Calls are both **spoken** (the browser's built-in speech, offline voices) and **shown** as a word, so the game works in a loud hall and for players who can't hear.

## Booth setup (one laptop, two screens, no network)
1. `npm install`, then `npm run build`, then `npm run preview`. Or serve `dist/` from any static web server.
2. Open `http://localhost:8000/` on the main screen. Press **Ctrl+Alt+F** for fullscreen.
3. Press **Ctrl+Alt+B** to open the leaderboard window, drag it to the second monitor, and make it fullscreen.
4. After the first load everything is cached (service worker), so the booth keeps working offline.

Between players nothing carries over: every round starts fresh. The score screen returns to the title after 20 seconds without input (the score is saved as `---`). After 30 seconds idle on the title, an attract mode plays a demo round with today's top scores.

### Staff keys (hold Ctrl+Alt)
| Key | Action |
|---|---|
| B | Open the leaderboard window |
| F | Fullscreen on or off |
| M | Sound on or off |
| D | Start the demo (attract) round now |
| E | Export all scores as CSV |
| R, then R again within 3 s | Clear today's board |
| H | Show this list on screen |

Only three initials and the scores are stored, in the browser on the booth laptop. Initials are letters only, and a blocklist keeps rude words off the public screen.

## Develop
Needs Node 24 or newer.

```bash
npm install
npm run dev        # http://localhost:8000/ and /board.html, rebuilds on save
npm test           # game logic, leaderboard rules, and the 500-round soak test
npm run typecheck
```

The project includes shared WebStorm run configurations (`.run/`): **dev**, **test**, **soak**, **build**, **preview** and **typecheck**.

## How it works
- **`src/game/`**: the rules, with no DOM. `Round` is a state machine fed the clock and clicks; it reports events (callout, peek, hit, fault, phase, end). The random generator is seeded, so any round can be replayed in a test. `Bot` plays attract mode and the soak test through the same API as a player.
- **`src/board/`**: ranking, the booth day, initials and CSV rules (pure), the IndexedDB store, and the BroadcastChannel messages between the two windows.
- **`src/app.ts`**: screens (title, countdown, play, results, demo), input, staff keys. **`src/draw.ts`**: all art, drawn as shapes on a canvas. **`src/effects.ts`**: sparks and floating text from fixed-size pools, so a day of play does not build up garbage.
- **`src/board-main.ts`**: the leaderboard window: today's top 10, the live score of the current player, best score, fastest reaction and players today.

## Tests
- Scoring, phases, hits, misses, late reactions, teammate hits, Clutch doubles, round end, replay from a seed, the hit test and spot layout.
- Leaderboard ranking and ties, the booth day, initials filter, CSV export (including formula-safe fields), and the store.
- **Soak test:** 500 full rounds back to back by the bot, checking that every round ends on time, nothing piles up, at most three targets are out at once, and a round's logic simulates in a few milliseconds.

## Original work
All art is drawn in code from simple shapes, and sounds are synthesised; there are no image or audio files and no third-party assets, logos or game content. Callout does not use GRID esports data.

## License
MIT, see [LICENSE](LICENSE).
