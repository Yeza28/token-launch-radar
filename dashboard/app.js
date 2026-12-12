const R = window.RADAR, $ = (id) => document.getElementById(id);
const fmt = (v) => v >= 1e9 ? '$' + (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + Math.round(v / 1e3) + 'K';
const pct = (v) => v === null ? '—' : (v >= 0 ? '+' : '') + v.toFixed(1) + '%';
const age = (d) => d >= 365 ? (d / 365).toFixed(1) + 'y' : d + 'd';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

$('asof').textContent = R.asOf;
$('stats').innerHTML = [
  [R.scanned, 'protocols scanned'], [R.noToken, 'record no token'],
  [R.rows.length, 'ranked on the board'], [R.watchlistSize, 'on the $50M watchlist'],
].map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');
$('modelnote').textContent = `Global median peer multiple ×${R.globalMedian.toFixed(3)} from ${R.peerCount} live tokens. Multiples below are shrunk toward that median (k=4); the band is the category's raw p25–p75. Confidence follows peer count, and the board says so on every row.`;
$('catgrid').innerHTML = R.categories.slice(0, 12).map((c) =>
  `<div class="cat"><b>×${c.shrunk.toFixed(3)}</b> ${esc(c.name)}<span>${c.peers} live peers · raw median ×${c.median.toFixed(3)} · band ×${c.lo.toFixed(3)}–×${c.hi.toFixed(3)}</span></div>`).join('');

const topRows = R.rows.slice(0, 10), maxLog = Math.log10(topRows[0].hi), minLog = Math.log10(topRows[9].lo);
const pos = (v) => ((Math.log10(Math.max(v, 1)) - minLog) / (maxLog - minLog) * 100).toFixed(1) + '%';
$('top10').innerHTML = topRows.map((r) => `
  <div class="toprow" data-slug="${r.slug}"><div class="rk">${r.rank}</div>
  <div><div class="nm">${esc(r.name)}${r.watchlist ? '<span class="badge bw">WATCHLIST</span>' : '<span class="badge be">EARLY</span>'}</div>
  <div class="meta">${esc(r.category)} · TVL ${fmt(r.tvl)} · readiness ${r.readiness}/100 · ${r.peers} peers (${r.confidence})</div></div>
  <div class="barwrap"><div class="bar"><div class="band" style="left:${pos(r.lo)};width:calc(${pos(r.hi)} - ${pos(r.lo)})"></div>
  <div class="fill" style="left:0;width:${pos(r.implied)}"></div></div></div>
  <div class="val">${fmt(r.implied)}<span>${fmt(r.lo)} – ${fmt(r.hi)}</span></div></div>`).join('');

function plan() {
  const budget = Math.max(50, Number($('budget').value) || 0), risk = Number($('risk').value), n = Number($('npos').value);
  const pool = R.rows.filter((r) => risk === 0 ? r.watchlist : risk === 1 ? (r.watchlist || r.readiness >= 55) : r.readiness >= 40)
    .map((r) => ({ r, score: r.readiness * Math.log10(r.implied) / (r.watchlist ? 1 : 1.25) }))
    .sort((a, b) => b.score - a.score).slice(0, n);
  const total = pool.reduce((a, x) => a + x.score, 0);
  $('plan').innerHTML = `<table><thead><tr><th>Position</th><th class="r">Allocate</th><th class="r">Share</th><th>First move</th><th class="r">Cost to start</th></tr></thead><tbody>` +
    pool.map(({ r, score }) => { const amt = budget * score / total; return `<tr data-slug="${r.slug}"><td>#${r.rank} ${esc(r.name)}<div class="meta">${esc(r.category)} · implied ${fmt(r.implied)} · readiness ${r.readiness}</div></td>
      <td class="r val">$${amt.toFixed(0)}</td><td class="r">${(score / total * 100).toFixed(0)}%</td>
      <td>${esc(r.farm.action)}</td><td class="r">${esc(r.farm.cost)}</td></tr>`; }).join('') +
    `</tbody></table><p class="fine">Review monthly; exit any position whose TVL falls 40% from the snapshot. No token is guaranteed — the position must make sense even if none ever launches.</p>`;
}
['budget', 'risk', 'npos'].forEach((id) => $(id).addEventListener('input', plan)); plan();

const cats = [...new Set(R.rows.map((r) => r.category))].sort();
$('cat').innerHTML += cats.map((c) => `<option>${esc(c)}</option>`).join('');
const chains = [...new Set(R.rows.flatMap((r) => r.chains))].sort();
$('chain').innerHTML += chains.map((c) => `<option>${esc(c)}</option>`).join('');

function render() {
  const q = $('q').value.toLowerCase(), cat = $('cat').value, chain = $('chain').value, sort = $('sort').value;
  let rows = R.rows.filter((r) =>
    (!q || (r.name + ' ' + r.slug + ' ' + r.category).toLowerCase().includes(q)) &&
    (!cat || r.category === cat) && (!chain || r.chains.includes(chain)) &&
    (!$('watchonly').checked || r.watchlist));
  if (sort !== 'rank') rows = [...rows].sort((a, b) => (b[sort] ?? -1e18) - (a[sort] ?? -1e18));
  $('count').textContent = `${rows.length} of ${R.rows.length} protocols`;
  $('tbody').innerHTML = rows.map((r) => `<tr data-slug="${r.slug}"><td>${r.rank}</td>
    <td><span class="nm">${esc(r.name)}</span>${r.watchlist ? '<span class="badge bw">WATCHLIST</span>' : '<span class="badge be">EARLY</span>'}
    <div class="meta">${esc(r.category)} · ${esc(r.slug)} · ×${r.multiple.toFixed(3)} from ${r.peers} peers (${r.confidence} confidence)</div></td>
    <td>${esc(r.chains.slice(0, 3).join(', '))}${r.chains.length > 3 ? ` +${r.chains.length - 3}` : ''}</td>
    <td class="r">${fmt(r.tvl)}</td><td class="r ${r.change7d >= 0 ? 'pos' : 'neg'}">${pct(r.change7d)}</td>
    <td class="r">${age(r.ageDays)}</td>
    <td class="r">${r.readiness}<div class="meter"><i style="width:${r.readiness}%"></i></div></td>
    <td class="r"><span class="val">${fmt(r.implied)}</span><div class="meta">${fmt(r.lo)} – ${fmt(r.hi)}</div></td></tr>`).join('');
}
['q', 'cat', 'chain', 'sort', 'watchonly'].forEach((id) => $(id).addEventListener('input', render)); render();

$('livenote').textContent = `${R.peerCount} protocols already trade a token; they price the board and are never ranked on it. Largest by market cap:`;
$('live').innerHTML = R.live.slice(0, 12).map((p) =>
  `<div class="cat"><b>${esc(p.symbol || p.name)}</b> ${esc(p.name)}<span>${esc(p.category)} · mcap ${fmt(p.mcap)} · TVL ${fmt(p.tvl)} · ×${p.ratio.toFixed(3)}</span></div>`).join('');

function detail(slug) {
  const r = R.rows.find((x) => x.slug === slug); if (!r) return;
  const steps = [
    `Start on ${r.chains[0] || 'its main chain'}: ${r.farm.action.charAt(0).toLowerCase()}${r.farm.action.slice(1)}.`,
    `Cost to start: ${r.farm.cost}. Time: ${r.farm.time}. Log every fee so your true farming cost stays visible.`,
    `Repeat the core action weekly for 8–12 weeks; snapshots reward sustained, varied activity over one large day-one deposit.`,
    `Use a second feature when one exists (governance, referrals, testnet) and spread over up to ${Math.min(Math.max(r.chains.length, 1), 3)} chains if fees allow.`,
    `Main risk: ${r.farm.risk}. Review monthly; exit if TVL falls 40% from ${fmt(r.tvl)}.`,
  ];
  $('sheet').innerHTML = `<button class="close" onclick="document.getElementById('drawer').hidden=true">Close ✕</button>
    <p class="kicker">RANK #${r.rank} · ${r.watchlist ? 'WATCHLIST' : 'EARLY ROW'}</p><h2>${esc(r.name)}</h2>
    <p class="fine">${esc(r.category)} · ${esc(r.chains.join(', '))} · tracked for ${age(r.ageDays)} with no token recorded</p>
    <div class="kv">
      <div><b>${fmt(r.implied)}</b><span>implied launch value</span></div>
      <div><b>${fmt(r.lo)} – ${fmt(r.hi)}</b><span>peer p25–p75 band</span></div>
      <div><b>${fmt(r.tvl)}</b><span>TVL · 7d ${pct(r.change7d)}</span></div>
      <div><b>${r.readiness}/100</b><span>launch readiness</span></div>
    </div>
    <h2>Model breakdown</h2>
    <code>${fmt(r.tvl)} × ${r.multiple.toFixed(3)} peers × ${r.adj.growth.toFixed(3)} growth × ${r.adj.maturity.toFixed(3)} maturity × ${r.adj.reach.toFixed(3)} reach = ${fmt(r.implied)}</code>
    <p class="fine">Multiple from ${r.peers} live ${esc(r.category)} peers, shrunk toward the global ×${R.globalMedian.toFixed(3)} — ${r.confidence} confidence. Adjustments are capped (growth 0.85–1.15, maturity 0.75–1.15, reach 1.00–1.12) so no single signal can dominate the price.</p>
    <h2>Farm plan</h2><ol class="farm">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    <p class="fine">Sizing guide: ${r.tvl >= 5e8 ? '$1,000–10,000' : r.tvl >= 1e8 ? '$250–2,500' : '$50–500'} — real enough to count, small enough to survive if no token ever comes.</p>`;
  $('drawer').hidden = false;
}
document.addEventListener('click', (e) => {
  const tr = e.target.closest('[data-slug]'); if (tr) detail(tr.dataset.slug);
  if (e.target.id === 'drawer') $('drawer').hidden = true;
});
if (location.hash.startsWith('#detail=')) detail(location.hash.slice(8));
if (location.hash === '#watchlist') { $('watchonly').checked = true; render(); document.body.classList.add('shot-filtered'); }
if (location.hash === '#top') document.body.classList.add('shot-top');
