// Drawing the diff: lede, changed, still open, moved most, steady, log, sources.
import { SERVICES } from './config.js';
import { lede, clock, ago, fmtMove, RANK } from './observe.js';

const $ = (id) => document.getElementById(id);
const LOG_SHOWN = 8;
let logOpen = false;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = text;
  return n;
}

const serviceLabel = (id) => (SERVICES.find((s) => s.id === id) || {}).label || id;
const shortService = (id) => serviceLabel(id).split(' ')[0];
const dot = (level) => el('i', 'dot ' + (level || 'info'), '');

/** A row: dot · title over a quiet line · value over a quiet line. Links out when it can. */
function row({ level, title, sub, value, valueCls, under, url, cls, tip }) {
  const r = el(url ? 'a' : 'div', 'r ' + (cls || ''));
  if (tip) r.title = tip;
  if (url) {
    r.href = url;
    r.target = '_blank';
    r.rel = 'noopener';
  }
  r.appendChild(dot(level));
  const t = el('span', 't');
  t.appendChild(el('span', 'tt', title));
  if (sub) t.appendChild(el('span', 'ts', sub));
  r.appendChild(t);
  const v = el('span', 'v');
  v.appendChild(el('span', 'vv ' + (valueCls || ''), value));
  if (under) v.appendChild(el('span', 'vs', under));
  r.appendChild(v);
  return r;
}

const joinSub = (...p) => p.filter(Boolean).join(' · ');

/**
 * An alert row says what happened ("Nasdaq 100 ETF up 3.2% today"), shows the
 * quantity that left its band in state colour, and the level or prior reading beneath.
 */
function signalRow(x, was, kind) {
  const recovered = kind === 'recovered';
  const level = recovered ? 'ok' : x.status;
  const changed = was && was.d && was.d !== x.display;
  const under = changed ? 'was ' + was.d : x.breach && !recovered ? x.display : '';
  const r = row({
    level,
    title: recovered ? x.label + ' back inside its band' : x.event || x.label,
    // Evidence first (incident name, today's move), the band after it.
    // Status-type bands ("normal: no open incident") add nothing once the evidence is shown.
    sub: joinSub(x.breach || recovered ? '' : x.note, x.note && /^normal:/.test(x.bandText) && !recovered ? '' : x.bandText),
    value: recovered || !x.breach ? x.display : x.breach,
    valueCls: level,
    tip: joinSub(serviceLabel(x.service), x.hint, x.bandText, x.note, 'source: ' + x.source),
    under,
    url: x.url,
    cls: 'alert',
  });
  const v = r.querySelector('.vv');
  tick(v, 'a:' + x.id, v.textContent);
  return r;
}

function eventRow(e) {
  return row({
    level: e.level,
    title: e.title,
    sub: joinSub(shortService(e.service), e.detail !== e.source ? e.detail : '', e.source),
    value: clock(e.t),
    under: ago(e.t),
    url: e.url,
    cls: 'ev',
  });
}

function fill(id, rows) {
  const box = $(id);
  box.replaceChildren(...rows);
  $(id + 'Sec').hidden = rows.length === 0;
}

export function renderDiff(d, { signals, events, base, sources, pending }) {
  // Lede: the sentence is the verdict. The time anchor and the afterthought stay quiet.
  const [anchor, head, tail] = lede(d);
  const p = $('lede');
  p.replaceChildren(el('span', 'anchor', anchor + ' '), document.createTextNode(head));
  if (tail) p.appendChild(el('span', 'tail', tail));
  const open = d.broke.length + d.open.length;
  const names = Object.keys(sources);
  const reporting = names.filter((n) => sources[n] === true).length;
  $('ledeMeta').textContent = joinSub(
    d.firstLook ? 'first look' : 'last look ' + ago(base.at),
    open ? open + (open === 1 ? ' alert open' : ' alerts open') : 'no alert open',
    reporting + ' of ' + names.length + ' sources',
  );
  renderServices(signals, pending);
  $('markSeen').hidden = d.firstLook && !open;

  // Changed: worse first, then recoveries, then new events.
  const changed = [
    ...d.broke.sort((a, b) => RANK[b.x.status] - RANK[a.x.status]).map(({ x, was }) => signalRow(x, was, d.firstLook ? 'first' : 'broke')),
    ...d.recovered.map(({ x, was }) => signalRow(x, was, 'recovered')),
    ...d.fresh.slice(0, 6).map(eventRow),
  ];
  fill('changed', changed);
  $('changedCount').textContent = changed.length + (d.fresh.length > 6 ? ' · more in the log' : '');

  fill('open', d.open.map(({ x, was }) => signalRow(x, was, 'open')));

  $('movedSince').textContent = d.firstLook ? 'over 24 hours' : 'vs ' + clock(d.since);
  fill(
    'moved',
    d.moved.map(({ x, was, m }) =>
      row({
        level: 'info',
        title: x.label,
        sub: x.ephemeral ? x.note : joinSub(shortService(x.service), x.bandText),
        tip: joinSub(serviceLabel(x.service), x.hint, x.bandText, 'source: ' + x.source),
        value: x.display,
        under: fmtMove(m, x.delta === 'bps' ? 'bp' : x.delta),
        valueCls: '',
        url: x.url,
        cls: 'mv',
      }),
    ),
  );

  renderSteady(d.steady);
  renderLog(events);
}

