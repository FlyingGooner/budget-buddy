// Budget buddy - storage: localStorage access, validation of saved data and month maths. See CLAUDE.md.
// Plain script (not a module): loaded before app.js, which uses these names.
// Amounts are integers in öre. Months are 'YYYY-MM'.
'use strict';

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) {
    try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; }
  },
};

// ---------- Limits ----------
const MAX_AMOUNT = 10000000000; // 100 000 000 kr in öre
const MAX_RECURRING = 500;
const MAX_ONEOFFS = 5000;
const MAX_PEOPLE = 10;
const MAX_ACCOUNTS = 20;
const MAX_BALANCES = 600;
const MAX_TRASH = 200;
const TRASH_DAYS = 30; // Papperskorg: removed items are kept this many days, then deleted for good
const EVERY = [1, 2, 3, 12];
// Currencies (v0.8.0; hemvaluta sedan v0.13). Rates = öre per 1 unit. Built-in defaults are ECB reference rates
// on RATES_DATE, written here by tools/update-rates.mjs (GitHub Action rates.yml, weekdays) – the app itself never fetches rates.
// The user can change them in Inställningar.
const CURRENCIES = ['SEK', 'USD', 'EUR', 'GBP', 'NOK', 'DKK'];
const DEFAULT_RATES = { USD: 1051, EUR: 1124, GBP: 1342, NOK: 105, DKK: 150 };
const RATES_DATE = '2026-12-24';
const MAX_RATE = 100000; // 1 000 kr per unit
const DATE_RE = /^(19|20)\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TYPES = ['income', 'expense'];

// ---------- Validators (saved data may be old, odd or tampered with) ----------
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const MONTH_RE = /^(19|20)\d{2}-(0[1-9]|1[0-2])$/; // 1900–2099: keeps string comparison of months valid
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const isMonth = (v) => typeof v === 'string' && MONTH_RE.test(v);
const isId = (v) => typeof v === 'string' && ID_RE.test(v) && v !== '__proto__';
const isAmount = (v) => Number.isInteger(v) && v >= 0 && v <= MAX_AMOUNT;
// Control and text-direction characters are dropped from names (misleading display, U5).
const CTRL_RE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u061C\u200E\u200F\u2028\u2029\u202A-\u202E\u2066-\u2069]/g;
const cleanName = (v, max = 60) => (typeof v === 'string' ? v.replace(CTRL_RE, '').trim().slice(0, max) : '');

// Categories are typed: income categories for income, expense categories for costs.
// 'other' (expense) and 'income-other' (income) always exist – fallbacks when a category is missing.
const FALLBACK_CAT = { expense: 'other', income: 'income-other' };
const DEFAULT_INCOME_CATEGORIES = [
  { id: 'salary', name: 'Lön', type: 'income' },
  { id: 'fk', name: 'Bidrag och ersättningar', type: 'income' },   // 2026-11-21: förr Försäkringskassan (krockade med postnamn)
  { id: 'child', name: 'Barnbidrag', type: 'income' },
  { id: 'pension', name: 'Pension', type: 'income' },
  { id: 'income-other', name: 'Övrig inkomst', type: 'income' },
];
const DEFAULT_EXPENSE_CATEGORIES = [
  { id: 'home', name: 'Boende', type: 'expense' },
  { id: 'transport', name: 'Transport', type: 'expense' },
  { id: 'insurance', name: 'Försäkring', type: 'expense' },
  { id: 'subs', name: 'Abonnemang', type: 'expense' },
  { id: 'loan', name: 'Lån', type: 'expense' },
  { id: 'household', name: 'Hushåll', type: 'expense' },
  { id: 'card', name: 'Kreditkort', type: 'expense' },   // CARD_CAT (2026-11-23): kreditkortsfakturor
  { id: 'savings', name: 'Sparande', type: 'expense' }, // SAVINGS_CAT: shown separately ("varav sparande")
  { id: 'other', name: 'Övrigt', type: 'expense' },
];
const DEFAULT_CATEGORIES = [...DEFAULT_INCOME_CATEGORIES, ...DEFAULT_EXPENSE_CATEGORIES];
const SAVINGS_CAT = 'savings';
const CARD_CAT = 'card';
const CATS_V = 3; // settings.catsV: one-time additions to older saved category lists (v2: "Sparande", v3: "Kreditkort")

