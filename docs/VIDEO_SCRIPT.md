# Demo video script (under 3 minutes)

Category 3 judges look for: playable in under 3 minutes, simple controls, a useful gamer skill, a live local leaderboard on a second monitor without Wi-Fi, clean reset between players, and thorough use of JetBrains tools. The video should show each of these. Narration is in quotes; say it in your own words. Record the screen at 1080p with system audio on, so the spoken calls are heard.

Before recording: work in WebStorm for real first (see "Additional info answers" in SUBMISSION.md), so the WebStorm part shows your own run, test, debug and commit. Turn Wi-Fi off for the booth part. Clear today's board (Ctrl+Alt+R twice), then play two or three practice rounds so the board has entries.

| Time | Screen | Audio |
|---|---|---|
| 0:00–0:12 | Title screen with the 4-second animated hint | "At a booth people queue for a minute of fun. Pro teams win rounds on comms: someone calls 'top right' and every crosshair is already there. Callout trains exactly that, in 60 seconds." |
| 0:12–0:30 | Click to start; countdown; Hold phase: calls with arrows, a few hits with sparks and speed bonus | Game audio: the spoken calls. Narration: "A voice calls a spot and it is written on screen. Snap there and click the red diamond before it hides. Faster hits score more." |
| 0:30–0:50 | Flick phase: two spots light up; deliberately hit a teal teammate once, then continue | "In the second phase two spots light up but only one is called. The teal circle is your teammate: shoot it and you lose points and your streak." |
| 0:50–1:05 | Clutch phase: faster calls, a double enemy, streak multiplier climbing | "The last twenty seconds are faster, sometimes with two enemies. Every five hits in a row raises the multiplier." |
| 1:05–1:20 | Results screen: score, median reaction time, accuracy, best streak; type initials with the arrows; save | "At the end you get your median reaction time, accuracy and best streak, and three letters for the board. Mouse or touch only: no keyboard needed." |
| 1:20–1:40 | Second window (board.html) beside the game; the new score appears live; show Wi-Fi off in the menu bar | "The leaderboard runs on the booth's second monitor and updates live, from the same laptop, with Wi-Fi off. There is no server." |
| 1:40–1:55 | Leave the results screen idle: it returns to the title, then the attract demo starts | "Unattended, it resets itself: the score screen times out, and after thirty seconds the title plays a demo round to pull people in. Staff keys handle fullscreen, mute, CSV export and clearing the day." |
| 1:55–2:40 | WebStorm: the project open, the Run widget listing dev, test, soak, build, preview, typecheck; run **test** (16 pass) and **soak** (500 rounds); a breakpoint in `src/game/round.ts` hit while stepping a round; commit from the Git tool window | "Built in WebStorm. The run configurations are shared in the repository, so anyone who opens it gets dev, test, soak and build. The game rules are a pure state machine with a seeded random generator, so the same code runs the game, the demo and the tests. The soak test plays 500 rounds to prove it stays fast over a long booth day." Describe only what you actually did in WebStorm. |
| 2:40–2:55 | Browser at the live link, then the README | "All art is drawn in code and every sound is synthesised, so it is 35 KB and fully original. Play it at the link below." |

Total: about 2:55. Keep the cut under 3:00; trim the Clutch or attract part first.

## Notes
- Hit a teammate on purpose only once, so it reads as a demonstration and not as bad play.
- If you used Junie for a real task, show it for a few seconds in the WebStorm part and say what it did; if not, leave it out.
- Say "tested in Chrome"; do not claim other browsers unless you tried them.
- No Riot or Cloud9 logos or footage anywhere in the video.
