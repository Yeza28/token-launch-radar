// Launch Radar v2 — peer-priced implied launch value with honest uncertainty.
// Model: implied = TVL x shrunk category peer multiple (mcap/TVL of live tokens
// in the same snapshot, log-space shrinkage k=4 toward the global median,
// ratios winsorized to [0.005, 5]) x growth x maturity x reach, each
// adjustment capped so no single signal can dominate. Every row also carries
// a p25-p75 band from its peer set, a peer count, and a readiness score.
export type Protocol = {
  slug: string; name: string; category: string | null; chains: string[];
  tvl_usd: number; change_7d: number | null; mcap_usd: number | null;
  listed_at: string | null; gecko_id: string | null; symbol: string | null;
};
export type Snapshot = { as_of: string; source: string; floor_usd: number; protocols: Protocol[]; watchlist: string[] };

const PRODUCT_CATS = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const EXCHANGES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2; };
const quantile = (v: number[], q: number) => { const s = [...v].sort((a, b) => a - b); return s[clamp(Math.floor(q * s.length), 0, s.length - 1)]!; };
const hasToken = (p: Protocol) => p.gecko_id !== null || p.symbol !== null || (p.mcap_usd !== null && p.mcap_usd > 0);
export function isProduct(p: Protocol): boolean {
  if (p.category && PRODUCT_CATS.has(p.category)) return true;
  if (/\s(v\d+(\.\d+)?|\d+\.0)$/i.test(p.name)) return true;
  if (/\b(wrapped|staked|staking)\b/i.test(p.name)) return true;
  return EXCHANGES.some((e) => p.name.toLowerCase().startsWith(e.toLowerCase()));
}
const ageDays = (p: Protocol, asOf: string) =>
  p.listed_at ? Math.max(1, Math.round((Date.parse(asOf) - Date.parse(p.listed_at)) / 86400000)) : 365;

export function adjustments(p: Protocol, asOf: string) {
  const growth = clamp(1 + (p.change_7d ?? 0) / 200, 0.85, 1.15);
  const maturity = clamp(0.75 + 0.25 * Math.log10(ageDays(p, asOf) / 30 + 1), 0.75, 1.15);
  const reach = clamp(1 + 0.02 * (p.chains.length - 1), 1, 1.12);
  return { growth, maturity, reach, total: growth * maturity * reach };
}
// Readiness: how "due" a launch looks from the record alone (0-100).
export function readiness(p: Protocol, asOf: string): number {
  const age = ageDays(p, asOf);
  const ageScore = clamp(Math.log10(age / 30 + 1) / Math.log10(40), 0, 1) * 40;
  const sizeScore = clamp(Math.log10(Math.max(p.tvl_usd, 1) / 5e6) / Math.log10(600), 0, 1) * 35;
  const reachScore = clamp((p.chains.length - 1) / 9, 0, 1) * 15;
  const momScore = clamp(((p.change_7d ?? 0) + 15) / 30, 0, 1) * 10;
  return Math.round(ageScore + sizeScore + reachScore + momScore);
}

