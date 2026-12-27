/* ═══════════════════════════════════════════════════════
   Serkan Life Tracker
   - Chart.js charts with tooltips
   - scorePreview includes Bonus/Malus (Nutrition no longer scores, build 41)
   - Fixed comparison delta logic (prayer, sleep, trivial)
   - Partial year detection
   - Finance tab (Worth, Income, Allowance Income, Expenses DE, TR Payments)
   - Google Sheets read/write
   - Drag-and-drop CSV import
   - JSON export
   - History type filter
═══════════════════════════════════════════════════════ */

const STORAGE_KEY = 'serkanLifeTrackerV3';
const SHEET_ID_KEY = 'serkanSheetId';
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const ENTRY_FIELDS = ['date','prayTotal','prayS','prayO','prayIk','prayAk','prayY','prayNf','prayT',
                      'reading','tv','movies','teeth','workout','sleep',
                      'weightKg','targetKg','deltaKg','water','german','nutrition','bonusMalus',
                      'restKcal','activeKcal','sleepScore','kcalIn','proteinG','newScore','enhancedScore','highlights'];
const PRAYER_PARTS = ['prayS','prayO','prayIk','prayAk','prayY','prayNf','prayT'];

/* ── Finance entry — monthly, separate from daily Log ── */
const FIN_SHEET_TAB = 'Finance';
const EXP_DE_PARTS = ['expHousehold','expFamily','expPotisko','expTransport','expGrocery','expEatOut','expOthers'];
const TR_MOM_PARTS = ['trAidat','trElektrik','trSu','trDogalgaz','trInternet','trMomVarious'];
const TR_OTHERS_PARTS = ['trEmlakVergisi','trGoogle','trSpotify','trYoutube','trAmazonTR','trOthersVarious'];
const EXP_TR_PARTS = [...TR_MOM_PARTS, ...TR_OTHERS_PARTS]; // all 12 TR fields, both clusters
const FIN_ENTRY_FIELDS = ['month','income','allowanceIncome','expDE','expTR','notes',
  'holdingEur','holdingTry','eurTryRate','trMomTl','trOthersTl', ...EXP_DE_PARTS, ...EXP_TR_PARTS];
const FIN_EXPORT_COLS = ['type','month','year','monthNum','income','allowanceIncome','expDE','expTR',
  ...EXP_DE_PARTS, ...EXP_TR_PARTS, 'trMomTl','trOthersTl','invGain','holdingEur','holdingTry','eurTryRate','notes'];

/* ── Historical data — exact values from Dashboard sheet ── */
// avgScore / newAvgScore: null means not tracked that year
// weight: yearly average kg
// expDE: null means Expenses DE not tracked (pre-2023)
const FINANCE_YEARLY = [
  {y:2008, avgScore:2.5,    newAvgScore:3.5,   tv:3.2016, read:25.34, sleep:7.100, wo:0.46,  weight:83},
  {y:2009, avgScore:5,      newAvgScore:6,      tv:5.1385, read:33.20, sleep:7.256, wo:22.12, weight:80},
  {y:2010, avgScore:5,      newAvgScore:6,      tv:4.5235, read:29.10, sleep:7.023, wo:24.62, weight:85},
  {y:2011, avgScore:3.5,    newAvgScore:4.5,    tv:3.2591, read:16.28, sleep:7.223, wo:11.46, weight:85},
  {y:2012, avgScore:3,      newAvgScore:2.5,    tv:3.0082, read:10.57, sleep:7.174, wo:4.78,  weight:88},
  {y:2013, avgScore:2.5,    newAvgScore:2,      tv:3.3834, read:9.10,  sleep:7.137, wo:5.16,  weight:88},
  {y:2014, avgScore:2.5,    newAvgScore:2,      tv:2.8249, read:26.09, sleep:7.099, wo:4.03,  weight:89},
  {y:2015, avgScore:0.5,    newAvgScore:-0.5,   tv:3.2744, read:16.12, sleep:6.966, wo:0.11,  weight:90},
  {y:2016, avgScore:1,      newAvgScore:null,   tv:3.0489, read:9.13,  sleep:6.996, wo:1.31,  weight:90},
  {y:2017, avgScore:1,      newAvgScore:null,   tv:2.7936, read:3.15,  sleep:7.033, wo:0.08,  weight:91},
  {y:2018, avgScore:null,   newAvgScore:-1,     tv:3.1167, read:4.77,  sleep:6.640, wo:1.20,  weight:91},
  {y:2019, avgScore:null,   newAvgScore:-1,     tv:3.1167, read:4.77,  sleep:6.455, wo:1.20,  weight:91},
  {y:2020, avgScore:0.5,    newAvgScore:null,   tv:2.9388, read:17.99, sleep:6.322, wo:1.32,  weight:88},
  {y:2021, avgScore:null,   newAvgScore:-1,     tv:4.8700, read:1.23,  sleep:6.535, wo:0.26,  weight:93},
  {y:2022, avgScore:null,   newAvgScore:-1,     tv:4.8287, read:1.06,  sleep:6.631, wo:1.63,  weight:95},
  {y:2023, avgScore:-0.5,   newAvgScore:-1.5,   tv:5.9178, read:3.13,  sleep:6.838, wo:1.33,  weight:90},
  {y:2024, avgScore:2,      newAvgScore:1.5,    tv:10.074, read:11.74, sleep:7.269, wo:13.31, weight:89},
  {y:2025, avgScore:2,      newAvgScore:1,      tv:9.2823, read:8.96,  sleep:7.245, wo:17.53, weight:90},
  {y:2026, avgScore:2.5208, newAvgScore:2.5208, tv:9.2584, read:2.96,  sleep:7.136, wo:16.64, weight:90.53},
];

/* One-time seed values for historical Finance — totals only, no category breakdown
   (that level of detail never existed for these years). Used to pre-populate the
   Finance sheet/local store on first run, exactly once. */
const FINANCE_SEED_YEARLY = [
  {y:2008, income:1.1910, expDE:null,  tr:1.0368},
  {y:2009, income:1.0777, expDE:null,  tr:1.0368},
  {y:2010, income:1.2498, expDE:null,  tr:1.2583},
  {y:2011, income:1.1347, expDE:null,  tr:1.0787},
  {y:2012, income:1.4437, expDE:null,  tr:1.5602},
  {y:2013, income:1.6284, expDE:null,  tr:1.8716},
  {y:2014, income:1.6271, expDE:null,  tr:2.0780},
  {y:2015, income:1.7900, expDE:null,  tr:1.8534},
  {y:2016, income:2.0956, expDE:null,  tr:1.2741},
  {y:2017, income:1.6752, expDE:null,  tr:1.7080},
  {y:2018, income:1.5227, expDE:null,  tr:1.7080},
  {y:2019, income:1.5573, expDE:null,  tr:1.7239},
  {y:2020, income:1.7378, expDE:null,  tr:1.3116},
  {y:2021, income:1.8604, expDE:null,  tr:1.1692},
  {y:2022, income:2.1582, expDE:null,  tr:1.1126},
  {y:2023, income:3.0823, expDE:4.4,   tr:1.7500},
  {y:2024, income:2.8145, expDE:4.8,   tr:2.1415},
  {y:2025, income:5.5776, expDE:5.8,   tr:1.5338},
];

const FINANCE_SEED_MONTHLY_2026 = [
  {m:1, income:6.069,  expDE:6.2695, tr:0.2593},
  {m:2, income:6.079,  expDE:5.7188, tr:0.2964},
  {m:3, income:6.071,  expDE:5.7315, tr:0.2793},
  {m:4, income:6.076,  expDE:6.0513, tr:0.2051},
  {m:5, income:6.078,  expDE:7.1809, tr:0.1866},
  {m:6, income:7.171,  expDE:4.7410, tr:0.1715},
];

/* Seeds local finance storage with historical totals exactly once.
   A flag in localStorage prevents re-seeding (e.g. after the user deletes a seeded row). */
function nullBreakdownFields() {
  const obj = {};
  [...EXP_DE_PARTS, ...EXP_TR_PARTS].forEach(f => obj[f] = null);
  return obj;
}
function seedFinanceDataIfNeeded() {
  const SEED_FLAG = 'serkanFinanceSeeded_v2'; // bumped: v1 used old flat TR fields
  if (localStorage.getItem(SEED_FLAG)) return;
  const existing = getFinData();
  if (existing.length > 0) { localStorage.setItem(SEED_FLAG, '1'); return; } // don't clobber real data

  const seeded = [];
  FINANCE_SEED_YEARLY.forEach(f => {
    seeded.push({
      type: 'yearly', month: `${f.y}`, year: f.y, monthNum: null,
      income: f.income, allowanceIncome: null, expDE: f.expDE, expTR: f.tr,
      ...nullBreakdownFields(),
      notes: 'Seeded from historical Excel export — no category breakdown available.',
    });
  });
  FINANCE_SEED_MONTHLY_2026.forEach(f => {
    const mm = String(f.m).padStart(2,'0');
    seeded.push({
      type: 'monthly', month: `2026-${mm}`, year: 2026, monthNum: f.m,
      income: f.income, allowanceIncome: null, expDE: f.expDE, expTR: f.tr,
      ...nullBreakdownFields(),
      notes: 'Seeded from historical Excel export — no category breakdown available.',
    });
  });
  setFinData(seeded);
  localStorage.setItem(SEED_FLAG, '1');
}

/* ── Chart instances ── */
let charts = {};
function destroyChart(id) { if (charts[id]) { charts[id].destroy(); delete charts[id]; } }

/* ── Storage ── */

/* Shared merge key. For 'daily' rows the DATE alone is the identity — the label
   field varies by source (in-app entry uses '', CSV import uses the date text),
   so including it caused duplicate day rows on pull. Non-daily rows (events with
   labels, monthly/yearly finance) keep type+key+label. */
function mergeKey(e){
  if (e.type === 'daily') return 'daily|' + e.date;
  if (e.month != null && e.date == null) return e.type + '|' + String(e.month).slice(0,7);
  return e.type + '|' + (e.date||'') + '|' + (e.label||'');
}
/* Count of filled data fields — used to pick the richer of two rows that share
   a merge key, so collapsing a duplicate keeps the fuller entry regardless of order. */
/* Count of filled data fields — used only when two rows collide on the same
   merge key, so we can keep the fuller entry. In normal loads there are no
   collisions, so this is never called (mergeSet short-circuits on `!prev`). */
function _richness(e){
  let n = 0;
  for (const k in e) {
    if (k === 'type' || k === 'label') continue;
    const v = e[k];
    if (v !== null && v !== undefined && v !== '') n++;
  }
  return n;
}
/* Set into a merge map, keeping the fuller row when two share a key.
   `!prev` short-circuits before any richness work, so the no-duplicate case
   (essentially every row) costs nothing beyond the Map set. */
function mergeSet(map, e){
  const k = mergeKey(e);
  const prev = map.get(k);
  if (!prev || _richness(e) >= _richness(prev)) map.set(k, e);
}

/* ═══════════════════════════════════════════════════════════════
   LIVE SHEETS MODE  (added build 38)
   For a device with too little browser storage to hold the full
   history (e.g. an iPad near its Safari quota) — or simply a device
   meant only for VIEWING, never logging. Instead of importing into
   localStorage, this mode pulls the full daily + finance data from
   Google Sheets into ordinary JS memory once per page load and
   renders every view from that. Nothing is written to localStorage,
   so the persistent-storage quota is never touched. The only thing
   persisted is a one-byte preference flag so the device remembers
   to auto-load live on its next visit.
   ═══════════════════════════════════════════════════════════════ */
const LIVE_MODE_KEY = 'serkanLiveMode';
let LIVE_MODE = localStorage.getItem(LIVE_MODE_KEY) === '1';
let liveDailyData = null;   // in-memory only — never localStorage
let liveFinData   = null;

function isLiveMode() { return LIVE_MODE; }
function updateLiveBadge() {
  const b = document.getElementById('liveModeBadge');
  if (b) b.style.display = LIVE_MODE ? '' : 'none';
}
function setLiveModePref(on) {
  LIVE_MODE = !!on;
  try { localStorage.setItem(LIVE_MODE_KEY, LIVE_MODE ? '1' : '0'); } catch(e) { /* the flag is 1 byte; if even this fails, live mode just won't persist across reloads, which is a harmless degradation */ }
}

/* Pull the FULL daily + finance history from Sheets straight into memory.
   Reuses the exact field list pullFromSheets/pullFinFromSheets use, so a
   live-mode row is numerically identical to what a normal pull would store. */
async function loadLiveFromSheets() {
  const log = document.getElementById('sheetsLog') || { textContent: '' };
  if (!getSheetId()) { toast('Save your Apps Script URL first', 'err'); return false; }

  log.textContent = 'Loading live dashboard from Sheets…';
  const [logResp, finResp] = await Promise.all([
    appsScriptCall('GET', null, 60000, 'Log', {}),
    appsScriptCall('GET', null, 60000, 'Finance', {}),
  ]);
  if (!logResp || !finResp) {
    log.textContent = '✗ Live load failed — check connection and try again.';
    return false;
  }

  const NUM_FIELDS_LOG = ['prayTotal','reading','tv','movies','teeth','workout','sleep','weightKg','targetKg',
    'deltaKg','water','german','nutrition','bonusMalus','newScore','score','year','month','day',
    'restKcal','activeKcal','sleepScore','kcalIn','proteinG','enhancedScore',
    'prayS','prayO','prayIk','prayAk','prayY','prayNf','prayT'];
  _woCache = null;
  liveDailyData = (logResp.rows || []).map(r => {
    NUM_FIELDS_LOG.forEach(k => { if (r[k] !== null && r[k] !== undefined && r[k] !== '') r[k] = parseNum(r[k]) ?? r[k]; });
    return r;
  });

  const NUM_FIELDS_FIN = ['income','allowanceIncome','expDE','expTR','invGain','holdingEur','year','monthNum'];
  liveFinData = (finResp.rows || []).map(r => {
    NUM_FIELDS_FIN.forEach(k => { if (r[k] !== null && r[k] !== undefined && r[k] !== '') r[k] = parseNum(r[k]) ?? r[k]; });
    return r;
  });

  log.textContent = `✓ Live: ${liveDailyData.length} daily + ${liveFinData.length} finance rows (session only, nothing stored).`;
  return true;
}

/* getData/getFinData are the single read-path every view uses. In live mode
   they serve the in-memory Sheets copy instead of localStorage, so every
   existing renderer (Dashboard, Patterns, History, Finance Dashboard) works
   unmodified — it never touches localStorage in live mode, so it can never
   hit a quota wall. */
function getData() {
  if (LIVE_MODE && liveDailyData) return liveDailyData;
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch(e) { return []; }
}


function setData(d) { _woCache = null; localStorage.setItem(STORAGE_KEY, JSON.stringify(d)); }

/* Rest-day rule (build 44): a 0-min workout day scores 0 instead of -0.5 when at least
   REST_MIN_DAYS of the previous 6 calendar days had >= 30 min. Mirrors the Excel formula
   IF(P=0; IF(COUNTIF(prev 6 rows; ">=30")>=4; 0; -0,5); ...).  Lookup is cached per data change. */
const REST_MIN_DAYS = 4, REST_WINDOW = 6, REST_MIN_WO = 30;
let _woCache = null;
function _woMap() {
  if (!_woCache) {
    _woCache = new Map();
    getData().forEach(d => { if (d.type === 'daily' && d.date) _woCache.set(d.date, parseNum(d.workout) ?? 0); });
  }
  return _woCache;
}
function restDayEarned(e) {
  if (!e || !e.date || (parseNum(e.workout) ?? 0) !== 0) return false;
  const m = _woMap(), base = new Date(e.date + 'T00:00:00Z');
  if (isNaN(base)) return false;
  let hits = 0;
  for (let i = 1; i <= REST_WINDOW; i++) {
    const k = new Date(base.getTime() - i * 86400000).toISOString().slice(0, 10);
    if ((m.get(k) ?? 0) >= REST_MIN_WO) hits++;
  }
  return hits >= REST_MIN_DAYS;
}

/* ── Quota-safe writes ───────────────────────────────────────────
   Safari counts localStorage in UTF-16 (2 bytes per character) against a
   ~5 MB quota, so a dataset that measures 2.5 MB as text costs 5 MB here.
   Chrome allows ~10 MB and never complains. When a write overflows, the
   `highlights` (notes) field is by far the largest payload and the one no
   dashboard, chart, record or streak reads — so we drop it and retry
   rather than failing the whole import. */
function isQuotaError(e) {
  if (!e) return false;
  return e.name === 'QuotaExceededError'
      || e.name === 'NS_ERROR_DOM_QUOTA_REACHED'
      || e.code === 22 || e.code === 1014;
}

/* Write the daily log. Returns {ok, notesDropped}. Throws only if even the
   notes-free payload will not fit. */
function setLogSafe(rows) {
  try {
    setData(rows);
    return { ok: true, notesDropped: false };
  } catch (e) {
    if (!isQuotaError(e)) throw e;
    const stripped = rows.map(r => {
      if (r && r.highlights) { const c = {...r}; delete c.highlights; return c; }
      return r;
    });
    setData(stripped); // if this throws, it genuinely does not fit — let it bubble
    return { ok: true, notesDropped: true };
  }
}

const FIN_STORAGE_KEY = 'serkanLifeTrackerV3_finance';
function getFinData() {
  if (LIVE_MODE && liveFinData) return liveFinData;
  try { return JSON.parse(localStorage.getItem(FIN_STORAGE_KEY) || '[]'); } catch(e) { return []; }
}
function setFinData(d) { localStorage.setItem(FIN_STORAGE_KEY, JSON.stringify(d)); }
function getSheetId() { return localStorage.getItem(SHEET_ID_KEY) || ''; }
function setSheetId(id) { localStorage.setItem(SHEET_ID_KEY, id); }

/* ── Utilities ── */
function parseNum(v) {
  if (v === null || v === undefined || v === '' || v === '-') return null;
  const n = Number(String(v).trim().replace(/\s/g,'').replace(',','.'));
  return Number.isFinite(n) ? n : null;
}
function num0(v) { return parseNum(v) ?? 0; }
/* Round half away from zero, deterministically.
   Intl.NumberFormat's own rounding differs between V8 (Chrome) and
   JavaScriptCore (Safari) at .x5 boundaries — e.g. 3.35 formats as
   "3,4" in Chrome but "3,3" in Safari. Rounding here first means Intl
   only ever formats an already-rounded value, so every engine agrees. */
function roundHalfExpand(n, d) {
  const f = Math.pow(10, d);
  const s = n < 0 ? -1 : 1;
  return s * Math.round(Math.abs(n) * f) / f;
}
function fmt(n, d=1) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return '—';
  const r = roundHalfExpand(Number(n), d);
  return r.toLocaleString('de-DE', {minimumFractionDigits:d, maximumFractionDigits:d});
}

/* Returns a Chart.js y-axis tick callback with consistent German number
   formatting. `decimals` sets precision — use 0 for large-magnitude charts
   (worth, cumulative, in the tens–hundreds of k€) and 1 for everything else.
   Uses roundHalfExpand so Chrome and Safari render identical tick labels. */
function axisTickFmt(decimals=1) {
  return function(value) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return '';
    const r = roundHalfExpand(Number(value), decimals);
    return r.toLocaleString('de-DE', {minimumFractionDigits:decimals, maximumFractionDigits:decimals});
  };
}
function todayISO() { return new Date().toISOString().slice(0,10); }