/** The four services as one line of status dots: worst state wins, unanswered stays pending. */
function renderServices(signals, pending) {
  const box = $('services');
  box.replaceChildren();
  SERVICES.forEach((s) => {
    const all = signals.filter((x) => x.service === s.id && !x.ephemeral);
    const worst = all.reduce((w, x) => (RANK[x.status] > RANK[w] ? x.status : w), 'ok');
    const lostAll = all.length > 0 && all.every((x) => x.status === 'nodata');
    const state = RANK[worst] > 0 ? worst : pending.has(s.id) ? 'pending' : lostAll || !all.length ? 'nodata' : 'ok';
    const word = { ok: 'nominal', warn: 'warning', crit: 'critical', pending: 'checking', nodata: 'no signal' }[state];
    const it = el('span', 'svc ' + state);
    it.title = s.label + ': ' + word;
    it.appendChild(dot(state));
    it.appendChild(el('span', '', s.label.split(' ')[0]));
    box.appendChild(it);
  });
}

// Readings that changed since the previous render tick once, so a refresh shows what moved.
const shown = new Map();
function tick(node, id, text) {
  if (shown.has(id) && shown.get(id) !== text) node.classList.add('tick');
  shown.set(id, text);
}

/** Steady: every in-band reading in one quiet 2-up grid, in service order. */
function renderSteady(steady) {
  const order = SERVICES.map((s) => s.id);
  const items = [...steady].sort((a, b) => order.indexOf(a.x.service) - order.indexOf(b.x.service));
  const grid = $('steady');
  grid.replaceChildren(
    ...items.map(({ x }) => {
      const c = el(x.url ? 'a' : 'div', 'cell' + (x.status === 'nodata' ? ' lost' : ''));
      if (x.url) {
        c.href = x.url;
        c.target = '_blank';
        c.rel = 'noopener';
      }
      c.title = joinSub(serviceLabel(x.service), x.hint, x.bandText, x.note, 'source: ' + x.source);
      c.appendChild(el('span', 'k', x.label));
      const n = el('span', 'n', x.display);
      tick(n, x.id, x.display);
      c.appendChild(n);
      return c;
    }),
  );
  $('steadySec').hidden = !items.length;
}

let lastEvents = [];
function renderLog(events) {
  lastEvents = events;
  const list = [...events].filter((e) => Date.now() - e.t < 86400000).sort((a, b) => b.t - a.t);
  const shown = logOpen ? list : list.slice(0, LOG_SHOWN);
  fill('log', shown.map(eventRow));
  const more = $('logMore');
  more.hidden = list.length <= LOG_SHOWN;
  more.textContent = logOpen ? 'show fewer' : 'show all ' + list.length;
}

$('logMore').addEventListener('click', () => {
  logOpen = !logOpen;
  renderLog(lastEvents);
});

/** Footer: every source, quiet when reporting, marked when its signal is lost. */
export function renderSources(status) {
  const box = $('sources');
  box.replaceChildren();
  const names = Object.keys(status);
  const ok = names.filter((n) => status[n] === true).length;
  box.appendChild(el('span', '', ok + ' of ' + names.length + ' sources reporting: '));
  names.forEach((n, i) => {
    const st = status[n];
    const s = el('span', st === true ? '' : st === 'stale' ? 'stalesrc' : st === 'pending' ? 'pendsrc' : 'lostsrc', n);
    if (st === 'stale') s.title = n + ' is late: showing its last reading';
    else if (st === 'pending') s.title = n + ': waiting for an answer';
    else if (!st) s.title = n + ' is not answering';
    box.appendChild(s);
    if (i < names.length - 1) box.appendChild(document.createTextNode(' · '));
  });
}

