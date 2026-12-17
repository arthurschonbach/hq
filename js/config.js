// hq: world observability. Every signal the page watches, and its normal band,
// is declared here. Bands are judgement calls: edit them freely.
//
// A signal's `band` decides its status from the value `check` reads:
//   warn / crit   thresholds on that value
//   dir           'above' (default): high is bad · 'below': low is bad · 'abs': either way
// `scale` is what "a notable move" means for this signal; it ranks "moved most".

export const REFRESH_INTERVAL = 5 * 60 * 1000;

export const PROXY_URL = 'https://shy-block-4ddc.arthur-schonbach.workers.dev/?url=';
export const FALLBACK_PROXIES = [
  'https://api.allorigins.win/raw?url=',
  'https://api.codetabs.com/v1/proxy/?quest=',
];

export const SERVICES = [
  { id: 'markets', label: 'markets & macro' },
  { id: 'planet', label: 'planet & hazards' },
  { id: 'internet', label: 'internet & tech' },
  { id: 'geo', label: 'geopolitics & expectations' },
];

// --- markets & macro (Yahoo via proxy; French bonds via CNBC) ---
// kind 'day': banded on the daily % move. kind 'level': banded on the value itself.
// kind 'bps' / 'move': banded on the daily move in basis points.
const eur = (v) => '€' + (v >= 1000 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
const usd = (v) => '$' + v.toLocaleString('en-US', { maximumFractionDigits: v < 100 ? 2 : 0 });
export const MARKET_SIGNALS = [
  { id: 'vix', label: 'VIX', hint: 'equity fear gauge', ticker: '^VIX', kind: 'level',
    band: { warn: 20, crit: 30 }, bandText: 'normal under 20', scale: 2, fmt: (v) => v.toFixed(1), delta: 'pts' },
  // The spread's level drifts over years; a sudden widening is the signal.
  { id: 'oatbund', label: 'OAT–Bund', hint: 'french risk premium', src: 'cnbc', spread: ['FR10Y-FR', 'DE10Y-DE'], kind: 'move',
    band: { warn: 8, crit: 15, dir: 'abs' }, bandText: 'normal within ±8bp a day', scale: 4, fmt: (v) => Math.round(v) + 'bp', delta: 'bp' },
  { id: 'us10y', label: 'US 10Y', ticker: '^TNX', kind: 'bps',
    band: { warn: 12, crit: 25, dir: 'abs' }, bandText: 'normal within ±12bp a day', scale: 6, fmt: (v) => v.toFixed(2) + '%', delta: 'bps' },
  { id: 'oat10y', label: 'OAT 10Y', src: 'cnbc', symbol: 'FR10Y-FR', kind: 'bps',
    band: { warn: 12, crit: 25, dir: 'abs' }, bandText: 'normal within ±12bp a day', scale: 6, fmt: (v) => v.toFixed(2) + '%', delta: 'bps' },
  { id: 'world', label: 'MSCI World ETF', hint: 'iShares IWDA, Amsterdam', ticker: 'IWDA.AS', kind: 'day',
    band: { warn: 2, crit: 4, dir: 'abs' }, bandText: 'normal within ±2% a day', scale: 1, fmt: eur, delta: '%' },
  { id: 'cac', label: 'CAC 40', ticker: '^FCHI', kind: 'day',
    band: { warn: 2, crit: 4, dir: 'abs' }, bandText: 'normal within ±2% a day', scale: 1, fmt: (v) => Math.round(v).toLocaleString('fr-FR'), delta: '%' },
  { id: 'ndx', label: 'Nasdaq 100 ETF', hint: 'iShares CNDX, Amsterdam', ticker: 'CNDX.AS', kind: 'day',
    band: { warn: 2.5, crit: 5, dir: 'abs' }, bandText: 'normal within ±2.5% a day', scale: 1.2, fmt: eur, delta: '%' },
  { id: 'eurusd', label: 'EUR/USD', ticker: 'EURUSD=X', kind: 'day',
    band: { warn: 1, crit: 2, dir: 'abs' }, bandText: 'normal within ±1% a day', scale: 0.5, fmt: (v) => v.toFixed(3), delta: '%' },
  { id: 'brent', label: 'Brent', ticker: 'BZ=F', kind: 'day',
    band: { warn: 4, crit: 8, dir: 'abs' }, bandText: 'normal within ±4% a day', scale: 2, fmt: usd, delta: '%' },
  { id: 'gold', label: 'Gold', ticker: 'GC=F', kind: 'day',
    band: { warn: 2.5, crit: 5, dir: 'abs' }, bandText: 'normal within ±2.5% a day', scale: 1.2, fmt: usd, delta: '%' },
  { id: 'btc', label: 'Bitcoin', ticker: 'BTC-USD', kind: 'day',
    band: { warn: 6, crit: 12, dir: 'abs' }, bandText: 'normal within ±6% a day', scale: 3, fmt: usd, delta: '%' },
];

// --- planet & hazards (USGS, GDACS, NOAA: all CORS-open) ---
export const QUAKE_FEED = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson';
export const GDACS_FEED = 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/EVENTS4APP';
export const KP_FEED = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json';
export const CO2_FEED = 'https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_weekly_mlo.csv';
export const PLANET_BANDS = {
  quake: { warn: 6.5, crit: 7.5 }, // largest magnitude in 24h
  disasters: { warn: 1, crit: 1 }, // warn: any orange alert; crit: any red (see planet.js)
  kp: { warn: 5, crit: 7 }, // G1 storm at Kp 5, G3 at 7
};
export const QUAKE_LOG_MIN = 5.5; // quakes at or above this go to the event log

// --- internet & tech ---
export const STATUS_PAGES = [
  { id: 'github', label: 'GitHub', base: 'https://www.githubstatus.com' },
  { id: 'cloudflare', label: 'Cloudflare', base: 'https://www.cloudflarestatus.com' },
  { id: 'openai', label: 'OpenAI', base: 'https://status.openai.com' },
  { id: 'claude', label: 'Claude', base: 'https://status.claude.com' },
];
export const IODA_API = 'https://api.ioda.inetintel.cc.gatech.edu/v2/outages/events';
// A country counts as disrupted when IODA sees an ongoing BGP or active-probing
// drop that began in the last 3 days with at least this score.
export const OUTAGE_MIN_SCORE = 5000;
export const OUTAGE_BAND = { warn: 1, crit: 3, bigScore: 20000 };

// --- geopolitics & expectations (Polymarket via proxy) ---
export const POLY_TAGS = ['geopolitics', 'politics', 'elections', 'ukraine', 'china', 'middle-east', 'iran', 'fed-rates', 'tariffs'];
export const POLY_MIN_DAYS_LEFT = 7; // markets about to resolve swing on noise
export const POLY_MIN_VOLUME = 250000;
export const POLY_BAND = { warn: 15, crit: 30 }; // pts moved in 24h on a liquid market
export const POLY_LOG_MIN = 8; // 24h moves at or above this go to the event log

// --- reading: RSS merged into one stream (HN added in news.js) ---
export const NEWS_FEEDS = [
  { src: 'LE MONDE', cat: 'markets', url: 'https://www.lemonde.fr/economie/rss_full.xml' },
  { src: 'LE MONDE', cat: 'fr', url: 'https://www.lemonde.fr/rss/en_continu.xml' },
  { src: 'BBC', cat: 'world', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
  { src: 'CNBC', cat: 'markets', url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114' },
];
export const NEWS_FILTERS = [
  { id: 'world', label: 'world' }, // default
  { id: 'fr', label: 'france' },
  { id: 'tech', label: 'tech' },
  { id: 'markets', label: 'markets' },
];