function toast(msg, type='info', ms=3000) {
  const c = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

function updateSyncStatus(state) {
  const dot = document.getElementById('syncDot');
  const lbl = document.getElementById('syncLabel');
  dot.className = 'sync-dot ' + (state || '');
  const labels = {ok:'Sheets connected', syncing:'Syncing…', error:'Sheets error'};
  lbl.textContent = labels[state] || (getSheetId() ? 'Script URL set' : 'Not connected');
}

/* ════════════════════════════════════════════
   CSV PARSING  (V2.x-compatible)
════════════════════════════════════════════ */
function detectDelimiter(text) {
  const sample = text.slice(0, 2000);
  const semis = (sample.match(/;/g)||[]).length;
  const tabs  = (sample.match(/\t/g)||[]).length;
  return semis > 0 ? ';' : tabs > 0 ? '\t' : ',';
}
function splitLine(line, del) {
  const out=[]; let cur='', q=false;
  for (let i=0; i<line.length; i++) {
    const ch = line[i];
    if (ch==='"') { if (q && line[i+1]==='"') { cur+='"'; i++; } else q=!q; }
    else if (ch===del && !q) { out.push(cur); cur=''; }
    else cur+=ch;
  }
  out.push(cur);
  return out;
}
function parseCSV(text) {
  const del = detectDelimiter(text);
  return text.replace(/\r/g,'').split('\n').filter(l=>l.trim()).map(l=>splitLine(l,del));
}
function excelSerial(n) {
  const e = new Date(Date.UTC(1899,11,30));
  e.setUTCDate(e.getUTCDate()+Number(n));
  return e.toISOString().slice(0,10);
}
function normalizeDate(v, year, month, day) {
  const s = String(v??'').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{1,2}[.\/\-]\d{1,2}[.\/\-]\d{2,4}$/.test(s)) {
    const p=s.split(/[.\/\-]/).map(Number);
    let [d,m,y]=[p[0],p[1],p[2]]; if(y<100) y+=2000;
    if(y>=2000&&y<=2100&&m>=1&&m<=12&&d>=1&&d<=31)
      return `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  }
  if (/^\d+(\.\d+)?$/.test(s) && Number(s)>36526) return excelSerial(s);
  let m2 = s.match(/AVG(\d{2})_(\d{2})/i);
  if (m2) return `${2000+Number(m2[1])}-${m2[2]}-01`;
  m2 = s.match(/AVG(\d{2})\b/i);
  if (m2) return `${2000+Number(m2[1])}-01-01`;
  if (year>=2000&&year<=2100&&month>=1&&month<=12) {
    const dd = (day&&day>=1&&day<=31) ? day : 1;
    return `${year}-${String(month).padStart(2,'0')}-${String(dd).padStart(2,'0')}`;
  }
  return '';
}
function idxOf(row, labels) {
  const low = row.map(c=>String(c).trim().toLowerCase());
  for (const lab of labels) { const i=low.indexOf(lab.toLowerCase()); if(i>=0) return i; }
  return -1;
}
function buildMap(rows) {
  let header=-1;
  for (let i=0; i<Math.min(rows.length,30); i++) {
    const low=rows[i].map(c=>String(c).trim().toLowerCase());
    if (low.includes('date')&&low.includes('month')&&low.includes('year')) { header=i; break; }
  }
  if (header<0) return null;
  const top=rows[header], sub=rows[header+1]||[];
  const sleepIdx = idxOf(sub,['Sleep']);
  let wgIdx  = idxOf(sub,['Wg','WG','Weight','KG']);
  let tgtIdx = idxOf(sub,['Tgt','TGT','Target','TgT']);
  let delIdx = idxOf(sub,['Delta','∆','Δ','∆kg','Δkg',' ∆kg']);
  if (wgIdx<0  && sleepIdx>=0) wgIdx  = sleepIdx+1;
  if (tgtIdx<0 && wgIdx>=0)   tgtIdx = wgIdx+1;
  if (delIdx<0 && tgtIdx>=0)  delIdx = tgtIdx+1;
  return {
    header, dataStart: header+2,
    date:   idxOf(top,['Date']),  day:  idxOf(top,['Day']),
    month:  idxOf(top,['Month']), year: idxOf(top,['Year']),
    score:  idxOf(top,['Classic Score','Score']), newScore: idxOf(top,['New Score']),
    enhancedScore: idxOf(top,['Enhanced Score']),
    pS:  idxOf(sub,['S']),   pO:  idxOf(sub,['Ö','O']),
    pIk: idxOf(sub,['İk','Ik']), pAk: idxOf(sub,['Ak']),
    pY:  idxOf(sub,['Y']),   pNf: idxOf(sub,['Nf']),  pT: idxOf(sub,['T']),
    reading:  idxOf(sub,['Read']),  tv:      idxOf(sub,['TvS','TVS']),
    movies:   idxOf(sub,['Mov']),   teeth:   idxOf(sub,['Tth']),
    workout:  idxOf(sub,['WO']),    sleep:   sleepIdx,
    weightKg: wgIdx, targetKg: tgtIdx, deltaKg: delIdx,
    fatPct:   idxOf(sub,['Fat','Fat%','FatRate','Fat %']),
    water:    idxOf(sub,['Wat']),   german:  idxOf(sub,['Ger']),
    nutrition:idxOf(sub,['Nut']),   bonusMalus: idxOf(sub,['B/M']),
    // Apple Health / nutrition block (build 47). Old CSVs simply don't have these -> -1 -> null.
    restKcal:   idxOf(sub,['RestKcal','Resting Energy','Resting']),
    activeKcal: idxOf(sub,['ActKcal','Active Energy','Active']),
    sleepScore: idxOf(sub,['SleepScore','Sleep Score']),
    kcalIn:     idxOf(sub,['KcalIn','Kcal Intake']),
    proteinG:   idxOf(sub,['ProteinG','Protein Intake','Protein Intae','Protein']),
  };
}
function g(row,i) { return i>=0 ? row[i] : ''; }
function rowToEntry(row, m) {
  const year=parseNum(g(row,m.year)), month=parseNum(g(row,m.month)), day=parseNum(g(row,m.day));
  const date=normalizeDate(g(row,m.date), year, month, day);
  if (!date||!year||year<2000||year>2100||!month||month<1||month>12) return null;
  const label=String(g(row,m.date)||'');
  const type=/AVG\d{2}_\d{2}/i.test(label)?'monthly':/AVG\d{2}\b/i.test(label)?'yearly':'daily';
  const prayS=parseNum(g(row,m.pS)), prayO=parseNum(g(row,m.pO)), prayIk=parseNum(g(row,m.pIk)),
        prayAk=parseNum(g(row,m.pAk)), prayY=parseNum(g(row,m.pY)), prayNf=parseNum(g(row,m.pNf)), prayT=parseNum(g(row,m.pT));
  const pparts=[prayS,prayO,prayIk,prayAk,prayY,prayNf,prayT].filter(v=>v!==null);
  const prayTotal = pparts.length ? pparts.reduce((a,b)=>a+b,0) : null;
  return {
    date, year, month, day:day||1, type, label, prayTotal,
    prayS, prayO, prayIk, prayAk, prayY, prayNf, prayT,
    reading:   parseNum(g(row,m.reading)),  tv:        parseNum(g(row,m.tv)),
    movies:    parseNum(g(row,m.movies)),   teeth:     parseNum(g(row,m.teeth)),
    workout:   parseNum(g(row,m.workout)),  sleep:     parseNum(g(row,m.sleep)),
    weightKg:  parseNum(g(row,m.weightKg)), targetKg:  parseNum(g(row,m.targetKg)),
    deltaKg:   parseNum(g(row,m.deltaKg)),  fatPct:    parseNum(g(row,m.fatPct)),
    water:     parseNum(g(row,m.water)),
    german:    parseNum(g(row,m.german)),   nutrition: parseNum(g(row,m.nutrition)),
    bonusMalus:parseNum(g(row,m.bonusMalus)),
    score:     parseNum(g(row,m.score)),    newScore:  parseNum(g(row,m.newScore)),
    enhancedScore: parseNum(g(row,m.enhancedScore)),
    restKcal:  parseNum(g(row,m.restKcal)), activeKcal: parseNum(g(row,m.activeKcal)),
    sleepScore:parseNum(g(row,m.sleepScore)), kcalIn: parseNum(g(row,m.kcalIn)), proteinG: parseNum(g(row,m.proteinG)),
    highlights: row.slice(Math.max(Math.max(m.newScore, m.enhancedScore)+1,0)).filter(Boolean).join(' | ') || '',
  };
}

/* ════════════════════════════════════════════
   SCORE CALCULATOR  (matches master Excel; Nutrition removed)
════════════════════════════════════════════ */
function calcNewScore(e) {
  // Mirrors the master Excel "New Score" column (scoring table updated 10/9/26, build 41).
  // Nutrition no longer scores; Bonus/Malus does.  Blank water / German / weight score 0.
  const pray = num0(e.prayTotal);
  const ps = pray>=6?1 : pray>=4?0.5 : -0.5;

  const read = num0(e.reading);
  const rs = read===0?-0.5 : read<10?0 : read<30?0.5 : 1;

  const ent = num0(e.tv)+num0(e.movies);
  const es = ent<=5?1 : ent<=7?0.5 : ent<=10?0 : -0.5;   // TVS+Mov: <=5 | 6-7 | 8-10 | >10

  const teeth = num0(e.teeth);
  const ts = teeth>=3?1 : teeth===2?0.5 : teeth===1?0 : -0.5;

  const wo = num0(e.workout);
  const ws = wo===0?(restDayEarned(e)?0:-0.5) : wo<10?0 : wo<30?0.5 : 1;   // 0 min: earned rest day = 0 (4 of previous 6 days >= 30)

  const sv = parseNum(e.sleep);
  const ss = sv===null?0 : sv<6?-0.5 : sv<7?0 : sv<=8?1 : sv<=9?0.5 : 0;   // blank = 0 (like Excel); >9h is neutral

  const delta = e.deltaKg ?? (e.weightKg!=null&&e.targetKg!=null ? e.weightKg-e.targetKg : null);
  const wt = delta===null?0 : delta<=0?1 : delta<=1?0.5 : delta<=2?0 : delta<=4?-0.5 : -1;

  const wv = parseNum(e.water);
  const wat = wv===null?0 : wv<1.5?-0.5 : wv<3?0.5 : 1;

  const gv = parseNum(e.german);
  const gs = gv===null?0 : gv===0?-0.5 : gv<30?0.5 : 1;

  const bs = parseNum(e.bonusMalus) ?? 0;

  const total = ps+rs+es+ts+ws+ss+wt+wat+gs+bs;
  const breakdown = [
    `🤲${fmt(ps,1)}`,`📖${fmt(rs,1)}`,`📺${fmt(es,1)}`,`🦷${fmt(ts,1)}`,
    `💪${fmt(ws,1)}`,`😴${fmt(ss,1)}`,`⚖️${fmt(wt,1)}`,`💧${fmt(wat,1)}`,
    `🇩🇪${fmt(gs,1)}`,`⭐${fmt(bs,1)}`
  ].join('  ');
  const parts = { pray:ps, read:rs, tv:es, teeth:ts, wo:ws, sleep:ss, weight:wt, water:wat, german:gs, bm:bs };
  return { total, breakdown, parts };
}


/* ════════════════════════════════════════════
   ENHANCED SCORE  (build 47 — starts 1 Jan 2027)
   = New Score, with two terms swapped for Apple data and two nutrition terms added:
     • Sleep term   : Sleep Score (when entered) replaces the hours-based term
     • Workout term : Active kcal (when entered) replaces the minutes-based term
     • Kcal intake  : target 2100 — over costs points, far under earns nothing
     • Protein      : target 120 g — under costs points, no upper cap
   A blank input never costs anything: the old term stays (sleep/workout) or adds 0 (nutrition).
   "Core" = Enhanced without the two nutrition terms (comparable with New Score).
════════════════════════════════════════════ */
const ENHANCED_START = '2027-01-01';
function enhSleepTerm(v)  { return v>=90?1 : v>=75?0.5 : v>=55?0 : -0.5; }
function enhActiveTerm(v) { return v>=500?1 : v>=400?0.5 : v>=300?0 : -0.5; }
function enhKcalTerm(v)   { return (v>=1800&&v<=2100)?1 : ((v>2100&&v<=2300)||(v>=1600&&v<1800))?0.5 : v>2500?-0.5 : 0; }
function enhProtTerm(v)   { return v>=120?1 : v>=100?0.5 : v>=80?0 : -0.5; }
const _sg = v => (v>0?'+':'') + fmt(v,1);

function calcEnhancedScore(e, baseTotal) {
  const nb   = calcNewScore(e);
  const base = (baseTotal===undefined || baseTotal===null) ? nb.total : baseTotal;
  const ss = parseNum(e.sleepScore), ak = parseNum(e.activeKcal);
  const ki = parseNum(e.kcalIn),     pg = parseNum(e.proteinG);
  const sT = ss===null ? null : enhSleepTerm(ss);
  const wT = ak===null ? null : enhActiveTerm(ak);
  const kT = ki===null ? null : enhKcalTerm(ki);
  const pT = pg===null ? null : enhProtTerm(pg);
  const dS = sT===null ? 0 : sT - nb.parts.sleep;
  const dW = wT===null ? 0 : wT - nb.parts.wo;
  const core = base + dS + dW;
  const nutr = (kT ?? 0) + (pT ?? 0);
  const bits = [];
  if (sT!==null) bits.push(`😴 score ${_sg(sT)} (was ${_sg(nb.parts.sleep)})`);
  if (wT!==null) bits.push(`💪 active ${_sg(wT)} (was ${_sg(nb.parts.wo)})`);
  if (kT!==null) bits.push(`🍽️ kcal ${_sg(kT)}`);
  if (pT!==null) bits.push(`🥩 protein ${_sg(pT)}`);
  bits.push(`core ${fmt(core,1)}`);
  return { total: core + nutr, core, nutr, parts:{ sleep:sT, active:wT, kcal:kT, prot:pT }, text: bits.join('  ·  ') };
}

/* Enhanced value for a stored row: the Excel value wins; otherwise calculate live
   (any day from ENHANCED_START, or any earlier day that carries Apple/nutrition data). */
function enhancedInfo(d) {
  if (!d) return null;
  const ki = parseNum(d.kcalIn), pg = parseNum(d.proteinG);
  const nutr = (ki===null?0:enhKcalTerm(ki)) + (pg===null?0:enhProtTerm(pg));
  const stored = parseNum(d.enhancedScore);
  if (stored !== null) return { total:stored, core:stored-nutr, nutr, stored:true };
  if (d.type !== 'daily' || !d.date) return null;
  const hasNew = ['sleepScore','activeKcal','kcalIn','proteinG'].some(k => parseNum(d[k]) !== null);
  const hasRaw = d.prayTotal!=null || d.reading!=null || d.sleep!=null;
  if (!hasRaw || !(d.date >= ENHANCED_START || hasNew)) return null;
  const base = parseNum(d.newScore);                 // stored New Score (Excel) wins over the live one
  const r = calcEnhancedScore(d, base);
  return { total:r.total, core:r.core, nutr:r.nutr, stored:false };
}

/* ════════════════════════════════════════════
   FORM HELPERS
════════════════════════════════════════════ */
function getFormEntry() {
  const e = {};
  ENTRY_FIELDS.forEach(f => e[f] = document.getElementById(f)?.value ?? '');
  ['prayTotal','prayS','prayO','prayIk','prayAk','prayY','prayNf','prayT',
   'reading','tv','movies','teeth','workout','sleep',
   'weightKg','targetKg','deltaKg','water','german','nutrition','bonusMalus','newScore',
   'restKcal','activeKcal','sleepScore','kcalIn','proteinG','enhancedScore']
    .forEach(f => e[f] = parseNum(e[f]));
  // If any prayer-part field has a value, the total is derived from the parts (source of truth).
  const partsEntered = PRAYER_PARTS.some(f => e[f] !== null);
  if (partsEntered) {
    e.prayTotal = PRAYER_PARTS.reduce((sum, f) => sum + (e[f] ?? 0), 0);
  }
  const d = new Date(e.date+'T00:00:00');
  e.year=d.getFullYear(); e.month=d.getMonth()+1; e.day=d.getDate();
  e.type='daily'; e.label='';
  return e;
}
function syncPrayerTotal() {
  const parts = PRAYER_PARTS.map(f => parseNum(document.getElementById(f)?.value));
  const anyEntered = parts.some(v => v !== null);
  if (anyEntered) {
    const sum = parts.reduce((s,v) => s + (v ?? 0), 0);
    document.getElementById('prayTotal').value = sum;
  }
  updatePreview();
}
function fillForm(e) {
  ENTRY_FIELDS.forEach(f => {
    const el = document.getElementById(f);
    if (el) el.value = (e && e[f]!=null) ? e[f] : '';
  });
  // Auto-expand the breakdown if this entry has individual prayer data
  const hasParts = e && PRAYER_PARTS.some(f => e[f] != null);
  setPrayerExpanded(hasParts);
  updatePreview();
}
function blankForm(keepDate=false) {
  const d = document.getElementById('date').value || todayISO();
  fillForm({});
  document.getElementById('date').value = keepDate ? d : todayISO();
  updatePreview();
  setStatus('Form cleared');
}
function setStatus(t) { document.getElementById('entryStatus').textContent = t; }

function setPrayerExpanded(expanded) {
  const panel = document.getElementById('prayerBreakdown');
  const btn = document.getElementById('prayerToggleBtn');
  const icon = document.getElementById('prayerToggleIcon');
  panel.style.display = expanded ? '' : 'none';
  btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
}

function updatePreview() {
  const e = getFormEntry();
  const storedNew = parseNum(document.getElementById('newScore').value);
  document.getElementById('storedNewScore').textContent = storedNew!=null ? fmt(storedNew,1) : '—';
  const { total, breakdown } = calcNewScore(e);
  const el = document.getElementById('calcNewScore');
  el.textContent = fmt(total,1);
  el.className = 'score-val' + (total>=3?' good' : total>=0?'' : ' bad');
  document.getElementById('scoreBreakdown').textContent = breakdown;
  // Enhanced (build 47)
  const enhEl = document.getElementById('calcEnhanced');
  if (enhEl) {
    const storedEnh = parseNum(document.getElementById('enhancedScore')?.value);
    document.getElementById('storedEnhanced').textContent = storedEnh!=null ? fmt(storedEnh,1) : '—';
    const hasNew = ['sleepScore','activeKcal','kcalIn','proteinG'].some(k => e[k] !== null);
    if (e.date && (e.date >= ENHANCED_START || hasNew)) {
      const en = calcEnhancedScore(e);
      enhEl.textContent = fmt(en.total,1);
      enhEl.className = 'score-val' + (en.total>=3?' good' : en.total>=0?'' : ' bad');
      document.getElementById('enhBreakdown').textContent = en.text;
    } else {
      enhEl.textContent = '—'; enhEl.className = 'score-val';
      document.getElementById('enhBreakdown').textContent = 'Enhanced starts 1 Jan 2027 (or enter Apple data)';
    }
  }
  const ps = document.getElementById('perfectStatus');
  if (ps) {
    const p = perfectDay(e);
    if (!e.date) ps.textContent = '';
    else if (p.ok) { ps.textContent = `${PD_MARK[p.era]} ${p.era === 'full' ? 'Perfect day' : 'Classic perfect day'}`; ps.style.color = 'var(--yellow)'; }
    else { ps.textContent = `${p.met} of ${p.total} · missing: ${p.missing.join(', ')}`; ps.style.color = 'var(--muted)'; }
  }
}

function findDaily(date) { return getData().find(x=>x.type==='daily'&&x.date===date); }

/* ════════════════════════════════════════════
   FINANCE ENTRY FORM
════════════════════════════════════════════ */
function syncExpDETotal() {
  const parts = EXP_DE_PARTS.map(f => parseNum(document.getElementById(f)?.value));
  const anyEntered = parts.some(v => v !== null);
  if (anyEntered) {
    const sum = parts.reduce((s,v) => s + (v ?? 0), 0);
    document.getElementById('finExpDE').value = round3(sum);
  }
}
function syncExpTRTotal() {
  // Deprecated — TR is now entered in TL and converted via updateTrDisplay().
}
function round3(n) { return Math.round(n * 1000) / 1000; }


function getFinFormEntry() {
  const month = document.getElementById('finMonth').value;
  if (!month) return null;
  const [y, m] = month.split('-').map(Number);
  const rate = parseNum(document.getElementById('finEurTryRate').value);
  const momTl    = parseNum(document.getElementById('finTrMomTl').value);
  const othersTl = parseNum(document.getElementById('finTrOthersTl').value);

  // Convert TL → € using this month's rate
  const momEur    = (momTl != null && rate) ? round3(momTl / rate) : null;
  const othersEur = (othersTl != null && rate) ? round3(othersTl / rate) : null;
  const expTR = (momEur != null || othersEur != null)
    ? round3((momEur ?? 0) + (othersEur ?? 0))
    : null;

  const e = {
    type: 'daily-fin',
    month, year: y, monthNum: m,
    income:          parseNum(document.getElementById('finIncome').value),
    allowanceIncome: parseNum(document.getElementById('finAllowanceIncome').value),
    expDE:           parseNum(document.getElementById('finExpDE').value),
    expTR:           expTR,
    trMomTl:         momTl,
    trOthersTl:      othersTl,
    // Keep €-converted cluster totals for chart compatibility
    trMomVarious:    momEur,
    trOthersVarious: othersEur,
    holdingEur:      parseNum(document.getElementById('finHoldingEur').value),
    holdingTry:      parseNum(document.getElementById('finHoldingTry').value),
    eurTryRate:      rate,
    notes:           document.getElementById('finNotes').value || '',
  };
  EXP_DE_PARTS.forEach(f => e[f] = parseNum(document.getElementById(f)?.value));
  return e;
}

function fillFinForm(e) {
  document.getElementById('finIncome').value          = (e && e.income!=null)          ? e.income          : '';
  document.getElementById('finAllowanceIncome').value = (e && e.allowanceIncome!=null) ? e.allowanceIncome : '';
  document.getElementById('finExpDE').value           = (e && e.expDE!=null)           ? e.expDE           : '';
  document.getElementById('finHoldingEur').value      = (e && e.holdingEur!=null)      ? e.holdingEur      : '';
  document.getElementById('finHoldingTry').value      = (e && e.holdingTry!=null)      ? e.holdingTry      : '';
  document.getElementById('finEurTryRate').value      = (e && e.eurTryRate!=null)      ? e.eurTryRate      : '';
  document.getElementById('finNotes').value           = (e && e.notes) ? e.notes : '';

  // TR TL fields — prefer stored TL, otherwise back-calculate from € using rate
  let momTl = e?.trMomTl, othersTl = e?.trOthersTl;
  if (momTl == null && e?.trMomVarious != null && e?.eurTryRate) momTl = round3(e.trMomVarious * e.eurTryRate);
  if (othersTl == null && e?.trOthersVarious != null && e?.eurTryRate) othersTl = round3(e.trOthersVarious * e.eurTryRate);
  document.getElementById('finTrMomTl').value    = (momTl != null)    ? momTl    : '';
  document.getElementById('finTrOthersTl').value = (othersTl != null) ? othersTl : '';

  document.getElementById('finExpTR').value = (e && e.expTR!=null) ? e.expTR : '';
  EXP_DE_PARTS.forEach(f => { const el=document.getElementById(f); if(el) el.value = (e && e[f]!=null) ? e[f] : ''; });
  const hasDEParts = e && EXP_DE_PARTS.some(f => e[f] != null);
  setBreakdownExpanded('expDE', hasDEParts);

  // Auto-fill EUR/TRY rate with live rate if empty, then update TR display
  if (!document.getElementById('finEurTryRate').value) {
    fetchEurTry().then(rate => {
      if (rate && !document.getElementById('finEurTryRate').value) {
        document.getElementById('finEurTryRate').value = rate.toFixed(2);
        updateTrDisplay();
      }
    });
  }
  updateTrDisplay();
}

/* Recompute and show TR Payments total (€) from TL inputs and current rate */
function updateTrDisplay() {
  const rate     = parseNum(document.getElementById('finEurTryRate')?.value);
  const momTl    = parseNum(document.getElementById('finTrMomTl')?.value);
  const othersTl = parseNum(document.getElementById('finTrOthersTl')?.value);
  const disp     = document.getElementById('finExpTRDisplay');
  const note     = document.getElementById('finTrRateNote');
  const hidden   = document.getElementById('finExpTR');
  if (!disp) return;

  if ((momTl == null && othersTl == null)) {
    disp.textContent = '— k€';
    if (note) note.textContent = '';
    if (hidden) hidden.value = '';
    return;
  }
  if (!rate) {
    disp.textContent = 'need rate';
    if (note) note.textContent = ' · enter EUR/TRY rate above';
    if (hidden) hidden.value = '';
    return;
  }
  const totalTl = (momTl ?? 0) + (othersTl ?? 0);
  const eur = round3(totalTl / rate);
  disp.textContent = eur.toFixed(2) + ' k€';
  if (note) note.textContent = ' · ' + totalTl.toFixed(0) + 'k₺ @ ' + rate.toFixed(1);
  if (hidden) hidden.value = eur;
}
function blankFinForm(keepMonth=false) {
  const m = document.getElementById('finMonth').value;
  fillFinForm(null);
  document.getElementById('finMonth').value = keepMonth ? m : '';
  setFinStatus('Form cleared');
}
function setFinStatus(t) { document.getElementById('finEntryStatus').textContent = t; }

function setBreakdownExpanded(prefix, expanded) {
  const panel = document.getElementById(prefix + 'Breakdown');
  const btn = document.getElementById(prefix + 'ToggleBtn');
  if (!panel || !btn) return;
  panel.style.display = expanded ? '' : 'none';
  btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
}

function findFinByMonth(month) { return getFinData().find(x => x.type==='daily-fin' && x.month===month); }

function loadSelectedFinMonth() {
  const m = document.getElementById('finMonth').value;
  if (!m) return;
  const e = findFinByMonth(m);
  if (e) { fillFinForm(e); setFinStatus('Loaded ' + m); }
  else { blankFinForm(true); setFinStatus('No entry for ' + m); }
}

async function saveFinEntry(ev) {
  ev.preventDefault();
  const e = getFinFormEntry();
  if (!e || !e.month) return toast('Please select a month', 'err');

  if (LIVE_MODE) {
    if (!getSheetId()) { toast('✗ Live mode needs the Apps Script URL saved first','err'); return; }
    liveFinData = liveFinData || [];
    const i = liveFinData.findIndex(x => x.type==='daily-fin' && x.month===e.month);
    if (i>=0) liveFinData[i]=e; else liveFinData.push(e);
    setFinStatus('Pushing '+e.month+' to Sheets…');
    const resp = await appsScriptCall('POST', { mode:'append', entry:e }, 60000, 'Finance');
    if (!resp) { toast('✗ Could not reach Sheets — '+e.month+' NOT saved (live mode has no local copy)','err'); return; }
    setFinStatus('Saved ' + e.month);
    toast('Month saved to Sheets — ' + e.month, 'ok');
    renderAll(false);
    return;
  }

  let data = getFinData();
  const i = data.findIndex(x => x.type==='daily-fin' && x.month===e.month);
  if (i>=0) data[i]=e; else data.push(e);
  data.sort((a,b) => String(a.month).localeCompare(String(b.month)));
  setFinData(data);
  setFinStatus('Saved ' + e.month);
  toast('Month saved — ' + e.month, 'ok');
  const btn = document.getElementById('pushFinToSheets');
  if (getSheetId()) { btn.style.display=''; btn.dataset.month=e.month; }
  renderAll(false);
}

function deleteFinMonth() {
  const m = document.getElementById('finMonth').value;
  if (!m || !confirm('Delete finance entry for ' + m + '?')) return;
  setFinData(getFinData().filter(x => !(x.type==='daily-fin' && x.month===m)));
  blankFinForm(true);
  renderAll(false);
  toast('Finance entry deleted', 'err');
}



function loadSelectedDate() {
  const d = document.getElementById('date').value;
  if (!d) return;
  const e = findDaily(d);
  if (e) { fillForm(e); setStatus('Loaded '+d); }
  else { blankForm(true); setStatus('No entry for '+d); }
}

async function saveEntry(ev) {
  ev.preventDefault();
  const e = getFormEntry();
  if (!e.date) return toast('Please select a date','err');
  { // fields without a form input (body fat) must survive re-saving a day
    const prev = LIVE_MODE ? (liveDailyData||[]).find(x=>x.type==='daily'&&x.date===e.date) : findDaily(e.date);
    if (prev && prev.fatPct != null && e.fatPct == null) e.fatPct = prev.fatPct;
  }

  if (LIVE_MODE) {
    // Live mode never writes localStorage — update the in-memory copy and
    // push straight to Sheets so it's not lost when the tab closes.
    if (!getSheetId()) { toast('✗ Live mode needs the Apps Script URL saved first','err'); return; }
    _woCache = null;
    liveDailyData = liveDailyData || [];
    const i = liveDailyData.findIndex(x=>x.type==='daily'&&x.date===e.date);
    if (i>=0) liveDailyData[i]=e; else liveDailyData.push(e);
    setStatus('Pushing '+e.date+' to Sheets…');
    const resp = await appsScriptCall('POST', { mode:'append', entry:e }, 60000, 'Log');
    if (!resp) { toast('✗ Could not reach Sheets — '+e.date+' NOT saved (live mode has no local copy)','err'); return; }
    setStatus('Saved '+e.date);
    toast('Day saved to Sheets — '+e.date, 'ok');
    renderAll(false);
    return;
  }

  let data = getData();
  const i = data.findIndex(x=>x.type==='daily'&&x.date===e.date);
  if (i>=0) data[i]=e; else data.push(e);
  data.sort((a,b)=>(a.date+a.type).localeCompare(b.date+b.type));
  try {
    const res = setLogSafe(data); // same quota-safe path used by import/pull
    setStatus('Saved '+e.date);
    toast(res.notesDropped ? 'Day saved (notes dropped — storage full) — '+e.date : 'Day saved — '+e.date, 'ok');
  } catch (err) {
    // Storage genuinely full even without notes — surface this loudly rather
    // than pretending the day was saved when it was not.
    toast('✗ Could NOT save '+e.date+' — device storage full. Free up space or push to Sheets first.', 'err');
    return;
  }
  const btn = document.getElementById('pushToSheets');
  if (getSheetId()) { btn.style.display=''; btn.dataset.date=e.date; }
  renderAll(false);
}

function deleteDay() {
  const d = document.getElementById('date').value;
  if (!d||!confirm('Delete entry for '+d+'?')) return;
  setData(getData().filter(x=>!(x.type==='daily'&&x.date===d)));
  blankForm(true);
  renderAll(false);
  toast('Entry deleted','err');
}

/* ════════════════════════════════════════════
   NAVIGATION
════════════════════════════════════════════ */
/* ════════════════════════════════════════════
   REFERENCE DATA  (build 41)
   reference.json is written by convert_all.py from the master Excel
   (SpecialDays, Places_Days, Countries, Library v4) and sits next to
   index.html. Read-only: edit the Excel, re-run the converter, upload.
════════════════════════════════════════════ */
let REF = null;
async function loadReference() {
  try {
    const r = await fetch('reference.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if (j && typeof j === 'object') REF = j;
  } catch (e) { REF = null; }
  const act = document.querySelector('.view.active');
  if (act) refreshRefView(act.id);
}
function refreshRefView(id) {
  if (id === 'calendar') renderCalendar();
  else if (id === 'places') renderPlaces();
  else if (id === 'countries') renderCountries();
  else if (id === 'library') renderLibrary();
}
const _esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const _isRefEvent = e => /^x\d+$/.test(e.id || '');

/* ════════════════════════════════════════════
   CALENDAR & REMINDERS
════════════════════════════════════════════ */
const CAL_STORAGE_KEY = 'serkanCalendarV1';
const CAL_SEED_KEY    = 'serkanCalSeeded_v1';

// Event types config
const CAL_TYPES = {
  birthday:    { label:'Birthday',    icon:'🎂', cls:'birthday'    },
  anniversary: { label:'Anniversary', icon:'💍', cls:'anniversary' },
  holiday:     { label:'Holiday',     icon:'🎉', cls:'holiday'     },
  school:      { label:'School',      icon:'🏫', cls:'school'      },
  other:       { label:'Other',       icon:'📌', cls:'other'       },
};

// Seed data — all 27 events from your bday.csv + Zeynep Ozkan
// recurring:true = repeats every year on same MM-DD
// recurring:false = one specific calendar year only
const CAL_SEED_EVENTS = [
  {id:'s01', month:1,  day:13, name:'Sinan Kula',          type:'birthday',    recurring:true},
  {id:'s02', month:3,  day:14, name:'Zeynep Ozkan',        type:'birthday',    recurring:true},
  {id:'s03', month:5,  day:10, name:"Mother's Day 2026",   type:'holiday',     recurring:false, year:2026},
  {id:'s04', month:5,  day:20, name:'Soykan',              type:'birthday',    recurring:true},
  {id:'s05', month:5,  day:22, name:'Zeynep Aydin',        type:'birthday',    recurring:true},
  {id:'s06', month:5,  day:25, name:'Luca Cipollone',      type:'birthday',    recurring:true},
  {id:'s07', month:5,  day:27, name:'Seval Gundem (?)',    type:'birthday',    recurring:true},
  {id:'s08', month:5,  day:30, name:'C. Torcuk',           type:'birthday',    recurring:true},
  {id:'s09', month:6,  day:6,  name:'Saban Sahin',         type:'birthday',    recurring:true},
  {id:'s10', month:6,  day:9,  name:'Nurdan Nazli Doruk',  type:'birthday',    recurring:true},
  {id:'s11', month:6,  day:12, name:'Germany Arrival Anniversary', type:'anniversary', recurring:true},
  {id:'s12', month:6,  day:15, name:'Onur Yagan',          type:'birthday',    recurring:true},
  {id:'s13', month:6,  day:21, name:"Father's Day 2026",   type:'holiday',     recurring:false, year:2026},
  {id:'s14', month:6,  day:23, name:'Marriage Anniversary', type:'anniversary', recurring:true},
  {id:'s15', month:6,  day:30, name:'Omer Torun',          type:'birthday',    recurring:true},
  {id:'s16', month:7,  day:2,  name:'Babam',               type:'birthday',    recurring:true},
  {id:'s17', month:7,  day:27, name:'Kemal Izin',          type:'birthday',    recurring:true},
  {id:'s18', month:8,  day:25, name:'Minnak',              type:'birthday',    recurring:true},
  {id:'s19', month:10, day:4,  name:'Patrizia',            type:'birthday',    recurring:true},
  {id:'s20', month:10, day:12, name:'MY Birthday 🎉',      type:'birthday',    recurring:true},
  {id:'s21', month:10, day:16, name:'Luca Catalano',       type:'birthday',    recurring:true},
  {id:'s22', month:11, day:1,  name:'Dating Anniversary',  type:'anniversary', recurring:true},
  {id:'s23', month:11, day:2,  name:'Incik',               type:'birthday',    recurring:true},
  {id:'s24', month:11, day:7,  name:'Pisi',                type:'birthday',    recurring:true},
  {id:'s25', month:12, day:12, name:'Murat Yildizhan',     type:'birthday',    recurring:true},
  {id:'s26', month:12, day:21, name:'Harun',               type:'birthday',    recurring:true},
  {id:'s27', month:12, day:25, name:'Christmas',           type:'holiday',     recurring:true},
  {id:'s28', month:12, day:31, name:'Annem',               type:'birthday',    recurring:true},
  {id:'s29', month:1,  day:1,  name:"New Year's Day",      type:'holiday',     recurring:true},
];

function getCalEvents() {
  try { return JSON.parse(localStorage.getItem(CAL_STORAGE_KEY) || '[]'); } catch(e) { return []; }
}
function setCalEvents(d) { localStorage.setItem(CAL_STORAGE_KEY, JSON.stringify(d)); }

function seedCalendarIfNeeded() {
  if (localStorage.getItem(CAL_SEED_KEY)) return;
  const existing = getCalEvents();
  if (!existing.length) setCalEvents(CAL_SEED_EVENTS);
  localStorage.setItem(CAL_SEED_KEY, '1');
}

// Current calendar view state
let calViewYear  = new Date().getFullYear();
let calViewMonth = new Date().getMonth() + 1; // 1-12

/* Events shown in the calendar. With reference.json loaded the Excel is the single
   source (birthdays, special days, school vacations) + fetched public holidays;
   without it we fall back to the old in-browser list. */
function calViewEvents() {
  if (!REF || !Array.isArray(REF.events)) return getCalEvents();
  return REF.events.concat(getCalEvents().filter(e => String(e.id || '').startsWith('nager_')));
}
const _iso = (y, m, d) => `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
function eventMatches(e, y, m, d) {
  if (e.start && e.end) { const t = _iso(y, m, d); return t >= e.start && t <= e.end; }
  if (e.recurring) return e.month === m && e.day === d;
  return (e.year || 0) === y && e.month === m && e.day === d;
}

/* Returns events that apply on a given {year, month, day} */
function eventsOnDay(year, month, day) {
  return calViewEvents().filter(e => eventMatches(e, year, month, day));
}

/* Returns all events occurring in the next `days` calendar days from today */
function upcomingEvents(days=30) {
  const today = new Date(); today.setHours(0,0,0,0);
  const end = new Date(today); end.setDate(end.getDate() + days);
  const results = [];
  const allEvents = calViewEvents();
  // Period events (school vacations) are listed once: ongoing, or starting inside the window
  allEvents.filter(e => e.start && e.end).forEach(e => {
    const s = new Date(e.start + 'T00:00:00'), f = new Date(e.end + 'T00:00:00');
    if (f < today || s > end) return;
    const daysAway = Math.max(0, Math.round((s - today) / 86400000));
    results.push({ ...e, occursOn: s > today ? s : new Date(today), daysAway, ongoing: s <= today, until: f });
  });
  // Iterate day by day
  const cur = new Date(today);
  while (cur <= end) {
    const y = cur.getFullYear(), m = cur.getMonth()+1, d = cur.getDate();
    allEvents.filter(e => !(e.start && e.end)).forEach(e => {
      const matches = eventMatches(e, y, m, d);
      if (matches) {
        const daysAway = Math.round((cur - today) / 86400000);
        results.push({ ...e, occursOn: new Date(cur), daysAway });
      }
    });
    cur.setDate(cur.getDate() + 1);
  }
  return results.sort((a,b) => a.daysAway - b.daysAway);
}

function renderCalendar() {
  seedCalendarIfNeeded();
  const managed = !!(REF && Array.isArray(REF.events));
  ['calSchoolPanel', 'calEditPanel'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = managed ? 'none' : ''; });
  const note = document.getElementById('calManagedNote');
  if (note) { note.style.display = managed ? '' : 'none';
    if (managed) note.textContent = `Birthdays, special days and school vacations come from your master Excel (SpecialDays sheet) · reference.json generated ${REF.generated || '—'}. Edit the Excel and re-run convert_all.py to change them.`; }
  renderCalGrid();
  renderUpcoming();
  renderEventList();
}

function renderCalGrid() {
  const y = calViewYear, m = calViewMonth;
  document.getElementById('calMonthLabel').textContent = `${MONTHS[m-1]} ${y}`;
  const today = new Date(); today.setHours(0,0,0,0);
  const firstDay = new Date(y, m-1, 1);
  const lastDay  = new Date(y, m, 0);
  // Start on Monday (0=Sun→6, 1=Mon→0)
  let startDow = firstDay.getDay(); // 0=Sun
  startDow = startDow === 0 ? 6 : startDow - 1; // shift so Mon=0

  const pdSet = perfectDaySet();
  let html = '';
  // Pad with previous month days
  for (let i = 0; i < startDow; i++) {
    const prevDate = new Date(y, m-1, -startDow + i + 1);
    html += `<div class="cal-day other-month"><div class="cal-day-num">${prevDate.getDate()}</div></div>`;
  }
  // Current month days
  for (let d = 1; d <= lastDay.getDate(); d++) {
    const thisDate = new Date(y, m-1, d); thisDate.setHours(0,0,0,0);
    const isToday = thisDate.getTime() === today.getTime();
    const events = eventsOnDay(y, m, d);
    const dots = events.map(e => `<span class="cal-dot ${CAL_TYPES[e.type]?.cls||'other'}" title="${_esc(e.name)}"></span>`).join('');
    html += `<div class="cal-day${isToday?' today':''}${events.length?' has-events':''}"
      onclick="calDayClick(${y},${m},${d})" title="${_esc(events.map(e=>CAL_TYPES[e.type]?.icon+' '+e.name).join('\n')||'')}">
      <div class="cal-day-num">${d}${pdSet[_iso(y,m,d)] ? `<span class="pd-mark" title="${pdSet[_iso(y,m,d)]==='full'?'Perfect day':'Classic perfect day'}">${PD_MARK[pdSet[_iso(y,m,d)]]}</span>` : ''}</div>
      <div class="cal-day-dots">${dots}</div>
    </div>`;
  }
  // Pad end to complete grid
  const totalCells = startDow + lastDay.getDate();
  const remaining = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
  for (let i = 1; i <= remaining; i++) {
    html += `<div class="cal-day other-month"><div class="cal-day-num">${i}</div></div>`;
  }
  document.getElementById('calGrid').innerHTML = html;
}

function calDayClick(y, m, d) {
  const dateStr = `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  document.getElementById('calEventDate').value = dateStr;
  document.getElementById('calEventName').focus();
}

function renderUpcoming() {
  const events = upcomingEvents(30);
  if (!events.length) {
    document.getElementById('calUpcoming').innerHTML = '<p style="color:var(--muted);font-size:13px">No events in the next 30 days.</p>';
    return;
  }
  document.getElementById('calUpcoming').innerHTML = events.map(e => {
    const t = CAL_TYPES[e.type] || CAL_TYPES.other;
    const dateLabel = `${String(e.occursOn.getDate()).padStart(2,'0')} ${MONTHS[e.occursOn.getMonth()]}`;
    let daysTag, daysClass;
    if (e.ongoing) { daysTag = `until ${String(e.until.getDate()).padStart(2,'0')} ${MONTHS[e.until.getMonth()]}`; daysClass = 'soon-tag'; }
    else if (e.daysAway === 0) { daysTag = 'Today!'; daysClass = 'today-tag'; }
    else if (e.daysAway <= 3) { daysTag = `In ${e.daysAway}d`; daysClass = 'soon-tag'; }
    else { daysTag = `In ${e.daysAway}d`; daysClass = 'future-tag'; }
    return `<div class="upcoming-event">
      <span class="upcoming-date">${dateLabel}</span>
      <span class="upcoming-badge">${t.icon}</span>
      <span class="upcoming-name">${_esc(e.name)}</span>
      <span class="upcoming-days ${daysClass}">${daysTag}</span>
    </div>`;
  }).join('');
}

function renderEventList() {
  const events = [...calViewEvents()].sort((a,b) => a.month!==b.month ? a.month-b.month : a.day!==b.day ? a.day-b.day : (a.year||0)-(b.year||0));
  if (!events.length) { document.getElementById('calEventList').innerHTML = '<p style="color:var(--muted);font-size:13px">No events yet.</p>'; return; }
  document.getElementById('calEventList').innerHTML = events.map(e => {
    const t = CAL_TYPES[e.type] || CAL_TYPES.other;
    let dateLabel = `${String(e.day).padStart(2,'0')}/${String(e.month).padStart(2,'0')}`;
    let recurLabel = e.recurring ? '↻ annual' : `${e.year} only`;
    if (e.start && e.end) {
      const [, em, ed] = e.end.split('-');
      dateLabel = `${String(e.day).padStart(2,'0')}/${String(e.month).padStart(2,'0')} → ${ed}/${em}`;
      recurLabel = e.year + (e.end.slice(0,4) !== e.start.slice(0,4) ? '–' + e.end.slice(0,4) : '');
    }
    return `<div class="cal-event-item">
      <span class="cal-event-date">${dateLabel}</span>
      <span style="font-size:14px">${t.icon}</span>
      <span class="cal-event-name">${_esc(e.name)}</span>
      <span class="cal-event-type ${e.type}">${t.label}</span>
      <span class="cal-event-recurring">${recurLabel}</span>
      ${_isRefEvent(e) ? '' : `<button class="cal-delete-btn" onclick="deleteCalEvent('${e.id}')" title="Delete">✕</button>`}
    </div>`;
  }).join('');
}

/* ── Public holidays via Nager.Date API ── */
// Nager.Date returns county codes like ["DE-NI"] for Niedersachsen-specific holidays.
// We include nationwide holidays (counties: null) + Niedersachsen (DE-NI) for Germany.
const NAGER_COUNTY_DE = 'DE-NI'; // Niedersachsen (Braunschweig)

async function fetchPublicHolidays(countryCode) {
  const log = document.getElementById('holFetchLog');
  const year = document.getElementById('holYear').value;
  log.textContent = `Fetching ${countryCode} holidays for ${year}…`;
  try {
    const resp = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/${countryCode}`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();

    const existing = getCalEvents();
    const existingKeys = new Set(existing.map(e => `${e.month}-${e.day}-${e.name}`));
    const toAdd = [];

    data.forEach(h => {
      // For Germany: include nationwide + Niedersachsen specific holidays
      if (countryCode === 'DE') {
        const counties = h.counties;
        const isNationwide = !counties || counties.length === 0;
        const isNI = counties && counties.includes(NAGER_COUNTY_DE);
        if (!isNationwide && !isNI) return; // skip other states
      }
      const [y, m, d] = h.date.split('-').map(Number);
      const name = `🇩🇪 ${h.localName}` || h.name;
      const key = `${m}-${d}-${name}`;
      if (existingKeys.has(key)) return; // skip duplicates
      toAdd.push({
        id: `nager_${countryCode}_${year}_${h.date}`,
        month: m, day: d,
        name: countryCode === 'DE' ? `🇩🇪 ${h.localName}` : `🇹🇷 ${h.localName || h.name}`,
        type: 'holiday',
        recurring: false, // fetched per year, not recurring (Easter shifts etc.)
        year: y,
      });
    });

    if (!toAdd.length) {
      log.textContent = `✓ No new holidays to add — all ${data.length} already in your calendar.`;
      return;
    }
    setCalEvents([...existing, ...toAdd]);
    log.textContent = `✓ Added ${toAdd.length} ${countryCode} holidays for ${year}. (${data.length - toAdd.length} already existed)`;
    toast(`Added ${toAdd.length} holidays`, 'ok');
    renderCalendar();
  } catch(e) {
    log.textContent = `✗ Failed: ${e.message}`;
    toast('Holiday fetch failed: ' + e.message, 'err');
  }
}

