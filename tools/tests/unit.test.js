// Unit tests for store.js (loaded as a classic script before this file). Run: tools\test.ps1 budget-buddy
const rich = () => ({
  version: DATA_VERSION,
  settings: { categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })), people: [{ id: 'p1', name: 'Anna' }],
    catsV: CATS_V },
  recurring: [
    { id: 'r1', name: 'Lön', type: 'income', amount: 3200000, category: 'salary', person: 'p1', start: '2026-01', end: null },
    { id: 'r2', name: 'Försäkring', type: 'expense', amount: 240000, category: 'other', person: null, start: '2026-02', end: '2026-12' },
    { id: 'r3', name: 'Spar', type: 'expense', amount: 400000, category: 'savings', person: null, start: '2026-01', end: null },
  ],
  oneOffs: [{ id: 'o1', month: '2026-11', name: 'Tandläkare', type: 'expense', amount: 95000, category: 'other', person: null }],
  adjustments: { '2026-11': { r2: 250000 } },
});

// ---- loadData: saved data is untrusted ----
T.test('loadData: skräp ger tom standarddata', () => {
  for (const bad of [null, 42, 'x', [], { settings: 'x', recurring: 'x' }]) T.eq(loadData(bad), emptyData());
});
T.test('loadData: giltig data behålls oförändrad', () => { const d = loadData(rich()); T.eq(loadData(JSON.parse(JSON.stringify(d))), d); });
T.test('loadData: ogiltiga poster släpps (belopp, id, typ, månad)', () => {
  const d = rich();
  d.recurring.push({ id: 'bad id!', name: 'x', type: 'expense', amount: 1, category: 'other', every: 1, start: '2026-01' },
    { id: 'neg', name: 'x', type: 'expense', amount: -5, category: 'other', every: 1, start: '2026-01' },
    { id: 'typ', name: 'x', type: 'hack', amount: 5, category: 'other', every: 1, start: '2026-01' },
    { id: 'mon', name: 'x', type: 'expense', amount: 5, category: 'other', every: 1, start: '2026-13' },
    { id: '__proto__', name: 'x', type: 'expense', amount: 5, category: 'other', every: 1, start: '2026-01' });
  T.eq(loadData(d).recurring.map((r) => r.id), ['r1', 'r2', 'r3']);
});
T.test('loadData: egna valutakurser borttagna – appens kurser gäller alltid (2026-12-23)', () => {
  const d = loadData({ ...rich(), settings: { ...rich().settings, rates: { USD: 1000, EUR: 1100, GBP: 1300, NOK: 100, DKK: 150 }, ratesDate: '2026-11-01', ratesOwn: true } });
  T.eq([d.settings.rates, d.settings.ratesDate, 'ratesOwn' in d.settings], [DEFAULT_RATES, RATES_DATE, false]);
  T.ok(!/rates/.test(exportText(d, '2026-12-23')), 'kurserna i exporten');
});

// ---- Month maths ----
T.test('addMonths över årsskifte', () => { T.eq(addMonths('2026-12', 1), '2027-01'); T.eq(addMonths('2026-01', -1), '2025-12'); });
T.test('applies: varje månad från start till slutmånad (v9)', () => {
  const r = loadData(rich()).recurring[1];
  T.eq(['2026-01', '2026-02', '2026-03', '2026-12', '2027-01'].map((m) => applies(r, m)), [false, true, true, true, false]);
  T.eq('every' in r, false);
});
T.test('rowsForMonth + totals: avvikelse, engångspost och sparande', () => {
  const t = totals(rowsForMonth(loadData(rich()), '2026-11'));
  T.eq(t, { income: 3200000, expense: 250000 + 400000 + 95000, savings: 400000, pre: 0, extra: 0, left: 3200000 - 745000 });
  { const d = loadData({ recurring: [{ id: 'p1', name: 'Aktier', type: 'expense', amount: 100000, category: 'savings', every: 1, start: '2026-01', pre: true }] });
    T.eq(totals(rowsForMonth(d, '2026-03')).left, 0); }
  { const d = loadData({ oneOffs: [{ id: 'p2', month: '2026-03', name: 'Aktier', type: 'expense', amount: 50000, category: 'savings', pre: true }] });
    T.eq(totals(rowsForMonth(d, '2026-03')).left, 0); }
  // v3 (2026-11-21): src – gamla pre blir 'pre', 'extra' minskar inte heller kvar, och båda följer med i backupen.
  { const d = loadData({ recurring: [{ id: 'p3', name: 'Aktier', type: 'expense', amount: 100000, category: 'savings', every: 1, start: '2026-01', pre: true }],
      oneOffs: [{ id: 'p4', month: '2026-03', name: 'Gåva', type: 'expense', amount: 50000, category: 'savings', src: 'extra' }] });
    T.eq(d.recurring[0].src, 'pre'); T.eq(d.oneOffs[0].src, 'extra');
    const t3 = totals(rowsForMonth(d, '2026-03')); T.eq(t3.left, 0); T.eq(t3.savings, 150000);
    const r = loadData(unpackData(JSON.parse(JSON.stringify(packData(d))))); T.eq(r.recurring[0].src, 'pre'); T.eq(r.oneOffs[0].src, 'extra'); }
});

