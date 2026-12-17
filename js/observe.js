// The analysis layer: band checks, the "last look" baseline, and the diff that
// turns current readings into changed / moved most / steady.
//
// A signal:  { id, service, label, hint?, value, display, check, band, bandText,
//              status, note, source, delta, scale, url? }
// An event:  { id, t, service, level ('info'|'warn'|'crit'|'ok'), title, detail, source, url? }

const SNAP_KEY = 'hq-snap'; // latest readings, written after every load
const BASE_KEY = 'hq-base'; // the snapshot this tab compares against (per session)
const TRAIL_KEY = 'hq-trail'; // status transitions seen locally, for the event log
const NEW_LOOK_AFTER = 30 * 60 * 1000; // back after this long = a new look
const DAY = 86400000;

export const RANK = { ok: 0, nodata: 0, warn: 1, crit: 2 };

/** Status of a reading against its band. */
export function statusOf(x, band) {
  if (x === null || x === undefined || Number.isNaN(x)) return 'nodata';
  if (!band) return 'ok';
  const v = band.dir === 'abs' ? Math.abs(x) : band.dir === 'below' ? -x : x;
  const w = band.dir === 'below' ? -band.warn : band.warn;
  const c = band.dir === 'below' ? -band.crit : band.crit;
  if (c !== undefined && v >= c) return 'crit';
  if (w !== undefined && v >= w) return 'warn';
  return 'ok';
}

/** Fill status from check + band, so loaders only describe readings. */
export function signal(s) {
  return { status: statusOf(s.check, s.band), ...s };
}

/** A signal whose source failed: kept on the page as lost signal, never a made-up number. */
export function lost(def, service, source) {
  return {
    id: def.id, service, label: def.label, hint: def.hint, value: null, display: '—',
    check: null, band: def.band, bandText: def.bandText, status: 'nodata',
    note: 'no data from ' + source, source, delta: def.delta, scale: def.scale,
  };
}

// --- storage ---------------------------------------------------------------

function read(store, key) {
  try {
    return JSON.parse(store.getItem(key));
  } catch {
    return null;
  }
}
function write(store, key, value) {
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    /* quota / private mode */
  }
}

/**
 * The baseline for this look: the snapshot left by the previous one. Pinned in
 * sessionStorage so refreshing doesn't erase the diff; re-based when the app
 * comes back after a long absence (phones keep PWAs alive for days).
 */
export function baseline({ fresh = false } = {}) {
  let base = fresh ? null : read(sessionStorage, BASE_KEY);
  if (!base) {
    base = read(localStorage, SNAP_KEY) || { at: 0, s: {}, e: [] };
    write(sessionStorage, BASE_KEY, base);
  }
  return base;
}

export function isNewLook(hiddenAt) {
  return hiddenAt && Date.now() - hiddenAt > NEW_LOOK_AFTER;
}

export function saveSnapshot(signals, events) {
  const prev = read(localStorage, SNAP_KEY) || { s: {} };
  const s = { ...prev.s };
  signals.forEach((x) => {
    if (x.status === 'nodata') return; // keep the last real reading
    s[x.id] = { v: x.value, st: x.status, d: x.display, n: x.note };
  });
  const e = events.map((x) => x.id).slice(0, 300);
  write(localStorage, SNAP_KEY, { at: Date.now(), s, e });
}

/** Record status transitions as they are observed, so the log can say "seen 09:30". */
export function recordTrail(signals) {
  const trail = read(localStorage, TRAIL_KEY) || { last: {}, log: [] };
  const now = Date.now();
  signals.forEach((x) => {
    if (x.status === 'nodata' || x.ephemeral) return;
    const was = trail.last[x.id];
    if (was && was !== x.status) {
      trail.log.unshift({ id: x.id + '@' + now, t: now, sig: x.id, from: was, to: x.status, d: x.display, label: x.label, service: x.service, bandText: x.bandText, source: x.source });
    }
    trail.last[x.id] = x.status;
  });
  trail.log = trail.log.filter((r) => now - r.t < 7 * DAY).slice(0, 100);
  write(localStorage, TRAIL_KEY, trail);
  return trail.log;
}

export function trailEvents(log) {
  return log
    .filter((r) => Date.now() - r.t < DAY)
    .map((r) => ({
      id: r.id, t: r.t, service: r.service,
      level: RANK[r.to] > RANK[r.from] ? r.to : 'ok',
      title: r.label + (RANK[r.to] > RANK[r.from] ? ' left its normal band' : ' back inside its normal band'),
      detail: r.d + ' · ' + r.bandText + ' · seen by hq',
      source: r.source,
    }));
}

// --- the diff --------------------------------------------------------------

/** Signed move from a baseline value, in the signal's own unit. */
export function moveOf(x, from) {
  if (from === null || from === undefined || x.value === null || x.value === undefined) return null;
  switch (x.delta) {
    case '%': return from ? ((x.value - from) / from) * 100 : null;
    case 'bps': return (x.value - from) * 100;
    default: return x.value - from; // pts, bp, ppm, M
  }
}