/* ── School holidays CSV import ── */
// Expected format: date;name (one per row, semicolon or comma separated)
// Date can be YYYY-MM-DD or DD.MM.YYYY
// e.g.: 2026-07-23;Summer holidays start
//       2026-09-04;Summer holidays end
function importSchoolHolidayCsv(text) {
  const log = document.getElementById('schoolImportLog');
  const existing = getCalEvents();
  const existingKeys = new Set(existing.map(e => `${e.month}-${e.day}-${e.name}`));
  const toAdd = [];
  const lines = text.replace(/\r/g,'').split('\n').filter(l => l.trim() && !l.startsWith('#'));

  lines.forEach((line, i) => {
    const del = line.includes(';') ? ';' : ',';
    const parts = line.split(del);
    if (parts.length < 2) return;
    const rawDate = parts[0].trim();
    const name = parts.slice(1).join(del).trim().replace(/^"|"$/g,'');
    if (!name) return;

    // Parse date — YYYY-MM-DD or DD.MM.YYYY
    let m, d, y;
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      [y, m, d] = rawDate.split('-').map(Number);
    } else if (/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(rawDate)) {
      const p = rawDate.split('.').map(Number);
      d = p[0]; m = p[1]; y = p[2];
    } else { return; } // unrecognised date format

    const key = `${m}-${d}-${name}`;
    if (existingKeys.has(key)) return;
    toAdd.push({
      id: `school_${y}_${m}_${d}_${Date.now()}_${i}`,
      month: m, day: d, year: y,
      name, type: 'school',
      recurring: false,
    });
  });

  if (!toAdd.length) {
    log.textContent = `✓ No new events to add — all entries already exist or file was empty.`;
    return;
  }
  setCalEvents([...existing, ...toAdd]);
  log.textContent = `✓ Added ${toAdd.length} school holiday events.`;
  toast(`Added ${toAdd.length} school holidays`, 'ok');
  renderCalendar();
}

function saveCalEvent() {
  const dateVal = document.getElementById('calEventDate').value;
  const name    = document.getElementById('calEventName').value.trim();
  const type    = document.getElementById('calEventType').value;
  const recurring = document.getElementById('calEventRecurring').value === '1';
  if (!dateVal || !name) return toast('Please fill in a date and name', 'err');
  const d = new Date(dateVal + 'T00:00:00');
  const event = {
    id: 'ev_' + Date.now(),
    month: d.getMonth()+1,
    day: d.getDate(),
    name, type, recurring,
    ...(recurring ? {} : { year: d.getFullYear() }),
  };
  const events = getCalEvents();
  events.push(event);
  setCalEvents(events);
  toast('Event saved', 'ok');
  clearCalEventForm();
  renderCalendar();
}

function deleteCalEvent(id) {
  if (!confirm('Delete this event?')) return;
  setCalEvents(getCalEvents().filter(e => e.id !== id));
  toast('Event deleted', 'err');
  renderCalendar();
}

function clearCalEventForm() {
  document.getElementById('calEventDate').value = '';
  document.getElementById('calEventName').value = '';
  document.getElementById('calEventType').value = 'birthday';
  document.getElementById('calEventRecurring').value = '1';
}


/* ════════════════════════════════════════════
   WEEKLY PATTERNS
════════════════════════════════════════════ */
const DOW_LABELS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

const PATTERN_METRICS = [
  { key:'newScore',  id:'patNewScore', label:'New Score',       decimals:2, color:'#0ea5e9', calcScore:true  },
  { key:'score',     id:'patScore',    label:'Classic Score',   decimals:2, color:'#a78bfa', calcScore:false },
  { key:'prayTotal', id:'patPrayer',   label:'Prayer',         decimals:2, color:'#f59e0b', calcScore:false },
  { key:'reading',   id:'patReading',  label:'Reading (pages)',decimals:1, color:'#22c55e', calcScore:false },
  { key:'workout',   id:'patWorkout',  label:'Workout (min)',  decimals:1, color:'#14b8a6', calcScore:false },
  { key:'tvMovies',  id:'patScreen',   label:'Screen',         decimals:2, color:'#ef4444', calcScore:false },
  { key:'sleep',     id:'patSleep',    label:'Sleep (h)',      decimals:2, color:'#8b5cf6', calcScore:false },
  // Build 47 — shown only once there is data
  { key:'enhancedScore', id:'patEnhanced',   label:'Enhanced Score', decimals:2, color:'#f43f5e', calcScore:true, optional:true },
  { key:'sleepScore',    id:'patSleepScore', label:'Sleep Score',    decimals:1, color:'#6366f1', calcScore:false, optional:true },
  { key:'activeKcal',    id:'patActive',     label:'Active energy (kcal)', decimals:0, color:'#fb923c', calcScore:false, optional:true },
  { key:'kcalIn',        id:'patKcalIn',     label:'Kcal intake',    decimals:0, color:'#eab308', calcScore:false, optional:true },
  { key:'proteinG',      id:'patProtein',    label:'Protein (g)',    decimals:0, color:'#10b981', calcScore:false, optional:true },
];

function ensurePatternYearSelector() {
  const sel = document.getElementById('patternYearSelect');
  if (!sel) return;
  // Only include years that have actual daily entries with dates
  const ys = [...new Set(
    getData()
      .filter(d => d.type === 'daily' && d.date && d.year)
      .map(d => Number(d.year))
      .filter(y => y > 2000 && y < 2100)
  )].sort((a,b) => b-a);
  const current = sel.value;
  sel.innerHTML = '<option value="all">All years</option>';
  ys.forEach(y => {
    const o = document.createElement('option');
    o.value = y; o.textContent = y;
    sel.appendChild(o);
  });
  if (current && (current === 'all' || ys.includes(Number(current)))) sel.value = current;
  else sel.value = 'all';
}

/* Returns daily rows, optionally filtered by year */
function patternRows(yearFilter) {
  const all = getData().filter(d => d.type === 'daily' && d.date);
  if (!yearFilter || yearFilter === 'all') return all;
  return all.filter(d => Number(d.year) === Number(yearFilter));
}

/* Group rows by day-of-week (0=Mon…6=Sun) and compute per-metric averages */
function calcDowAverages(rows, metricKey, calcScore) {
  const buckets = Array.from({length:7}, ()=>[]);
  rows.forEach(d => {
    if (!d.date) return;
    // Ensure date is in YYYY-MM-DD format before parsing
    const dateStr = d.date.includes('.') 
      ? d.date.split('.').reverse().join('-')  // convert DD.MM.YYYY → YYYY-MM-DD
      : d.date;
    const date = new Date(dateStr + 'T00:00:00');
    if (isNaN(date.getTime())) return; // skip invalid dates
    const dow = (date.getDay() + 6) % 7; // Mon=0 … Sun=6
    let val;
    if (metricKey === 'tvMovies') {
      val = (parseNum(d.tv) ?? 0) + (parseNum(d.movies) ?? 0);
      if (d.tv == null && d.movies == null) val = null;
    } else if (calcScore && metricKey === 'enhancedScore') {
      const r = enhancedInfo(d); val = r ? r.total : null;
    } else if (calcScore && metricKey === 'newScore') {
      val = parseNum(d.newScore);
      if (val === null && (d.prayTotal != null || d.reading != null || d.sleep != null)) {
        val = calcNewScore(d).total;
      }
    } else {
      val = parseNum(d[metricKey]);
    }
    if (val !== null && !isNaN(val)) buckets[dow].push(val);
  });
  return buckets.map(b => b.length ? round1(b.reduce((s,v)=>s+v,0)/b.length) : null);
}

function round1(n) { return Math.round(n*10)/10; }

function renderPatternChart(metric, rows) {
  destroyChart(metric.id);
  const canvas = document.getElementById(metric.id);
  if (!canvas) return;
  const avgs = calcDowAverages(rows, metric.key, metric.calcScore);
  const hasData = avgs.some(v => v !== null);
  if (metric.optional) { const pn = canvas.closest('.panel'); if (pn) pn.style.display = hasData ? '' : 'none'; }
  if (!hasData) return;

  // Highlight weekend bars (Sat=5, Sun=6) with slightly different opacity
  const bgColors = avgs.map((_, i) =>
    i >= 5 ? metric.color + 'ee' : metric.color + '99'
  );
  const borderColors = avgs.map((_, i) =>
    i >= 5 ? metric.color : metric.color + '66'
  );

  charts[metric.id] = new Chart(canvas, {
    type:'bar',
    data:{
      labels: DOW_LABELS,
      datasets:[{
        label: metric.label,
        data: avgs,
        backgroundColor: bgColors,
        borderColor: borderColors,
        borderWidth: 1.5,
        borderRadius: 4,
        borderSkipped: false,
      }]
    },
    options:{
      responsive:true, maintainAspectRatio:true,
      layout:{padding:{top:20}},
      plugins:{
        legend:{display:false},
        tooltip:{
          backgroundColor:'#1a2236',borderColor:'rgba(255,255,255,0.1)',borderWidth:1,
          titleColor:'#e8edf5',bodyColor:'#7a8ba8',
          callbacks:{label:ctx=>` ${metric.label}: ${ctx.parsed.y?.toFixed(metric.decimals)}`}
        },
        datalabels:{
          color:'#cdd7ea',
          font:{size:11,weight:'500',family:'JetBrains Mono, monospace'},
          anchor:'end', align:'end', offset:2,
          formatter:v=>v!=null?v.toFixed(metric.decimals):''
        }
      },
      scales:{
        x:{
          grid:{color:'rgba(255,255,255,0.04)'},
          ticks:{color:'#7a8ba8',font:{size:11}},
        },
        y:{
          grid:{color:'rgba(255,255,255,0.04)'},
          ticks:{color:'#7a8ba8',font:{size:10},callback:axisTickFmt(1)},
          beginAtZero:false,
        }
      }
    }
  });
}

function renderPatterns() {
  ensurePatternYearSelector();
  const yearFilter = document.getElementById('patternYearSelect')?.value || 'all';
  const rows = patternRows(yearFilter);
  const label = yearFilter === 'all' ? `all years (${rows.length} days)` : `${yearFilter} (${rows.length} days)`;
  document.getElementById('patternTitle').textContent = `Weekly Patterns — ${label}`;
  // Defer chart rendering so section is visible and canvases have real pixel dimensions
  setTimeout(() => {
    PATTERN_METRICS.forEach(m => renderPatternChart(m, rows));
    renderPatternExtras();
    // Force resize after render in case dimensions were still settling
    setTimeout(() => {
      PATTERN_METRICS.forEach(m => { if (charts[m.id]) charts[m.id].resize(); });
    }, 100);
  }, 50);
}


/* ════════════════════════════════════════════
   PATTERNS EXTRAS (build 45)
   1) Compliance by month — share of days each ★ criterion was met
   2) What drives a good day — (a) points lost per habit, (b) next-day carry-over
════════════════════════════════════════════ */
function weightDelta(d) {
  const dk = parseNum(d.deltaKg);
  if (dk !== null) return dk;
  const w = parseNum(d.weightKg), t = parseNum(d.targetKg);
  return (w !== null && t !== null) ? w - t : null;
}
const HABITS = [
  { key:'pray',   label:'Prayers',   color:'#a78bfa', met:d=>PRAYER_PARTS.every(f=>{const v=parseNum(d[f]);return v!==null&&v>=1;}) },
  { key:'read',   label:'Reading',   color:'#0ea5e9', met:d=>(parseNum(d.reading)??0)>=30 },
  { key:'teeth',  label:'Teeth',     color:'#94a3b8', met:d=>(parseNum(d.teeth)??0)>=3 },
  { key:'tv',     label:'TV+Movies', color:'#f59e0b', met:d=>((parseNum(d.tv)??0)+(parseNum(d.movies)??0))<=5 },
  { key:'wo',     label:'Workout',   color:'#14b8a6', met:d=>(parseNum(d.workout)??0)>=30 },
  { key:'sleep',  label:'Sleep',     color:'#e879f9', met:d=>{const s=parseNum(d.sleep);return s!==null&&s>=7&&s<=9;} },
  { key:'water',  label:'Water',     color:'#22c55e', met:d=>(parseNum(d.water)??0)>=3,   tracked:d=>parseNum(d.water)!==null },
  { key:'german', label:'German',    color:'#ef4444', met:d=>(parseNum(d.german)??0)>=30, tracked:d=>parseNum(d.german)!==null },
  { key:'weight', label:'Weight',    color:'#fde047', met:d=>{const x=weightDelta(d);return x!==null&&x<1;}, tracked:d=>weightDelta(d)!==null },
];
function dailyRowsSorted() {
  return getData().filter(d => d.type === 'daily' && d.date).sort((a,b) => a.date < b.date ? -1 : 1);
}
function isoMinusDays(iso, n) { return new Date(new Date(iso+'T00:00:00Z').getTime() - n*86400000).toISOString().slice(0,10); }
const _chartTip = { backgroundColor:'#1a2236', borderColor:'rgba(255,255,255,0.1)', borderWidth:1, titleColor:'#e8edf5', bodyColor:'#7a8ba8' };