// ---- Export/import (U5) ----
T.test('export → import ger identisk data', () => {
  const d = loadData(rich());
  const r = importText(exportText(d, '2026-11-09'));
  T.eq(r.data, d);
  T.eq(r.counts, { recurring: 3, oneOffs: 1 });
  T.eq(r.skipped, 0);
});
T.test('export är smal (nivå 1)', () => {
  const txt = exportText(loadData(rich()), '2026-11-09');
  T.ok(!/"every":\s*1,|"person":\s*null|"currency":\s*"SEK"|"catsV"|"end":\s*null/.test(txt), 'standardvärden i exporten');
  T.ok(/"type":\s*"i"/.test(txt), 'typ ska vara kodad');
  T.eq(JSON.parse(txt).app, 'budget-buddy');
});
T.test('export av tom data går att importera', () => { T.eq(importText(exportText(emptyData(), '2026-11-09')).data, emptyData()); });
T.test('import avvisar fel app, trasig JSON, tom text, för stor text, okänt format', () => {
  T.ok(importText(JSON.stringify({ app: 'follow-diet-tracker', format: 1, data: {} })).error);
  T.ok(importText('{"app":"budget-buddy"').error);
  T.ok(importText('   ').error);
  T.ok(/för lång/.test(importText('{"app":"budget-buddy","format":1,"data":{}}' + ' '.repeat(2000001)).error), 'storleksgränsen');
  T.ok(importText(JSON.stringify({ app: 'budget-buddy', format: 2, data: {} })).error);
  T.ok(importText(JSON.stringify({ app: 'budget-buddy', format: 1 })).error);
});
T.test('import av konstruerad text: bara giltiga poster, ingen förorening', () => {
  const r = importText(JSON.stringify({ app: 'budget-buddy', format: 1, data: {
    recurring: [{ id: '__proto__', name: 'x', type: 'e', amount: 1, category: 'other', start: '2026-01' },
      { id: 'ok', name: '<img src=x onerror=alert(1)>', type: 'e', amount: 100, category: 'other', start: '2026-01' },
      { id: 'neg', name: 'x', type: 'e', amount: -1, category: 'other', start: '2026-01' }],
    adjustments: { '__proto__': { ok: 5 } }, accounts: [{ id: '__proto__', name: 'x', pay: { amount: 5, from: '2026-01' } }] } }));
  T.eq(r.data.recurring.map((x) => x.id), ['ok']);
  T.eq(r.data.recurring[0].name, '<img src=x onerror=alert(1)>');
  T.eq(r.skipped, 3);   // två poster och kontot med ogiltigt id
  T.eq('accounts' in r.data, false);
  T.eq(({}).ok, undefined);
});
T.test('styr- och riktningstecken tas bort ur namn', () => {
  const d = loadData({ settings: { people: [{ id: 'p1', name: 'A‮na\u0007' }] }, accounts: [] });
  T.eq(d.settings.people[0].name, 'Ana');
});
T.test('export är kompakt (en rad) och gammal indragen export går att importera', () => {
  const txt = exportText(emptyData(), '2026-11-09');
  T.ok(!txt.includes('\n'), 'exporten har radbrytningar');
  T.eq(importText(JSON.stringify(JSON.parse(txt), null, 1)).data, emptyData());
});
T.test('exportdatum visas bara om det är ett datum', () => {
  const env = (e) => JSON.stringify({ app: 'budget-buddy', format: 1, exported: e, data: {} });
  T.eq(importText(env('2026-11-09')).exported, '2026-11-09');
  T.eq(importText(env('2026‮-11-0')).exported, '');
});