// Dataversion (2026-11-21): loadData() kör MIGRATIONS i ordning från den sparade versionen och sparar alltid den senaste.
// Lägg en ny funktion här när fält byter betydelse; nya valfria fält behöver ingen (loadData fyller i standardvärden).
const DATA_VERSION = 11;
const MIGRATIONS = {
  // 1 → 2: sparkonton kan fyllas på av engångssparande (feeds kan peka på avvikelser), papperskorgen minns kontokopplingar.
  // Inga gamla fält ändrar betydelse, så inget behöver skrivas om.
  2: (d) => d,
  // 2 → 3: pre: true blir src: 'pre' (görs i srcOf, som också läser gamla backuper).
  3: (d) => d,
  // 3 → 4: sparande före lön och utöver lönen ligger på sparkontot (pre, deposits) i stället för som poster.
  4: (d) => {
    const accs = Array.isArray(d.accounts) ? d.accounts.filter(isObj) : [], drop = new Set();
    const src = (r) => (r.src === 'pre' || r.pre === true ? 'pre' : r.src === 'extra' ? 'extra' : null);
    for (const r of Array.isArray(d.recurring) ? d.recurring.filter(isObj) : []) {
      const a = src(r) && accs.find((x) => Array.isArray(x.feeds) && x.feeds.includes(r.id));
      if (!a) continue;
      const adj = isObj(d.adjustments) ? Object.keys(d.adjustments).sort().map((m) => d.adjustments[m]?.[r.id]).filter((v) => isAmount(v) && v > 0) : [];
      const amount = isAmount(r.amount) && r.amount > 0 ? r.amount : adj.length ? adj[adj.length - 1] : 0;   // ordinarie 0 + avvikelse: ta avvikelsen
      if (src(r) === 'pre' && amount && isMonth(r.start)) a.pre = { amount: (a.pre?.amount || 0) + amount, from: r.start };
      drop.add(r.id);
    }
    for (const o of Array.isArray(d.oneOffs) ? d.oneOffs.filter(isObj) : []) {
      const a = src(o) && accs.find((x) => Array.isArray(x.feeds) && x.feeds.includes(o.id));
      if (!a || !isMonth(o.month) || !isAmount(o.amount)) continue;
      a.deposits = { ...(isObj(a.deposits) ? a.deposits : {}), [o.month]: ((isObj(a.deposits) && a.deposits[o.month]) || 0) + o.amount };
      drop.add(o.id);
    }
    if (drop.size) {
      d = { ...d, recurring: (d.recurring || []).filter((r) => !drop.has(r?.id)), oneOffs: (d.oneOffs || []).filter((o) => !drop.has(o?.id)) };
      for (const a of accs) if (Array.isArray(a.feeds)) a.feeds = a.feeds.filter((x) => !drop.has(x));
    }
    return d;
  },
  // 4 → 5: sparande och sparkonto är samma sak. Återkommande sparposter från lönen (varje månad) blir kontots pay;
  // en post utan konto blir ett eget konto (utan saldo). Avvikande belopp per månad följer inte med.
  5: (d) => {
    const accs = Array.isArray(d.accounts) ? d.accounts.filter(isObj).map((a) => ({ ...a })) : [], drop = new Set();
    const cats = isObj(d.settings) && Array.isArray(d.settings.categories) ? d.settings.categories : null;
    const savingsCat = (c) => c === SAVINGS_CAT || (!cats && c === SAVINGS_CAT);
    for (const r of Array.isArray(d.recurring) ? d.recurring.filter(isObj) : []) {
      if (r.type !== 'expense' || !savingsCat(r.category) || r.src || r.pre === true || (r.every ?? 1) !== 1 || !isMonth(r.start) || !isId(r.id)) continue;
      let a = accs.find((x) => Array.isArray(x.feeds) && x.feeds.includes(r.id));
      if (!a) { if (accs.length >= MAX_ACCOUNTS) continue; a = { id: 'a' + String(r.id).slice(-10), name: r.name, balances: {}, feeds: [] }; accs.push(a); }
      const adj = isObj(d.adjustments) ? Object.keys(d.adjustments).sort().map((m) => d.adjustments[m]?.[r.id]).filter((v) => isAmount(v) && v > 0) : [];
      const amount = isAmount(r.amount) && r.amount > 0 ? r.amount : adj.length ? adj[adj.length - 1] : 0;
      if (!amount) continue;
      const end = isMonth(r.end) ? r.end : null;
      a.pay = a.pay && isObj(a.pay) ? { amount: a.pay.amount + amount, from: a.pay.from < r.start ? a.pay.from : r.start } : { amount, from: r.start, ...(end ? { end } : {}) };
      drop.add(r.id);
    }
    if (!drop.size) return d;
    for (const a of accs) if (Array.isArray(a.feeds)) a.feeds = a.feeds.filter((x) => !drop.has(x));
    return { ...d, accounts: accs, recurring: d.recurring.filter((r) => !drop.has(r?.id)) };
  },
  // 5 → 6: standardkategorin Försäkringskassan heter Bidrag och ersättningar (krockade med postnamn). Bara om namnet är orört.
  6: (d) => {
    if (!isObj(d.settings) || !Array.isArray(d.settings.categories)) return d;
    const categories = d.settings.categories.map((c) => (isObj(c) && c.id === 'fk' && c.name === 'Försäkringskassan' ? { ...c, name: 'Bidrag och ersättningar' } : c));
    return { ...d, settings: { ...d.settings, categories } };
  },
  // 6 → 7 (2026-12-23): Lönedag och Stäng månad borttagna. Flytten till kalendermånader och "Kvar från förra månaden"
  // görs i loadData (oldPayday, carried), som också läser gamla backuper.
  7: (d) => d,
  // 7 → 8 (2026-12-23): sparkonton bara i hemvalutan, utan sparmål, före lön, insättningar och dolda konton. Omräkningen görs
  // i loadData; en export före v8 utan currency betyder SEK (packData skrev inte ut SEK), från v8 hemvalutan.
  8: (d) => d,
  // 8 → 9 (2026-12-23): förenklat som en Excel-flik per månad. (1) Hur ofta borttaget: allt återkommande gäller varje
  // månad. En kostnad var 2:a, 3:e eller 12:e månad blir engångsposter i sina månader (två år bakåt, ett år framåt från
  // nu, med månadens justering). (2) Sparkonton borttagna: sparandet från lönen blir en återkommande kostnad i kategorin
  // Sparande med kontots namn. Saldona försvinner.
  9: (d) => {
    const rec = Array.isArray(d.recurring) ? d.recurring.slice(0, MAX_RECURRING).filter(isObj) : [];   // taket först: begränsar arbetet
    const ones = Array.isArray(d.oneOffs) ? d.oneOffs.slice(0, MAX_ONEOFFS).filter(isObj) : [];
    const adjs = isObj(d.adjustments) ? d.adjustments : {};
    const taken = new Set([...rec, ...ones].map((x) => x.id));
    const uid = (base) => { let id = base, i = 2; while (taken.has(id)) { const n = '-' + i++; id = base.slice(0, 40 - n.length) + n; } taken.add(id); return id; };
    const now = currentMonth(), lo = addMonths(now, -24), hi = addMonths(now, 12), keep = [];
    // Sparkontona först, så att de inte klipps bort av MAX_RECURRING.
    for (const a of Array.isArray(d.accounts) ? d.accounts.slice(0, MAX_ACCOUNTS).filter(isObj) : []) {
      const p = a.pay;
      if (!isObj(p) || !isAmount(p.amount) || !p.amount || !isMonth(p.from) || !isId(a.id)) continue;
      keep.push({ id: uid(('s' + a.id).slice(0, 40)), name: a.name, type: 'expense', amount: p.amount, category: SAVINGS_CAT, person: null,
        start: p.from, end: isMonth(p.end) && p.end >= p.from ? p.end : null });
    }
    for (const r of rec) {
      const every = r.every ?? 1;
      if (every === 1 || !EVERY.includes(every) || r.type !== 'expense' || !isMonth(r.start) || !isId(r.id)) { keep.push(r); continue; }
      const last = isMonth(r.end) && r.end < hi ? r.end : hi;
      // första månaden i takt som är ≥ lo – aldrig en loop från år 1900
      const skip = r.start < lo ? Math.ceil((monthIndex(lo) - monthIndex(r.start)) / every) * every : 0;
      for (let m = addMonths(r.start, skip); m <= last && ones.length < MAX_ONEOFFS; m = addMonths(m, every)) {
        const a = isObj(adjs[m]) && Object.hasOwn(adjs[m], r.id) ? adjs[m][r.id] : r.amount;
        if (!isAmount(a) || !a) continue;
        ones.push({ id: uid(('o' + r.id).slice(0, 33) + m.replace('-', '')), month: m, name: r.name, type: r.type, amount: a,
          category: r.category, person: r.person ?? null, ...(r.src ? { src: r.src } : {}) });
      }
    }
    // Papperskorgen: en borttagen kostnad som inte gällde varje månad skulle bli månatlig vid återställning – släpps.
    const trash = Array.isArray(d.trash) ? d.trash.filter((t) => !(isObj(t) && isObj(t.rec) && (t.rec.every ?? 1) !== 1 && t.rec.type === 'expense')) : d.trash;
    return { ...d, recurring: keep, oneOffs: ones, accounts: [], trash };
  },
  // 9 → 10 (2026-12-23): Lönedag tillbaka (settings.payday, förval 25). En period heter efter lönemånaden: December =
  // 25 dec – 24 jan. Nycklarna flyttas inte – det som låg i december ligger kvar där. Sätts i loadData.
  10: (d) => d,
  // 10 → 11 (2026-12-23): utfall ("Kvar från förra månaden") som fylldes i med kalendermånader (v9–v10) hör till lönen
  // före: det som var kvar den 24 dec är utfallet för novembers lön (25 nov – 22 dec), inte decembers. Med lönedag flyttas
  // de en månad bakåt; finns redan ett utfall där behålls det.
  11: (d) => {
    const pay = isObj(d.settings) && Number.isInteger(d.settings.payday) ? d.settings.payday : 25;
    if (!(d.version === 9 || d.version === 10) || pay <= 1 || !Array.isArray(d.oneOffs)) return d;
    const isLeft = (o) => isObj(o) && o.name === LEFT_NAME && isMonth(o.month);
    const taken = new Set(), ones = [];
    for (const o of [...d.oneOffs].sort((a, b) => (isLeft(a) && isLeft(b) ? (a.month < b.month ? -1 : 1) : 0))) {
      if (!isLeft(o)) { ones.push(o); continue; }
      const m = addMonths(o.month, -1);
      if (taken.has(m)) continue;
      taken.add(m); ones.push({ ...o, month: m });
    }
    return { ...d, oneOffs: ones };
  },
};
function migrate(d) {
  let v = Number.isInteger(d.version) && d.version >= 1 ? d.version : DATA_VERSION;   // utan version (t.ex. papperskorgens poster) = redan aktuell
  if (v > DATA_VERSION) return d;   // nyare app har sparat – läs det vi känner igen
  while (v < DATA_VERSION) d = MIGRATIONS[++v](d);
  return d;
}