function renderPatternCompliance() {
  destroyChart('patCompliance');
  const cv = document.getElementById('patCompliance'); if (!cv) return;
  const nMonths = Number(document.getElementById('patCompMonths')?.value) || 24;
  const byM = new Map();
  dailyRowsSorted().forEach(d => { const k = d.date.slice(0,7); if (!byM.has(k)) byM.set(k, []); byM.get(k).push(d); });
  const keys = [...byM.keys()].sort().slice(-nMonths);
  if (!keys.length) return;
  const labels = keys.map(k => MONTHS[Number(k.slice(5,7))-1] + ' ' + k.slice(2,4));
  const datasets = HABITS.map(h => {
    const data = keys.map(k => {
      const xs = byM.get(k).filter(d => !h.tracked || h.tracked(d));
      return xs.length ? Math.round(100 * xs.filter(h.met).length / xs.length) : null;
    });
    return lineSeries(h.label, data, h.color, { pointRadius:2, pointHoverRadius:5, borderWidth:2, tension:0.25, spanGaps:false });
  });
  const cfg = chartDefaults(labels, datasets);
  cfg.options.plugins.datalabels = { display:false };
  cfg.options.plugins.tooltip = { ..._chartTip, callbacks:{ label: c => ' ' + c.dataset.label + ': ' + (c.parsed.y != null ? c.parsed.y + '%' : '—') } };
  cfg.options.scales.y.min = 0; cfg.options.scales.y.max = 100;
  cfg.options.scales.y.ticks.callback = v => v + '%';
  cfg.options.scales.x.ticks.maxTicksLimit = 14;
  charts.patCompliance = new Chart(cv, cfg);
}

function _hbar(id, labels, values, colors, labelFn, tipFn, xOpts={}) {
  destroyChart(id);
  const cv = document.getElementById(id); if (!cv) return;
  cv.parentElement.style.minHeight = (labels.length * 34 + 50) + 'px';
  charts[id] = new Chart(cv, {
    type:'bar',
    data:{ labels, datasets:[{ data:values, backgroundColor:colors, borderRadius:4, borderSkipped:false }] },
    options:{
      indexAxis:'y', responsive:true, maintainAspectRatio:false,
      layout:{ padding:{ right:56 } },
      plugins:{
        legend:{ display:false },
        tooltip:{ ..._chartTip, callbacks:{ label: c => tipFn(c.dataIndex) } },
        datalabels:{ color:'#cdd7ea', font:{size:11,weight:'500',family:'JetBrains Mono, monospace'},
                     anchor:'end', align:'end', offset:2, formatter:(v,c)=>labelFn(c.dataIndex) }
      },
      scales:{
        x:{ grid:{color:'rgba(255,255,255,0.04)'}, ticks:{color:'#7a8ba8',font:{size:11}}, ...xOpts },
        y:{ grid:{display:false}, ticks:{color:'#cdd7ea',font:{size:12}} }
      }
    }
  });
}

function renderPatternDrivers() {
  const noteEl = document.getElementById('patDriveNote');
  const win = Number(document.getElementById('patDriveDays')?.value) || 180;
  const all = dailyRowsSorted();
  if (all.length < 30) { destroyChart('patGap'); destroyChart('patCarry'); if (noteEl) noteEl.textContent = 'Not enough daily data yet.'; return; }
  const cutoff = isoMinusDays(all[all.length-1].date, win-1);
  const byDate = new Map(all.map(d => [d.date, d]));
  const pool = all.filter(d => d.date >= cutoff).map(d => ({ d, sc: calcNewScore(d) }));
  const TERM = { pray:'pray', read:'read', teeth:'teeth', tv:'tv', wo:'wo', sleep:'sleep', water:'water', german:'german', weight:'weight' };

  /* (a) points lost per habit vs the best case (+1), tracked days only */
  const gap = HABITS.map(h => {
    const xs = pool.filter(p => !h.tracked || h.tracked(p.d));
    if (xs.length < 10) return null;
    const avg = xs.reduce((s,p) => s + p.sc.parts[TERM[h.key]], 0) / xs.length;
    return { h, lost: 1 - avg, n: xs.length, metPct: Math.round(100 * xs.filter(p => h.met(p.d)).length / xs.length) };
  }).filter(Boolean).sort((a,b) => b.lost - a.lost);
  _hbar('patGap', gap.map(g => g.h.label), gap.map(g => Number(g.lost.toFixed(2))), gap.map(g => g.h.color + 'cc'),
        i => gap[i].lost.toFixed(2),
        i => ` ${gap[i].lost.toFixed(2)} points lost per day · target met on ${gap[i].metPct}% of ${gap[i].n} days`,
        { min:0 });

  /* (b) carry-over: yesterday met vs not -> next-day score WITHOUT that habit's own term,
         detrended by the same-month mean so slow improvement does not look like cause */
  const carry = HABITS.map(h => {
    const vals = [];
    pool.forEach(p => {
      const prev = byDate.get(isoMinusDays(p.d.date, 1));
      if (!prev || (h.tracked && !h.tracked(prev))) return;
      vals.push({ m: p.d.date.slice(0,7), met: h.met(prev), v: p.sc.total - p.sc.parts[TERM[h.key]] });
    });
    const mm = {}; vals.forEach(x => { (mm[x.m] = mm[x.m] || []).push(x.v); });
    const mean = a => a.reduce((s,v)=>s+v,0)/a.length;
    const mmean = {}; Object.keys(mm).forEach(k => mmean[k] = mean(mm[k]));
    const A = vals.filter(x => x.met).map(x => x.v - mmean[x.m]);
    const B = vals.filter(x => !x.met).map(x => x.v - mmean[x.m]);
    if (A.length < 10 || B.length < 10) return { h, na:true, nA:A.length, nB:B.length };
    const va = A.reduce((s,v)=>s+(v-mean(A))**2,0)/(A.length-1), vb = B.reduce((s,v)=>s+(v-mean(B))**2,0)/(B.length-1);
    const diff = mean(A) - mean(B), se = Math.sqrt(va/A.length + vb/B.length);
    return { h, diff, nA:A.length, nB:B.length, sig: Math.abs(diff) > 2*se };
  });
  const ok = carry.filter(c => !c.na).sort((a,b) => b.diff - a.diff);
  const lo = carry.filter(c => c.na);
  _hbar('patCarry', ok.map(c => c.h.label), ok.map(c => Number(c.diff.toFixed(2))),
        ok.map(c => c.h.color + (c.sig ? 'ee' : '44')),
        i => (ok[i].diff >= 0 ? '+' : '') + ok[i].diff.toFixed(2) + (ok[i].sig ? '' : ' ≈'),
        i => ` ${ok[i].diff >= 0 ? '+' : ''}${ok[i].diff.toFixed(2)} points on the rest of the next day (yesterday met: ${ok[i].nA} days, not met: ${ok[i].nB} days)${ok[i].sig ? '' : ' — within noise'}`);
  if (noteEl) {
    const sig = ok.filter(c => c.sig).map(c => c.h.label);
    noteEl.textContent = `Window: last ${win} days (${pool.length} days with data). ` +
      (ok.length ? (sig.length ? `Beyond noise: ${sig.join(', ')}. ` : `Every carry-over is within noise. `) : '') +
      (lo.length ? `Too few days to judge: ${lo.map(c => c.h.label).join(', ')}.` : '');
  }
}


/* ── Nutrition & energy (build 47) ─────────────────────────────── */
const NUT_TARGET_KCAL = 2100, NUT_TARGET_PROT = 120;
function renderPatternNutrition() {
  const panel = document.getElementById('patNutPanel');
  if (!panel) return;
  destroyChart('patNutrition');
  const rows = dailyRowsSorted();
  if (!rows.some(d => parseNum(d.kcalIn) !== null)) { panel.style.display = 'none'; return; }
  panel.style.display = '';
  const win = Number(document.getElementById('patNutDays')?.value) || 28;
  const last = rows[rows.length-1].date;
  const from = isoMinusDays(last, win-1);
  const byDate = new Map(rows.map(d => [d.date, d]));
  const dates = [];
  for (let i = win-1; i >= 0; i--) dates.push(isoMinusDays(last, i));
  const trail = (date, fn) => {                       // trailing 7-day average over days where fn() has a value
    const xs = [];
    for (let k = 0; k < 7; k++) { const d = byDate.get(isoMinusDays(date, k)); const v = d ? fn(d) : null; if (v !== null && v !== undefined) xs.push(v); }
    return xs.length ? xs.reduce((a,b)=>a+b,0)/xs.length : null;
  };
  const kIn   = d => { const v = parseNum(d.kcalIn); return v; };
  const burn  = d => { const r = parseNum(d.restKcal), a = parseNum(d.activeKcal); return (r!==null && a!==null) ? r+a : null; };
  const prot  = d => parseNum(d.proteinG);
  const inS = dates.map(x => { const v = trail(x, kIn);  return v===null?null:Math.round(v); });
  const buS = dates.map(x => { const v = trail(x, burn); return v===null?null:Math.round(v); });
  const labels = dates.map(x => x.slice(8,10) + '.' + x.slice(5,7));
  const cfg = chartDefaults(labels, [
    lineSeries('Intake (7-day avg)', inS, '#eab308', { pointRadius:0, borderWidth:2.5, tension:0.25, spanGaps:true }),
    lineSeries('Burn: resting + active (7-day avg)', buS, '#fb923c', { pointRadius:0, borderWidth:2.5, tension:0.25, spanGaps:true }),
    lineSeries('Target ' + NUT_TARGET_KCAL, dates.map(()=>NUT_TARGET_KCAL), '#7a8ba8', { pointRadius:0, borderWidth:1.5, borderDash:[6,5], spanGaps:true }),
  ]);
  cfg.options.plugins.datalabels = { display:false };
  cfg.options.plugins.tooltip = { ..._chartTip };
  cfg.options.scales.x.ticks.maxTicksLimit = 10;
  cfg.options.scales.y.grace = '8%';
  charts.patNutrition = new Chart(document.getElementById('patNutrition'), cfg);

  // Stats over the chosen window (only days that have the needed inputs)
  const inWin = rows.filter(d => d.date >= from);
  const avgOf = (xs) => xs.length ? xs.reduce((a,b)=>a+b,0)/xs.length : null;
  const kList = inWin.map(kIn).filter(v => v!==null);
  const pList = inWin.map(prot).filter(v => v!==null);
  const balList = inWin.filter(d => kIn(d)!==null && burn(d)!==null).map(d => kIn(d) - burn(d));
  const bal = avgOf(balList);
  const loggedDays = inWin.filter(d => kIn(d)!==null).length;
  const onKcal = inWin.filter(d => kIn(d)!==null && kIn(d) >= 1800 && kIn(d) <= NUT_TARGET_KCAL).length;
  const onProt = inWin.filter(d => prot(d)!==null && prot(d) >= NUT_TARGET_PROT).length;
  // weight trend: first 7 vs last 7 days of the window
  const wAvg = (a, b) => avgOf(rows.filter(d => d.date >= a && d.date <= b).map(d => parseNum(d.weightKg)).filter(v => v!==null && v>0));
  const w0 = wAvg(from, isoMinusDays(from, -6)), w1 = wAvg(isoMinusDays(last, 6), last);
  const wDelta = (w0!==null && w1!==null && win >= 14) ? w1 - w0 : null;
  const card = (t, v, sub) => `<div class="kpi-card"><div class="kpi-title">${t}</div><div class="kpi-value">${v}</div><div class="kpi-delta neutral">${sub}</div></div>`;
  document.getElementById('patNutStats').innerHTML = [
    card('Avg intake', kList.length ? fmt(avgOf(kList),0)+' kcal' : '—', `target ${NUT_TARGET_KCAL} · ${loggedDays} of ${win} days logged`),
    card('Avg protein', pList.length ? fmt(avgOf(pList),0)+' g' : '—', `target ${NUT_TARGET_PROT} g · ${onProt} days on target`),
    card('Days kcal on target', `${onKcal}`, `1800–${NUT_TARGET_KCAL} kcal, out of ${loggedDays} logged`),
    card('Avg balance', bal!==null ? (bal>0?'+':'')+fmt(bal,0)+' kcal' : '—',
         bal!==null ? `≈ ${(bal*7/7700>0?'+':'')+fmt(bal*7/7700,2)} kg fat / week (${balList.length} days with burn data)` : 'needs resting + active energy'),
    card('Weight trend', wDelta!==null ? (wDelta>0?'+':'')+fmt(wDelta,1)+' kg' : '—', wDelta!==null ? `7-day avg, ${win} days apart` : 'needs weigh-ins and a 14+ day window'),
  ].join('');
}

function renderPatternExtras() {
  renderPatternCompliance();
  renderPatternDrivers();
  renderPatternNutrition();
}

function switchView(v) {
  document.querySelectorAll('.view').forEach(x=>x.classList.remove('active'));
  document.getElementById(v).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.view===v));
  // These views live under "More ▾" — light it up when one is showing.
  const moreBtn = document.getElementById('navMoreBtn');
  const inMore = ['entry','finEntry','patterns','places','countries','library','history','guide'];
  if (moreBtn) moreBtn.classList.toggle('active', inMore.includes(v));
  if (v==='dashboard') renderDashboard();
  else if (v==='finDashboard') renderFinDashboard();
  else if (v==='history') renderHistory();
  else if (v==='patterns') renderPatterns();
  else if (v==='calendar') renderCalendar();
  else if (v==='places') renderPlaces();
  else if (v==='countries') renderCountries();
  else if (v==='library') renderLibrary();
  // 'guide' and 'sync' are static — no render needed
  // close the More menu whenever a view changes
  const mm = document.getElementById('navMoreMenu');
  const mb = document.getElementById('navMoreBtn');
  if (mm) mm.style.display = 'none';
  if (mb) mb.setAttribute('aria-expanded','false');
}

/* ════════════════════════════════════════════
   DATA HELPERS
════════════════════════════════════════════ */
function allYears() {
  const ys = [...new Set(getData().map(d=>d.year).filter(Boolean))].sort((a,b)=>b-a);
  return ys.length ? ys : [new Date().getFullYear()];
}
function isPartialYear(y) {
  if (Number(y) !== new Date().getFullYear()) return false;
  return !getData().some(d=>Number(d.year)===Number(y)&&Number(d.month)===12);
}
function cleanArr(a) { return a.map(v=>parseNum(v)).filter(v=>v!==null&&Number.isFinite(v)); }
function avg(a) { const c=cleanArr(a); return c.length ? c.reduce((s,v)=>s+v,0)/c.length : null; }
function tvMovies(d) { return num0(d.tv)+num0(d.movies); }

function rowsForYear(y) { return getData().filter(d=>Number(d.year)===Number(y)); }
function selectedMonth() { const v=document.getElementById('monthSelect')?.value; return v?Number(v):null; }
function rowsForPeriod(y) {
  const m=selectedMonth(), r=rowsForYear(y);
  return m ? r.filter(d=>Number(d.month)===m) : r;
}
function preferredRows(rows) {
  const m=rows.filter(d=>d.type==='monthly');
  return m.length ? m : rows.filter(d=>d.type==='daily');
}

/* For a daily row, get the effective value for a metric.
   If newScore/score isn't stored (common in imported daily data),
   calculate it on the fly from the raw habit fields. */
function effectiveVal(d, metric) {
  if (metric === 'tvMovies') return tvMovies(d);
  // Body composition — derived, not stored. fat kg = weight x fat% / 100.
  // Lean is weight minus fat rather than the scale's own muscle% field,
  // which doesn't reconcile against its fat%. Both need weight AND fat%,
  // so they return null on days without a full scale reading.
  if (metric === 'fatPct') {
    const f = parseNum(d.fatPct);
    return (f != null && f > 0) ? f : null;
  }
  if (metric === 'fatKg' || metric === 'leanKg') {
    const f = parseNum(d.fatPct), w = parseNum(d.weightKg);
    if (f == null || f <= 0 || w == null || w <= 0) return null;
    const fatKg = w * f / 100;
    return metric === 'fatKg' ? round3(fatKg) : round3(w - fatKg);
  }
  if (metric === 'enhancedScore') { const r = enhancedInfo(d); return r ? r.total : null; }
  if (metric === 'enhancedCore')  { const r = enhancedInfo(d); return r ? r.core  : null; }
  if (metric === 'newScore') {
    const stored = parseNum(d.newScore);
    if (stored !== null) return stored;
    // Calculate from raw fields if not stored
    if (d.type === 'daily' && (d.prayTotal!=null || d.reading!=null || d.sleep!=null)) {
      return calcNewScore(d).total;
    }
    return null;
  }
  if (metric === 'score') {
    const stored = parseNum(d.score);
    if (stored !== null) return stored;
    // Fall back to calculated newScore for old rows that only have raw habits
    if (d.type === 'daily' && (d.prayTotal!=null || d.reading!=null || d.sleep!=null)) {
      return calcNewScore(d).total;
    }
    return null;
  }
  return d[metric] !== undefined ? parseNum(d[metric]) : null;
}

/* Apple / nutrition metrics only exist on daily rows — never aggregate them from AVG rows. */
const DAILY_ONLY_METRICS = new Set(['enhancedScore','enhancedCore','sleepScore','activeKcal','restKcal','kcalIn','proteinG']);
function aggregate(rows, metric) {
  const pref = DAILY_ONLY_METRICS.has(metric) ? rows.filter(d=>d.type==='daily') : preferredRows(rows);
  const vals = pref.map(d => effectiveVal(d, metric));
  let res = avg(vals);
  if (res===null) {
    const yr = rows.filter(d=>d.type==='yearly');
    if (yr.length) res = avg(yr.map(d => effectiveVal(d, metric)));
  }
  return res;
}
function monthlyValues(y, metric) {
  const rows = rowsForYear(y);
  return Array.from({length:12},(_,i)=>{
    const mr = rows.filter(d=>Number(d.month)===i+1);
    if (!mr.length) return null;
    const mo = DAILY_ONLY_METRICS.has(metric) ? [] : mr.filter(d=>d.type==='monthly');   // Apple/nutrition metrics live on daily rows only
    const src = mo.length ? mo : mr.filter(d=>d.type==='daily');
    return avg(src.map(d => effectiveVal(d, metric)));
  });
}
function lastDataMonth(y) {
  const rows = rowsForYear(y);
  const months = rows.map(d=>Number(d.month)).filter(Boolean);
  return months.length ? Math.max(...months) : 12;
}
function yearlyValues(metric) {
  const ys = allYears().sort((a,b)=>a-b);
  return { labels: ys.map(String), values: ys.map(y=>aggregate(rowsForYear(y),metric)) };
}

/* ── Delta colour logic (fixed) ── */
const LOWER_BETTER = new Set(['tvMovies','weightKg','fatPct','fatKg']);
const RANGE_METRIC = new Set(['sleep']); // 7-8 optimal — show neutral for delta
function deltaClass(key, delta) {
  if (delta===null||delta===undefined) return 'neutral';
  if (RANGE_METRIC.has(key)) return 'neutral';
  return LOWER_BETTER.has(key) ? (delta<=0?'good':'bad') : (delta>=0?'good':'bad');
}
function isTrivial(key, delta, base) {
  if (delta===null||base===null||base===0) return false;
  return Math.abs(delta/base) < 0.04;
}

/* ════════════════════════════════════════════
   CHART HELPERS
════════════════════════════════════════════ */
if (window.ChartDataLabels) Chart.register(window.ChartDataLabels);

const C = {
  blue:'#0ea5e9', yellow:'#f59e0b', green:'#22c55e',
  purple:'#a78bfa', red:'#ef4444', teal:'#14b8a6',
};
const PALETTE = [C.blue, C.yellow, C.green, C.purple];

function valueLabel(decimals=1) {
  return {
    color:'#cdd7ea', font:{size:10,weight:'500',family:'JetBrains Mono'},
    formatter: v => (v===null||v===undefined||!Number.isFinite(Number(v))) ? '' : fmt(v, decimals),
  };
}

function chartDefaults(labels, datasets, opts={}) {
  return {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      layout: { padding: { top: 16 } },
      interaction: { mode:'index', intersect:false },
      plugins: {
        legend: { labels:{ color:'#7a8ba8', font:{size:12,family:'Inter'}, boxWidth:18 } },
        tooltip: {
          backgroundColor:'#1a2236', borderColor:'rgba(255,255,255,0.1)', borderWidth:1,
          titleColor:'#e8edf5', bodyColor:'#7a8ba8',
          callbacks:{ label: ctx=>' '+ctx.dataset.label+': '+(ctx.parsed.y!=null?fmt(ctx.parsed.y,1):'—') }
        },
        datalabels: {
          ...valueLabel(opts.decimals ?? 1),
          align: 'top', anchor: 'end', offset: 4,
          // Dashed reference lines (yearly/all-time averages) show their value
          // ONCE, at the first point, rather than at every point — repeating a
          // flat number across every month would just be noise. Colored to
          // match the line itself so it reads as "this is the average", not
          // as another real data point.
          color: ctx => ctx.dataset.borderDash ? ctx.dataset.borderColor : '#cdd7ea',
          display: ctx => ctx.dataset.borderDash
            ? ctx.dataIndex === 0
            : (ctx.dataset.data[ctx.dataIndex] !== null),
        }
      },
      scales: {
        x: { grid:{color:'rgba(255,255,255,0.04)'}, ticks:{color:'#7a8ba8',font:{size:11},maxRotation:0} },
        y: { grid:{color:'rgba(255,255,255,0.04)'}, ticks:{color:'#7a8ba8',font:{size:11},
             callback: axisTickFmt(opts.axisDecimals ?? 1) } }
      }
    }
  };
}
function lineSeries(name, values, color, opts={}) {
  return {
    label: name, data: values,
    borderColor: color,
    backgroundColor: color+'18',
    borderWidth: opts.dashed ? 1.5 : 2.5,
    borderDash: opts.dashed ? [8,5] : undefined,
    pointRadius: opts.dashed ? 0 : 4,
    pointHoverRadius: opts.dashed ? 0 : 6,
    tension: 0.3,
    fill: opts.fill ?? false,
    spanGaps: true,
    ...opts,
  };
}
function barSeries(name, values, color) {
  return { type:'bar', label:name, data:values, backgroundColor:color+'cc', borderRadius:4, borderSkipped:false };
}


/* ════════════════════════════════════════════
   DASHBOARD
════════════════════════════════════════════ */
function ensureYearSelectors() {
  const ys = allYears();
  ['yearSelect','compareYearSelect'].forEach((id,idx) => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const old = sel.value;
    sel.innerHTML = '';
    ys.forEach(y => { const o=document.createElement('option'); o.value=y; o.textContent=y; sel.appendChild(o); });
    if (old && ys.includes(Number(old))) sel.value=old;
    else sel.value = ys[0]; // both selectors default to the most recent year — single-year view
  });
}
// Finance now shares the Dashboard's year/compare selectors — no separate selectors needed.

function renderKpis() {
  const y  = document.getElementById('yearSelect').value;
  const cy = document.getElementById('compareYearSelect').value;
  const compareActive = !!cy && cy !== y;
  const pLabel = selectedMonth() ? MONTHS[selectedMonth()-1] : 'All year';
  const partial = isPartialYear(y);

  const METRICS = [
    ['New Score','newScore'], ['Classic Score','score'], ['Prayer','prayTotal'],
    ['Screen','tvMovies'], ['Reading','reading'],
    ['Sleep h','sleep'], ['Workout min','workout'], ['Weight kg','weightKg'],
    ['Water L','water'], ['German min','german'],
    ['Enhanced Score','enhancedScore',true], ['Sleep Score','sleepScore',true], ['Active kcal','activeKcal',true],
    ['Kcal intake','kcalIn',true], ['Protein g','proteinG',true]
  ];
  document.getElementById('kpiGrid').innerHTML = METRICS.map(([label, key, optional]) => {
    const a = aggregate(rowsForPeriod(y), key);
    const b = compareActive ? aggregate(rowsForPeriod(cy), key) : null;
    if (optional && a==null && b==null) return '';   // Apple/nutrition cards only once there is data
    const delta = (a!=null&&b!=null) ? a-b : null;
    const trivial = isTrivial(key, delta, b);
    const cls = trivial ? 'neutral' : deltaClass(key, delta);
    let dText = compareActive
      ? (delta==null ? `vs ${cy}: —`
        : trivial ? `vs ${cy}: ~${(delta>=0?'+':'')+fmt(delta,1)} (≈same)`
        : `vs ${cy}: ${(delta>=0?'+':'')+fmt(delta,1)}`)
      : 'Single year';
    const ptag = partial ? `<span class="partial-tag">partial</span>` : '';
    return `<div class="kpi-card">
      <div class="kpi-title">${label} · ${y} · ${pLabel}${ptag}</div>
      <div class="kpi-value">${fmt(a,1)}</div>
      <div class="kpi-delta ${cls}">${dText}</div>
    </div>`;
  }).join('');
}

/* ════════════════════════════════════════════
   ALL-TIME RECORDS
════════════════════════════════════════════ */
const RECORD_METRICS = [
  { key:'newScore',  label:'New Score',    icon:'⭐', higher:true,  unit:'',    decimals:1 },
  { key:'enhancedScore', label:'Enhanced Score', icon:'🚀', higher:true, unit:'', decimals:1 },
  { key:'sleepScore', label:'Sleep Score',  icon:'🌙', higher:true,  unit:'',    decimals:0 },
  { key:'activeKcal', label:'Active energy', icon:'🔥', higher:true, unit:'kcal', decimals:0 },
  { key:'score',     label:'Classic Score',  icon:'🏅', higher:true,  unit:'',    decimals:1 },
  { key:'prayTotal', label:'Prayer',       icon:'🤲', higher:true,  unit:'',    decimals:1 },
  { key:'reading',   label:'Reading',      icon:'📖', higher:true,  unit:'p',   decimals:0 },
  { key:'workout',   label:'Workout',      icon:'💪', higher:true,  unit:'min', decimals:0 },
  { key:'sleep',     label:'Sleep',        icon:'😴', higher:true,  unit:'h',   decimals:1 },
  { key:'water',     label:'Water',        icon:'💧', higher:true,  unit:'L',   decimals:1 },
  { key:'german',    label:'German',       icon:'🇩🇪', higher:true,  unit:'min', decimals:0 },
  { key:'weightKg',  label:'Lowest Weight',icon:'⚖️', higher:false, unit:'kg',  decimals:1 },
  { key:'tvMovies',  label:'Lowest Screen', icon:'📺', higher:false, unit:'ep',  decimals:1 },
];

