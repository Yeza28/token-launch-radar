# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Yeza28/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Yeza28/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: it reads the sealed DefiLlama snapshot and ranks every protocol that records no token yet by an implied launch value, with a farm plan for each. The value model is peer-priced — for every category, the snapshot's own live tokens give a median market-cap-to-TVL multiple, and a pre-token protocol's value is its TVL times that multiple, adjusted for its seven-day TVL growth, its maturity since listing, and its reach across chains. The board covers the whole watchlist and every early protocol below the floor that is not a product of a token that already trades; protocols whose token already trades are set aside as the live set the multiples are learned from. The dashboard is a static page — sortable, filterable, with a detail view that rebuilds each protocol's value from the figures it shows and lists the farm steps with their cost and time.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /input/snapshot.json
```

With no `/input` mounted, pass any snapshot with `--input <snapshot.json|directory>`; the program writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` into the output directory, deterministically — the same snapshot bytes give the same output bytes.

---

<sub>Entered on [make.fun](https://make.fun/?ref=50nh4173&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