function emptyData() {
  return {
    version: DATA_VERSION,
    settings: { categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })), people: [], catsV: CATS_V,
      rates: { ...DEFAULT_RATES }, ratesDate: RATES_DATE, payday: 25, sort: 'a-', home: 'SEK' },
    recurring: [],
    oneOffs: [],
    adjustments: {},
    trash: [],
  };
}

// Sparandets källa (v3, 2026-11-21): saknas = från lönen (en kostnad som lämnar kontot), 'pre' = dras före lönen
// (aldrig på kontot), 'extra' = utöver lönen, t.ex. en gåva direkt till sparkontot. Bara på kostnader i kategorin Sparande.
const SAVING_SRC = ['pre', 'extra'];
const srcOf = (r, category) => {
  if (r.type !== 'expense' || category !== SAVINGS_CAT) return {};
  const src = SAVING_SRC.includes(r.src) ? r.src : r.pre === true ? 'pre' : null;   // pre: true = äldre data (v1–v2)
  return src ? { src } : {};
};

function loadData(d) {
  const out = emptyData();
  if (!isObj(d)) return out;
  const v0 = Number.isInteger(d.version) ? d.version : DATA_VERSION;   // utan version = aktuell (som migrate)
  // Data från före v9 med lönedag (nyckeln 2026-11 hette December) flyttas en månad framåt, som när Lönedag togs bort
  // (v7–v9); lönedagen behålls nu. Data sparad i v9/v10 flyttas aldrig.
  const oldPayday = v0 < 9 && isObj(d.settings) && Number.isInteger(d.settings.payday) && d.settings.payday > 1 && d.settings.payday <= 28;
  d = migrate(d);
  // Lönedag (v10, 2026-12-23): 1–28, förval 25. Data från före v7 utan lönedag hade kalendermånader (= 1). En gammal
  // lönedag behålls: nyckeln 2026-11 var då 25 nov – 24 dec, och det är den fortfarande (heter nu November efter lönen).
  // 2026-12-23: Stäng månad borttagen. Kvar som följde med till nästa månad blir en vanlig avvikelse där, så att gamla
  // månader visar samma belopp som förut.
  const carried = isObj(d.closed) && Array.isArray(d.carry) ? d.carry.filter((m) => isMonth(m) && Number.isInteger(d.closed[m]) && d.closed[m] && Math.abs(d.closed[m]) <= MAX_AMOUNT) : [];
  if (carried.length) {
    const ones = Array.isArray(d.oneOffs) ? d.oneOffs : [];
    const add = carried.map((m) => ({ id: 'carry' + m.replace('-', ''), month: addMonths(m, 1), name: 'Kvar från förra månaden', type: d.closed[m] > 0 ? 'income' : 'expense',
      amount: Math.abs(d.closed[m]), category: d.closed[m] > 0 ? 'income-other' : 'other', person: null }))
      .filter((c) => !ones.some((o) => isObj(o) && o.month === c.month && o.name === c.name));   // ifyllt för hand gick före
    d = { ...d, oneOffs: [...ones, ...add] };
  }

  // Settings
  const s = isObj(d.settings) ? d.settings : {};
  if (Array.isArray(s.categories)) {
    const seen = new Set();
    const cats = s.categories.filter(isObj)
      .map((c) => ({ id: isId(c.id) ? c.id : '', name: cleanName(c.name, 40), type: c.type === 'income' ? 'income' : 'expense' }))
      .filter((c) => c.id && c.name && !seen.has(c.id) && seen.add(c.id));
    if (cats.length) {
      // Older data had only expense categories: add the default income categories.
      if (!cats.some((c) => c.type === 'income')) cats.unshift(...DEFAULT_INCOME_CATEGORIES.filter((c) => !seen.has(c.id)).map((c) => ({ ...c })));
      // v2: add "Sparande" once (before "Övrigt"); not re-added if the user removes it later.
      const v = Number.isInteger(s.catsV) ? s.catsV : 1;
      if (v < 2 && !seen.has(SAVINGS_CAT)) {
        const i = cats.findIndex((c) => c.id === 'other');
        cats.splice(i < 0 ? cats.length : i, 0, { id: SAVINGS_CAT, name: 'Sparande', type: 'expense' });
      }
      // v3 (2026-11-23): "Kreditkort" en gång (före Sparande/Övrigt); kortposter i Övrigt flyttas dit.
      if (v < 3 && !seen.has(CARD_CAT)) {
        const i = cats.findIndex((c) => c.id === SAVINGS_CAT || c.id === 'other');
        cats.splice(i < 0 ? cats.length : i, 0, { id: CARD_CAT, name: 'Kreditkort', type: 'expense' });
        if (Array.isArray(d.recurring)) d = { ...d, recurring: d.recurring.map((r) => (isObj(r) && r.card === true && r.category === 'other' ? { ...r, category: CARD_CAT } : r)) };
      }
      out.settings.categories = cats.slice(0, 60);
    }
  }
  for (const [type, id] of Object.entries(FALLBACK_CAT)) {
    const fb = out.settings.categories.find((c) => c.id === id);
    if (fb) fb.type = type;
    else out.settings.categories.push({ ...DEFAULT_CATEGORIES.find((c) => c.id === id) });
  }
  const catType = new Map(out.settings.categories.map((c) => [c.id, c.type]));
  const cat = (v, type) => (catType.get(v) === type ? v : FALLBACK_CAT[type]);
  // 2026-12-23: startsaldo (startBalance, startMonth) borttaget.
  if (isSort(s.sort)) out.settings.sort = s.sort;
  if (Number.isInteger(s.payday) && s.payday >= 1 && s.payday <= 28) out.settings.payday = s.payday;
  else if (v0 < 7) out.settings.payday = 1;
  if (CURRENCIES.includes(s.home)) out.settings.home = s.home; // v0.13 (2026-11-15): hemvaluta, alla belopp utom sparkonton är i den
  // 2026-12-23: egna valutakurser borttagna – appens inbyggda kurser (DEFAULT_RATES) gäller alltid.
  // People (optional): who an item belongs to. null = gemensamt.
  if (Array.isArray(s.people)) {
    const seenP = new Set();
    out.settings.people = s.people.filter(isObj)
      .map((p) => ({ id: isId(p.id) ? p.id : '', name: cleanName(p.name, 30) }))
      .filter((p) => p.id && p.name && !seenP.has(p.id) && seenP.add(p.id)).slice(0, MAX_PEOPLE);
  }
  const personIds = new Set(out.settings.people.map((p) => p.id));
  const person = (v) => (personIds.has(v) ? v : null);

  // Recurring items
  const ids = new Set();
  if (Array.isArray(d.recurring)) {
    for (const r of d.recurring.slice(0, MAX_RECURRING)) {
      if (!isObj(r) || !isId(r.id) || ids.has(r.id) || !TYPES.includes(r.type) || !isAmount(r.amount) || !isMonth(r.start)) continue;
      const name = cleanName(r.name);
      if (!name) continue;
      const end = isMonth(r.end) && r.end >= r.start ? r.end : null;
      ids.add(r.id);
      // 2026-12-23: kreditkortsfunktionen borttagen – kortposter blir vanliga kostnader. Utan ordinarie belopp (0)
      // blir den senast ifyllda fakturan det ordinarie beloppet, så att kommande månader inte visar 0.
      let amount = r.amount;
      if (r.card === true && r.type === 'expense' && amount === 0 && isObj(d.adjustments)) {
        const last = Object.keys(d.adjustments).filter((m) => isMonth(m) && isObj(d.adjustments[m]) && isAmount(d.adjustments[m][r.id])).sort().pop();
        if (last) amount = d.adjustments[last][r.id];
      }
      out.recurring.push({ id: r.id, name, type: r.type, amount, category: cat(r.category, r.type), person: person(r.person),
        start: r.start, end, ...srcOf(r, cat(r.category, r.type)) }); // alltid varje månad (v9); src: varifrån sparandet kommer (se SAVING_SRC)
    }
  }
  const recIds = new Set(out.recurring.map((r) => r.id));

  // One-off deviations
  if (Array.isArray(d.oneOffs)) {
    for (const o of d.oneOffs.slice(0, MAX_ONEOFFS)) {
      if (!isObj(o) || !isId(o.id) || ids.has(o.id) || !isMonth(o.month) || !TYPES.includes(o.type) || !isAmount(o.amount)) continue;
      const name = cleanName(o.name);
      if (!name) continue;
      ids.add(o.id);
      out.oneOffs.push({ id: o.id, month: o.month, name, type: o.type, amount: o.amount, category: cat(o.category, o.type), person: person(o.person),
        ...srcOf(o, cat(o.category, o.type)) });
    }
  }

  // Adjustments: { month: { recurringId: amount } }
  if (isObj(d.adjustments)) {
    for (const [m, map] of Object.entries(d.adjustments)) {
      if (!isMonth(m) || !isObj(map)) continue;
      const clean = {};
      for (const [id, a] of Object.entries(map)) if (recIds.has(id) && isAmount(a)) clean[id] = a;
      if (Object.keys(clean).length) out.adjustments[m] = clean;
    }
  }
  // 2026-12-23 (v9): sparkonton borttagna – sparandet är en vanlig kostnad i kategorin Sparande.
  // Papperskorg (v0.13): [{ d: removed date, rec | one: the item, adj?: { month: amount } for rec }]. Each entry is
  // validated like live data (same settings), so a restored item is always valid. Not in the export.
  if (Array.isArray(d.trash)) {
    for (const t of d.trash.slice(-MAX_TRASH)) {
      if (!isObj(t) || typeof t.d !== 'string' || !DATE_RE.test(t.d)) continue;
      const adj = {};
      if (isObj(t.rec) && isObj(t.adj)) for (const [m, a] of Object.entries(t.adj)) if (isMonth(m)) adj[m] = { [t.rec.id]: a };
      const sub = loadData({ settings: isObj(d.settings) ? { ...d.settings, payday: undefined } : d.settings, recurring: isObj(t.rec) ? [t.rec] : [], oneOffs: isObj(t.one) ? [t.one] : [],
        adjustments: adj });
      const e = sub.recurring[0] ? { d: t.d, rec: sub.recurring[0] } : sub.oneOffs[0] ? { d: t.d, one: sub.oneOffs[0] } : null;
      if (!e) continue;
      if (e.rec) { const a = {}; for (const [m, map] of Object.entries(sub.adjustments)) a[m] = map[e.rec.id]; if (Object.keys(a).length) e.adj = a; }
      out.trash.push(e);
    }
  }
  // v0.6.0: "paid" (bocka av betalt) removed – old d.paid is dropped here and disappears on the next save.
  if (oldPayday) shiftMonths(out, 1);   // lönemånader → samma namn som förut (papperskorgen flyttas med här)
  return out;
}