function renderRecords() {
  const all = getData();
  const monthlyRows = all.filter(d => d.type === 'monthly' && d.year && d.month);
  const dailyRows   = all.filter(d => d.type === 'daily');

  // Build a unified set of "monthly aggregates" — prefer pre-computed AVG rows,
  // but fall back to computing from daily rows for any month not covered by AVGs.
  const monthAggMap = {}; // key: "YYYY-MM" -> { year, month, vals: {metric: value} }

  // First: add all monthly AVG rows
  monthlyRows.forEach(row => {
    const key = `${row.year}-${String(row.month).padStart(2,'0')}`;
    if (!monthAggMap[key]) monthAggMap[key] = { year: row.year, month: row.month, source: 'avg', row };
  });

  // Second: compute monthly averages from daily rows for months not covered by AVGs
  const dailyByMonth = {};
  dailyRows.forEach(d => {
    if (!d.year || !d.month) return;
    const key = `${d.year}-${String(d.month).padStart(2,'0')}`;
    if (!dailyByMonth[key]) dailyByMonth[key] = { year: d.year, month: d.month, rows: [] };
    dailyByMonth[key].rows.push(d);
  });
  Object.entries(dailyByMonth).forEach(([key, {year, month, rows}]) => {
    if (!monthAggMap[key]) {
      // No AVG row for this month — create a computed aggregate
      monthAggMap[key] = { year, month, source: 'computed', rows };
    }
  });

  const allMonthAggs = Object.values(monthAggMap);

  if (!allMonthAggs.length) {
    document.getElementById('recordsGrid').innerHTML =
      '<p style="color:var(--muted);font-size:13px">No data found — import your CSV to populate records.</p>';
    return;
  }

  function monthLabel(y, m) { return `${MONTHS[m-1]} ${y}`; }

  function aggVal(agg, field) {
    if (agg.source === 'avg') return effectiveVal(agg.row, field);
    // Computed from daily rows — average across the month
    if (agg.rows && agg.rows.length) {
      const vals = agg.rows.map(d => effectiveVal(d, field)).filter(v => v !== null);
      return vals.length ? vals.reduce((a,b)=>a+b,0)/vals.length : null;
    }
    return null;
  }

  const cards = RECORD_METRICS.map(m => {
    let bestVal = null, bestAgg = null;
    allMonthAggs.forEach(agg => {
      const v = aggVal(agg, m.key);
      if (v === null) return;
      if (bestVal === null || (m.higher ? v > bestVal : v < bestVal)) {
        bestVal = v; bestAgg = agg;
      }
    });
    if (bestVal === null || !bestAgg) return null;

    // Best single day — from daily entries only (monthly AVGs have no single-day detail)
    let bestDayVal = null, bestDay = null;
    dailyRows.forEach(d => {
      const v = effectiveVal(d, m.key);
      if (v === null) return;
      if (bestDayVal === null || (m.higher ? v > bestDayVal : v < bestDayVal)) {
        bestDayVal = v; bestDay = d;
      }
    });

    const valFmt = bestVal.toFixed(m.decimals) + (m.unit ? ' '+m.unit : '');
    const when = monthLabel(bestAgg.year, bestAgg.month);
    const sourceNote = bestAgg.source === 'computed' ? ' · calculated' : ' · monthly avg';
    const dayNote = bestDay
      ? `Best day: ${bestDayVal.toFixed(m.decimals)}${m.unit?' '+m.unit:''} on ${bestDay.date}`
      : '';

    return `<div class="record-card">
      <div class="record-trophy">${m.icon}</div>
      <div class="record-metric">${m.label}</div>
      <div class="record-value">${valFmt}</div>
      <div class="record-when">🏆 ${when}${sourceNote}</div>
      ${dayNote ? `<div class="record-note">${dayNote}</div>` : ''}
    </div>`;
  }).filter(Boolean);

  document.getElementById('recordsGrid').innerHTML = cards.length
    ? cards.join('')
    : '<p style="color:var(--muted);font-size:13px">Not enough data to compute records yet.</p>';
}

/* ════════════════════════════════════════════
   STREAKS
════════════════════════════════════════════ */
const STREAK_METRICS = [
  { key:'workout', label:'Workout',    icon:'💪',
    test: d => (parseNum(d.workout) ?? 0) > 0 },
  { key:'reading', label:'Reading',    icon:'📖',
    test: d => (parseNum(d.reading) ?? 0) > 0 },
  { key:'water',   label:'Water ≥ 3L', icon:'💧',
    test: d => (parseNum(d.water)   ?? 0) >= 3,   since:'2026-06-01' },
  { key:'german',  label:'German',     icon:'🇩🇪',
    test: d => (parseNum(d.german)  ?? 0) > 0,    since:'2026-06-01' },
];

function calcStreaks(rows, testFn, since) {
  // Sort ascending, optionally filter to a start date
  const sorted = rows
    .filter(d => d.date && (!since || d.date >= since))
    .sort((a, b) => a.date.localeCompare(b.date));

  let best = 0, bestStart = null, bestEnd = null;
  let cur  = 0, curStart  = null, curEnd = null;

  for (let i = 0; i < sorted.length; i++) {
    const d    = sorted[i];
    const pass = testFn(d);
    const prev = i > 0 ? sorted[i-1] : null;
    const gap  = prev ? daysBetween(prev.date, d.date) : 1;

    if (pass) {
      if (cur === 0 || gap > 1) {
        // Start a fresh streak
        cur = 1; curStart = d.date;
      } else {
        cur++;
      }
      curEnd = d.date;
      if (cur > best) {
        best = cur; bestStart = curStart; bestEnd = curEnd;
      }
    } else {
      cur = 0; curStart = null; curEnd = null;
    }
  }

  // Current streak: how many consecutive passing days ending today or yesterday
  const today = todayISO();
  let current = 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    const d   = sorted[i];
    const gap = daysBetween(d.date, today);
    if (current === 0 && gap > 1) break; // most recent day is too old
    if (testFn(d)) {
      // Make sure it's consecutive with the previous checked row
      if (current > 0) {
        const next = sorted[i + 1];
        if (next && daysBetween(d.date, next.date) > 1) break;
      }
      current++;
    } else {
      break;
    }
  }

  return { best, bestStart, bestEnd, current };
}

function daysBetween(a, b) {
  return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
}


/* ════════════════════════════════════════════
   PERFECT DAYS  (build 43) — a mark, never extra points
   ★ Perfect day   (from 2026-01-01): 9 criteria
   ✦ Classic perfect (before 2026):   6 criteria (no water/German/weight in those years)
════════════════════════════════════════════ */
const PD_FULL_FROM = '2026-01-01';
function perfectDay(d) {
  const full = !!d.date && d.date >= PD_FULL_FROM;
  const n = f => parseNum(d[f]);
  const delta = d.deltaKg != null && parseNum(d.deltaKg) !== null ? parseNum(d.deltaKg)
              : (n('weightKg') != null && n('targetKg') != null ? n('weightKg') - n('targetKg') : null);
  const sleep = n('sleep'), water = n('water'), ger = n('german');
  const checks = [
    { label: 'Prayers',  ok: PRAYER_PARTS.every(f => n(f) !== null && n(f) >= 1) },
    { label: 'Reading',  ok: n('reading') !== null && n('reading') >= 30 },
    { label: 'Teeth',    ok: n('teeth')   !== null && n('teeth')   >= 3 },
    { label: 'TV+Movies',ok: ((n('tv') ?? 0) + (n('movies') ?? 0)) <= 5 },
    { label: 'Workout',  ok: (n('workout') !== null && n('workout') >= 30) || restDayEarned(d) },
    { label: 'Sleep',    ok: sleep !== null && sleep >= 7 && sleep <= 9 },
  ];
  if (full) checks.push(
    { label: 'Water',    ok: water !== null && water >= 3 },
    { label: 'German',   ok: ger !== null && ger >= 30 },
    { label: 'Weight',   ok: delta !== null && delta < 1 },
  );
  const met = checks.filter(c => c.ok).length;
  return { era: full ? 'full' : 'classic', ok: met === checks.length, met, total: checks.length,
           missing: checks.filter(c => !c.ok).map(c => c.label) };
}
const PD_MARK = { full: '★', classic: '✦' };
function perfectMark(d) {
  if (!d || d.type !== 'daily') return '';
  const p = perfectDay(d);
  return p.ok ? PD_MARK[p.era] : '';
}
function perfectDaySet() {            // date -> era, for every perfect day in the data
  const m = {};
  getData().forEach(d => { if (d.type === 'daily' && d.date) { const p = perfectDay(d); if (p.ok) m[d.date] = p.era; } });
  return m;
}

function renderPerfectDays() {
  const el = document.getElementById('perfectGrid');
  if (!el) return;
  const daily = getData().filter(d => d.type === 'daily' && d.date);
  const set = perfectDaySet();
  const dates = Object.keys(set).sort();
  const full = dates.filter(x => set[x] === 'full'), classic = dates.filter(x => set[x] === 'classic');
  const ysel = document.getElementById('yearSelect');
  const y = ysel ? String(ysel.value) : '';
  const fmtD = iso => { const [yy, mm, dd] = iso.split('-'); return `${dd} ${MONTHS[Number(mm)-1]}` + (yy !== y ? ` ${yy}` : ''); };
  const ago = iso => { const n = daysBetween(iso, todayISO()); return n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };
  const inYear = list => list.filter(x => x.startsWith(y + '-'));

  const fullStreak = calcStreaks(daily, d => perfectDay(d).ok && perfectDay(d).era === 'full', PD_FULL_FROM);
  const yFull = inYear(full), yClassic = inYear(classic);
  const nearFull = daily.filter(d => d.date.startsWith(y + '-') && d.date >= PD_FULL_FROM && !perfectDay(d).ok && perfectDay(d).met === perfectDay(d).total - 1).length;

  const card = (icon, title, big, lines) =>
    `<div class="record-card"><div class="record-trophy">${icon}</div><div class="record-metric">${title}</div>` +
    `<div class="record-value">${big}</div>` + lines.map(l => `<div class="record-note" style="margin-top:3px">${l}</div>`).join('') + '</div>';

  const cards = [];
  cards.push(card('★', 'Perfect days · since 2026', `${full.length} ${full.length === 1 ? 'day' : 'days'}`, [
    full.length ? `Last: ${fmtD(full[full.length-1])} · ${ago(full[full.length-1])}` : 'None yet — all 9 criteria',
    yFull.length ? `${y}: ${yFull.length} → ${yFull.slice(-6).map(fmtD).join(' · ')}${yFull.length > 6 ? ' …' : ''}` : (Number(y) >= 2026 ? `${y}: none yet` : '')
  ].filter(Boolean)));
  if (Number(y) >= 2026) cards.push(card('☆', `Close calls · ${y}`, `${nearFull} ${nearFull === 1 ? 'day' : 'days'}`, ['Missed exactly one of the 9 criteria']));
  cards.push(card('🔥', 'Perfect-day streak', `${fullStreak.best} ${fullStreak.best === 1 ? 'day' : 'days'}`, [
    fullStreak.best > 1 ? `Best: ${fmtD(fullStreak.bestStart)} → ${fmtD(fullStreak.bestEnd)}` : 'Best: consecutive perfect days',
    `Now: ${fullStreak.current > 0 ? fullStreak.current + ' 🔥' : 'not active'}`
  ]));
  cards.push(card('✦', 'Classic perfect · 2007–2025', `${classic.length} ${classic.length === 1 ? 'day' : 'days'}`, [
    classic.length ? `6 criteria (no water / German / weight back then)` : '',
    yClassic.length ? `${y}: ${yClassic.map(fmtD).join(' · ')}` : ''
  ].filter(Boolean)));
  el.innerHTML = cards.join('');
}

function renderStreaks() {
  const el = document.getElementById('streaksGrid');
  if (!el) return;

  const daily = getData().filter(d => d.type === 'daily' && d.date);
  if (!daily.length) {
    el.innerHTML = '<p style="color:var(--muted);font-size:13px">No daily data yet.</p>';
    return;
  }

  const cards = STREAK_METRICS.map(m => {
    const { best, bestStart, bestEnd, current } = calcStreaks(daily, m.test, m.since || null);
    if (best === 0) return null;

    const sinceNote = m.since ? ' <span style="font-size:10px;opacity:0.6">(tracked from ' + m.since + ')</span>' : '';
    const period    = bestStart && bestEnd && bestStart !== bestEnd
      ? bestStart + ' → ' + bestEnd
      : (bestStart || '');

    return '<div class="record-card">' +
      '<div class="record-trophy">' + m.icon + '</div>' +
      '<div class="record-metric">' + m.label + sinceNote + '</div>' +
      '<div class="record-value">' + best + (best === 1 ? ' day' : ' days') + '</div>' +
      '<div class="record-when" style="font-size:11px;margin-top:2px">🏆 Best · ' + period + '</div>' +
      '<div class="record-note" style="margin-top:4px;color:' +
        (current > 0 ? 'var(--green)' : 'var(--muted)') + '">' +
        'Now: ' + (current > 0
          ? current + (current === 1 ? ' day 🔥' : ' days 🔥')
          : 'Not active') +
      '</div>' +
    '</div>';
  }).filter(Boolean);

  el.innerHTML = cards.length
    ? cards.join('')
    : '<p style="color:var(--muted);font-size:13px">No streak data found.</p>';
}

/* Show a nudge banner on the Dashboard if today hasn't been logged yet */
function renderNotLoggedNudge() {
  const existing = document.getElementById('notLoggedNudge');
  if (existing) existing.remove();
  const today = todayISO();
  const logged = findDaily(today);
  if (logged) return; // already logged today — no nudge needed

  const banner = document.createElement('div');
  banner.id = 'notLoggedNudge';
  banner.style.cssText = 'background:var(--yellow-dim);border:1px solid rgba(245,158,11,0.25);border-radius:var(--radius);padding:11px 16px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;';
  banner.innerHTML = `
    <span style="font-size:13px;color:var(--text)">📝 You haven't logged today yet</span>
    <button onclick="switchView('entry')" style="background:var(--yellow);color:#1a0e00;border:none;border-radius:var(--radius-sm);padding:6px 14px;font:600 12px var(--sans);cursor:pointer;white-space:nowrap;">Log today →</button>
  `;
  const dashSection = document.getElementById('dashboard');
  if (dashSection) dashSection.insertBefore(banner, dashSection.firstChild);
}

function renderDashboard() {
  ensureYearSelectors();
  renderKpis();
  renderRecords();
  renderStreaks();
  renderPerfectDays();
  renderNotLoggedNudge();

  const metric = document.getElementById('metricSelect').value;
  const y  = document.getElementById('yearSelect').value;
  const cy = document.getElementById('compareYearSelect').value;
  const compareActive = !!cy && cy !== y;
  const wholeNumberMetrics = new Set(['workout','german','reading','activeKcal','restKcal','kcalIn','proteinG','sleepScore']);
  const decimals = wholeNumberMetrics.has(metric) ? 0 : 1;

  // Monthly chart — only plot up to the last month with real data for each year
  destroyChart('monthly');
  const yLast = lastDataMonth(y);
  const yVals = monthlyValues(y, metric).map((v,i) => i < yLast ? v : null);
  const mSeries = [lineSeries(y, yVals, C.blue, {fill:true})];
  if (compareActive) {
    const cyLast = lastDataMonth(cy);
    const cyVals = monthlyValues(cy, metric).map((v,i) => i < cyLast ? v : null);
    mSeries.push(lineSeries(cy, cyVals, C.yellow));
  } else {
    // Average reference line only makes sense in single-year view — once a second
    // year is being compared directly, the two solid lines already tell that story
    // and a third dashed "average" line becomes visual noise rather than signal.
    const yAvg = aggregate(rowsForYear(y), metric);
    if (yAvg!=null) mSeries.push(lineSeries(`${y} avg`, new Array(12).fill(yAvg), C.yellow, {dashed:true}));
  }
  charts['monthly'] = new Chart(document.getElementById('monthlyChart'), chartDefaults(MONTHS, mSeries, {decimals}));

  // Yearly chart — all-time average reference line added, so you can see at a
  // glance which years sit above/below your long-term baseline for this metric.
  destroyChart('yearly');
  const yy = yearlyValues(metric);
  const ySeries = [lineSeries(metric, yy.values, C.blue, {fill:true})];
  const allTimeAvg = avg(yy.values);
  if (allTimeAvg!=null) ySeries.push(lineSeries('all-time avg', new Array(yy.labels.length).fill(round1(allTimeAvg)), C.purple, {dashed:true}));
  charts['yearly'] = new Chart(document.getElementById('yearChart'), chartDefaults(yy.labels, ySeries, {decimals}));
}
function round1(n) { return Math.round(n*10)/10; }

/* ════════════════════════════════════════════
   FINANCE DASHBOARD (separate tab/nav, own filters)
════════════════════════════════════════════ */
/* Aggregates live finance entries (seeded + real) into one row per year.
   Real monthly 'daily-fin' entries take priority; falls back to a seeded
   'yearly' row for years with no real monthly data at all. Includes DE
   category sums and TR Mom/Others split for the dedicated charts. */
function sumField(rows, k) {
  const vals = rows.map(d=>d[k]).filter(v=>v!=null);
  return vals.length ? vals.reduce((a,b)=>a+b,0) : null;
}
function finYearlyAggregate() {
  const data = getFinData();
  const years = [...new Set(data.map(d => d.year).filter(Boolean))].sort((a,b)=>a-b);
  return years.map(y => {
    const monthly = data.filter(d => d.year===y && d.type==='daily-fin');
    const seededYear = data.find(d => d.year===y && d.type==='yearly');
    if (monthly.length) {
      const row = { y, income: sumField(monthly,'income'), allowanceIncome: sumField(monthly,'allowanceIncome'), expDE: sumField(monthly,'expDE'), tr: sumField(monthly,'expTR'), invGain: sumField(monthly,'invGain') };
      EXP_DE_PARTS.forEach(c => row[c] = sumField(monthly, c));
      const momSum = sumField(monthly, 'trMomVarious');
      const othersSum = sumField(monthly, 'trOthersVarious');
      // Mom/Others totals also include the named sub-fields if present (real entries, not just estimates)
      const momExtra = TR_MOM_PARTS.filter(f=>f!=='trMomVarious').reduce((s,f)=>{ const v=sumField(monthly,f); return v!=null ? s+v : s; }, 0);
      const othersExtra = TR_OTHERS_PARTS.filter(f=>f!=='trOthersVarious').reduce((s,f)=>{ const v=sumField(monthly,f); return v!=null ? s+v : s; }, 0);
      row.trMom = (momSum ?? 0) + momExtra || null;
      row.trOthers = (othersSum ?? 0) + othersExtra || null;
      return row;
    }
    if (seededYear) {
      const row = { y, income: seededYear.income, allowanceIncome: seededYear.allowanceIncome ?? null, expDE: seededYear.expDE, tr: seededYear.expTR, trMom: null, trOthers: null, invGain: null };
      EXP_DE_PARTS.forEach(c => row[c] = null);
      return row;
    }
    const row = { y, income: null, allowanceIncome: null, expDE: null, tr: null, trMom: null, trOthers: null, invGain: null };
    EXP_DE_PARTS.forEach(c => row[c] = null);
    return row;
  });
}
function finDataForYear(y) { return finYearlyAggregate().find(f => f.y === Number(y)) || null; }

function finMonthlyForYear(y) {
  const data = getFinData();
  return Array.from({length:12}, (_,i) => {
    const m = i+1;
    const real = data.find(d => d.year===Number(y) && d.monthNum===m && d.type==='daily-fin');
    const seeded = !real ? data.find(d => d.year===Number(y) && d.monthNum===m && d.type==='monthly') : null;
    const src = real || seeded;
    if (!src) {
      const row = { m, income: null, allowanceIncome: null, expDE: null, tr: null, trMom: null, trOthers: null, invGain: null };
      EXP_DE_PARTS.forEach(c => row[c] = null);
      return row;
    }
    const row = { m, income: src.income, allowanceIncome: src.allowanceIncome ?? null, expDE: src.expDE, tr: src.expTR, invGain: src.invGain ?? null };
    EXP_DE_PARTS.forEach(c => row[c] = src[c] ?? null);
    const momExtra = TR_MOM_PARTS.reduce((s,f)=>{ const v=src[f]; return v!=null ? s+v : s; }, 0);
    const othersExtra = TR_OTHERS_PARTS.reduce((s,f)=>{ const v=src[f]; return v!=null ? s+v : s; }, 0);
    row.trMom = momExtra || null;
    row.trOthers = othersExtra || null;
    return row;
  });
}

/* ── Finance Dashboard selectors (independent from the habit Dashboard's) ── */
function ensureFinDashSelectors() {
  const ys = finYearlyAggregate().map(f => f.y).sort((a,b)=>b-a);
  if (!ys.length) return;
  ['finDashYearSelect','finDashCompareSelect'].forEach((id,idx) => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const old = sel.value;
    sel.innerHTML = '';
    ys.forEach(y => { const o=document.createElement('option'); o.value=y; o.textContent=y; sel.appendChild(o); });
    if (old && ys.includes(Number(old))) sel.value=old;
    else sel.value = ys[0]; // both default to most recent year — single-year view
  });
}

const DE_CAT_LABELS = {
  expHousehold:'Household', expFamily:'Family', expPotisko:'Potişko',
  expTransport:'Transport', expGrocery:'Grocery', expEatOut:'Eat Out', expOthers:'Others'
};
const DE_CAT_COLORS = ['#0ea5e9','#22c55e','#ef4444','#14b8a6','#fb923c','#ec4899','#94a3b8'];

function renderFinDashKpis() {
  const y  = document.getElementById('finDashYearSelect').value;
  const cy = document.getElementById('finDashCompareSelect').value;
  const compareActive = !!cy && cy !== y;
  const a  = finDataForYear(y);
  const b  = compareActive ? finDataForYear(cy) : null;
  if (!a) { document.getElementById('finDashKpiGrid').innerHTML=''; return; }

  function totalIncome(row) {
    if (!row || (row.income == null && row.allowanceIncome == null)) return null;
    return (row.income ?? 0) + (row.allowanceIncome ?? 0);
  }
  function calcNet(row) {
    const totalInc = totalIncome(row);
    // For historical years, Expenses DE were not tracked; treat missing ExpDE as 0.
    // Allowance is also optional and treated as 0 when not present.
    // Only missing salary/allowance income AND TR payments should make the net cashflow incomplete.
    // Investment gain is a bonus figure some years simply won't have — its absence
    // never makes a year "partial", it just contributes 0 the same as missing ExpDE.
    if (!row || (totalInc == null && row.tr == null)) return { net:null, partial:false };
    const partial = totalInc == null || row.tr == null;
    const net = (totalInc ?? 0) - (row.expDE ?? 0) - (row.tr ?? 0) + (row.invGain ?? 0);
    return { net: round3(net), partial };
  }
  const { net:netA, partial:partialA } = calcNet(a);
  const { net:netB } = calcNet(b);
  const totalIncomeA = totalIncome(a);
  const totalIncomeB = totalIncome(b);
  const savingsA = (totalIncomeA && netA!=null) ? (netA/totalIncomeA*100) : null;
  const savingsB = (b && totalIncomeB && netB!=null) ? (netB/totalIncomeB*100) : null;

  function finCard(title, valA, valB, unit='k€', lowerBetter=false, decimals=2, partialFlag=false) {
    const v = valA!=null ? fmt(valA, decimals)+' '+unit : '—';
    const delta = (valA!=null && valB!=null) ? valA-valB : null;
    const trivial = delta!=null && Math.abs(delta)<0.01;
    const cls = trivial?'neutral' : delta==null?'neutral' : lowerBetter?(delta<=0?'good':'bad'):(delta>=0?'good':'bad');
    const dText = compareActive
      ? (delta==null ? `vs ${cy}: —`
        : trivial ? `~${(delta>=0?'+':'')+fmt(delta,decimals)} (≈same) vs ${cy}`
        : `${(delta>=0?'+':'')+fmt(delta,decimals)} vs ${cy}`)
      : 'Single year';
    const partialTag = partialFlag ? `<span class="partial-tag" title="One or more core components (income or TR) missing for part of this period">partial</span>` : '';
    return `<div class="fin-card">
      <div class="fin-title">${title} · ${y}${partialTag}</div>
      <div class="fin-value">${v}</div>
      <div class="fin-delta ${cls}" style="margin-top:6px">${dText}</div>
    </div>`;
  }

  // Render KPIs first without the FX card, then update when rate arrives.
  // Allowance card only appears when this year (or its comparison) has allowance —
  // it stopped after 2016, so for recent years an empty "—" card is just noise.
  const showAllowance = (a && a.allowanceIncome != null && a.allowanceIncome > 0)
                     || (b && b.allowanceIncome != null && b.allowanceIncome > 0);
  const kpiBase =
    finCard('Income',           a.income,          b?.income,          'k€', false) +
    (showAllowance ? finCard('Allowance Income', a.allowanceIncome, b?.allowanceIncome, 'k€', false) : '') +
    finCard('Expenses DE',      a.expDE,            b?.expDE,           'k€', true)  +
    finCard('TR Payments',      a.tr,               b?.tr,              'k€', true)  +
    (a.invGain!=null || b?.invGain!=null ? finCard('Investment Gain', a.invGain, b?.invGain, 'k€', false) : '') +
    finCard('Net Cashflow',     netA,               netB,               'k€', false, 2, partialA) +
    '<div class="fin-card" id="fxRateCard"><div class="fin-title">EUR / TRY · Live rate</div>' +
    '<div class="fin-value" style="font-size:1.4rem">fetching...</div></div>' +
    '<div class="fin-card" id="worthCard"><div class="fin-title">Total Worth · ' + y + '</div>' +
    '<div class="fin-value" style="font-size:1.4rem">—</div>' +
    '<div class="fin-delta neutral" style="margin-top:6px;font-size:11px">Waiting for rate...</div></div>';
  document.getElementById('finDashKpiGrid').innerHTML = kpiBase;

  // ── Worth card: calculate immediately using the STORED per-month rate ──
  // This does NOT depend on the live fetch, so it always renders if holdings exist.
  renderWorthCard(y);

  // ── Live EUR/TRY rate: fetch separately, update its own card + worth fallback ──
  fetchEurTry().then(rate => {
    const card = document.getElementById('fxRateCard');
    if (card) {
      card.innerHTML =
        '<div class="fin-title">EUR / TRY · Live rate</div>' +
        '<div class="fin-value" style="font-size:1.8rem">' + (rate ? rate.toFixed(2) + ' ₺' : '—') + '</div>' +
        '<div class="fin-delta neutral" style="margin-top:6px;font-size:11px">' +
          (rate ? 'ECB · updates daily' : 'Could not fetch rate') +
        '</div>';
    }
    // Re-render worth card with live rate available as fallback for months missing a stored rate
    renderWorthCard(y, rate);
  }).catch(() => {
    // Even if fetch throws, worth card is already rendered from stored rates
  });
}