// ---- Papperskorg ----
T.test('papperskorg: post med avvikelser tas bort och återställs med dem', () => {
  const d = loadData(rich());
  trashItems(d, 'rec', ['r2'], '2026-11-14');
  T.eq(d.recurring.map((r) => r.id), ['r1', 'r3']);
  T.eq(d.adjustments, {});
  T.eq(d.trash.length, 1); T.eq(d.trash[0].adj, { '2026-11': 250000 });
  const back = loadData(JSON.parse(JSON.stringify(d)));
  T.eq(back.trash, d.trash, 'papperskorgen sparas och läses in igen');
  const r = restoreItem(back, 0);
  T.eq(r.id, 'r2'); T.eq(back.trash, []); T.eq(back.adjustments, { '2026-11': { r2: 250000 } });
});
T.test('papperskorg: engångspost', () => {
  const d = loadData(rich());
  trashItems(d, 'one', ['o1'], '2026-11-14');
  T.eq(d.oneOffs, []);
  T.eq(restoreItem(d, 0).id, 'o1'); T.eq(d.trash, []);
});
T.test('papperskorg: upptaget id får ett nytt, fullt ger fel', () => {
  const d = loadData(rich());
  trashItems(d, 'rec', ['r1'], '2026-11-14');
  d.recurring.push({ ...d.trash[0].rec });
  const r = restoreItem(d, 0);
  T.ok(r.id !== 'r1'); T.eq(d.recurring.filter((x) => x.name === 'Lön').length, 2);
  const f = loadData(rich());
  trashItems(f, 'rec', ['r1'], '2026-11-14');
  for (let i = 0; f.recurring.length < MAX_RECURRING; i++) f.recurring.push({ ...f.recurring[0], id: 'x' + i });
  T.ok(restoreItem(f, 0).error); T.eq(f.trash.length, 1);
});
T.test('papperskorg: rensas efter 30 dagar, skräp släpps', () => {
  const d = loadData(rich());
  trashItems(d, 'one', ['o1'], '2026-10-14'); trashItems(d, 'rec', ['r2'], '2026-10-16');
  T.eq(purgeTrash(d, '2026-11-14'), 1); T.eq(d.trash.length, 1);
  const bad = loadData({ ...rich(), trash: [null, { d: 'x', one: {} }, { d: '2026-11-01', rec: { id: 'bad id!' } }, { d: '2026-11-01' }] });
  T.eq(bad.trash, []);
});
T.test('papperskorg: följer inte med i exporten', () => {
  const d = loadData(rich()); trashItems(d, 'one', ['o1'], '2026-11-14');
  T.eq(importText(exportText(d, '2026-11-14')).data.trash, []);
});