// ---------- Sortering (Poster) ----------
// settings.sort = kolumn + riktning ("a-" = belopp fallande). A new column starts in its natural direction
// (SORT_ASC: A–Ö and earliest first); the same column again flips it. A UI choice: not in the export.
const SORTS = { a: 'Belopp', n: 'Namn', c: 'Kategori', s: 'Start' };
const SORT_ASC = ['n', 'c', 's'];
const isSort = (v) => typeof v === 'string' && v.length === 2 && Object.hasOwn(SORTS, v[0]) && '+-'.includes(v[1]);
const nextSort = (cur, k) => k + (cur[0] === k ? (cur[1] === '+' ? '-' : '+') : SORT_ASC.includes(k) ? '+' : '-');
// A sorted copy of recurring items. catName gives a category's name. Ties: name A–Ö.
function sortItems(items, spec, catName) {
  const k = spec[0], dir = spec[1] === '+' ? 1 : -1, sv = (a, b) => a.localeCompare(b, 'sv');
  const cmp = { a: (x, y) => x.amount - y.amount, n: (x, y) => sv(x.name, y.name), c: (x, y) => sv(catName(x.category), catName(y.category)),
    s: (x, y) => (x.start < y.start ? -1 : x.start > y.start ? 1 : 0) }[k];
  return [...items].sort((x, y) => dir * cmp(x, y) || sv(x.name, y.name));
}