/* Render the Total Worth card. Uses stored per-month rate first; liveRate is
   only a fallback for months that have holdings but no saved eurTryRate. */
function renderWorthCard(y, liveRate) {
  const worthCard = document.getElementById('worthCard');
  if (!worthCard) return;

  const src = getFinData()
    .filter(d => d.year === Number(y) && d.type === 'daily-fin'
      && (d.holdingEur != null || d.holdingTry != null))
    .sort((a, b) => b.monthNum - a.monthNum)[0];

  if (!src) {
    worthCard.innerHTML =
      '<div class="fin-title">Total Worth · ' + y + '</div>' +
      '<div class="fin-value" style="font-size:1.4rem">—</div>' +
      '<div class="fin-delta neutral" style="margin-top:6px;font-size:11px">Enter holdings in Finance Entry</div>';
    return;
  }

  const usedRate = src.eurTryRate || liveRate || null;
  const eur      = src.holdingEur ?? 0;
  const tryK     = src.holdingTry ?? 0;

  // If we have TL holdings but no rate at all, show a helpful message
  if (tryK > 0 && !usedRate) {
    worthCard.innerHTML =
      '<div class="fin-title">Total Worth · ' + src.month + '</div>' +
      '<div class="fin-value" style="font-size:1.4rem">€' + eur.toFixed(1) + 'k + ?</div>' +
      '<div class="fin-delta neutral" style="margin-top:6px;font-size:11px">Add EUR/TRY rate for ' + src.month + '</div>';
    return;
  }

  const tryInEur = usedRate ? tryK / usedRate : 0;
  const worth    = round3(eur + tryInEur);
  const rateNote = src.eurTryRate ? (src.month + ' rate') : 'live rate';

  worthCard.innerHTML =
    '<div class="fin-title">Total Worth · ' + src.month + '</div>' +
    '<div class="fin-value" style="font-size:1.8rem">' + worth.toFixed(1) + ' k€</div>' +
    '<div class="fin-delta neutral" style="margin-top:6px;font-size:11px">' +
      '€' + eur.toFixed(1) + 'k + ' + tryK.toFixed(0) + 'k₺ @ ' + (usedRate ? usedRate.toFixed(1) : '—') + ' (' + rateNote + ')' +
    '</div>';
}

/* Fetch EUR/TRY from Frankfurter — no API key needed, ECB-based */
async function fetchEurTry() {
  const CACHE_KEY = 'eurTryRate';
  const CACHE_TS  = 'eurTryRateTs';
  const cached    = localStorage.getItem(CACHE_KEY);
  const cachedTs  = Number(localStorage.getItem(CACHE_TS) || 0);
  const age       = (Date.now() - cachedTs) / 3600000; // hours

  // Use cached value if less than 12 hours old
  if (cached && age < 12) return Number(cached);

  try {
    // Frankfurter v1 — ECB-based, no API key, TRY supported
    const resp = await fetch('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=TRY');
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const data = await resp.json();
    const rate = data?.rates?.TRY;
    if (rate) {
      localStorage.setItem(CACHE_KEY, String(rate));
      localStorage.setItem(CACHE_TS, String(Date.now()));
      return rate;
    }
  } catch(e) {
    console.warn('EUR/TRY fetch failed:', e.message);
    if (cached) return Number(cached); // fall back to stale cache
  }
  return null;
}

function renderFinDashCharts() {
  const y  = document.getElementById('finDashYearSelect').value;
  const cy = document.getElementById('finDashCompareSelect').value;
  const view = document.getElementById('finDashViewSelect').value; // 'monthly' | 'yearly'
  const compareActive = !!cy && cy !== y;

  const barOptions = {
    responsive:true, maintainAspectRatio:true,
    layout:{padding:{top:16}},
    interaction:{mode:'index',intersect:false},
    plugins:{
      legend:{labels:{color:'#7a8ba8',font:{size:12,family:'Inter'},boxWidth:18}},
      tooltip:{backgroundColor:'#1a2236',borderColor:'rgba(255,255,255,0.1)',borderWidth:1,titleColor:'#e8edf5',bodyColor:'#7a8ba8',
        callbacks:{label:ctx=>` ${ctx.dataset.label}: ${ctx.parsed.y!=null?fmt(ctx.parsed.y,1):'—'}`}},
      datalabels:{ ...valueLabel(1), align:'top', anchor:'end', offset:2,
        display: ctx => ctx.dataset.data[ctx.dataIndex] !== null }
    },
    scales:{
      x:{grid:{color:'rgba(255,255,255,0.04)'},ticks:{color:'#7a8ba8',font:{size:10}}},
      y:{grid:{color:'rgba(255,255,255,0.04)'},ticks:{color:'#7a8ba8',font:{size:11},callback:axisTickFmt(1)}}
    }
  };

  let labels, incomeSeries, allowanceSeries, expDESeries, trSeries, invSeries, deCatRows, trMomSeries, trOthersSeries;

  if (view === 'yearly') {
    const yearly = finYearlyAggregate();
    labels = yearly.map(f => String(f.y));
    incomeSeries = yearly.map(f => f.income);
    allowanceSeries = yearly.map(f => f.allowanceIncome);
    expDESeries  = yearly.map(f => f.expDE);
    trSeries     = yearly.map(f => f.tr);
    invSeries    = yearly.map(f => f.invGain);
    deCatRows    = yearly;
    trMomSeries    = yearly.map(f => f.trMom);
    trOthersSeries = yearly.map(f => f.trOthers);
    document.getElementById('finDashIncExpTitle').textContent = 'Income vs Expenses (k€) — all years';
    document.getElementById('finDashNetTitle').textContent = 'Net cashflow (k€) — all years';
    document.getElementById('finDashDECatTitle').textContent = 'Expenses DE — category totals, all years';
    document.getElementById('finDashTRTitle').textContent = 'TR Payments — Mom vs Others, all years';
  } else {
    const monthly = finMonthlyForYear(y);
    labels = MONTHS;
    incomeSeries = monthly.map(m => m.income);
    allowanceSeries = monthly.map(m => m.allowanceIncome);
    expDESeries  = monthly.map(m => m.expDE);
    trSeries     = monthly.map(m => m.tr);
    invSeries    = monthly.map(m => m.invGain);
    deCatRows    = monthly;
    trMomSeries    = monthly.map(m => m.trMom);
    trOthersSeries = monthly.map(m => m.trOthers);
    document.getElementById('finDashIncExpTitle').textContent = `Income vs Expenses (k€) — ${y}`;
    document.getElementById('finDashNetTitle').textContent = `Net cashflow (k€) — ${y}`;
    document.getElementById('finDashDECatTitle').textContent = `Expenses DE — category breakdown, ${y}`;
    document.getElementById('finDashTRTitle').textContent = `TR Payments — Mom vs Others, ${y}`;
  }

  // ── Chart 1: Income vs Expenses — total income (salary + allowance) as one bar ──
  destroyChart('finDashIncExp');
  const totalIncomeSeries = labels.map((_, i) => {
    const sal = incomeSeries[i] ?? 0;
    const al  = allowanceSeries[i] ?? 0;
    return (incomeSeries[i]==null && allowanceSeries[i]==null) ? null : round3(sal + al);
  });
  const incExpDatasets = [
    { ...barSeries('Total Income k€', totalIncomeSeries, C.green) },
    { ...barSeries('Expenses DE k€',  expDESeries,       C.red)   },
    { ...barSeries('TR Payments k€',  trSeries,          C.yellow) },
  ];
  if (view === 'monthly' && compareActive) {
    const cyMonthly = finMonthlyForYear(cy);
    const cyTotal = cyMonthly.map(m =>
      (m.income==null && m.allowanceIncome==null) ? null : round3((m.income??0)+(m.allowanceIncome??0))
    );
    incExpDatasets.push({ ...barSeries(`Total Income k€ (${cy})`, cyTotal, C.green+'80') });
  }
  charts['finDashIncExp'] = new Chart(document.getElementById('finDashIncExpChart'), {
    type:'bar', data:{ labels, datasets: incExpDatasets }, options: barOptions
  });

  // ── Chart 1b: Salary vs Total Income — shows allowance delta visually ──
  // Allowance stopped entirely after 2016. When the range on screen has no
  // allowance, salary === total income, so this chart would show two identical
  // bars. In that case we hide it: the delta chart only earns its place when a
  // delta exists. The panel collapses so the layout stays clean.
  destroyChart('finDashSalary');
  const hasAllowance = allowanceSeries.some(v => v != null && v > 0);
  const salaryRow = document.getElementById('finDashSalaryRow');
  if (!hasAllowance) {
    if (salaryRow) salaryRow.style.display = 'none';
  } else {
    if (salaryRow) salaryRow.style.display = '';
    document.getElementById('finDashSalaryTitle').textContent =
      view === 'yearly' ? 'Salary vs Total Income (k€) — allowance delta, all years'
                        : `Salary vs Total Income (k€) — allowance delta, ${y}`;
    charts['finDashSalary'] = new Chart(document.getElementById('finDashSalaryChart'), {
      type:'bar',
      data:{ labels, datasets:[
        { ...barSeries('Salary only k€',  incomeSeries,       C.green) },
        { ...barSeries('Total Income k€', totalIncomeSeries,  C.teal)  },
      ]},
      options: barOptions
    });
  }

  // ── Chart 2: Net cashflow ──
  // Treat a missing component as 0 rather than requiring Income+ExpDE+TR to
  // all be present — otherwise years with Income-only data (no DE detail yet)
  // would show no bar at all, which is misleading since we DO know the net
  // contribution from what we have. Years with truly nothing show no bar.
  destroyChart('finDashNet');
  const netSeries = labels.map((_, i) => {
    const inc = incomeSeries[i], allowance = allowanceSeries[i], de = expDESeries[i], tr = trSeries[i], inv = invSeries[i];
    const totalInc = (inc ?? 0) + (allowance ?? 0);
    if (inc==null && allowance==null && de==null && tr==null && inv==null) return null; // nothing at all known
    return round3(totalInc - (de ?? 0) - (tr ?? 0) + (inv ?? 0));
  });
  const netIncomplete = labels.map((_, i) => (incomeSeries[i]==null && allowanceSeries[i]==null) || trSeries[i]==null);
  const netColors = netSeries.map((v,i) => {
    if (v==null) return '#444';
    const base = v>=0 ? C.green : C.red;
    return netIncomplete[i] ? base+'55' : base+'cc'; // partial years shown lighter/more transparent
  });
  charts['finDashNet'] = new Chart(document.getElementById('finDashNetChart'), {
    type:'bar',
    data:{ labels, datasets:[{ label:'Net k€', data:netSeries, backgroundColor:netColors, borderRadius:4, borderSkipped:false }] },
    options: {
      ...barOptions,
      plugins:{
        ...barOptions.plugins,
        legend:{display:false},
        tooltip:{
          ...barOptions.plugins.tooltip,
          callbacks:{
            label: ctx => {
              const v = ctx.parsed.y;
              const partial = netIncomplete[ctx.dataIndex];
              if (v==null) return ' No data';
              return partial ? ` Net: ${fmt(v,1)} k€ (partial — missing income or TR for this period)` : ` Net: ${fmt(v,1)} k€`;
            }
          }
        }
      }
    }
  });

  // ── Chart 3: DE category breakdown (stacked bar) ──
  destroyChart('finDashDECat');
  const deCatDatasets = EXP_DE_PARTS.map((cat, i) => ({
    type:'bar', label: DE_CAT_LABELS[cat],
    data: deCatRows.map(r => r[cat]),
    backgroundColor: DE_CAT_COLORS[i]+'cc',
    borderRadius: 2, borderSkipped:false,
  }));
  charts['finDashDECat'] = new Chart(document.getElementById('finDashDECatChart'), {
    type:'bar',
    data:{ labels, datasets: deCatDatasets },
    options: {
      ...barOptions,
      plugins: { ...barOptions.plugins, datalabels: { display:false } }, // too cluttered stacked
      scales: { x:{ ...barOptions.scales.x, stacked:true }, y:{ ...barOptions.scales.y, stacked:true } }
    }
  });

  // ── Chart 4: TR Mom vs Others ──
  destroyChart('finDashTR');
  charts['finDashTR'] = new Chart(document.getElementById('finDashTRChart'), {
    type:'bar',
    data:{
      labels,
      datasets:[
        { ...barSeries('Mom k€', trMomSeries, C.blue) },
        { ...barSeries('Others k€', trOthersSeries, C.purple) },
      ]
    },
    options: barOptions
  });

  // ── Chart 5: Cumulative cashflow — always yearly, shows running total since 2008 ──
  destroyChart('finDashCumul');
  const yearly = finYearlyAggregate();
  const cumulLabels = yearly.map(f => String(f.y));
  const cumulTitle = document.getElementById('finDashCumulTitle');
  if (cumulTitle && yearly.length) cumulTitle.textContent = `Cumulative cashflow since ${yearly[0].y} (k€)`;
  let running = 0;
  const cumulSeries = yearly.map(f => {
    const inc = (f.income??0) + (f.allowanceIncome??0);
    const net = inc - (f.expDE??0) - (f.tr??0) + (f.invGain??0);
    running = round3(running + net);
    return running;
  });
  charts['finDashCumul'] = new Chart(document.getElementById('finDashCumulChart'), {
    type:'line',
    data:{ labels: cumulLabels, datasets:[{
      label:'Cumulative net k€',
      data: cumulSeries,
      borderColor: C.blue,
      backgroundColor: C.blue+'22',
      fill: true,
      tension: 0.3,
      pointRadius: 3,
      pointBackgroundColor: C.blue,
      borderWidth: 2,
    }]},
    options:{
      responsive:true,
      maintainAspectRatio:false,
      layout:{padding:{top:28,right:12}},
      plugins:{
        legend:{display:false},
        tooltip:{backgroundColor:'#1a2236',borderColor:'rgba(255,255,255,0.1)',borderWidth:1,
          titleColor:'#e8edf5',bodyColor:'#7a8ba8',
          callbacks:{label:ctx=>` Cumulative: ${fmt(ctx.parsed.y,0)} k€`}},
        // Every point labelled (whole k€, no "-0"); clamp keeps the top label inside the chart.
        datalabels:{...valueLabel(0),align:'top',anchor:'end',offset:6,clamp:true,
          font:{size:11,weight:'600',family:'JetBrains Mono'},
          formatter:v=>{ if(v==null||!Number.isFinite(Number(v))) return ''; const r=Math.round(v); return String(r===0?0:r); },
          display:ctx=>ctx.dataset.data[ctx.dataIndex]!=null}
      },
      scales:{
        x:{grid:{color:'rgba(255,255,255,0.04)'},ticks:{color:'#7a8ba8',font:{size:11},maxRotation:0}},
        y:{beginAtZero:true,grace:'12%',grid:{color:'rgba(255,255,255,0.04)'},ticks:{color:'#7a8ba8',font:{size:11},callback:axisTickFmt(0)},
          title:{display:true,text:'k€',color:'#7a8ba8',font:{size:11}}}
      }
    }
  });

  // ── Holdings & Worth chart — 2026 onward, uses live EUR/TRY rate ──
  destroyChart('finDashWorth');
  fetchEurTry().then(rate => {
    if (!rate) return;
    const allFin   = getFinData();
    const holdings = allFin
      .filter(d => d.type === 'daily-fin' && d.year >= 2026
        && (d.holdingEur != null || d.holdingTry != null))
      .sort((a, b) => String(a.month).localeCompare(String(b.month)));

    if (!holdings.length) return;

    const wLabels   = holdings.map(d => d.month);
    const eurSeries   = holdings.map(d => d.holdingEur ?? null);
    const trySeries   = holdings.map(d => {
      const r = d.eurTryRate || rate; // stored rate first, live as fallback
      return (d.holdingTry != null && r) ? round3(d.holdingTry / r) : null;
    });
    const worthSeries = holdings.map(d => {
      const r   = d.eurTryRate || rate;
      const e   = d.holdingEur  ?? 0;
      const tl  = (d.holdingTry != null && r) ? d.holdingTry / r : 0;
      return (d.holdingEur != null || d.holdingTry != null) ? round3(e + tl) : null;
    });

    const lineOpts = {
      responsive:true, maintainAspectRatio:false,
      layout:{padding:{top:16}},
      interaction:{mode:'index',intersect:false},
      plugins:{
        legend:{labels:{color:'#7a8ba8',font:{size:11,family:'Inter'},boxWidth:14}},
        tooltip:{backgroundColor:'#1a2236',borderColor:'rgba(255,255,255,0.1)',borderWidth:1,
          titleColor:'#e8edf5',bodyColor:'#7a8ba8',
          callbacks:{label:ctx=>` ${ctx.dataset.label}: ${ctx.parsed.y?.toFixed(1) ?? '—'} k€`}},
        datalabels:{display:false}
      },
      scales:{
        x:{grid:{color:'rgba(255,255,255,0.04)'},ticks:{color:'#7a8ba8',font:{size:10}}},
        y:{grid:{color:'rgba(255,255,255,0.04)'},ticks:{color:'#7a8ba8',font:{size:11},callback:axisTickFmt(0)},
          title:{display:true,text:'k€',color:'#7a8ba8',font:{size:11}}}
      }
    };

    charts['finDashWorth'] = new Chart(document.getElementById('finDashWorthChart'), {
      type:'line',
      data:{ labels: wLabels, datasets:[
        { label:'€ Holdings',      data:eurSeries,   borderColor:C.green,  backgroundColor:C.green+'22',  fill:false, tension:0.3, pointRadius:4, borderWidth:2 },
        { label:'TL→€ (@ live)',   data:trySeries,   borderColor:C.yellow, backgroundColor:C.yellow+'22', fill:false, tension:0.3, pointRadius:4, borderWidth:2 },
        { label:'Total Worth k€',  data:worthSeries, borderColor:C.blue,   backgroundColor:C.blue+'22',   fill:true,  tension:0.3, pointRadius:5, borderWidth:2.5 },
      ]},
      options: lineOpts
    });
  });
}

function renderFinDashboard() {
  ensureFinDashSelectors();
  renderFinDashKpis();
  renderFinDashCharts();
}

/* ════════════════════════════════════════════
   HISTORY
════════════════════════════════════════════ */
function scoreClass(v) {
  const n = parseNum(v);
  if (n===null) return '';
  return n>0?'score-positive':n<0?'score-negative':'score-zero';
}
function typeTag(t) {
  if (t==='monthly') return '<span class="tag-monthly">MAVG</span>';
  if (t==='yearly')  return '<span class="tag-yearly">YAVG</span>';
  return '<span class="tag-daily">day</span>';
}
function renderHistory() {
  const q  = document.getElementById('historySearch').value.toLowerCase();
  const tf = document.getElementById('historyTypeFilter').value;
  const cols = ['type','date','prayTotal','reading','tv','movies','teeth','workout',
                'sleep','weightKg','water','german','nutrition','bonusMalus','newScore','enhancedScore','highlights'];
  const data = getData().slice().reverse()
    .filter(d=>!tf||d.type===tf)
    .filter(d=>!q||JSON.stringify(d).toLowerCase().includes(q))
    .slice(0,800);
  document.getElementById('historyCount').textContent = data.length+' rows';
  document.querySelector('#historyTable thead').innerHTML =
    `<tr>${cols.map(c=>`<th>${c}</th>`).join('')}</tr>`;
  document.querySelector('#historyTable tbody').innerHTML = data.map(d=>`
    <tr data-date="${d.date}" data-type="${d.type}">
      ${cols.map(c => {
        if (c==='type') return `<td>${typeTag(d.type)}</td>`;
        if (c==='date') return `<td>${d.date??''}${perfectMark(d) ? ` <span class="pd-mark" title="Perfect day">${perfectMark(d)}</span>` : ''}</td>`;
        if (c==='newScore') return `<td class="${scoreClass(d[c])}">${fmt(d[c],1)}</td>`;
        if (c==='enhancedScore') { const en = enhancedInfo(d); return `<td class="${scoreClass(en?en.total:null)}">${en?fmt(en.total,1):''}</td>`; }
        if (['sleep','weightKg','water','prayTotal'].includes(c)) return `<td>${d[c]!=null?fmt(d[c],1):''}</td>`;
        return `<td>${d[c]??''}</td>`;
      }).join('')}
    </tr>`).join('');
  document.querySelectorAll('#historyTable tbody tr').forEach(tr=>
    tr.addEventListener('click', ()=>{
      if (tr.dataset.type!=='daily') return;
      switchView('entry');
      document.getElementById('date').value = tr.dataset.date;
      loadSelectedDate();
    }));
}

/* ════════════════════════════════════════════
   CSV IMPORT / EXPORT
════════════════════════════════════════════ */
function importCsvText(text) {
  const rows = parseCSV(text);
  const m = buildMap(rows);
  if (!m) { document.getElementById('importInfo').textContent='Import failed: could not find header row.'; return; }
  const entries = [];
  for (let i=m.dataStart; i<rows.length; i++) {
    const e = rowToEntry(rows[i], m);
    if (e) entries.push(e);
  }
  const by = new Map();
  getData().forEach(e=>mergeSet(by,e));   // collapse any existing dupes, keeping the richer
  entries.forEach(e=>by.set(mergeKey(e),e)); // imported rows are authoritative
  const all = [...by.values()].sort((a,b)=>(a.date+a.type).localeCompare(b.date+b.type));
  let notesDropped = false;
  try {
    notesDropped = setLogSafe(all).notesDropped;
  } catch (e) {
    if (isQuotaError(e)) {
      document.getElementById('importInfo').textContent =
        `✗ Out of storage. ${all.length} rows do not fit in this browser, even without notes. Nothing was changed. Clear the daily log first, or import fewer years.`;
      toast('Storage full — import aborted','err');
    } else {
      document.getElementById('importInfo').textContent = 'Import failed: ' + e.message;
      toast('Import failed','err');
    }
    return;
  }
  const d=entries.filter(e=>e.type==='daily').length;
  const mo=entries.filter(e=>e.type==='monthly').length;
  const yr=entries.filter(e=>e.type==='yearly').length;
  document.getElementById('importInfo').textContent =
    `✓ Imported ${entries.length} rows: ${d} daily · ${mo} monthly · ${yr} yearly. Total stored: ${all.length}.`
    + (notesDropped ? ' · notes omitted (browser storage limit)' : '');
  toast(`Imported ${entries.length} rows`,'ok');
  renderAll();
}

/* ── Finance CSV import — expects a clean header row matching FIN_EXPORT_COLS,
   semicolon-separated. This is the format produced by exportFinCsv() below,
   and also what Claude generates when processing a source spreadsheet. ── */
const FIN_NUMERIC_COLS = ['year','monthNum','income','allowanceIncome','expDE','expTR',
  'holdingEur','holdingTry','eurTryRate','trMomTl','trOthersTl','invGain', ...EXP_DE_PARTS, ...EXP_TR_PARTS];

function importFinCsvText(text) {
  const rows = parseCSV(text);
  if (!rows.length) { document.getElementById('finImportInfo').textContent = 'Import failed: empty file.'; return; }
  const header = rows[0].map(h => String(h).trim());
  const monthIdx = header.indexOf('month');
  const typeIdx = header.indexOf('type');
  if (monthIdx < 0) { document.getElementById('finImportInfo').textContent = 'Import failed: no "month" column found in header row.'; return; }

  const entries = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row[monthIdx]) continue; // skip blank rows
    const e = {};
    header.forEach((h, idx) => {
      let v = row[idx];
      if (v === '' || v === undefined) { e[h] = null; return; }
      if (FIN_NUMERIC_COLS.includes(h)) { e[h] = parseNum(v); }
      else { e[h] = v; }
    });
    if (!e.type) e.type = 'daily-fin';
    entries.push(e);
  }

  const key = e => `${e.type}|${e.month}`;
  const by = new Map();
  getFinData().forEach(e => by.set(key(e), e));
  entries.forEach(e => { if (e.month) by.set(key(e), e); });
  const all = [...by.values()].sort((a,b) => String(a.month).localeCompare(String(b.month)));
  setFinData(all);

  document.getElementById('finImportInfo').textContent =
    `✓ Imported ${entries.length} finance rows. Total stored: ${all.length}.`;
  toast(`Imported ${entries.length} finance rows`, 'ok');
  // Rebuild the finance dashboard selectors so the new years appear immediately,
  // then re-render everything. Without ensureFinDashSelectors the year dropdown
  // can keep a stale value and the KPIs render blank.
  ensureFinDashSelectors();
  renderAll();
  renderFinDashboard();
}

const EXPORT_COLS = ['type','label','date','year','month','day','prayTotal',
  'prayS','prayO','prayIk','prayAk','prayY','prayNf','prayT',
  'reading','tv','movies','teeth','workout','sleep','weightKg','targetKg','deltaKg','water',
  'german','nutrition','bonusMalus','restKcal','activeKcal','sleepScore','kcalIn','proteinG','newScore','enhancedScore','highlights'];

function exportCsv() {
  const data = getData();
  if (!data.length) return toast('No data to export','err');
  const csv = [EXPORT_COLS.join(';'),
    ...data.map(r=>EXPORT_COLS.map(c=>`"${String(r[c]??'').replaceAll('"','""')}"`).join(';'))
  ].join('\n');
  download(new Blob([csv],{type:'text/csv;charset=utf-8'}), `serkan-lt-v3-${todayISO()}.csv`);
  toast('CSV exported','ok');
}
function exportFinCsv() {
  const data = getFinData();
  if (!data.length) return toast('No finance data to export','err');
  const csv = [FIN_EXPORT_COLS.join(';'),
    ...data.map(r=>FIN_EXPORT_COLS.map(c=>`"${String(r[c]??'').replaceAll('"','""')}"`).join(';'))
  ].join('\n');
  download(new Blob([csv],{type:'text/csv;charset=utf-8'}), `serkan-lt-finance-${todayISO()}.csv`);
  toast('Finance CSV exported','ok');
}
function exportJson() {
  const data    = getData();
  const finData = getFinData();
  const calData = getCalEvents();
  if (!data.length && !finData.length && !calData.length) return toast('No data to export','err');
  const payload = {
    version: 4,
    exportedAt: new Date().toISOString(),
    log: data,
    finance: finData,
    calendar: calData,
  };
  download(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}), `serkan-lt-v4-${todayISO()}.json`);
  toast('JSON exported','ok');
}

/* Restore from a full JSON backup. Merges rather than replaces, matching how
   the CSV importers behave: existing rows with the same key are overwritten,
   everything else is kept. Accepts older {log, finance} files with no calendar. */
