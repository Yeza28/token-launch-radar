# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Yeza28/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Yeza28/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Launch Radar v2: peer-priced implied launch values for every pre-token protocol in the sealed DefiLlama snapshot. Category mcap/TVL multiples are shrunk in log-space toward the global median, with capped growth, maturity and reach adjustments, p25-p75 uncertainty bands, readiness scores, costed farm plans per category (budget, time, risk, sizing tier, TVL -40% exit rule), and a budget farm planner in a static dashboard — sortable, filterable, searchable, with a detail view per protocol that breaks down its model.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /input/snapshot.json
```

With no `/input` mounted, pass any snapshot with `--input <snapshot.json|directory>`; the program writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` into the output directory, deterministically — the same snapshot bytes give the same output bytes.

---

<sub>Entered on [make.fun](https://make.fun/?ref=50nh4173&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