// ---------- Papperskorg ----------
// Moves items to the trash (recurring with their month adjustments). kind: 'rec' | 'one'. Mutates d.
const TRASH_KEY = { rec: 'recurring', one: 'oneOffs' }, TRASH_MAX = { rec: MAX_RECURRING, one: MAX_ONEOFFS };
function trashItems(d, kind, ids, today) {
  const set = new Set(ids), key = TRASH_KEY[kind];
  for (const x of d[key].filter((x) => set.has(x.id))) {
    const e = { d: today, [kind]: x };
    if (kind === 'rec') {
      const adj = {};
      for (const [m, map] of Object.entries(d.adjustments)) if (Object.hasOwn(map, x.id)) { adj[m] = map[x.id]; delete map[x.id]; if (!Object.keys(map).length) delete d.adjustments[m]; }
      if (Object.keys(adj).length) e.adj = adj;
    }
    d.trash.push(e);
  }
  d[key] = d[key].filter((x) => !set.has(x.id));
  if (d.trash.length > MAX_TRASH) d.trash.splice(0, d.trash.length - MAX_TRASH);
}
// Puts trash entry i back. Returns the item, or { error } when a limit is reached. A taken id gets a new one.
function restoreItem(d, i) {
  const e = d.trash[i]; if (!e) return { error: 'Finns inte längre.' };
  const kind = e.rec ? 'rec' : 'one', key = TRASH_KEY[kind], max = TRASH_MAX[kind];
  if (d[key].length >= max) return { error: `Max ${max} – ta bort något först.` };
  const x = { ...e[kind] };
  const taken = new Set([...d.recurring, ...d.oneOffs].map((y) => y.id));
  if (taken.has(x.id)) x.id = newId().slice(-10);
  d[key].push(x);
  if (e.adj) for (const [m, a] of Object.entries(e.adj)) (d.adjustments[m] ||= {})[x.id] = a;
  d.trash.splice(i, 1);
  return x;
}
// Deletes entries older than TRASH_DAYS. Returns how many.
function purgeTrash(d, today) {
  const t = new Date(today + 'T00:00:00'); t.setDate(t.getDate() - TRASH_DAYS);
  const limit = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  const n = d.trash.length;
  d.trash = d.trash.filter((e) => e.d > limit);
  return n - d.trash.length;
}