T.test('sortering: poster, riktning och validering', () => {
  T.eq(loadData({ settings: { sort: 'n+' } }).settings.sort, 'n+');
  T.eq(loadData({ settings: { sort: 'z+' } }).settings.sort, 'a-');
  const d = loadData(rich()), name = (id) => catName2(d, id);
  function catName2(dd, id) { return dd.settings.categories.find((c) => c.id === id).name; }
  T.eq(sortItems(d.recurring, 'a-', name).map((r) => r.id), ['r1', 'r3', 'r2']);
  T.eq(sortItems(d.recurring, 'n+', name).map((r) => r.id), ['r2', 'r1', 'r3']);
  T.eq(sortItems(d.recurring, 's+', name).map((r) => r.id), ['r1', 'r3', 'r2']);
  T.eq(nextSort('a-', 'a'), 'a+'); T.eq(nextSort('a-', 'n'), 'n+'); T.eq(nextSort('n+', 'a'), 'a-');
  T.eq(importText(exportText(loadData({ ...rich(), settings: { ...rich().settings, sort: 'n+' } }), '2026-11-14')).data.settings.sort, 'a-', 'inte i exporten');
});
T.test('hemvaluta: changeHome räknar om alla belopp; följer med i exporten', () => {
  const d = loadData(rich());
  T.eq(d.settings.home, 'SEK');
  const e = changeHome(d, 'EUR');
  T.eq(e.settings.home, 'EUR');
  d.recurring.forEach((r, i) => T.eq(e.recurring[i].amount, Math.round(r.amount * 100 / DEFAULT_RATES.EUR)));
  T.eq(e.adjustments['2026-11'].r2, Math.round(250000 * 100 / DEFAULT_RATES.EUR));
  T.eq(changeHome(e, 'SEK').settings.home, 'SEK');
  T.eq(importText(exportText(e, '2026-11-15')).data.settings.home, 'EUR');
  T.eq(loadData({ settings: { home: 'XYZ' } }).settings.home, 'SEK', 'okänd valuta → SEK');
});
T.test('v9: sparkonton blir återkommande sparande, saldona försvinner', () => {
  const d = loadData({ version: 8, recurring: [{ id: 'i1', name: 'Lön', type: 'income', amount: 3000000, category: 'salary', start: '2026-01' }],
    accounts: [{ id: 'a1', name: 'Buffert', balances: { '2026-09': 1000000 }, pay: { amount: 200000, from: '2026-03', end: '2027-02' } },
      { id: 'a2', name: 'Barnen', balances: { '2026-09': 5 } }, { id: 'bad id', name: 'X', pay: { amount: 1, from: '2026-01' } }] });
  T.eq('accounts' in d, false);
  const s = d.recurring.find((r) => r.name === 'Buffert');
  T.eq([s.type, s.category, s.amount, s.start, s.end], ['expense', 'savings', 200000, '2026-03', '2027-02']);
  T.eq(d.recurring.length, 2);
  const t = monthTotals(d, '2026-11'); T.eq([t.savings, t.left], [200000, 2800000]);   // Efter räkningar som förut
  T.eq(loadData(d), d);
});

T.test('shiftMonths flyttar alla månader ett steg bakåt', () => {
  const d = loadData({ recurring: [{ id: 'r1abcdef', name: 'Hyra', type: 'expense', amount: 100, category: 'housing', every: 1, start: '2026-11', end: '2027-02' }],
    oneOffs: [{ id: 'o1abcdef', month: '2026-12', name: 'Resa', type: 'expense', amount: 5, category: 'other' }],
    adjustments: { '2026-12': { r1abcdef: 50 } } });
  shiftMonths(d, -1);
  T.eq([d.recurring[0].start, d.recurring[0].end, d.oneOffs[0].month, Object.keys(d.adjustments)[0]], ['2026-10', '2027-01', '2026-11', '2026-11']);
});


