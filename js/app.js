// hq entry point: collect every signal, analyse it against the last look, draw the diff.
import { REFRESH_INTERVAL, MARKET_SIGNALS } from './config.js';
import { initTheme } from './theme.js';
import { loadMarkets } from './markets.js';
import { PLANET_LOADERS } from './planet.js';
import { INTERNET_LOADERS } from './internet.js';
import { loadExpectations } from './expectations.js';
import { loadNews, renderNews } from './news.js';
import { baseline, isNewLook, saveSnapshot, recordTrail, trailEvents, diff, clock } from './observe.js';

const joinNote = (a, b) => [a, b].filter(Boolean).join(' · ');
import { renderDiff, renderSources } from './render.js';

const CACHE_KEY = 'hq-cache'; // last good result per loader, so the page paints at once
const STALE_AFTER = 2 * 60 * 1000;
const KEEP_LAST_GOOD = 2 * 3600 * 1000; // a failed source keeps its last reading this long, marked with its age

// Every collector, with the services and source names it reports for.
const LOADERS = [
  { name: 'markets', service: 'markets', sources: ['yahoo', 'cnbc'], ids: MARKET_SIGNALS.map((s) => s.id), load: loadMarkets },
  ...PLANET_LOADERS.map((l) => ({ ...l, service: 'planet', sources: [l.name] })),
  ...INTERNET_LOADERS.map((l) => ({ ...l, service: 'internet', sources: [l.name] })),
  { name: 'polymarket', service: 'geo', sources: ['polymarket'], ids: ['poly'], load: loadExpectations },
];

const results = {}; // loader name → { signals, events, ok, at }
let base = baseline();
let updatedAt = 0;
let busy = false;
let hiddenAt = 0;
let trail = [];
let loadStarted = 0;

function readCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY)) || {};
  } catch {
    return {};
  }
}
function writeCache() {
  try {
    const out = {};
    Object.entries(results).forEach(([k, r]) => {
      if (r.ok) out[k] = { signals: r.signals, events: r.events, at: r.at };
    });
    localStorage.setItem(CACHE_KEY, JSON.stringify(out));
  } catch {
    /* quota / private mode */
  }
}

/** Signals a failed loader would have reported: labelled from the last good run, never valued. */
function lostFor(loader, cached) {
  const prev = cached && cached.signals ? cached.signals.filter((x) => !x.ephemeral) : [];
  const ids = prev.length ? prev.map((x) => x.id) : loader.ids;
  return ids.map((id) => {
    const p = prev.find((x) => x.id === id) || {};
    return {
      id, service: p.service || loader.service, label: p.label || id, value: null, display: '—',
      check: null, band: p.band, bandText: p.bandText || '', status: 'nodata',
      note: 'no data from ' + loader.sources.join(' and '), source: loader.sources[0], delta: p.delta, scale: p.scale,
    };
  });
}

function collect() {
  const signals = [];
  const events = [];
  LOADERS.forEach((l) => {
    const r = results[l.name];
    if (!r) return;
    signals.push(...r.signals);
    events.push(...r.events);
  });
  events.push(...trailEvents(trail));
  const seen = new Set();
  return { signals, events: events.filter((e) => !seen.has(e.id) && (seen.add(e.id), true)) };
}

let frame = 0;
function draw() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const { signals, events } = collect();
    if (!signals.length) return;
    // Per source: true (reporting), 'stale' (last good reading), 'pending' (not answered yet), false (lost).
    const status = {};
    const pending = new Set();
    LOADERS.forEach((l) => {
      const r = results[l.name];
      const waiting = busy && (!r || r.at < loadStarted);
      if (waiting) pending.add(l.service);
      l.sources.forEach((s) => {
        const mine = r ? r.signals.filter((x) => x.source === s || (l.sources.length === 1 && !x.ephemeral)) : [];
        status[s] = !r || waiting ? 'pending' : r.stale ? 'stale' : r.ok && (mine.length === 0 || mine.some((x) => x.status !== 'nodata'));
      });
    });
    renderDiff(diff(signals, events, base), { signals, events, base, sources: status, pending });
    renderSources(status);
  });
}

function updateStatus() {
  const btn = document.getElementById('refresh');
  if (busy) btn.textContent = 'updating…';
  else if (updatedAt) {
    const age = Date.now() - updatedAt;
    btn.textContent = age > 86400000 ? 'updated ' + Math.round(age / 86400000) + 'd ago' : 'updated ' + new Date(updatedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  } else btn.textContent = 'refresh';
  btn.disabled = busy;
}

function paintCached() {
  const cache = readCache();
  LOADERS.forEach((l) => {
    const c = cache[l.name];
    if (c && c.signals) {
      results[l.name] = { ...c, ok: true };
      updatedAt = Math.max(updatedAt, c.at || 0);
    }
  });
  draw();
}

// Each collector lands on its own; one slow source never holds the page.
async function loadAll() {
  if (busy) return;
  busy = true;
  loadStarted = Date.now();
  updateStatus();
  const cache = readCache();
  let any = false;
  await Promise.allSettled(
    LOADERS.map(async (l) => {
      try {
        const r = await l.load();
        results[l.name] = { signals: r.signals, events: r.events, ok: true, at: Date.now() };
        any = true;
      } catch {
        const c = cache[l.name];
        results[l.name] =
          c && Date.now() - c.at < KEEP_LAST_GOOD
            ? { ...c, signals: c.signals.map((x) => ({ ...x, note: joinNote(x.note, 'as of ' + clock(c.at)) })), ok: false, stale: true }
            : { signals: lostFor(l, c), events: [], ok: false, at: Date.now() };
      }
      draw();
    }),
  );
  const { signals, events } = collect();
  trail = recordTrail(signals);
  if (any) {
    updatedAt = Date.now();
    writeCache();
    saveSnapshot(signals, events);
  }
  busy = false;
  updateStatus();
  draw();
}

function loadNewsProgressive() {
  const streaming = !document.querySelector('#newsList .row');
  loadNews((partial) => streaming && renderNews(partial))
    .then(renderNews)
    .catch(() => {
      const el = document.getElementById('newsList');
      if (!el.querySelector('.row')) el.innerHTML = '<div class="loading">reading unavailable</div>';
    });
}

function refreshAll() {
  loadAll();
  loadNewsProgressive();
}

initTheme();
trail = recordTrail([]);
paintCached();
updateStatus();
refreshAll();
setInterval(refreshAll, REFRESH_INTERVAL);
setInterval(updateStatus, 60 * 1000);
document.getElementById('refresh').addEventListener('click', refreshAll);
document.getElementById('markSeen').addEventListener('click', () => {
  base = baseline({ fresh: true });
  draw();
});
// Phones suspend background tabs: back after a while = a new look.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    hiddenAt = Date.now();
    return;
  }
  if (isNewLook(hiddenAt)) {
    base = baseline({ fresh: true });
    refreshAll();
  } else if (Date.now() - updatedAt > STALE_AFTER) refreshAll();
});

// Installable PWA: offline shell (data always fetched fresh).
if (
  'serviceWorker' in navigator &&
  (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')
) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