const FARM: Record<string, { action: string; cost: string; time: string; risk: string }> = {
  'Risk Curators': { action: 'Deposit stablecoins into its curated vaults on the chain with the deepest TVL', cost: 'gas $1-5 on L2, $10-30 on mainnet', time: '30 min setup, then weekly check-ins', risk: 'vault strategy and curator risk; read the vault mandate first' },
  'Lending': { action: 'Supply a blue-chip asset, borrow a small amount against it, and repay on schedule', cost: 'gas $2-20 plus borrow interest', time: '45 min setup, monthly health checks', risk: 'liquidation if collateral falls; keep health factor above 1.6' },
  'Dexs': { action: 'Provide liquidity to a major pair and route a few real swaps through the pool', cost: 'gas $1-10 plus possible impermanent loss', time: '30 min setup, weekly rebalance', risk: 'impermanent loss on volatile pairs; prefer stable pairs' },
  'RWA': { action: 'Mint or buy its tokenized asset with a small ticket and hold through one yield cycle', cost: 'ticket from $50, gas $1-10', time: '1 hour including any KYC step', risk: 'issuer and redemption risk; check who custodies the underlying' },
  'Yield': { action: 'Deposit into its main yield vault and compound the position weekly', cost: 'gas $1-10 per deposit', time: '20 min setup, 10 min weekly', risk: 'smart-contract and strategy risk; start with a test amount' },
  'Onchain Capital Allocator': { action: 'Allocate to its flagship vault and keep the position through a full epoch', cost: 'gas $1-10, no lockup on most vaults', time: '30 min setup, epoch check-ins', risk: 'allocator can rotate strategies; monitor allocations' },
  'Basis Trading': { action: 'Deposit into its delta-neutral vault with a modest share of your stablecoins', cost: 'gas $1-10 plus funding-rate drag', time: '30 min setup, weekly monitoring', risk: 'funding can flip negative; size so a bad month is survivable' },
  'CDP': { action: 'Mint its stablecoin against over-collateralized collateral and use it in one partner protocol', cost: 'gas $5-25 plus stability fee', time: '1 hour setup, monthly checks', risk: 'liquidation below the collateral ratio; over-collateralize 200%+' },
  'Chain': { action: 'Bridge a small amount in, make weekly transactions, and use two native apps', cost: 'bridge fees $2-15 plus gas', time: '1 hour setup, 15 min weekly', risk: 'bridge risk; use the canonical bridge only' },
  'Restaking': { action: 'Restake a liquid staking token through its operator set and delegate to an active operator', cost: 'gas $5-20', time: '45 min setup, monthly operator checks', risk: 'slashing risk is new; cap exposure at a small share' },
  'Collateral Markets': { action: 'Deposit collateral into a vault and delegate it to one network or operator', cost: 'gas $5-20', time: '45 min setup, monthly checks', risk: 'slashing and withdrawal-queue risk' },
  'Payments': { action: 'Open a channel or wallet, route a few real payments, and keep a small balance active', cost: 'channel funding from $25 plus fees under $1', time: '1 hour setup, weekly activity', risk: 'liquidity locked in channels; start small' },
  'Insurance': { action: 'Buy a small cover policy on a protocol you already use, or stake in its underwriting pool', cost: 'premium from $10 per month of cover', time: '30 min setup', risk: 'claims depend on governance votes; read the policy wording' },
  'CeDeFi': { action: 'Open the account, complete verification, and keep a working balance earning its base rate', cost: 'no gas; possible minimum balance', time: '1 hour including KYC', risk: 'custodial counterparty risk; never park life savings' },
  'Governance Incentives': { action: 'Deposit into incentivized pools and vote or bribe-market participate each epoch', cost: 'gas $1-10 per epoch', time: '30 min setup, per-epoch actions', risk: 'incentive value can collapse; harvest regularly' },
  'Stablecoin Wrapper': { action: 'Wrap a small amount of stablecoins and hold the wrapped balance in a partner pool', cost: 'gas $1-10', time: '20 min setup', risk: 'wrapper adds a contract layer over the base stablecoin' },
  'Staking Pool': { action: 'Stake through the pool with a small amount and claim rewards on schedule', cost: 'gas $1-10', time: '20 min setup, monthly claims', risk: 'validator and withdrawal-queue risk' },
};
const farmFor = (cat: string | null) => FARM[cat ?? ''] ?? {
  action: 'Use its core product with real, modest size: deposit, transact, and return weekly',
  cost: 'gas $1-15 depending on chain', time: '30-45 min setup, weekly activity',
  risk: 'unaudited-product risk; verify contracts from official links only',
};

export function farmSteps(p: Protocol, rank: number, watch: boolean): string[] {
  const f = farmFor(p.category);
  const chain = p.chains[0] ?? 'its main chain';
  const tier = p.tvl_usd >= 5e8 ? '$1,000-10,000' : p.tvl_usd >= 1e8 ? '$250-2,500' : '$50-500';
  return [
    `Start on ${chain}: ${f.action.charAt(0).toLowerCase()}${f.action.slice(1)}. Budget ${tier} so the position is real but survivable if no token ever comes.`,
    `Know the cost before you click: ${f.cost}; ${f.time}. Track every fee in a note so your true farming cost stays visible.`,
    `Repeat the core action weekly for at least 8-12 weeks; airdrop snapshots reward sustained, varied activity over one large day-one deposit.`,
    `Spread across ${Math.min(Math.max(p.chains.length, 1), 3)} of its ${p.chains.length} chain${p.chains.length === 1 ? '' : 's'} if fees allow, and use a second feature (governance, referrals, testnet) when one exists.`,
    `Watch the risk that matters here: ${f.risk}. Set a calendar check every month and exit if TVL falls 40% from the snapshot level.`,
    watch
      ? `This protocol is on the $50M+ watchlist (board rank #${rank}); if a points program or foundation appears, register the same wallet early and keep records for tax.`
      : `Early row below the $50M floor (board rank #${rank}): smaller TVL means fewer farmers per dollar, but also higher failure risk, so size down and review monthly.`,
  ];
}