T.test('v7: lönedag och stängda månader borttagna', () => {
  const raw = { version: 6, settings: { payday: 25, startBalance: 100, startMonth: '2026-10' },
    recurring: [{ id: 'i1', name: 'Lön', type: 'income', amount: 3000000, category: 'salary', every: 1, start: '2026-10' }],
    oneOffs: [{ id: 'o1', month: '2026-11', name: 'Resa', type: 'expense', amount: 5000, category: 'other' }],
    adjustments: { '2026-11': { i1: 3100000 } }, closed: { '2026-10': 300000, '2026-11': -50000 }, carry: ['2026-10', '2026-11'],
    trash: [{ d: '2026-12-20', one: { id: 'o2', month: '2026-11', name: 'Gym', type: 'expense', amount: 30, category: 'other' } }] };
  const d = loadData(raw);
  T.eq([d.settings.payday, 'closed' in d, 'carry' in d], [25, false, false]);   // v10: lönedagen behålls
  // lönemånaden 2026-11 (25 nov – 24 dec, hette December) blir kalendermånaden december
  T.eq([d.recurring[0].start, Object.keys(d.adjustments), d.trash[0].one.month], ['2026-11', ['2026-12'], '2026-12']);
  const carry = d.oneOffs.filter((o) => o.name === 'Kvar från förra månaden').map((o) => [o.month, o.type, o.amount, o.category]);
  T.eq(carry, [['2026-12', 'income', 300000, 'income-other'], ['2027-01', 'expense', 50000, 'other']]);
  T.eq(d.oneOffs.find((o) => o.id === 'o1').month, '2026-12');
  T.eq(monthTotals(d, '2026-12').left, 3100000 - 5000);   // 2026-12-23: Kvar från förra månaden räknas inte in
  T.eq(loadData(d), d);                                               // flyttas bara en gång
  T.eq(loadData(unpackData(packData(d))).oneOffs.length, d.oneOffs.length);
  // gammal backup med lönedag läses in på samma sätt
  T.eq(importText(JSON.stringify({ app: EXPORT_APP, format: EXPORT_FORMAT, data: { ...raw, recurring: [{ ...raw.recurring[0], type: 'i' }] } })).data.recurring[0].start, '2026-11');
  // ifyllt för hand gick före det som följde med
  const hand = loadData({ ...raw, settings: {}, oneOffs: [{ id: 'oc', month: '2026-11', name: 'Kvar från förra månaden', type: 'income', amount: 120000, category: 'income-other' }] });
  T.eq(hand.oneOffs.filter((o) => o.month === '2026-11').map((o) => o.amount), [120000]);
  const now = new Date();
  T.eq(currentMonth(), `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);   // alltid kalendermånad
});
T.test('v9: Hur ofta borttaget – kostnad var 3:e månad blir engångsposter med sina justeringar', () => {
  const now = currentMonth(), m = (n) => addMonths(now, n);
  const d = loadData({ version: 8, recurring: [
    { id: 'q1', name: 'Försäkring', type: 'expense', amount: 300000, category: 'other', person: null, every: 3, start: m(-30), end: null },
    { id: 'y1', name: 'Bil', type: 'expense', amount: 500000, category: 'other', every: 12, start: m(-5), end: m(-1) },
    { id: 'm1', name: 'Hyra', type: 'expense', amount: 900000, category: 'home', every: 1, start: m(-5) },
    { id: 'i1', name: 'Lön', type: 'income', amount: 100, category: 'salary', every: 3, start: m(-5) }],
    adjustments: { [m(0)]: { q1: 350000 }, [m(-3)]: { q1: 0 } } });
  T.eq(d.recurring.map((r) => r.id), ['m1', 'i1']);                          // inkomster var redan varje månad
  const q = d.oneOffs.filter((o) => o.name === 'Försäkring').map((o) => [o.month, o.amount]);
  T.eq(q, [[m(-24), 300000], [m(-21), 300000], [m(-18), 300000], [m(-15), 300000], [m(-12), 300000], [m(-9), 300000],
    [m(-6), 300000], [m(0), 350000], [m(3), 300000], [m(6), 300000], [m(9), 300000], [m(12), 300000]]);   // 2 år bakåt, 1 år fram, 0 = hoppades över
  T.eq(d.oneOffs.filter((o) => o.name === 'Bil').map((o) => o.month), [m(-5)]);
  T.eq(Object.keys(d.adjustments), [], 'justeringarna ligger i engångsposterna');
  T.eq(new Set(d.oneOffs.map((o) => o.id)).size, d.oneOffs.length, 'unika id');
  T.eq(loadData(d), d);
});
T.test('v5/v9: export utan version uppgraderas vid import', () => {
  const p = { recurring: [{ id: 's1', name: 'Spar', type: 'e', amount: 100000, category: 'savings', start: '2026-01' }] };
  const d = loadData(unpackData(p));
  T.eq(d.recurring.map((r) => [r.name, r.amount, r.category]), [['Spar', 100000, 'savings']]);
});

T.test('v6: kategorin Försäkringskassan byter namn, ett eget namn behålls', () => {
  const cats = (name) => ({ version: 5, settings: { categories: [{ id: 'fk', name, type: 'income' }, { id: 'salary', name: 'Lön', type: 'income' }] } });
  T.eq(loadData(cats('Försäkringskassan')).settings.categories.find((c) => c.id === 'fk').name, 'Bidrag och ersättningar');
  T.eq(loadData(cats('FK')).settings.categories.find((c) => c.id === 'fk').name, 'FK');
});

T.test('kreditkort borttaget: kortposter blir vanliga kostnader, kategorin Kreditkort', () => {
  const r = { id: 'k1', name: 'Kort', type: 'expense', amount: 0, category: 'card', every: 1, start: '2025-01', card: true };
  const d = loadData({ recurring: [r], adjustments: { '2026-10': { k1: 550000 }, '2026-11': { k1: 440000 } } });
  T.eq(d.recurring[0].card, undefined);
  T.eq(d.recurring[0].amount, 440000);                          // senast ifyllda fakturan blir ordinarie
  T.eq(rowsForMonth(d, '2026-12')[0].amount, 440000);
  T.eq(rowsForMonth(d, '2026-10')[0].amount, 550000);           // ifyllda fakturor ligger kvar som justeringar
  T.eq(loadData({ recurring: [{ ...r, amount: 120000 }], adjustments: { '2026-11': { k1: 440000 } } }).recurring[0].amount, 120000);   // ordinarie belopp behålls
  T.eq(loadData(unpackData(JSON.parse(JSON.stringify(packData(d))))).recurring[0].amount, 440000);
  // äldre sparad data (catsV 2): Kreditkort läggs till, kortpost i Övrigt flyttas dit
  const old = loadData({ settings: { catsV: 2, categories: [{ id: 'home', name: 'Boende', type: 'expense' }, { id: 'other', name: 'Övrigt', type: 'expense' }] }, recurring: [{ ...r, category: 'other' }] });
  T.eq([old.settings.categories.some((c) => c.id === 'card'), old.recurring[0].category], [true, 'card']);
  // äldre backup med egna kategorier (utan catsV) får också Kreditkort
  const imp = loadData(unpackData({ settings: { categories: [{ id: 'home', name: 'Boende', type: 'e' }, { id: 'other', name: 'Övrigt', type: 'e' }] } }));
  T.eq(imp.settings.categories.some((c) => c.id === 'card'), true);
});

T.test('shiftMonths flyttar även papperskorgen', () => {
  const d = loadData({ recurring: [{ id: 'r1', name: 'Hyra', type: 'expense', amount: 100, category: 'home', start: '2026-11' }],
    trash: [{ d: '2026-11-20', rec: { id: 'r2', name: 'Gym', type: 'expense', amount: 30, category: 'other', start: '2026-11' }, adj: { '2026-12': 40 } }] });
  shiftMonths(d, -1);
  T.eq([d.trash[0].rec.start, Object.keys(d.trash[0].adj)[0]], ['2026-10', '2026-11']);
});
T.test('v9: tillverkad gammal backup migreras snabbt, id håller sig inom 40 tecken, papperskorgens kvartalspost släpps', () => {
  const t0 = Date.now();
  const rec = Array.from({ length: 21000 }, (_, i) => ({ id: 'x' + i, name: 'x', type: 'expense', amount: 0, category: 'other', every: 2, start: '1900-01' }));
  loadData({ version: 8, recurring: rec });
  T.ok(Date.now() - t0 < 1500, 'migreringen tog ' + (Date.now() - t0) + ' ms');
  const long = 'a'.repeat(40);
  const d = loadData({ version: 8, recurring: [{ id: long, name: 'Q', type: 'expense', amount: 5, category: 'other', every: 3, start: currentMonth() }],
    oneOffs: [{ id: ('o' + long).slice(0, 33) + currentMonth().replace('-', ''), month: '2026-01', name: 'krock', type: 'expense', amount: 1, category: 'other' }],
    trash: [{ d: '2026-12-20', rec: { id: 'tq', name: 'Kvartal', type: 'expense', amount: 9, category: 'other', every: 3, start: '2026-01' } },
      { d: '2026-12-20', rec: { id: 'tm', name: 'Gym', type: 'expense', amount: 9, category: 'other', every: 1, start: '2026-01' } }] });
  T.eq(d.oneOffs.filter((o) => o.name === 'Q').length, 5, 'id-krock får nytt giltigt id');
  T.eq(d.trash.map((t) => t.rec.id), ['tm']);
});

T.test('v10 lönedag: förval 25, gammal lönedag behålls, äldre data utan lönedag = kalendermånad (2026-12-23)', () => {
  T.eq(loadData({}).settings.payday, 25, 'ny data');
  T.eq(loadData({ version: 9, settings: {} }).settings.payday, 25, 'v9 utan lönedag');
  T.eq(loadData({ version: 9, settings: { payday: 27 } }).settings.payday, 27);
  T.eq(loadData({ version: 3, settings: {} }).settings.payday, 1, 'före lönedagen fanns');
  T.eq(loadData({ version: 10, settings: { payday: 31 } }).settings.payday, 25, 'ogiltig → förval');
  const d = loadData({ version: 9, settings: {}, recurring: [{ id: 'a', name: 'Hyra', type: 'expense', amount: 100, category: 'home', start: '2026-12' }] });
  T.eq(d.recurring[0].start, '2026-12', 'posterna flyttas inte');
  T.eq(unpackData(packData(loadData({ settings: { payday: 20 } }))).settings.payday, 20, 'följer med i backupen');
});
T.test('payMonth: perioden från lönedagen, helg och röd dag → bankdagen före', () => {
  const d = { settings: { payday: 25 } }, at = (s) => { const [y, m, dd] = s.split('-').map(Number); return payMonth(d, new Date(y, m - 1, dd)); };
  T.eq(at('2027-01-10'), '2026-12', '10 jan hör till December');
  T.eq(at('2026-12-22'), '2026-11', 'före lönen i december');
  T.eq(at('2026-12-23'), '2026-12', '25 dec röd dag, 24 julafton → lönen 23 dec');
  T.eq(at('2027-01-22'), '2026-12');
  T.eq(at('2027-01-25'), '2027-01', '25 jan 2027 är en måndag');
  T.eq(at('2026-10-23'), '2026-10', '25 okt 2026 söndag → fredag 23');
  T.eq(payMonth({ settings: { payday: 1 } }, new Date(2027, 0, 10)), '2027-01', 'lönedag 1 = kalendermånad');
  T.eq(payStart('2027-03', 25).getDate(), 25, '25 mars 2027 torsdag');
  T.eq(payStart('2027-12', 25).getDate(), 23, 'jul 2027: 24–26 dec stängt, 25 lör → 23');
  T.ok(!isBankDay(new Date(2027, 2, 26)) && !isBankDay(new Date(2027, 2, 29)), 'långfredag och annandag påsk 2027');
  T.ok(!isBankDay(new Date(2027, 5, 25)), 'midsommarafton 2027');
});
T.test('Kvar från förra månaden räknas inte in i månaden (2026-12-23)', () => {
  const d = loadData({ version: 10, settings: { payday: 1 }, recurring: [{ id: 'l', name: 'Lön', type: 'income', amount: 1000, category: 'salary', start: '2026-01' }],
    oneOffs: [{ id: 'k', month: '2026-12', name: 'Kvar från förra månaden', type: 'income', amount: 500, category: 'income-other' },
      { id: 'b', month: '2026-12', name: 'Bonus', type: 'income', amount: 200, category: 'income-other' }] });
  T.eq(monthTotals(d, '2026-12').income, 1200);
  T.eq(rowsForMonth(d, '2026-12').map((r) => r.name).sort(), ['Bonus', 'Lön']);
  T.eq(d.oneOffs.length, 2, 'posten finns kvar (visas överst)');
});
T.test('v11: utfall från kalendermånaderna flyttas en månad bakåt med lönedag (2026-12-23)', () => {
  const left = (o) => o.filter((x) => x.name === 'Kvar från förra månaden').map((x) => [x.month, x.amount]);
  const raw = (v, payday) => ({ version: v, settings: payday == null ? {} : { payday }, oneOffs: [
    { id: 'a', month: '2027-01', name: 'Kvar från förra månaden', type: 'income', amount: 374400, category: 'income-other' },
    { id: 'b', month: '2026-12', name: 'Kvar från förra månaden', type: 'income', amount: 420000, category: 'income-other' },
    { id: 'c', month: '2026-12', name: 'Resa', type: 'expense', amount: 100, category: 'other' }] });
  T.eq(left(loadData(raw(10, 25)).oneOffs), [['2026-11', 420000], ['2026-12', 374400]]);
  T.eq(left(loadData(raw(9)).oneOffs), [['2026-11', 420000], ['2026-12', 374400]], 'v9 utan lönedag = 25');
  T.eq(left(loadData(raw(10, 1)).oneOffs), [['2027-01', 374400], ['2026-12', 420000]], 'kalendermånader: oförändrat');
  const d = loadData(raw(10, 25));
  T.eq(left(loadData(d).oneOffs), [['2026-11', 420000], ['2026-12', 374400]], 'bara en gång');
  T.eq(d.oneOffs.find((o) => o.id === 'c').month, '2026-12', 'andra poster flyttas inte');
});