export function fmtMove(m, unit) {
  if (m === null || m === undefined) return '';
  const sign = m > 0 ? '+' : m < 0 ? '−' : '±';
  const a = Math.abs(m);
  switch (unit) {
    case '%': return sign + a.toFixed(a < 1 ? 2 : 1) + '%';
    case 'bps':
    case 'bp': return sign + Math.round(a) + 'bp';
    case 'pts': return sign + (a < 10 && !Number.isInteger(a) ? a.toFixed(1) : Math.round(a)) + ' pts';
    default: return sign + a.toFixed(1) + (unit ? ' ' + unit : '');
  }
}

/**
 * Compare now against the baseline.
 *  broke      signals whose status got worse (first look: any open alert)
 *  recovered  signals back inside their band
 *  open       alerts still out of band that were already out last time
 *  fresh      events that appeared since the baseline (first look: last 24h, notable only)
 *  moved      in-band signals ranked by how far they moved, in units of their own scale
 *  steady     the rest
 */
export function diff(signals, events, base) {
  const firstLook = !base.at;
  const since = firstLook ? Date.now() - DAY : base.at;
  const seen = new Set(base.e || []);
  const broke = [];
  const recovered = [];
  const open = [];
  const rest = [];

  signals.forEach((x) => {
    if (x.ephemeral) {
      // Markets come and go: only ever candidates for "moved most".
      rest.push({ x, was: (base.s && base.s[x.id]) || null });
      return;
    }
    const b = base.s && base.s[x.id];
    const was = b ? b.st : null;
    if (x.status === 'warn' || x.status === 'crit') {
      if (firstLook || !was || RANK[x.status] > RANK[was]) broke.push({ x, was: b });
      else open.push({ x, was: b });
    } else if (x.status === 'ok' && was && RANK[was] > 0) {
      recovered.push({ x, was: b });
    } else {
      rest.push({ x, was: b });
    }
  });

  const fresh = events
    .filter((e) => e.t >= since && !seen.has(e.id))
    .filter((e) => !firstLook || e.level !== 'info' || e.notable)
    .sort((a, b) => RANK[b.level] - RANK[a.level] || b.t - a.t);

  // Moves: vs the baseline reading, or the signal's own daily move on a first look.
  const told = new Set(fresh.map((e) => e.sig).filter(Boolean)); // already in "changed"
  const moved = rest
    .filter(({ x }) => x.status !== 'nodata' && !told.has(x.id))
    .map((r) => {
      const m = r.was ? moveOf(r.x, r.was.v) : firstLook ? r.x.dayMove ?? null : null;
      return { ...r, m, z: m === null || !r.x.scale ? 0 : Math.abs(m) / r.x.scale };
    })
    .filter((r) => r.z >= 1)
    .sort((a, b) => b.z - a.z)
    .slice(0, 3);
  const movedIds = new Set(moved.map((r) => r.x.id));
  const steady = rest.filter((r) => !movedIds.has(r.x.id) && !r.x.ephemeral);

  return { firstLook, since, broke, recovered, open, fresh, moved, steady };
}

// --- the lede ----------------------------------------------------------------

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const n = (k) => WORDS[k] || String(k);
const plural = (k, one, many) => n(k) + ' ' + (k === 1 ? one : many);

export function clock(t) {
  return new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function ago(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  const h = Math.floor(m / 60);
  if (h < 24) return h + 'h' + (m % 60 && h < 6 ? ' ' + (m % 60) + 'm' : '') + ' ago';
  return Math.round(h / 24) + 'd ago';
}

/** One sentence: what broke, what recovered, what appeared. Returns [anchor, verdict, tail]. */
export function lede(d) {
  const anchor = d.firstLook ? 'In the last 24 hours' : 'Since ' + sinceLabel(d.since);
  const parts = [];
  if (d.broke.length) parts.push(plural(d.broke.length, 'signal', 'signals') + ' left ' + (d.broke.length === 1 ? 'its' : 'their') + ' band');
  if (d.recovered.length) parts.push(n(d.recovered.length) + ' recovered');
  const ev = d.fresh.filter((e) => e.level !== 'ok').length;
  if (ev) parts.push(plural(ev, 'new event', 'new events'));
  if (!parts.length) {
    // Open alerts are status, so they stay at full ink; only the all-clear is quiet.
    if (d.open.length) return [anchor + ',', 'nothing changed. ' + plural(d.open.length, 'alert is', 'alerts are').replace(/^./, (c) => c.toUpperCase()) + ' still open.', ''];
    return [anchor + ',', 'nothing changed.', ' Everything is inside its normal band.'];
  }
  const head = parts.slice(0, 1);
  const tail = parts.slice(1);
  const join = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0]);
  if (!tail.length) return [anchor + ',', head[0] + '.', ''];
  return [anchor + ',', head[0], (tail.length > 1 ? ', ' : ' and ') + join(tail) + '.'];
}

function sinceLabel(t) {
  const age = Date.now() - t;
  if (age < DAY && new Date(t).getDate() === new Date().getDate()) return clock(t);
  if (age < 2 * DAY) return 'yesterday ' + clock(t);
  return new Date(t).toLocaleDateString('en-GB', { weekday: 'long' }).toLowerCase() + ' ' + clock(t);
}