function importJsonText(text) {
  const info = document.getElementById('jsonImportInfo');
  const say  = m => { if (info) info.textContent = m; };

  let payload;
  try { payload = JSON.parse(text); }
  catch (e) { say('Import failed: not valid JSON.'); toast('Invalid JSON file','err'); return; }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    say('Import failed: unexpected file shape.'); toast('Unexpected JSON shape','err'); return;
  }

  const log = Array.isArray(payload.log)      ? payload.log      : [];
  const fin = Array.isArray(payload.finance)  ? payload.finance  : [];
  const cal = Array.isArray(payload.calendar) ? payload.calendar : [];

  if (!log.length && !fin.length && !cal.length) {
    say('Import failed: file contains no log, finance or calendar rows.');
    toast('Nothing to import','err'); return;
  }

  const parts = [];
  if (log.length) parts.push(`${log.length} daily`);
  if (fin.length) parts.push(`${fin.length} finance`);
  if (cal.length) parts.push(`${cal.length} calendar`);
  if (!confirm(`Restore ${parts.join(' · ')} row(s)?\n\nExisting rows with the same date/month/id will be overwritten. Everything else is kept.`)) {
    say('Import cancelled.'); return;
  }

  let added = { log:0, fin:0, cal:0 };
  let notesDropped = false;

  // Write the SMALL stores first. If the log later overflows Safari's quota,
  // calendar and finance are already safely persisted.
  if (cal.length) {
    const by = new Map();
    getCalEvents().forEach(e => by.set(e.id, e));
    cal.forEach(e => { if (e && e.id) { by.set(e.id, e); added.cal++; } });
    try { setCalEvents([...by.values()]); }
    catch (e) { say('Import failed writing calendar: ' + e.message); toast('Calendar write failed','err'); return; }
  }

  if (fin.length) {
    const key = e => `${e.type}|${e.month}`;
    const by = new Map();
    getFinData().forEach(e => by.set(key(e), e));
    fin.forEach(e => { if (e && e.month) { by.set(key(e), e); added.fin++; } });
    try { setFinData([...by.values()].sort((a,b) => String(a.month).localeCompare(String(b.month)))); }
    catch (e) { say('Import failed writing finance: ' + e.message); toast('Finance write failed','err'); return; }
  }

  if (log.length) {
    const by = new Map();
    getData().forEach(e => mergeSet(by, e));   // collapse existing dupes, keep richer
    log.forEach(e => { if (e && e.date) { by.set(key(e), e); added.log++; } });
    const merged = [...by.values()].sort((a,b) => String(a.date+a.type).localeCompare(String(b.date+b.type)));
    try {
      const res = setLogSafe(merged);
      notesDropped = res.notesDropped;
    } catch (e) {
      if (isQuotaError(e)) {
        say(`✗ Out of storage. Calendar (${added.cal}) and finance (${added.fin}) were restored, but ${merged.length} daily rows do not fit in this browser — even without notes. Clear the daily log first, or import fewer years.`);
        toast('Storage full — daily log not restored','err');
      } else {
        say('Import failed: ' + e.message);
        toast('Restore failed','err');
      }
      renderAll();
      return;
    }
  }

  const noteMsg = notesDropped
    ? ' · notes omitted (browser storage limit — dashboards, records, streaks and patterns are unaffected)'
    : '';
  say(`✓ Restored ${added.log} daily · ${added.fin} finance · ${added.cal} calendar rows.${noteMsg}`);
  toast(notesDropped ? 'Restored without notes' : 'Backup restored', 'ok');
  ensureYearSelectors();
  ensureFinDashSelectors();
  renderAll();
}
function download(blob, name) {
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click();
}

