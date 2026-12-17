// internet & tech: provider status pages (statuspage.io API) and country-level
// internet disruptions from IODA. Both CORS-open.
import { STATUS_PAGES, IODA_API, OUTAGE_MIN_SCORE, OUTAGE_BAND } from './config.js';
import { directJson } from './proxy.js';
import { signal } from './observe.js';

const S = 'internet';
const IND = { none: 0, minor: 1, maintenance: 0, major: 2, critical: 2 };

async function statusPages() {
  const pages = await Promise.all(
    STATUS_PAGES.map(async (p) => {
      try {
        // status.json is the one endpoint every provider still serves; names come after.
        const st = await directJson(p.base + '/api/v2/status.json', 8000);
        const worst = IND[st.status && st.status.indicator] ?? 0;
        let inc = [];
        if (worst > 0) {
          try {
            const j = await directJson(p.base + '/api/v2/incidents/unresolved.json', 8000);
            inc = (j.incidents || []).filter((i) => i.status !== 'scheduled');
          } catch {
            /* fall back to the page's own summary */
          }
          if (!inc.length) inc = [{ id: p.id + '-' + st.status.indicator, name: st.status.description, impact: st.status.indicator, status: 'open', created_at: new Date().toISOString() }];
        }
        return { ...p, ok: true, worst, inc };
      } catch {
        return { ...p, ok: false, worst: 0, inc: [] };
      }
    }),
  );
  const up = pages.filter((p) => p.ok);
  if (!up.length) throw new Error('status pages unavailable');
  const hit = up.filter((p) => p.worst > 0);
  const worst = hit.reduce((w, p) => Math.max(w, p.worst), 0);
  const sig = signal({
    id: 'cloud', service: S, label: 'cloud status', hint: STATUS_PAGES.map((p) => p.label.toLowerCase()).join(' · '),
    value: up.length - hit.length,
    display: hit.length ? (worst >= 2 ? 'major outage' : 'incident') : up.length + '/' + STATUS_PAGES.length + ' ok',
    event: hit.map((p) => p.label).join(', ') + (hit.length === 1 ? ' incident open' : ' incidents open'),
    check: worst, band: { warn: 1, crit: 2 }, bandText: 'normal: no open incident',
    note: hit.length ? hit.flatMap((p) => p.inc.map((i) => i.name)).slice(0, 1)[0] : 'all operational',
    delta: 'n', scale: null, source: 'statuspage',
    url: hit[0] && hit[0].base,
  });
  const events = up.flatMap((p) =>
    p.inc.map((i) => ({
      id: 'sp:' + i.id, t: new Date(i.created_at).getTime(), service: S,
      level: (IND[i.impact] ?? 1) >= 2 ? 'crit' : 'warn', notable: true,
      title: p.label + ': ' + i.name, detail: i.status + ' · ' + (i.impact || 'minor') + ' impact',
      source: p.label.toLowerCase(), url: i.shortlink || p.base,
    })),
  );
  return { signals: [sig], events, partial: pages.filter((p) => !p.ok).map((p) => p.label) };
}

async function outages() {
  const now = Math.floor(Date.now() / 1000);
  const url = IODA_API + '?from=' + (now - 3 * 86400) + '&until=' + now + '&entityType=country&limit=200';
  const j = await directJson(url, 12000);
  const fresh = (j.data || []).filter(
    (e) =>
      (e.datasource === 'bgp' || e.datasource === 'ping-slash24') &&
      e.score >= OUTAGE_MIN_SCORE &&
      e.start + e.duration > now - 3600 && // still ongoing
      now - e.start < 3 * 86400,
  );
  // One row per country: its strongest signal.
  const by = new Map();
  fresh.forEach((e) => {
    const c = by.get(e.location);
    if (!c || e.score > c.score) by.set(e.location, e);
  });
  const list = [...by.values()].sort((a, b) => b.score - a.score);
  const big = list.filter((e) => e.score >= OUTAGE_BAND.bigScore).length;
  const sig = signal({
    id: 'outages', service: S, label: 'internet outages', hint: 'ioda, country level',
    event: 'Internet disruption: ' + list.slice(0, 2).map((e) => e.location_name).join(', '),
    value: list.length,
    display: list.length ? list.length + (list.length === 1 ? ' country' : ' countries') : 'none',
    check: big, band: { warn: OUTAGE_BAND.warn, crit: OUTAGE_BAND.crit },
    bandText: 'normal: no major country-level drop',
    note: list.length ? list.slice(0, 2).map((e) => e.location_name).join(', ') : 'no fresh disruption',
    delta: 'n', scale: null, source: 'ioda',
    url: 'https://ioda.inetintel.cc.gatech.edu/dashboard',
  });
  const events = list.slice(0, 5).map((e) => ({
    id: 'ioda:' + e.location + ':' + e.start, t: e.start * 1000, service: S,
    level: e.score >= OUTAGE_BAND.bigScore ? 'warn' : 'info', notable: e.score >= OUTAGE_BAND.bigScore,
    title: 'Internet disruption, ' + e.location_name,
    detail: (e.datasource === 'bgp' ? 'routing (bgp)' : 'active probing') + ' · ioda',
    source: 'ioda', url: 'https://ioda.inetintel.cc.gatech.edu/country/' + e.location.split('/')[1],
  }));
  return { signals: [sig], events };
}

export const INTERNET_LOADERS = [
  { name: 'status pages', ids: ['cloud'], load: statusPages },
  { name: 'ioda', ids: ['outages'], load: outages },
];
