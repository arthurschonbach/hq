// planet & hazards: USGS earthquakes, GDACS disaster alerts, NOAA space weather,
// NOAA Mauna Loa CO₂. All CORS-open, fetched directly.
import { QUAKE_FEED, GDACS_FEED, KP_FEED, CO2_FEED, PLANET_BANDS, QUAKE_LOG_MIN } from './config.js';
import { directJson, directText } from './proxy.js';
import { signal, ago } from './observe.js';

const S = 'planet';
const lower = (s) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();

/** Slow signals (CO₂ is weekly) are cached for half a day. */
async function cached(key, ttl, fn) {
  try {
    const c = JSON.parse(localStorage.getItem(key));
    if (c && Date.now() - c.at < ttl) return c.v;
  } catch {
    /* ignore */
  }
  const v = await fn();
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), v }));
  } catch {
    /* ignore */
  }
  return v;
}

async function quakes() {
  const j = await directJson(QUAKE_FEED);
  const qs = (j.features || [])
    .map((f) => ({ id: f.id, m: f.properties.mag, place: f.properties.place, t: f.properties.time, url: f.properties.url }))
    .filter((q) => typeof q.m === 'number' && Date.now() - q.t < 86400000);
  const top = qs.reduce((a, b) => (!a || b.m > a.m ? b : a), null);
  const band = PLANET_BANDS.quake;
  const sig = signal({
    id: 'quake', service: S, label: 'largest quake', hint: 'usgs, last 24h',
    event: top ? 'M' + top.m.toFixed(1) + ' earthquake, ' + lower(top.place) : 'largest quake',
    value: top ? top.m : 0,
    display: top ? 'M' + top.m.toFixed(1) : 'none',
    check: top ? top.m : 0, band, bandText: 'normal under M' + band.warn,
    note: top ? lower(top.place).replace(/^\d+\s*km\s+\w+\s+of\s+/, '') + ' · ' + ago(top.t) : 'no M4.5+ in 24h',
    detailNote: qs.length + ' at M4.5+ in 24h',
    delta: 'M', scale: null, source: 'usgs', url: top && top.url,
  });
  const events = qs
    .filter((q) => q.m >= QUAKE_LOG_MIN)
    .map((q) => ({
      id: 'usgs:' + q.id, t: q.t, service: S,
      level: q.m >= band.crit ? 'crit' : q.m >= band.warn ? 'warn' : 'info',
      notable: q.m >= 6,
      title: 'M' + q.m.toFixed(1) + ' earthquake, ' + lower(q.place),
      detail: 'usgs', source: 'usgs', url: q.url,
    }));
  return { signals: [sig], events };
}

const KIND = { EQ: 'earthquake', TC: 'tropical cyclone', FL: 'flood', VO: 'volcano', DR: 'drought', WF: 'wildfire' };

async function disasters() {
  // GDACS is slow and flaky (1–30 s): give it room, and one retry.
  const j = await directJson(GDACS_FEED, 20000).catch(() => directJson(GDACS_FEED, 20000));
  const ev = (j.features || []).map((f) => f.properties).filter((p) => p.iscurrent === 'true' || p.iscurrent === true);
  const red = ev.filter((p) => p.alertlevel === 'Red');
  const orange = ev.filter((p) => p.alertlevel === 'Orange');
  const level = red.length ? 2 : orange.length ? 1 : 0;
  const sig = signal({
    id: 'disasters', service: S, label: 'disaster alerts', hint: 'gdacs, orange or red',
    event: (red.length ? red.length + ' red' : orange.length + ' orange') + ' disaster alert' + (red.length + orange.length === 1 ? '' : 's') + ': ' + [...red, ...orange].map((p) => lower(p.country || p.name)).slice(0, 2).join(', '),
    value: red.length + orange.length,
    display: red.length ? red.length + ' red' : orange.length ? orange.length + ' orange' : 'none',
    check: level, band: { warn: 1, crit: 2 }, bandText: 'normal: no orange or red alert',
    note: level ? ev.length + ' events tracked' : ev.length + ' tracked, all green',
    delta: 'n', scale: null, source: 'gdacs',
  });
  const events = ev
    .filter((p) => p.alertlevel !== 'Green' || p.eventtype === 'TC')
    .map((p) => ({
      id: 'gdacs:' + p.eventtype + p.eventid + ':' + p.alertlevel, t: new Date(p.fromdate + 'Z').getTime(), service: S,
      level: p.alertlevel === 'Red' ? 'crit' : p.alertlevel === 'Orange' ? 'warn' : 'info',
      notable: p.alertlevel !== 'Green',
      title: (p.alertlevel === 'Green' ? '' : p.alertlevel.toLowerCase() + ' alert: ') + (KIND[p.eventtype] || 'event') + ', ' + lower(p.country || p.name),
      detail: lower((p.severitydata && p.severitydata.severitytext) || 'gdacs'),
      source: 'gdacs', url: p.url && p.url.report,
    }));
  return { signals: [sig], events };
}