// ---------- Export/import as text (U5, shared standard: format level 1 = slim JSON in an envelope) ----------
const EXPORT_APP = 'budget-buddy';
const EXPORT_FORMAT = 1;
const MAX_IMPORT_CHARS = 2000000;

// Full data → slim: no default values or empty fields, type as "i"/"e". Input is always validated data.
function packData(d) {
  const s = d.settings, out = {}, set = {};
  const t = (type) => (type === 'income' ? 'i' : 'e');
  if (JSON.stringify(s.categories) !== JSON.stringify(DEFAULT_CATEGORIES)) { set.categories = s.categories.map((c) => ({ id: c.id, name: c.name, type: t(c.type) })); set.catsV = s.catsV; }
  if (s.people.length) set.people = s.people.map((p) => ({ id: p.id, name: p.name }));
  if (s.home !== 'SEK') set.home = s.home;
  if (s.payday !== 25) set.payday = s.payday;
  out.version = DATA_VERSION;   // v5: så att en gammal backup kan uppgraderas vid import
  if (Object.keys(set).length) out.settings = set;
  const item = (r) => {
    const o = { id: r.id, name: r.name, type: t(r.type), amount: r.amount, category: r.category };
    if (r.person) o.person = r.person;
    if (r.src) o.src = r.src;   // varifrån sparandet kommer följer med i backupen
    return o;
  };
  if (d.recurring.length) out.recurring = d.recurring.map((r) => Object.assign(item(r), { start: r.start }, r.end ? { end: r.end } : {}));
  if (d.oneOffs.length) out.oneOffs = d.oneOffs.map((o) => ({ month: o.month, ...item(o) }));
  if (Object.keys(d.adjustments).length) out.adjustments = d.adjustments;
  return out;
}

