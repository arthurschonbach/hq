// markets & macro: Yahoo Finance (via proxy) and CNBC for French bonds.
import { MARKET_SIGNALS } from './config.js';
import { proxyJson } from './proxy.js';
import { signal, lost, moveOf, fmtMove } from './observe.js';

async function yahoo(ticker) {
  const raw =
    'https://query1.finance.yahoo.com/v8/finance/chart/' +
    encodeURIComponent(ticker) +
    '?range=1d&interval=15m&includePrePost=false';
  const json = await proxyJson(raw);
  const meta = json.chart.result[0].meta;
  const price = meta.regularMarketPrice;
  const prev = meta.chartPreviousClose ?? meta.previousClose ?? null;
  if (price === null || price === undefined) throw new Error('no price');
  return { price, prev };
}

/** One CNBC call for every bond symbol → { symbol: { price, prev } }. */
async function cnbc() {
  const symbols = [
    ...new Set(MARKET_SIGNALS.filter((c) => c.src === 'cnbc').flatMap((c) => c.spread || [c.symbol])),
  ];
  const raw =
    'https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=' +
    encodeURIComponent(symbols.join('|')) +
    '&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json';
  const json = await proxyJson(raw);
  const quotes = json.FormattedQuoteResult.FormattedQuote;
  const out = {};
  (Array.isArray(quotes) ? quotes : [quotes]).forEach((q) => {
    const price = parseFloat(q.last);
    const prev = parseFloat(q.previous_day_closing);
    if (!Number.isNaN(price)) out[q.symbol] = { price, prev: Number.isNaN(prev) ? null : prev };
  });
  return out;
}

function fromCnbc(cfg, quotes) {
  if (cfg.spread) {
    const [a, b] = cfg.spread.map((s) => quotes[s]);
    if (!a || !b) return null;
    const prev = a.prev !== null && b.prev !== null ? (a.prev - b.prev) * 100 : null;
    return { price: (a.price - b.price) * 100, prev };
  }
  return quotes[cfg.symbol] || null;
}

function build(cfg, q, source) {
  const day = q.prev !== null ? moveOf({ value: q.price, delta: cfg.delta }, q.prev) : null;
  const check = cfg.kind === 'level' ? q.price : day;
  const up = day > 0 ? 'up' : 'down';
  const event =
    cfg.kind === 'level'
      ? cfg.label + ' above ' + (cfg.band.crit !== undefined && q.price >= cfg.band.crit ? cfg.band.crit : cfg.band.warn)
      : day === null
        ? cfg.label
        : cfg.label + ' ' + up + ' ' + fmtMove(Math.abs(day), cfg.delta === 'bps' ? 'bp' : cfg.delta).slice(1) + ' today';
  return signal({
    id: cfg.id,
    service: 'markets',
    event,
    breach: cfg.kind === 'level' || day === null ? null : fmtMove(day, cfg.delta === 'bps' ? 'bp' : cfg.delta),
    label: cfg.label,
    hint: cfg.hint,
    value: q.price,
    display: cfg.fmt(q.price),
    check,
    band: cfg.band,
    bandText: cfg.bandText,
    note: day !== null ? fmtMove(day, cfg.delta) + ' today' : '',
    dayMove: day,
    delta: cfg.delta,
    scale: cfg.scale,
    source,
  });
}

export async function loadMarkets() {
  const bonds = cnbc().catch(() => null);
  const out = await Promise.all(
    MARKET_SIGNALS.map(async (cfg) => {
      try {
        if (cfg.src === 'cnbc') {
          const q = fromCnbc(cfg, (await bonds) || {});
          return q ? build(cfg, q, 'cnbc') : lost(cfg, 'markets', 'cnbc');
        }
        return build(cfg, await yahoo(cfg.ticker), 'yahoo');
      } catch {
        return lost(cfg, 'markets', cfg.src || 'yahoo');
      }
    }),
  );
  if (out.every((s) => s.status === 'nodata')) throw new Error('markets unavailable');
  return { signals: out, events: [] };
}