function kpWord(kp) {
  if (kp >= 7) return 'strong storm';
  if (kp >= 5) return 'geomagnetic storm';
  if (kp >= 4) return 'unsettled';
  return 'quiet';
}

async function spaceWeather() {
  const rows = await directJson(KP_FEED);
  // Two shapes exist in the wild: objects, or a header row followed by arrays.
  const pts = rows
    .map((r) => (Array.isArray(r) ? { t: r[0], kp: parseFloat(r[1]) } : { t: r.time_tag, kp: parseFloat(r.Kp) }))
    .filter((p) => !Number.isNaN(p.kp));
  const last = pts[pts.length - 1];
  const band = PLANET_BANDS.kp;
  const sig = signal({
    id: 'kp', service: S, label: 'geomagnetic Kp', hint: 'noaa swpc',
    event: kpWord(last.kp).replace(/^./, (c) => c.toUpperCase()) + ', Kp ' + last.kp.toFixed(1),
    value: last.kp, display: last.kp.toFixed(1), check: last.kp, band,
    bandText: 'normal under Kp ' + band.warn, note: kpWord(last.kp),
    delta: 'pts', scale: 2, source: 'noaa',
  });
  const events = pts
    .filter((p) => p.kp >= band.warn)
    .map((p) => {
      const t = new Date(p.t.replace(' ', 'T') + (p.t.endsWith('Z') ? '' : 'Z')).getTime();
      return {
        id: 'kp:' + p.t, t, service: S, level: p.kp >= band.crit ? 'crit' : 'warn', notable: true,
        title: kpWord(p.kp) + ', Kp ' + p.kp.toFixed(1), detail: 'noaa swpc', source: 'noaa',
      };
    })
    .slice(-3);
  return { signals: [sig], events };
}

async function co2() {
  const v = await cached('hq-co2', 12 * 3600000, async () => {
    const csv = await directText(CO2_FEED, 15000);
    const rows = csv.split('\n').filter((l) => /^\d{4},/.test(l)).map((l) => l.split(','));
    const r = rows.reverse().find((x) => parseFloat(x[4]) > 0);
    return { ppm: parseFloat(r[4]), yearAgo: parseFloat(r[6]), week: r.slice(0, 3).join('-') };
  });
  const yoy = v.yearAgo > 0 ? v.ppm - v.yearAgo : null;
  return {
    signals: [
      signal({
        id: 'co2', service: S, label: 'CO₂', hint: 'mauna loa, weekly',
        value: v.ppm, display: v.ppm.toFixed(1) + ' ppm', check: null, band: null,
        bandText: 'trend only, no band', note: yoy !== null ? '+' + yoy.toFixed(1) + ' ppm on a year' : '',
        delta: 'ppm', scale: null, source: 'noaa', status: 'ok',
      }),
    ],
    events: [],
  };
}

export const PLANET_LOADERS = [
  { name: 'usgs', ids: ['quake'], load: quakes },
  { name: 'gdacs', ids: ['disasters'], load: disasters },
  { name: 'noaa swpc', ids: ['kp'], load: spaceWeather },
  { name: 'noaa gml', ids: ['co2'], load: co2 },
];
