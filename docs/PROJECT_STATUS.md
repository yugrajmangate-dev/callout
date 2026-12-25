# Status: 3-cloud9-jetbrains (Callout)

## Done
- 2026-12-07: folder, brief and plan created; registration done.
- 2026-12-08: rules and Category 3 "Submission Specifics" read: under 3 minutes per play, simple controls, a useful gamer skill, local live leaderboard on a second monitor without Wi-Fi (bonus), clean reset and sustained responsiveness, original assets (no Riot content), JetBrains tool required (other editors allowed alongside). Submission period started Nov 17, so building now counts.
- 2026-12-08: GRID starter data and its license reviewed; decided not to use it (license forbids sharing derived data and ends with the hackathon).
- 2026-12-08: game design written: docs/GAME_DESIGN.md ("Callout", a callout-reaction aim drill with a live booth leaderboard).

- 2026-12-10: WebStorm 2026.3.1 installed (Homebrew, entrant's OK); shared run configurations in `.run/` (dev, test, soak, build, preview, typecheck).
- 2026-12-10: milestones 1 to 4 built: title with animated hint, countdown, 60-second round (Hold, Flick with teammates, Clutch with doubles), scoring and score card, initials (keyboard or tap arrows, blocklist), leaderboard window (today's top 10, live score of the current player, records) over BroadcastChannel + IndexedDB, attract mode after 30 s idle, timeouts, staff keys (Ctrl+Alt), offline service worker in production builds.
- Checks 2026-12-10: 16 tests pass (`npm test`, includes the 500-round soak test: slowest round 4.4 ms of logic); `npm run typecheck` clean; production build 31 KB game + 4 KB board. In Chrome: title, round with arrow and peek, Flick teammate, results, blocked initials refused, tap arrows, save, live board update, demo mode, and real pointer hits (scripted clicks scored 4,131 from 15 hits). No console errors.

## Next
1. Entrant: open WebStorm (licence screen: choose non-commercial use), open this folder, run the **dev** configuration and play; use WebStorm for commits from here on.
2. Milestone 5 polish: sound check on the booth laptop's voices, art pass, accessibility (reduced motion, contrast), touch test on a tablet, title-to-score timing check (target about 75 s).
3. Host the static build for judges (GitHub Pages) once the repository is public (entrant's OK).
4. Entrant decides: bonus prize case study (AI-powered workflow story), and synthesised versus recorded callout voice.
5. Demo video (check the length limit on the rules page) and Devpost text.

- 2026-12-10: public repo https://github.com/yugrajmangate-dev/callout (MIT); GitHub Pages deploy (tests run first) live at https://yugrajmangate-dev.github.io/callout/. Devpost draft "Callout" filled (story, tags, live and repo links; additional info: Category 3, new, URLs, testing steps, methodology). Not submitted. Open answers listed in docs/SUBMISSION.md.
- 2026-12-10: Devpost thumbnail (3:2 cover) and gallery (cover, mid-round gameplay from the demo round) uploaded and saved; images in docs/media, gameplay screenshot in the README. Video script in docs/VIDEO_SCRIPT.md (about 2:55, includes the WebStorm part). Tests: 16 pass.
- 2026-12-26: accessibility, part of milestone 5: the game honours the system "reduce motion" setting (`src/motion.ts`). Hit sparks fade in place (4 instead of 16), score text no longer rises, and the blinking "click to play" text and the call glow stay steady. Without the setting nothing changes (same pulse ranges as before). It follows the setting live. 3 new tests (19/19 pass), typecheck clean, build OK. The leaderboard page already turned off its flash animation for reduced motion.
- 2026-12-26: entrant away all December (worst case). WebStorm setup moved to Jan 1; Cloud9 sessions run Jan 1-10; video Jan 10; submit Jan 11 (deadline Jan 13, 12:30 AM IST).
