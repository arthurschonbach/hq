// geopolitics & expectations: what liquid Polymarket markets expect, and how fast
// that is changing. Via the proxy (gamma + clob APIs).
import { POLY_TAGS, POLY_MIN_VOLUME, POLY_BAND, POLY_LOG_MIN, POLY_MIN_DAYS_LEFT } from './config.js';
import { proxyJson } from './proxy.js';
import { signal } from './observe.js';

const S = 'geo';
const SPORTS = /sport|nba|nfl|mlb|nhl|soccer|football|tennis|golf|mma|ufc|cricket|f1|formula|olympic|esport/;
// Attention markets (tweet counts, word mentions) measure chatter, not the world.
const CHATTER = /tweet|# of|mention|say .* (during|at)|post .* times/i;

const price = (m) => {
  try {
    return parseFloat(JSON.parse(m.outcomePrices)[0]);
  } catch {
    return NaN;
  }
};

function fillTitle(title, outcome) {
  return title.replace(/\s*(\.\.\.|…)\s*/, ' ' + outcome + ' ').replace(/\s+\?/, '?').trim();
}

/** Candidates: the leader. Ladders ("by March / June …"): the rung nearest 50%. */
function pickOutcome(e, act) {
  const named = (m) => (m.groupItemTitle || m.question || '').trim();
  if (act.length === 1) return { m: act[0], q: act[0].question || e.title };
  const byPrice = [...act].sort((a, b) => price(b) - price(a));
  if (e.negRisk) return { m: byPrice[0], q: e.title, outcome: named(byPrice[0]) };
  const m = byPrice.reduce((b, x) => (Math.abs(price(x) - 0.5) < Math.abs(price(b) - 0.5) ? x : b));
  return /(\.\.\.|…)/.test(e.title) ? { m, q: fillTitle(e.title, named(m)) } : { m, q: e.title, outcome: named(m) };
}

async function events() {
  const batches = await Promise.all(
    POLY_TAGS.map((t) =>
      proxyJson('https://gamma-api.polymarket.com/events?closed=false&limit=10&order=volume24hr&ascending=false&tag_slug=' + t, 10000).catch(() => []),
    ),
  );
  if (batches.every((b) => !b.length)) throw new Error('polymarket unavailable');
  const seen = new Set();
  return batches
    .flat()
    .filter((e) => !seen.has(e.id) && (seen.add(e.id), true))
    .filter((e) => !(e.tags || []).some((t) => SPORTS.test((t.slug || '').toLowerCase())))
    .filter((e) => (e.volume || 0) >= POLY_MIN_VOLUME)
    .filter((e) => !CHATTER.test(e.title || ''))
    .filter((e) => !e.endDate || new Date(e.endDate) - Date.now() > POLY_MIN_DAYS_LEFT * 86400000)
    .sort((a, b) => (b.volume24hr || 0) - (a.volume24hr || 0))
    .slice(0, 16);
}

/** When hq first saw a move: the log's timestamp, stable across reloads. */
function firstSeen(id) {
  let seen = {};
  try {
    seen = JSON.parse(localStorage.getItem('hq-pm-seen')) || {};
  } catch {
    /* ignore */
  }
  const now = Date.now();
  if (!seen[id] || now - seen[id] > 86400000) seen[id] = now;
  Object.keys(seen).forEach((k) => now - seen[k] > 2 * 86400000 && delete seen[k]);
  try {
    localStorage.setItem('hq-pm-seen', JSON.stringify(seen));
  } catch {
    /* ignore */
  }
  return seen[id];
}

const fmtVol = (v) => (v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'm' : '$' + Math.round(v / 1e3) + 'k');

export async function loadExpectations() {
  const evs = await events();
  const items = (
    await Promise.all(
      evs.map(async (e) => {
        const act = (e.markets || []).filter((m) => m.active && !m.closed && m.outcomePrices && !Number.isNaN(price(m)));
        if (!act.length) return null;
        const { m, q, outcome } = pickOutcome(e, act);
        // Polymarket retired its price-history API; the daily change still ships on each market.
        const d24 = Math.round((parseFloat(m.oneDayPriceChange) || 0) * 100);
        return {
          id: 'pm-' + e.id,
          q: outcome && outcome !== q ? q + ' — ' + outcome : q,
          yes: Math.round(price(m) * 100),
          d24,
          vol: fmtVol(e.volume || 0),
          url: 'https://polymarket.com/event/' + e.slug,
        };
      }),
    )
  ).filter(Boolean);
  if (!items.length) throw new Error('no polymarket history');

  const top = items.reduce((a, b) => (Math.abs(b.d24) > Math.abs(a.d24) ? b : a));
  const summary = signal({
    id: 'poly', service: S, label: 'biggest 24h move', hint: 'polymarket, liquid markets',
    event: 'Odds moved ' + Math.abs(top.d24) + ' pts in a day',
    value: top.d24, display: (top.d24 > 0 ? '+' : top.d24 < 0 ? '−' : '±') + Math.abs(top.d24) + ' pts',
    check: Math.abs(top.d24), band: POLY_BAND, bandText: 'normal under ' + POLY_BAND.warn + ' pts a day',
    note: top.q, delta: 'pts', scale: null, source: 'polymarket', url: top.url,
  });
  // Each market is an ephemeral signal: it can rank in "moved most", never sits in "steady".
  const markets = items.map((it) =>
    signal({
      id: it.id, service: S, label: it.q, value: it.yes, display: it.yes + '%', check: null, band: null,
      bandText: 'market odds', note: 'polymarket · ' + it.vol, delta: 'pts', scale: 5, source: 'polymarket',
      dayMove: it.d24, ephemeral: true, url: it.url, status: 'ok',
    }),
  );
  const log = items
    .filter((it) => Math.abs(it.d24) >= POLY_LOG_MIN)
    .map((it) => ({
      id: 'pm:' + it.id + ':' + Math.sign(it.d24), t: firstSeen('pm:' + it.id + ':' + Math.sign(it.d24)), service: S,
      level: Math.abs(it.d24) >= POLY_BAND.crit ? 'crit' : Math.abs(it.d24) >= POLY_BAND.warn ? 'warn' : 'info',
      notable: true, sig: it.id,
      title: it.q, detail: 'odds ' + (it.yes - it.d24) + '% → ' + it.yes + '% in 24h · ' + it.vol,
      source: 'polymarket', url: it.url,
    }));
  return { signals: [summary, ...markets], events: log };
}