// Slim → full shape. Builds new objects from known keys only; loadData() then validates everything.
// every, closed, carry, payday och accounts finns bara i äldre exporter (läses av migrate/loadData).
function unpackData(p) {
  if (!isObj(p)) return null;
  const type = (v) => (v === 'i' ? 'income' : v === 'e' ? 'expense' : null);
  const list = (v) => (Array.isArray(v) ? v.filter(isObj) : []);
  const s = isObj(p.settings) ? p.settings : {};
  const settings = { catsV: Number.isInteger(s.catsV) ? s.catsV : Array.isArray(s.categories) ? 2 : CATS_V, home: s.home, payday: s.payday };
  if (Array.isArray(s.categories)) settings.categories = list(s.categories).map((c) => ({ id: c.id, name: c.name, type: type(c.type) }));
  if (Array.isArray(s.people)) settings.people = list(s.people).map((x) => ({ id: x.id, name: x.name }));
  const item = (r) => ({ id: r.id, name: r.name, type: type(r.type), amount: r.amount, category: r.category, person: r.person ?? null, src: r.src, pre: r.pre === true });
  return {
    version: Number.isInteger(p.version) ? p.version : 1,   // export utan version = före v5 – uppgraderas i loadData
    settings,
    recurring: list(p.recurring).map((r) => ({ ...item(r), every: r.every ?? 1, ...(r.card === true ? { card: true } : {}), start: r.start, end: r.end ?? null })),
    oneOffs: list(p.oneOffs).map((o) => ({ ...item(o), month: o.month })),
    adjustments: isObj(p.adjustments) ? p.adjustments : {},
    closed: isObj(p.closed) ? p.closed : {},
    carry: Array.isArray(p.carry) ? p.carry : [],
    accounts: list(p.accounts).map((a) => ({ id: a.id, name: a.name, pay: a.pay })),   // v9: bara sparandet från lönen läses (blir en post)
  };
}

function exportText(d, today) {
  return JSON.stringify({ app: EXPORT_APP, format: EXPORT_FORMAT, exported: today, data: packData(d) });   // compact: the file and the text box hold the same text
}

// Text → { data, counts, skipped } or { error }. Nothing is saved here; the caller confirms first.
function importText(text) {
  if (typeof text !== 'string' || !text.trim()) return { error: 'Klistra in en exporterad text först.' };
  if (text.length > MAX_IMPORT_CHARS) return { error: 'Texten är för lång (max 2 MB).' };
  let env;
  try { env = JSON.parse(text); } catch { return { error: 'Texten är inte en giltig export (trasig JSON). Kopiera hela texten igen.' }; }
  if (!isObj(env) || env.app !== EXPORT_APP) return { error: 'Texten kommer inte från Budget buddy.' };
  if (env.format !== EXPORT_FORMAT) return { error: 'Okänt exportformat – uppdatera appen och försök igen.' };
  const raw = unpackData(env.data);
  if (!raw) return { error: 'Exporten saknar data.' };
  const data = loadData(raw);
  const n = (k) => data[k].length;
  const inCount = raw.recurring.length + raw.oneOffs.length + raw.accounts.filter((a) => isObj(a.pay)).length;   // v9: konton med sparande blir poster
  return { data, counts: { recurring: n('recurring'), oneOffs: n('oneOffs') },
    skipped: Math.max(0, inCount - n('recurring') - n('oneOffs')), exported: typeof env.exported === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(env.exported) ? env.exported : '' };
}

// ---------- Month maths ----------
// Hemvaluta (2026-11-15). Kurser är öre per enhet (SEK = 100). Belopp i hemvalutan; sparkonton har egen valuta.
const rateOf = (d, c) => (c === 'SEK' ? 100 : d.settings.rates[c]);
const convert = (d, v, from, to) => (from === to ? v : Math.round((v * rateOf(d, from)) / rateOf(d, to)));
// Flytta alla månader n steg (2026-11-18): när lönedag slås på/av byter budgetmånaderna namn ("November" = 25 okt–24 nov
// har nyckeln 2026-10). Flyttas datan med behåller posterna sina månadsnamn. Muterar d.
function shiftMonths(d, n) {
  const sh = (m) => (isMonth(m) ? addMonths(m, n) : m);
  const keys = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [sh(k), v]));
  for (const r of d.recurring) { r.start = sh(r.start); if (r.end) r.end = sh(r.end); }
  for (const o of d.oneOffs) o.month = sh(o.month);
  d.adjustments = keys(d.adjustments);
  // 2026-11-23: även papperskorgen – annars hamnar den en månad fel.
  for (const t of d.trash || []) {
    if (t.rec) { t.rec.start = sh(t.rec.start); if (t.rec.end) t.rec.end = sh(t.rec.end); }
    if (t.one) t.one.month = sh(t.one.month);
    if (t.adj) t.adj = keys(t.adj);
  }
}
// Byter hemvaluta och räknar om alla belopp (poster, engångsposter, justeringar, papperskorg) med kurserna.
// Belopp som blir för stora begränsas till MAX_AMOUNT.
// Returnerar ny, validerad data.
function changeHome(d, to) {
  if (!CURRENCIES.includes(to) || d.settings.home === to) return d;
  const from = d.settings.home, c = (v) => Math.max(-MAX_AMOUNT, Math.min(MAX_AMOUNT, convert(d, v, from, to)));
  const x = JSON.parse(JSON.stringify(d));
  x.settings.home = to;
  for (const r of x.recurring) r.amount = c(r.amount);
  for (const o of x.oneOffs) o.amount = c(o.amount);
  for (const m of Object.values(x.adjustments)) for (const k of Object.keys(m)) m[k] = c(m[k]);
  for (const t of x.trash) { if (t.rec) t.rec.amount = c(t.rec.amount); if (t.one) t.one.amount = c(t.one.amount); if (t.adj) for (const k of Object.keys(t.adj)) t.adj[k] = c(t.adj[k]); }
  return loadData(x);
}