export function buildRadar(snap: Snapshot) {
  const watch = new Set(snap.watchlist);
  const peers = snap.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0);
  const ratio = (p: Protocol) => clamp(p.mcap_usd! / p.tvl_usd, 0.005, 5);
  const globalMedian = median(peers.map(ratio));
  const byCat = new Map<string, number[]>();
  for (const p of peers) {
    const k = p.category ?? 'Uncategorized';
    byCat.set(k, [...(byCat.get(k) ?? []), ratio(p)]);
  }
  const multiple = (cat: string | null) => {
    const rs = byCat.get(cat ?? 'Uncategorized') ?? [];
    if (!rs.length) return { mult: globalMedian, peers: 0, lo: quantile(peers.map(ratio), 0.25), hi: quantile(peers.map(ratio), 0.75) };
    const k = 4;
    const mult = Math.exp((rs.reduce((a, r) => a + Math.log(r), 0) + k * Math.log(globalMedian)) / (rs.length + k));
    const blend = (q: number) => clamp(Math.exp(
      (rs.length * Math.log(quantile(rs, q)) + k * Math.log(quantile(peers.map(ratio), q))) / (rs.length + k)), 0.01, 2);
    return { mult, peers: rs.length, lo: blend(0.25), hi: blend(0.75) };
  };
  const eligible = snap.protocols.filter((p) => !hasToken(p) && !isProduct(p));
  const rows = eligible.map((p) => {
    const m = multiple(p.category);
    const adj = adjustments(p, snap.as_of);
    const implied = Math.max(1, Math.round(p.tvl_usd * m.mult * adj.total));
    return {
      slug: p.slug, name: p.name, category: p.category ?? 'Uncategorized', chains: p.chains,
      tvl: p.tvl_usd, change7d: p.change_7d, ageDays: ageDays(p, snap.as_of),
      watchlist: watch.has(p.slug), implied,
      lo: Math.max(1, Math.round(p.tvl_usd * m.lo * adj.total)),
      hi: Math.max(1, Math.round(p.tvl_usd * m.hi * adj.total)),
      multiple: m.mult, peers: m.peers, adj, readiness: readiness(p, snap.as_of),
      confidence: m.peers >= 8 ? 'high' : m.peers >= 3 ? 'medium' : 'low',
    };
  }).sort((a, b) => b.implied - a.implied || a.slug.localeCompare(b.slug));
  const board = rows.map((r, i) => ({
    slug: r.slug, name: r.name, rank: i + 1, implied_value_usd: r.implied,
    farm_steps: farmSteps(snap.protocols.find((p) => p.slug === r.slug)!, i + 1, r.watchlist),
    category: r.category, tvl_usd: r.tvl, watchlist: r.watchlist, readiness: r.readiness,
    implied_range_usd: [r.lo, r.hi], peer_multiple: Number(r.multiple.toFixed(4)), peer_count: r.peers,
  }));
  const categories = [...byCat.entries()].map(([name, rs]) => ({
    name, peers: rs.length, median: median(rs), lo: quantile(rs, 0.25), hi: quantile(rs, 0.75),
    shrunk: multiple(name).mult,
  })).sort((a, b) => b.peers - a.peers);
  const live = peers.map((p) => ({
    slug: p.slug, name: p.name, category: p.category ?? 'Uncategorized', tvl: p.tvl_usd,
    mcap: p.mcap_usd!, ratio: ratio(p), symbol: p.symbol,
  })).sort((a, b) => b.mcap - a.mcap);
  return {
    board,
    radar: {
      asOf: snap.as_of, floor: snap.floor_usd, scanned: snap.protocols.length,
      noToken: snap.protocols.filter((p) => !hasToken(p)).length,
      watchlistSize: snap.watchlist.length, globalMedian, peerCount: peers.length,
      rows: rows.map((r, i) => ({ ...r, rank: i + 1, farm: farmFor(r.category === 'Uncategorized' ? null : r.category) })),
      categories, live: live.slice(0, 60),
    },
  };
}

export function boardIssue(board: ReturnType<typeof buildRadar>['board'], snap: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `rows=${board.length}`;
  const slugs = new Set(board.map((r) => r.slug));
  if (slugs.size !== board.length) return 'duplicate slug';
  for (const w of snap.watchlist) if (!slugs.has(w)) return `watchlist missing ${w}`;
  for (let i = 0; i < board.length; i++) {
    const r = board[i]!;
    if (r.rank !== i + 1) return 'rank sequence';
    if (!(r.implied_value_usd > 0)) return 'implied<=0';
    if (i && board[i - 1]!.implied_value_usd < r.implied_value_usd) return 'values rise';
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return 'farm count';
    for (const s of r.farm_steps) if (s.trim().length < 20 || s.trim().length > 600) return 'farm length';
  }
  return null;
}
export const dataScript = (radar: unknown) => `window.RADAR=${JSON.stringify(radar)};\n`;
export const parseSnapshot = (text: string): Snapshot => JSON.parse(text) as Snapshot;
