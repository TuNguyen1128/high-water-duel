# high-water-duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/TuNguyen1128/high-water-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/TuNguyen1128/high-water-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

High Water Duel is a two-hand card duel on four flooding lanes. You and the
Tidekeeper each hold five cards — its hand face up, its intent announced.
Play a card onto a lane whose top rank it neighbours, equals, or wraps
(A↔K; aces are wild). Suit matches hit harder, kings hit hardest, queens
mend, jacks draw, equal ranks raise a shield, and a lane grown to five
cards flushes for heavy damage. The flood surges every eighth round.
First duelist to 0 life loses. Keyboard (1–5, Q/W/E/R, Space) and mouse;
no network, no dependencies.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` through any static file server. The hand-in
program is `main.ts` (Node 22.18+): `MAKEFUN_OUTPUT_DIR=out node main.ts`
writes `game/`, `screenshots/` and `dossier.json` to `out/`.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