function monthIndex(m) { const [y, mo] = m.split('-').map(Number); return y * 12 + (mo - 1); }
function addMonths(m, n) {
  const i = monthIndex(m) + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
}
function currentMonth() {
  const d = new Date();
  const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  return m;   // kalendermånaden; perioden med lönedag ger payMonth()
}

// ---------- Lönedag (v10, 2026-12-23) ----------
// Bankdag i Sverige: inte lördag, söndag eller röd dag då banker har stängt (nyårsdagen, trettondagen, långfredagen,
// annandag påsk, 1 maj, Kristi himmelfärd, nationaldagen, midsommarafton, julafton, juldagen, annandag jul, nyårsafton).
function easterSunday(y) {   // gregoriansk (Meeus/Jones/Butcher)
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mo - 1, da);
}
function isBankDay(x) {
  const wd = x.getDay(), mo = x.getMonth() + 1, da = x.getDate(), y = x.getFullYear();
  if (wd === 0 || wd === 6) return false;
  if ([[1, 1], [1, 6], [5, 1], [6, 6], [12, 24], [12, 25], [12, 26], [12, 31]].some(([a, b]) => a === mo && b === da)) return false;
  if (mo === 6 && wd === 5 && da >= 19 && da <= 25) return false;   // midsommarafton
  const e = easterSunday(y), off = Math.round((new Date(y, mo - 1, da) - e) / 864e5);
  return off !== -2 && off !== 1 && off !== 39;   // långfredagen, annandag påsk, Kristi himmelfärd
}
// Dagen perioden m börjar: lönedagen i m, eller bankdagen före om den är helg eller röd dag. Lönedag 1 = den 1:a.
function payStart(m, pay) {
  const [y, mo] = m.split('-').map(Number), x = new Date(y, mo - 1, pay);
  if (pay > 1) for (let i = 0; i < 10 && !isBankDay(x); i++) x.setDate(x.getDate() - 1);
  return x;
}
// Perioden (nyckel) som dagen hör till: den vars lönedag senast har varit.
function payMonth(d, today = new Date()) {
  const pay = d && d.settings && Number.isInteger(d.settings.payday) ? d.settings.payday : 1;
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const m = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}`;
  if (pay === 1) return m;
  if (day >= payStart(addMonths(m, 1), pay)) return addMonths(m, 1);   // t.ex. lönedag 2 jan som flyttas till december
  return day < payStart(m, pay) ? addMonths(m, -1) : m;
}

// Does a recurring item apply in month m?
function applies(r, m) {
  return m >= r.start && (!r.end || m <= r.end);   // v9: alltid varje månad
}

// "Kvar från förra månaden" (ifyllt med ✎ Fyll i vad som blev kvar) sparas som en engångspost i nästa månad men räknas
// inte in där (2026-12-23, önskemål): månaden ska visa sin egen ekonomi. Det visas bara som raden Kvar från … överst.
const LEFT_NAME = 'Kvar från förra månaden';
// All rows for a month: recurring (with any adjustment) + one-offs.
function rowsForMonth(data, m) {
  const adj = data.adjustments[m] || {};
  const rows = [];
  for (const r of data.recurring) {
    if (!applies(r, m)) continue;
    const adjusted = Object.hasOwn(adj, r.id);
    rows.push({ id: r.id, kind: 'rec', name: r.name, type: r.type, category: r.category, person: r.person, src: r.src || null,
      amount: adjusted ? adj[r.id] : r.amount, base: r.amount, adjusted });
  }
  for (const o of data.oneOffs) {
    if (o.month !== m || o.name === LEFT_NAME) continue;
    rows.push({ id: o.id, kind: 'one', name: o.name, type: o.type, category: o.category, person: o.person, src: o.src || null,
      amount: o.amount, base: o.amount, adjusted: false });
  }
  return rows;
}

// savings = the part of expense in the "Sparande" category (still counted as expense: it leaves the account).
// pre = sparande före lönen, extra = sparande utöver lönen: båda räknas som sparat men lämnar aldrig lönekontot,
// så de minskar inte Kvar. Sparande från lönen är en vanlig kostnad.
function totals(rows) {
  let income = 0, expense = 0, savings = 0, pre = 0, extra = 0;
  for (const r of rows) {
    if (r.type === 'income') income += r.amount;
    else { expense += r.amount; if (r.category === SAVINGS_CAT) { savings += r.amount; if (r.src === 'pre') pre += r.amount; if (r.src === 'extra') extra += r.amount; } }
  }
  return { income, expense, savings, pre, extra, left: income - expense + pre + extra };
}

function monthTotals(d, m) {
  const t0 = totals(rowsForMonth(d, m));
  return { ...t0, costs: t0.expense - t0.pre - t0.extra };   // costs: allt som lämnar lönekontot
}




function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