/* ════════════════════════════════════════════
   GOOGLE SHEETS  (via Google Apps Script web app)
════════════════════════════════════════════ */
async function appsScriptCall(method, body, timeoutMs = 25000, tab = null, params = {}) {
  const baseUrl = getSheetId();
  if (!baseUrl) { toast('No Script URL configured','err'); return null; }
  updateSyncStatus('syncing');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let url = baseUrl;
    const opts = { method, signal: controller.signal };
    if (method === 'POST') {
      opts.headers = { 'Content-Type': 'text/plain;charset=utf-8' };
      opts.body = JSON.stringify(tab ? { ...body, tab } : body);
    } else if (method === 'GET') {
      const p = { ...params };
      if (tab) p.tab = tab;
      const qs = Object.entries(p).map(([k,v]) => `${k}=${encodeURIComponent(v)}`).join('&');
      if (qs) url += (url.includes('?') ? '&' : '?') + qs;
    }
    const resp = await fetch(url, opts);
    clearTimeout(timer);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} ${resp.statusText}`);
    const data = await resp.json();
    if (!data.ok) throw new Error(data.error || 'Unknown script error');
    updateSyncStatus('ok');
    return data;
  } catch (e) {
    clearTimeout(timer);
    updateSyncStatus('error');
    const reason = e.name === 'AbortError'
      ? `Timed out after ${timeoutMs/1000}s — payload may be too large, try a smaller batch`
      : e.message;
    toast('Sheets error: ' + reason, 'err', 6000);
    const log = document.getElementById('sheetsLog');
    if (log) log.textContent = '✗ Error: ' + reason;
    return null;
  }
}

async function pushEntryToSheets(entry) {
  const resp = await appsScriptCall('POST', { mode: 'append', entry }, 60000, 'Log');
  if (resp) toast('Pushed to Sheets ✓', 'ok');
}

async function pullFromSheets(fullPull = false, replaceMode = false) {
  const log = document.getElementById('sheetsLog');

  if (replaceMode) {
    if (!confirm('REPLACE ALL daily data from Sheets?\n\nThis wipes the daily log on THIS device and rebuilds it from the Sheet. Any local rows not in the Sheet will be lost.\n\nContinue?')) {
      log.textContent = 'Replace cancelled.';
      return;
    }
    fullPull = true;
  }

  // Find most recent local daily entry date
  const latestLocal = getData()
    .filter(d => d.type === 'daily' && d.date)
    .map(d => d.date)
    .sort().pop();

  const params = {};
  if (!fullPull && latestLocal) {
    params.since = latestLocal;
    log.textContent = `Pulling new entries since ${latestLocal}…`;
  } else {
    log.textContent = 'Pulling all log data from Sheets…';
  }

  const resp = await appsScriptCall('GET', null, 60000, 'Log', params);
  if (!resp) { log.textContent = 'Pull failed.'; return; }
  try {
    const rows = (resp.rows || []).map(r => {
      ['prayTotal','reading','tv','movies','teeth','workout','sleep','weightKg','targetKg',
       'deltaKg','water','german','nutrition','bonusMalus','newScore','year','month','day',
       'restKcal','activeKcal','sleepScore','kcalIn','proteinG','enhancedScore',
       'prayS','prayO','prayIk','prayAk','prayY','prayNf','prayT']
        .forEach(k => { if (r[k] !== null && r[k] !== undefined && r[k] !== '') r[k] = parseNum(r[k]) ?? r[k]; });
      return r;
    });
    const by = new Map();
    // Replace mode: Sheet is sole source of truth — don't seed with local rows.
    if (!replaceMode) getData().forEach(e => mergeSet(by, e));   // collapse dupes, keep richer
    rows.forEach(e => { if (e.date) by.set(mergeKey(e), e); });  // Sheet rows authoritative
    const all = [...by.values()].sort((a,b) => (a.date+a.type).localeCompare(b.date+b.type));
    const res = setLogSafe(all);
    const msg = replaceMode
      ? `✓ Replaced all daily data from Sheets. Total: ${all.length}.`
      : (!fullPull && latestLocal
        ? `✓ Pulled ${rows.length} new rows since ${latestLocal}. Total: ${all.length}.`
        : `✓ Pulled ${rows.length} rows. Total: ${all.length}.`);
    log.textContent = msg + (res.notesDropped ? ' · notes omitted (browser storage limit)' : '');
    toast(`Pulled ${rows.length} rows`, 'ok');
    renderAll();
  } catch (e) {
    if (isQuotaError(e)) {
      log.textContent = `✗ Out of browser storage. The pulled rows do not fit, even without notes. Nothing was changed. Clear the daily log and re-import, or use a device with more storage.`;
      toast('Storage full — pull aborted', 'err');
    } else {
      log.textContent = 'Parse error: ' + e.message;
      toast('Could not parse response', 'err');
    }
  }
}

async function pushAllToSheets() {
  const data = getData();
  if (!data.length) return toast('No data to push', 'err');
  const log = document.getElementById('sheetsLog');
  const CHUNK = 150;
  const chunks = [];
  for (let i = 0; i < data.length; i += CHUNK) chunks.push(data.slice(i, i + CHUNK));

  log.textContent = `Pushing ${data.length} rows in ${chunks.length} batch(es)…`;
  let totalWritten = 0;
  for (let i = 0; i < chunks.length; i++) {
    const mode = i === 0 ? 'replaceAll' : 'appendBatch';
    log.textContent = `Pushing batch ${i+1}/${chunks.length} (${chunks[i].length} rows)…`;
    const resp = await appsScriptCall('POST', { mode, rows: chunks[i] }, 60000, 'Log');
    if (!resp) { log.textContent = `✗ Failed at batch ${i+1}/${chunks.length}. ${totalWritten} rows written so far.`; return; }
    totalWritten += resp.written ?? chunks[i].length;
  }
  log.textContent = `✓ Pushed ${totalWritten} rows in ${chunks.length} batch(es).`;
  toast('All data pushed', 'ok');
}

/* Push only daily rows newer than the latest date already in Sheets. */
async function pushNewToSheets() {
  const log = document.getElementById('sheetsLog');
  log.textContent = 'Checking latest date in Sheets…';

  // Ask the sheet for its most recent row (pull with a far-future since returns nothing,
  // so instead we pull everything-after the local second-to-last as a cheap probe).
  // Simpler: read the whole Log tab's max date via a dedicated GET.
  const probe = await appsScriptCall('GET', null, 60000, 'Log', { latest: '1' });
  if (!probe) { log.textContent = 'Push-new failed: could not read Sheets.'; return; }
  const sheetLatest = probe.latest || '';

  const local = getData()
    .filter(d => d.type === 'daily' && d.date)
    .sort((a, b) => a.date.localeCompare(b.date));

  // Rows strictly newer than Sheets' latest date are appended.
  // The latest date itself is re-sent as an UPSERT, because you often build up
  // a single day in several sittings (morning: sleep+weight; evening: workout+
  // reading) and push after each. Without this, the second push of the same day
  // is skipped as "nothing new" and the afternoon's fields never reach Sheets.
  const newer = sheetLatest ? local.filter(d => d.date > sheetLatest) : local;
  const sameDay = sheetLatest ? local.filter(d => d.date === sheetLatest) : [];

  if (!newer.length && !sameDay.length) {
    log.textContent = `✓ Nothing to push. Sheets already has up to ${sheetLatest || '(empty)'}.`;
    toast('Already up to date', 'ok');
    return;
  }

  let written = 0;

  // 1) Upsert the current (latest) day's rows so re-pushes update in place.
  if (sameDay.length) {
    log.textContent = `Updating ${sheetLatest} in Sheets…`;
    for (const entry of sameDay) {
      const resp = await appsScriptCall('POST', { mode: 'append', entry }, 60000, 'Log');
      if (!resp) { log.textContent = `✗ Failed updating ${sheetLatest}. ${written} rows written.`; return; }
      written++;
    }
  }

  // 2) Append any genuinely newer days in batches.
  const toPush = newer;
  if (toPush.length) {
    const CHUNK = 150;
    const chunks = [];
    for (let i = 0; i < toPush.length; i += CHUNK) chunks.push(toPush.slice(i, i + CHUNK));

    for (let i = 0; i < chunks.length; i++) {
      log.textContent = `Pushing new batch ${i+1}/${chunks.length} (${chunks[i].length} rows)…`;
      const resp = await appsScriptCall('POST', { mode: 'appendBatch', rows: chunks[i] }, 60000, 'Log');
      if (!resp) { log.textContent = `✗ Failed at batch ${i+1}. ${written} rows written.`; return; }
      written += resp.written ?? chunks[i].length;
    }
  }

  const parts = [];
  if (sameDay.length) parts.push(`updated ${sheetLatest}`);
  if (toPush.length)  parts.push(`${toPush.length} new day${toPush.length>1?'s':''}`);
  log.textContent = `✓ Pushed: ${parts.join(' + ')}.`;
  toast(`Pushed ${written} row${written>1?'s':''}`, 'ok');
}

/* ── Finance tab push/pull (separate "Finance" sheet tab) ── */
async function pushFinEntryToSheets(entry) {
  const resp = await appsScriptCall('POST', { mode: 'append', entry }, 60000, 'Finance');
  if (resp) toast('Finance month pushed ✓', 'ok');
}

async function pullFinFromSheets(fullPull = false, replaceMode = false) {
  const log = document.getElementById('sheetsLog');

  if (replaceMode) {
    if (!confirm('REPLACE ALL finance data from Sheets?\n\nThis wipes the finance data on THIS device and rebuilds it from the Sheet. Any local finance rows not in the Sheet will be lost.\n\nContinue?')) {
      log.textContent = 'Replace cancelled.';
      return;
    }
    fullPull = true; // replace always pulls everything
  }

  // Find most recent local finance month
  const latestLocal = getFinData()
    .filter(d => d.month)
    .map(d => d.month)
    .sort().pop();

  const params = {};
  if (!fullPull && latestLocal) {
    params.since = latestLocal;
    log.textContent = `Pulling Finance entries since ${latestLocal}…`;
  } else {
    log.textContent = 'Pulling all Finance data from Sheets…';
  }

  const resp = await appsScriptCall('GET', null, 60000, 'Finance', params);
  if (!resp) { log.textContent = 'Finance pull failed.'; return; }
  try {
    const numericFields = ['year','monthNum','income','allowanceIncome','expDE','expTR',
      ...EXP_DE_PARTS, ...EXP_TR_PARTS];
    const rows = (resp.rows || []).map(r => {
      numericFields.forEach(k => { if (r[k] !== null && r[k] !== undefined && r[k] !== '') r[k] = parseNum(r[k]) ?? r[k]; });
      return r;
    });
    // normalize month to YYYY-MM: Sheets may return "2026-07" as a Date object
    // (July 1), which would otherwise key differently from the local "2026-07"
    // and create a duplicate instead of overwriting. Collapse both to YYYY-MM.
    const normMonth = m => {
      if (m instanceof Date) {
        const p = n => String(n).padStart(2,'0');
        return m.getFullYear() + '-' + p(m.getMonth()+1);
      }
      return String(m || '').slice(0, 7);
    };
    const key = e => `${e.type}|${normMonth(e.month)}`;
    const by = new Map();
    // In replace mode we do NOT seed with local data — the Sheet is the sole
    // source of truth, so anything not in the Sheet is intentionally dropped.
    if (!replaceMode) getFinData().forEach(e => by.set(key(e), e));
    rows.forEach(e => { if (e.month) by.set(key(e), e); });
    const all = [...by.values()].sort((a,b) => String(a.month).localeCompare(String(b.month)));
    setFinData(all);
    const msg = replaceMode
      ? `✓ Replaced all finance data from Sheets. Total: ${all.length}.`
      : (!fullPull && latestLocal
        ? `✓ Pulled ${rows.length} new Finance rows since ${latestLocal}. Total: ${all.length}.`
        : `✓ Pulled ${rows.length} Finance rows. Total: ${all.length}.`);
    log.textContent = msg;
    toast(`Pulled ${rows.length} finance rows`, 'ok');
    renderAll();
  } catch (e) { log.textContent = 'Parse error: ' + e.message; toast('Could not parse Finance response', 'err'); }
}

async function pushAllFinToSheets() {
  const data = getFinData();
  if (!data.length) return toast('No finance data to push', 'err');
  const log = document.getElementById('sheetsLog');
  const CHUNK = 150;
  const chunks = [];
  for (let i = 0; i < data.length; i += CHUNK) chunks.push(data.slice(i, i + CHUNK));

  log.textContent = `Pushing ${data.length} finance rows in ${chunks.length} batch(es)…`;
  let totalWritten = 0;
  for (let i = 0; i < chunks.length; i++) {
    const mode = i === 0 ? 'replaceAll' : 'appendBatch';
    log.textContent = `Pushing finance batch ${i+1}/${chunks.length}…`;
    const resp = await appsScriptCall('POST', { mode, rows: chunks[i] }, 60000, 'Finance');
    if (!resp) { log.textContent = `✗ Failed at batch ${i+1}/${chunks.length}. ${totalWritten} rows written so far.`; return; }
    totalWritten += resp.written ?? chunks[i].length;
  }
  log.textContent = `✓ Pushed ${totalWritten} finance rows in ${chunks.length} batch(es).`;
  toast('All finance data pushed', 'ok');
}

/* Push only finance rows newer than the latest month already in Sheets. */
async function pushNewFinToSheets() {
  const log = document.getElementById('sheetsLog');
  log.textContent = 'Checking latest month in Sheets…';

  const probe = await appsScriptCall('GET', null, 60000, 'Finance', { latest: '1' });
  if (!probe) { log.textContent = 'Push-new failed: could not read Sheets.'; return; }
  const sheetLatest = probe.latest || '';

  const local = getFinData()
    .filter(d => d.month)
    .sort((a, b) => String(a.month).localeCompare(String(b.month)));

  // Months strictly newer than Sheets' latest are appended.
  // The latest month itself is re-sent as an UPSERT, because a month's AVG
  // figures keep changing as you add spending through the month — without this,
  // re-pushing the current month is skipped as "nothing new" and the updated
  // numbers never reach Sheets. Mirrors the daily same-day fix.
  const newer = sheetLatest ? local.filter(d => String(d.month) > sheetLatest) : local;
  const sameMonth = sheetLatest ? local.filter(d => String(d.month) === sheetLatest) : [];

  if (!newer.length && !sameMonth.length) {
    log.textContent = `✓ Nothing to push. Sheets has up to ${sheetLatest || '(empty)'}.`;
    toast('Already up to date', 'ok');
    return;
  }

  let written = 0;

  // 1) Upsert the current (latest) month so re-pushes update its AVG in place.
  if (sameMonth.length) {
    log.textContent = `Updating ${sheetLatest} in Sheets…`;
    for (const entry of sameMonth) {
      const resp = await appsScriptCall('POST', { mode: 'append', entry }, 60000, 'Finance');
      if (!resp) { log.textContent = `✗ Failed updating ${sheetLatest}. ${written} rows written.`; return; }
      written++;
    }
  }

  // 2) Append any genuinely newer months in batches.
  const toPush = newer;
  if (toPush.length) {
    const CHUNK = 150;
    const chunks = [];
    for (let i = 0; i < toPush.length; i += CHUNK) chunks.push(toPush.slice(i, i + CHUNK));
    for (let i = 0; i < chunks.length; i++) {
      log.textContent = `Pushing new finance batch ${i+1}/${chunks.length}…`;
      const resp = await appsScriptCall('POST', { mode: 'appendBatch', rows: chunks[i] }, 60000, 'Finance');
      if (!resp) { log.textContent = `✗ Failed at batch ${i+1}. ${written} rows written.`; return; }
      written += resp.written ?? chunks[i].length;
    }
  }

  const parts = [];
  if (sameMonth.length) parts.push(`updated ${sheetLatest}`);
  if (toPush.length)    parts.push(`${toPush.length} new month${toPush.length>1?'s':''}`);
  log.textContent = `✓ Pushed: ${parts.join(' + ')}.`;
  toast(`Pushed ${written} finance row${written>1?'s':''}`, 'ok');
}

function updateSheetUI() {
  const id = getSheetId();
  const badge = document.getElementById('sheetConnectionBadge');
  const btn   = document.getElementById('pushToSheets');
  if (id) {
    badge.className='connected-pill'; badge.textContent='● Connected';
    if (btn) btn.style.display='';
    updateSyncStatus('ok');
  } else {
    badge.className='disconnected-pill'; badge.textContent='● Not configured';
    if (btn) btn.style.display='none';
    updateSyncStatus('');
  }
  const inp = document.getElementById('sheetIdInput');
  if (inp) inp.value = id;
}

/* ════════════════════════════════════════════
   RENDER ALL
════════════════════════════════════════════ */
function renderAll(reloadSelectors=true) {
  if (reloadSelectors) { ensureYearSelectors(); }
  const activeView = document.querySelector('.view.active')?.id;
  if (activeView==='dashboard') renderDashboard();
  else if (activeView==='finDashboard') renderFinDashboard();
  else if (activeView==='history') renderHistory();
  updateSheetUI();
}

/* ════════════════════════════════════════════
   INIT
════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  loadReference();   // reference.json (places, countries, special days, library) — non-blocking
  document.getElementById('date').value = todayISO();
  ['libSearch','libStatus','libGenre'].forEach(id => { const el = document.getElementById(id); if (el) el.addEventListener(id==='libSearch'?'input':'change', renderLibrary); });

  // Live score preview — prayer parts get their own handler (they also update the total field)
  ENTRY_FIELDS.forEach(f => {
    const el = document.getElementById(f);
    if (!el) return;
    if (PRAYER_PARTS.includes(f)) el.addEventListener('input', syncPrayerTotal);
    else el.addEventListener('input', updatePreview);
  });
  document.getElementById('date').addEventListener('change', loadSelectedDate);

  // Prayer breakdown toggle
  document.getElementById('prayerToggleBtn').addEventListener('click', () => {
    const expanded = document.getElementById('prayerToggleBtn').getAttribute('aria-expanded') === 'true';
    setPrayerExpanded(!expanded);
  });

  // Entry form
  document.getElementById('entryForm').addEventListener('submit', saveEntry);
  document.getElementById('loadDate').addEventListener('click', loadSelectedDate);
  document.getElementById('blankForm').addEventListener('click', () => blankForm(false));
  document.getElementById('deleteDay').addEventListener('click', deleteDay);
  document.getElementById('pushToSheets').addEventListener('click', () => {
    const d = document.getElementById('pushToSheets').dataset.date || todayISO();
    const e = findDaily(d);
    if (e) pushEntryToSheets(e);
  });

  // ── Finance entry form ──
  seedFinanceDataIfNeeded();
  const curMonth = new Date().toISOString().slice(0,7);
  document.getElementById('finMonth').value = curMonth;

  EXP_DE_PARTS.forEach(f => { const el=document.getElementById(f); if(el) el.addEventListener('input', syncExpDETotal); });
  // TR: recompute € total whenever TL amounts or the rate change
  ['finTrMomTl','finTrOthersTl','finEurTryRate'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', updateTrDisplay);
  });
  document.getElementById('expDEToggleBtn').addEventListener('click', () => {
    const expanded = document.getElementById('expDEToggleBtn').getAttribute('aria-expanded') === 'true';
    setBreakdownExpanded('expDE', !expanded);
  });
  document.getElementById('finMonth').addEventListener('change', loadSelectedFinMonth);
  document.getElementById('finEntryForm').addEventListener('submit', saveFinEntry);
  document.getElementById('loadFinMonth').addEventListener('click', loadSelectedFinMonth);
  document.getElementById('blankFinForm').addEventListener('click', () => blankFinForm(false));
  document.getElementById('deleteFinMonth').addEventListener('click', deleteFinMonth);
  document.getElementById('pushFinToSheets').addEventListener('click', () => {
    const m = document.getElementById('pushFinToSheets').dataset.month || curMonth;
    const e = findFinByMonth(m);
    if (e) pushFinEntryToSheets(e);
  });
  loadSelectedFinMonth();

  // Nav — primary buttons carry data-view; the More toggle has none.
  document.querySelectorAll('.nav-btn').forEach(b =>
    b.addEventListener('click', () => { if (b.dataset.view) switchView(b.dataset.view); }));

  // "More ▾" dropdown holding the entry forms
  const moreBtn  = document.getElementById('navMoreBtn');
  const moreMenu = document.getElementById('navMoreMenu');
  if (moreBtn && moreMenu) {
    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = moreMenu.style.display !== 'none';
      moreMenu.style.display = open ? 'none' : 'block';
      moreBtn.setAttribute('aria-expanded', String(!open));
    });
    moreMenu.querySelectorAll('.nav-more-item').forEach(item =>
      item.addEventListener('click', () => switchView(item.dataset.view)));
    // click anywhere else closes the menu
    document.addEventListener('click', (e) => {
      if (!moreMenu.contains(e.target) && e.target !== moreBtn) {
        moreMenu.style.display = 'none';
        moreBtn.setAttribute('aria-expanded','false');
      }
    });
  }

  // Dashboard controls
  ['yearSelect','compareYearSelect','metricSelect','monthSelect'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', () => renderDashboard());
  });

  // Finance Dashboard controls (separate tab, own selectors)
  ['finDashYearSelect','finDashCompareSelect','finDashViewSelect'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', () => renderFinDashboard());
  });

  // History
  document.getElementById('historySearch').addEventListener('input', renderHistory);
  document.getElementById('historyTypeFilter').addEventListener('change', renderHistory);

  // Import — click
  const importZone = document.getElementById('importZone');
  const csvFile    = document.getElementById('csvFile');
  importZone.addEventListener('click', () => csvFile.click());
  csvFile.addEventListener('change', () => {
    const f = csvFile.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = e => importCsvText(e.target.result);
    r.readAsText(f,'UTF-8');
  });
  // Import — drag & drop
  importZone.addEventListener('dragover', e => { e.preventDefault(); importZone.classList.add('drag-over'); });
  importZone.addEventListener('dragleave', () => importZone.classList.remove('drag-over'));
  importZone.addEventListener('drop', e => {
    e.preventDefault(); importZone.classList.remove('drag-over');
    const f = e.dataTransfer.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = ev => importCsvText(ev.target.result);
    r.readAsText(f,'UTF-8');
  });

  // Finance Import — click + drag & drop
  const finImportZone = document.getElementById('finImportZone');
  const finCsvFile = document.getElementById('finCsvFile');
  finImportZone.addEventListener('click', () => finCsvFile.click());
  finCsvFile.addEventListener('change', () => {
    const f = finCsvFile.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = e => importFinCsvText(e.target.result);
    r.readAsText(f,'UTF-8');
  });
  finImportZone.addEventListener('dragover', e => { e.preventDefault(); finImportZone.classList.add('drag-over'); });
  finImportZone.addEventListener('dragleave', () => finImportZone.classList.remove('drag-over'));
  finImportZone.addEventListener('drop', e => {
    e.preventDefault(); finImportZone.classList.remove('drag-over');
    const f = e.dataTransfer.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = ev => importFinCsvText(ev.target.result);
    r.readAsText(f,'UTF-8');
  });

  // Export / clear
  document.getElementById('exportCsv').addEventListener('click', exportCsv);
  document.getElementById('exportFinCsv').addEventListener('click', exportFinCsv);
  document.getElementById('exportJson').addEventListener('click', exportJson);
  const jsonFile = document.getElementById('jsonFile');
  document.getElementById('importJsonBtn').addEventListener('click', () => jsonFile.click());
  jsonFile.addEventListener('change', () => {
    const f = jsonFile.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = e => importJsonText(e.target.result);
    r.readAsText(f, 'UTF-8');
    jsonFile.value = ''; // allow re-picking the same file
  });
  document.getElementById('clearAll').addEventListener('click', () => {
    if (!confirm('Clear ALL app data from this browser (Log + Finance)?')) return;
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(FIN_STORAGE_KEY);
    localStorage.removeItem('serkanFinanceSeeded_v2');
    toast('App data cleared','err');
    renderAll();
  });
  document.getElementById('clearDaily').addEventListener('click', () => {
    if (!confirm('Clear daily log only? Finance data will be kept.')) return;
    localStorage.removeItem(STORAGE_KEY);
    toast('Daily log cleared','err');
    renderAll();
  });
  document.getElementById('clearFinance').addEventListener('click', () => {
    if (!confirm('Clear finance data only? Daily log will be kept.')) return;
    localStorage.removeItem(FIN_STORAGE_KEY);
    localStorage.removeItem('serkanFinanceSeeded_v2');
    toast('Finance data cleared','err');
    renderAll();
  });

  // Sheets
  document.getElementById('saveSheetId').addEventListener('click', () => {
    const id = document.getElementById('sheetIdInput').value.trim();
    setSheetId(id);
    updateSheetUI();
    toast(id?'Script URL saved':'Script URL cleared', id?'ok':'info');
  });
  document.getElementById('pullFromSheets').addEventListener('click', () => pullFromSheets(false));
  document.getElementById('pullFromSheetsAll').addEventListener('click', () => pullFromSheets(true));
  document.getElementById('pullFromSheetsReplace').addEventListener('click', () => pullFromSheets(true, true));
  document.getElementById('pushNewToSheets').addEventListener('click', pushNewToSheets);
  document.getElementById('pushAllToSheets').addEventListener('click', pushAllToSheets);
  document.getElementById('pullFinFromSheets').addEventListener('click', () => pullFinFromSheets(false));
  document.getElementById('pullFinFromSheetsAll').addEventListener('click', () => pullFinFromSheets(true));
  document.getElementById('pullFinFromSheetsReplace').addEventListener('click', () => pullFinFromSheets(true, true));
  document.getElementById('pushNewFinToSheets').addEventListener('click', pushNewFinToSheets);
  document.getElementById('pushAllFinToSheets').addEventListener('click', pushAllFinToSheets);

  // Calendar
  seedCalendarIfNeeded();
  document.getElementById('calPrev').addEventListener('click', () => {
    calViewMonth--;
    if (calViewMonth < 1) { calViewMonth = 12; calViewYear--; }
    renderCalendar();
  });
  document.getElementById('calNext').addEventListener('click', () => {
    calViewMonth++;
    if (calViewMonth > 12) { calViewMonth = 1; calViewYear++; }
    renderCalendar();
  });
  document.getElementById('calToday').addEventListener('click', () => {
    calViewYear = new Date().getFullYear();
    calViewMonth = new Date().getMonth() + 1;
    renderCalendar();
  });
  document.getElementById('saveCalEvent').addEventListener('click', saveCalEvent);
  document.getElementById('clearCalEvent').addEventListener('click', clearCalEventForm);

  // Holiday year selector — current year + next 2 years
  const holYearSel = document.getElementById('holYear');
  const thisYear = new Date().getFullYear();
  [thisYear, thisYear+1, thisYear+2].forEach(y => {
    const o = document.createElement('option');
    o.value = y; o.textContent = y;
    holYearSel.appendChild(o);
  });
  holYearSel.value = thisYear;

  // Public holiday fetch buttons
  document.getElementById('fetchHolDE').addEventListener('click', () => fetchPublicHolidays('DE'));
  document.getElementById('fetchHolTR').addEventListener('click', () => fetchPublicHolidays('TR'));

  // School holidays CSV import
  const schoolZone = document.getElementById('schoolImportZone');
  const schoolFile = document.getElementById('schoolCsvFile');
  schoolZone.addEventListener('click', () => schoolFile.click());
  schoolFile.addEventListener('change', () => {
    const f = schoolFile.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = e => importSchoolHolidayCsv(e.target.result);
    r.readAsText(f, 'UTF-8');
  });
  schoolZone.addEventListener('dragover', e => { e.preventDefault(); schoolZone.classList.add('drag-over'); });
  schoolZone.addEventListener('dragleave', () => schoolZone.classList.remove('drag-over'));
  schoolZone.addEventListener('drop', e => {
    e.preventDefault(); schoolZone.classList.remove('drag-over');
    const f = e.dataTransfer.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = ev => importSchoolHolidayCsv(ev.target.result);
    r.readAsText(f, 'UTF-8');
  });

  // Patterns year selector
  document.getElementById('patternYearSelect')?.addEventListener('change', renderPatterns);
  document.getElementById('patCompMonths')?.addEventListener('change', renderPatternCompliance);
  document.getElementById('patDriveDays')?.addEventListener('change', renderPatternDrivers);
  document.getElementById('patNutDays')?.addEventListener('change', renderPatternNutrition);

  // ── Live Sheets Mode wiring ──
  const liveToggle = document.getElementById('liveModeToggle');
  const liveLog = document.getElementById('liveModeLog');
  if (liveToggle) {
    liveToggle.checked = LIVE_MODE;
    liveToggle.addEventListener('change', async () => {
      setLiveModePref(liveToggle.checked);
      updateLiveBadge();
      if (LIVE_MODE) {
        liveLog.textContent = 'Loading…';
        const ok = await loadLiveFromSheets();
        liveLog.textContent = ok
          ? `On — ${liveDailyData.length} daily + ${liveFinData.length} finance rows loaded (session only).`
          : 'On, but the initial load failed — tap Reload to try again.';
      } else {
        _woCache = null; liveDailyData = null; liveFinData = null;
        liveLog.textContent = 'Off — this device stores data normally.';
      }
      renderAll(false);
    });
  }
  const liveReload = document.getElementById('liveModeReload');
  if (liveReload) {
    liveReload.addEventListener('click', async () => {
      liveLog.textContent = 'Reloading…';
      const ok = await loadLiveFromSheets();
      liveLog.textContent = ok
        ? `✓ Refreshed — ${liveDailyData.length} daily + ${liveFinData.length} finance rows (session only).`
        : '✗ Reload failed — check connection.';
      if (ok) renderAll(false);
    });
  }

  // Boot — open on Dashboard (Option 3: smart default)
  ensureYearSelectors();
  updatePreview();
  updateSheetUI();
  updateLiveBadge();
  if (LIVE_MODE) {
    // This device prefers Live Mode — pull fresh before the first render
    // rather than showing an empty dashboard from an untouched localStorage.
    if (liveToggle) liveToggle.checked = true;
    if (liveLog) liveLog.textContent = 'Loading live data…';
    loadLiveFromSheets().then(ok => {
      if (liveLog) liveLog.textContent = ok
        ? `On — ${liveDailyData.length} daily + ${liveFinData.length} finance rows loaded (session only).`
        : 'On, but the initial load failed — tap Reload to try again.';
      loadSelectedDate();
      renderHistory();
      renderTodayReminder();
      renderDashboard();
    });
  } else {
    loadSelectedDate();
    renderHistory();
    renderTodayReminder();
    renderDashboard(); // Dashboard is now the default active view
  }
});

/* Show a reminder banner on Daily Entry if today or tomorrow has events */
function renderTodayReminder() {
  const today = new Date();
  const y = today.getFullYear(), m = today.getMonth()+1, d = today.getDate();
  const tomorrow = new Date(today); tomorrow.setDate(d+1);
  const ty = tomorrow.getFullYear(), tm = tomorrow.getMonth()+1, td = tomorrow.getDate();

  const todayEvents    = eventsOnDay(y, m, d);
  const tomorrowEvents = eventsOnDay(ty, tm, td);
  if (!todayEvents.length && !tomorrowEvents.length) return;

  const banner = document.createElement('div');
  banner.style.cssText = 'background:var(--accent-dim);border:1px solid rgba(14,165,233,0.2);border-radius:var(--radius);padding:10px 14px;margin-bottom:14px;font-size:13px;color:var(--text);line-height:1.8;';

  const parts = [];
  if (todayEvents.length) {
    parts.push('<strong>Today:</strong> ' + todayEvents.map(e => `${CAL_TYPES[e.type]?.icon||'📌'} ${e.name}`).join(' · '));
  }
  if (tomorrowEvents.length) {
    parts.push('<strong>Tomorrow:</strong> ' + tomorrowEvents.map(e => `${CAL_TYPES[e.type]?.icon||'📌'} ${e.name}`).join(' · '));
  }
  banner.innerHTML = parts.join('<br>');

  const firstPanel = document.getElementById('entry')?.querySelector('.panel');
  if (firstPanel) firstPanel.insertBefore(banner, firstPanel.firstChild);
}

/* ═══════════════════════════════════════════════════════════════
   PLACES + COUNTRIES  (life-in-places views, added build 30)
   Data lives here in-file (sourced from the Diary, not the daily CSV).
   To edit: update PLACES_DATA or COUNTRY_LIST below.
   ═══════════════════════════════════════════════════════════════ */
const PLACES_DATA = {"phys": {"2007": {"Turkey": 332, "Italy": 33}, "2008": {"Turkey": 225, "Italy": 141}, "2009": {"Turkey": 53, "Italy": 312}, "2010": {"Turkey": 40, "Italy": 325}, "2011": {"Turkey": 211, "Italy": 147, "Other": 7}, "2012": {"Turkey": 313, "Italy": 46, "USA": 7}, "2013": {"Turkey": 201, "Italy": 158, "Germany": 6}, "2014": {"Turkey": 57, "Italy": 305, "Other": 3}, "2015": {"Turkey": 131, "Italy": 227, "Other": 7}, "2016": {"Turkey": 203, "Italy": 163}, "2017": {"Turkey": 341, "Italy": 24}, "2018": {"Turkey": 334, "Italy": 31}, "2019": {"Turkey": 312, "Other": 6, "Italy": 47}, "2020": {"Turkey": 366}, "2021": {"Turkey": 363, "Italy": 2}, "2022": {"Turkey": 346, "Italy": 13, "Other": 6}, "2023": {"Turkey": 171, "USA": 156, "Italy": 21, "Germany": 11, "Other": 5}, "2024": {"USA": 289, "Turkey": 77}, "2025": {"USA": 151, "Germany": 214}, "2026": {"Germany": 181}, "1979-2006": {"Turkey": 9943}}, "life": {"Turkey": 14019, "Italy": 1995, "Other": 34, "USA": 603, "Germany": 412}};
const PLACES_COL = {Turkey:'#2e8b57',Italy:'#8c2f39',USA:'#4a6b9c',Germany:'#c9a227',Other:'#8b7fd6'};
const PLACES_ORDER = ['Turkey','Italy','USA','Germany','Other'];

/* Places data: from reference.json (Places_Days + Countries sheets) when loaded, else the baked-in copy.
   Countries you did not live in are folded into "Other" for the chart; the detail stays in the tooltip. */
function getPlacesData(){
  if(!REF || !REF.places || !REF.places.phys || !Object.keys(REF.places.phys).length){
    return {PHYS:PLACES_DATA.phys, LIFE:PLACES_DATA.life, ord:PLACES_ORDER, col:c=>PLACES_COL[c]||'#888', DET:{}, livedN:4};
  }
  const lived=new Set((REF.countries||[]).filter(c=>String(c.status).toLowerCase()==='lived').map(c=>c.name));
  if(!lived.size) PLACES_ORDER.forEach(c=>{ if(c!=='Other') lived.add(c); });
  const PHYS={}, DET={}, LIFE={};
  Object.entries(REF.places.phys).forEach(([y,rec])=>{
    PHYS[y]={}; const oth=[];
    Object.entries(rec).forEach(([c,n])=>{
      if(lived.has(c)) PHYS[y][c]=(PHYS[y][c]||0)+n;
      else { PHYS[y].Other=(PHYS[y].Other||0)+n; oth.push(c+' '+n); }
    });
    if(oth.length) DET[y]=oth.join(', ');
  });
  Object.values(PHYS).forEach(rec=>Object.entries(rec).forEach(([c,n])=>{LIFE[c]=(LIFE[c]||0)+n;}));
  const known=PLACES_ORDER.filter(c=>c!=='Other'&&lived.has(c));
  const extra=[...lived].filter(c=>!PLACES_ORDER.includes(c)).sort((x,y)=>(LIFE[y]||0)-(LIFE[x]||0));
  const ord=[...known,...extra,'Other'];
  const pal=['#d9822b','#3aa6a0','#b5547c','#7aa23f'];
  const col=c=>PLACES_COL[c]||pal[Math.max(0,extra.indexOf(c))%pal.length];
  return {PHYS,LIFE,ord,col,DET,livedN:lived.size};
}

function renderPlaces(){
  const PD=getPlacesData(), PHYS=PD.PHYS, LIFE=PD.LIFE, PORDER=PD.ord, PCOL=PD.col;
  const yleap=y=>(y%4===0&&(y%100!==0||y%400===0))?366:365;
  const totalDays=Object.values(LIFE).reduce((a,b)=>a+b,0);
  const order=PORDER.filter(c=>LIFE[c]);

  // stats
  document.getElementById('placesStats').innerHTML =
    `<div><span style="font-size:1.7rem;font-weight:700;color:#2e8b57">${(totalDays/365.25).toFixed(0)}</span><span style="color:var(--muted);font-size:12px;margin-left:5px">years recorded</span></div>`+
    `<div><span style="font-size:1.7rem;font-weight:700;color:#4a6b9c">${PD.livedN}</span><span style="color:var(--muted);font-size:12px;margin-left:5px">countries lived in</span></div>`;

  // lifetime strip
  const lb=document.getElementById('lifeBar'); lb.innerHTML='';
  order.forEach(c=>{
    const d=LIFE[c],pct=d/totalDays*100,yrs=(d/365.25).toFixed(1);
    const seg=document.createElement('div');
    seg.style.cssText=`background:${PCOL(c)};width:${pct}%;display:flex;align-items:center;justify-content:center;min-width:2px`;
    seg.innerHTML = pct>7?`<span style="font-size:11px;font-weight:700;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.4);white-space:nowrap;padding:0 4px">${c==='Other'?'':c+' · '}${yrs}y</span>`:'';
    seg.title=`${c}: ${yrs} years (${pct.toFixed(1)}%)`;
    lb.appendChild(seg);
  });
  document.getElementById('lifeLegend').innerHTML = order.map(c=>
    `<div style="display:flex;align-items:center;gap:6px"><span style="width:10px;height:10px;border-radius:3px;background:${PCOL(c)};display:inline-block"></span>${c} · <b style="color:var(--text)">${(LIFE[c]/365.25).toFixed(1)}</b> yr</div>`).join('');

  // per-year bars with collapsed opener
  const COLLAPSED='1979-2006';
  const yearKeys=Object.keys(PHYS).filter(k=>k!==COLLAPSED).map(Number).sort((a,b)=>a-b);
  const cols=[COLLAPSED,...yearKeys.map(String)];
  const W=1040,H=300,padL=8,padR=8,padB=22,padT=10;
  const unit=(W-padL-padR)/(yearKeys.length+2.2);
  const maxDays=366;
  let s='',xcur=padL;
  cols.forEach(key=>{
    const rec=PHYS[key], isCol=key===COLLAPSED;
    const slot=isCol?unit*2.2:unit;
    const barW=isCol?slot*0.86:Math.min(slot*0.74,22);
    const cx=xcur+slot/2;
    const denom=isCol?(rec.Turkey||1):maxDays;
    let acc=0;
    PORDER.forEach(c=>{
      const d=rec[c]||0; if(!d) return;
      const frac=d/denom, h=(H-padB-padT)*frac;
      const yTop=(H-padB)-((H-padB-padT)*(acc/denom))-h;
      s+=`<rect class="pbar" x="${cx-barW/2}" y="${yTop}" width="${barW}" height="${h}" fill="${PCOL(c)}" data-k="${key}" rx="1.5"/>`;
      acc+=d;
    });
    if(isCol){ s+=`<text x="${cx}" y="${H-padB+13}" text-anchor="middle" style="font-size:9px;fill:var(--muted);font-family:monospace">1979–2006</text>`; }
    else { const y=Number(key); if(y%5===0||key===cols[cols.length-1]) s+=`<text x="${cx}" y="${H-padB+13}" text-anchor="middle" style="font-size:9px;fill:var(--muted);font-family:monospace">${y}</text>`; }
    xcur+=slot;
  });
  const svg=document.getElementById('placesYearChart');
  svg.innerHTML=s;
  // simple title tooltips on bars
  svg.querySelectorAll('.pbar').forEach(b=>{
    const rec=PHYS[b.dataset.k];
    const txt=b.dataset.k==='1979-2006'
      ? `1979–2006 · Turkey ${(rec.Turkey/365.25).toFixed(0)} yr`
      : `${b.dataset.k}: `+PORDER.filter(c=>rec[c]).map(c=>`${c} ${rec[c]}d`).join(', ')+(PD.DET[b.dataset.k]?` (Other: ${PD.DET[b.dataset.k]})`:'');
    b.innerHTML=`<title>${txt}</title>`;
  });
  document.getElementById('placesFoot').textContent =
    'First wide bar collapses 27 unbroken years in Turkey; yearly detail begins in 2007 where the Italy deployments start. Each later bar ≈ 365 days. Tap a bar for its breakdown.';
}

/* ── Countries world map ── */
const COUNTRY_LIST = ["Turkey","Italy","Germany","USA","Greece","Czechia","Hungary","Austria","Slovenia","Croatia","France","Spain","England","Netherlands","San Marino","Monaco","Vatican","Slovakia","Liechtenstein","Luxembourg","Switzerland","Portugal","Canada","Russia","Belgium"];
const NAME2ISO={turkey:"TR",turkiye:"TR","türkiye":"TR",italy:"IT",italia:"IT",germany:"DE",deutschland:"DE",usa:"US","united states":"US","united states of america":"US",us:"US",greece:"GR",czechia:"CZ","czech republic":"CZ",hungary:"HU",austria:"AT",slovenia:"SI",croatia:"HR",france:"FR",spain:"ES","españa":"ES",england:"GB",uk:"GB","united kingdom":"GB","great britain":"GB",britain:"GB",netherlands:"NL",holland:"NL","san marino":"SM",monaco:"MC",vatican:"VA","vatican city":"VA","holy see":"VA",slovakia:"SK",liechtenstein:"LI",luxembourg:"LU",switzerland:"CH",schweiz:"CH",suisse:"CH",portugal:"PT",canada:"CA",russia:"RU","russian federation":"RU",belgium:"BE"};
const MICRO={SM:[1040,293],MC:[1014,295],VA:[1040,305],LI:[1024,273],LU:[1006,257]};
const CONTINENT={TR:'Asia/Europe',RU:'Europe/Asia',US:'N.America',CA:'N.America',IT:'Europe',DE:'Europe',GR:'Europe',CZ:'Europe',HU:'Europe',AT:'Europe',SI:'Europe',HR:'Europe',FR:'Europe',ES:'Europe',GB:'Europe',NL:'Europe',SM:'Europe',MC:'Europe',VA:'Europe',SK:'Europe',LI:'Europe',LU:'Europe',CH:'Europe',PT:'Europe',BE:'Europe'};
let _countriesRendered=false;
function renderCountries(){
  const isoOf=n=>NAME2ISO[n.trim().toLowerCase()]||null;
  const CL = (REF && Array.isArray(REF.countries) && REF.countries.length) ? REF.countries : COUNTRY_LIST.map(n=>({name:n,status:'Visited',note:''}));
  const CNAMES = CL.map(c=>c.name);
  const isoSet=new Set(); const unmatched=[];
  CNAMES.forEach(n=>{const c=isoOf(n); if(c)isoSet.add(c); else unmatched.push(n);});
  const svg=document.getElementById('worldMap');
  // reset + paint
  svg.querySelectorAll('path').forEach(p=>{ p.style.fill='#2a313c'; p.style.stroke='#0f1216'; p.style.strokeWidth='0.5'; });
  isoSet.forEach(iso=>{ const p=svg.querySelector('#'+iso); if(p){p.style.fill='#2e8b57';p.style.stroke='#3fa968';p.style.strokeWidth='0.6';} });
  const ml=document.getElementById('microLayer'); ml.innerHTML='';
  Object.entries(MICRO).forEach(([iso,[x,y]])=>{ if(isoSet.has(iso)){
    ml.innerHTML+=`<circle cx="${x}" cy="${y}" r="6" fill="none" stroke="#2e8b57" stroke-width="1.2" opacity="0.7"/><circle cx="${x}" cy="${y}" r="2.2" fill="#2e8b57" stroke="#fff" stroke-width="0.5"/>`;
  }});
  const conts=new Set(); isoSet.forEach(i=>(CONTINENT[i]||'').split('/').forEach(c=>conts.add(c)));
  document.getElementById('countriesStats').innerHTML =
    `<div><span style="font-size:1.7rem;font-weight:700;color:#2e8b57">${isoSet.size}</span><span style="color:var(--muted);font-size:12px;margin-left:5px">countries</span></div>`+
    `<div><span style="font-size:1.7rem;font-weight:700;color:#4a6b9c">${conts.size}</span><span style="color:var(--muted);font-size:12px;margin-left:5px">continents touched</span></div>`+
    `<div><span style="font-size:1.7rem;font-weight:700;color:#c9a227">${Math.round(isoSet.size/195*100)}</span><span style="color:var(--muted);font-size:12px;margin-left:5px">% of ~195</span></div>`;
  const micros=new Set(['SM','MC','VA','LI']);
  document.getElementById('countryChips').innerHTML = CL.filter(c=>isoOf(c.name)).map(c=>{
    const n=c.name, tiny=micros.has(isoOf(n));
    const note=c.note||'', short=note && note.length<=22 && !/fill in/i.test(note);
    const tip=_esc([c.status, note].filter(Boolean).join(' · '));
    return `<div title="${tip}" style="background:var(--surface);border:1px ${tiny?'dashed':'solid'} var(--border);border-radius:999px;padding:5px 12px;font-size:13px;color:${tiny?'var(--muted)':'var(--text)'};display:flex;align-items:center;gap:6px"><span style="width:8px;height:8px;border-radius:50%;background:#2e8b57"></span>${_esc(n)}${short?`<span style="color:var(--muted);font-size:11px">· ${_esc(note)}</span>`:''}</div>`;
  }).join('') + (unmatched.length?`<div style="font-size:12px;color:#f59e0b;padding:5px 4px">Not on the map (unknown name): ${_esc(unmatched.join(', '))}</div>`:'');
  _countriesRendered=true;
}

/* ═══════════════════════════════════════════════════════════════
   LIBRARY  (read-only view of the "Library v4" sheet, columns A–D · build 41)
   ═══════════════════════════════════════════════════════════════ */
let _libSort = { key: 'status', dir: 1 };
const _LIB_STATUS_ORDER = { 'reading': 0, 'to read': 1, 'completed': 2 };
function renderLibrary() {
  const host = document.getElementById('libraryBody');
  if (!host) return;
  if (!REF || !Array.isArray(REF.library)) {
    host.innerHTML = '<p style="color:var(--muted);font-size:13px">No library data loaded. Run <code>convert_all.py</code> and upload the generated <code>reference.json</code> next to <code>index.html</code>.</p>';
    document.getElementById('libraryControls').style.display = 'none';
    return;
  }
  document.getElementById('libraryControls').style.display = '';
  const all = REF.library;
  // genre dropdown (keep current selection)
  const gSel = document.getElementById('libGenre');
  if (gSel && gSel.options.length <= 1) {
    [...new Set(all.map(b => b.genre).filter(Boolean))].sort().forEach(g => gSel.add(new Option(g, g)));
  }
  const q = (document.getElementById('libSearch').value || '').trim().toLowerCase();
  const st = document.getElementById('libStatus').value;
  const ge = gSel ? gSel.value : '';
  let rows = all.filter(b =>
    (!st || b.status === st) && (!ge || b.genre === ge) &&
    (!q || (b.title + ' ' + b.author + ' ' + b.genre).toLowerCase().includes(q)));
  const k = _libSort.key, dir = _libSort.dir;
  rows = rows.map((b, i) => ({ b, i })).sort((x, y) => {
    let c;
    if (k === 'status') c = (_LIB_STATUS_ORDER[x.b.status.toLowerCase()] ?? 9) - (_LIB_STATUS_ORDER[y.b.status.toLowerCase()] ?? 9);
    else c = String(x.b[k] || '').localeCompare(String(y.b[k] || ''), undefined, { sensitivity: 'base' });
    return (c * dir) || (x.i - y.i);
  }).map(o => o.b);
  const counts = {};
  all.forEach(b => counts[b.status] = (counts[b.status] || 0) + 1);
  document.getElementById('libStats').textContent =
    `${all.length} books · ` + Object.entries(counts).map(([s, n]) => `${n} ${s}`).join(' · ') +
    (rows.length !== all.length ? ` — showing ${rows.length}` : '');
  const arrow = key => _libSort.key === key ? (_libSort.dir > 0 ? ' ▲' : ' ▼') : '';
  const badge = s => `<span class="lib-badge lib-${_esc(s.toLowerCase().replace(/\s+/g,'-'))}">${_esc(s)}</span>`;
  host.innerHTML = `<table class="lib-table"><thead><tr>
      <th data-k="title">Book${arrow('title')}</th><th data-k="author">Author${arrow('author')}</th>
      <th data-k="genre">Genre${arrow('genre')}</th><th data-k="status">Status${arrow('status')}</th></tr></thead><tbody>` +
    (rows.length ? rows.map(b => `<tr><td class="lib-title">${_esc(b.title)}</td><td>${_esc(b.author)}</td><td>${_esc(b.genre)}</td><td>${badge(b.status)}</td></tr>`).join('')
                 : '<tr><td colspan="4" style="color:var(--muted)">No books match.</td></tr>') + '</tbody></table>';
  host.querySelectorAll('th[data-k]').forEach(th => th.addEventListener('click', () => {
    const key = th.dataset.k;
    _libSort = { key, dir: _libSort.key === key ? -_libSort.dir : 1 };
    renderLibrary();
  }));
}
