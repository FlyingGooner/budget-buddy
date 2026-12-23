// Budget buddy – Månad + raddialogen. Vanligt skript (delar globalt scope med app.js), laddas i ordningen i index.html.
// ---------- Month view ----------
function rowLabel(r) {
  const bits = [r.kind === 'rec' ? 'återkommande' : 'engång'];   // 2026-12-23: bara i skärmläsartexten, inga ↻ ★ ✎
  if (r.adjusted) bits.push('justerad denna månad');
  return bits.join(', ');
}

// Markeringsläget (2026-12-23): sel = Set med "rec:id" / "one:id", null = av. Tryck länge på en rad (knappen Markera flera borttagen 2026-12-23).
let sel = null, pressTimer = null, pressed = false;
const selKey = (r) => `${r.kind === 'rec' ? 'rec' : 'one'}:${r.id}`;
function startSel(r) {
  if (!sel) { sel = new Set(); layerOpened('sel', endSel); }
  if (r) sel.add(selKey(r));
  renderMonth();
}
function endSel() { if (!sel) return; sel = null; layerClosed('sel'); renderMonth(); }
// grouped = raden står under sin kategori: kategorin upprepas inte i underraden (2026-12-23, polering).
function monthRow(r, grouped = false) {
  const li = el('li', { class: 'row' }), on = sel && sel.has(selKey(r));
  // 2026-12-23 (polering): Gemensamt är förval och upprepas inte på varje rad – bara en person skrivs ut.
  const sub = grouped ? (hasPeople() && r.person ? personName(r.person) : '') : subLine(r);
  li.append(el('button', { type: 'button', class: 'row-main' + (on ? ' picked' : ''),
    'aria-label': sel ? `${r.name}, ${kr(r.amount)}` : `${r.name}, ${kr(r.amount)}, ${rowLabel(r)}. Ändra`,
    ...(sel ? { 'aria-pressed': on ? 'true' : 'false' } : {}),
    on: {
      click: () => {
        if (pressed) { pressed = false; return; }   // långt tryck har redan markerat raden
        if (!sel) { openRowDialog(r); return; }
        const k = selKey(r);
        if (sel.has(k)) sel.delete(k); else sel.add(k);
        renderMonth();
      },
      pointerdown: () => { clearTimeout(pressTimer); pressed = false; if (!sel) pressTimer = setTimeout(() => { pressed = true; startSel(r); }, CONFIG.longPressMs); },
      pointerup: () => clearTimeout(pressTimer), pointerleave: () => clearTimeout(pressTimer), pointercancel: () => clearTimeout(pressTimer),
      contextmenu: (e) => { if (pressed || sel) e.preventDefault(); },
    } },
    sel ? el('span', { class: 'sel-box', 'aria-hidden': 'true', text: on ? '✓' : '' }) : null,
    el('span', { class: 'row-name' }, el('span', { text: r.name }), sub ? el('span', { class: 'row-sub', text: sub }) : null),
    el('span', { class: 'amount', text: kr(r.amount) })));
  return li;
}

function renderMonth() {
  $('month-title').replaceChildren(...monthTitle(month));
  // Markeringsläget: raden under korten visar antal och Ta bort i stället för Lägg till.
  $('add-pair').hidden = !!sel; $('sel-bar').hidden = !sel;
  if (sel) { $('sel-count').textContent = sel.size === 1 ? '1 markerad' : `${sel.size} markerade`; $('sel-delete').disabled = !sel.size; fillMove(); }
  $('tab-month').classList.toggle('selecting', !!sel);
  // 2026-11-18: störst belopp först, lika belopp i bokstavsordning – samma ordning i alla kort och i Alla poster.
  const rows = rowsForMonth(data, month).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'sv'));
  const t = monthTotals(data, month);

  const income = rows.filter((r) => r.type === 'income');
  // 2026-11-21: sparande från lönen är en kostnad och står bland kostnaderna (kategorin Sparande); före och utöver lönen inte.
  const expense = rows.filter((r) => r.type === 'expense' && !(r.category === SAVINGS_CAT && r.src));

  // Nothing at all this month: one welcoming card instead of three empty ones.
  const blank = !rows.length;
  $('income-card').hidden = $('expense-card').hidden = blank;
  if (blank) {
    const any = data.recurring.length || data.oneOffs.length;
    const step = (n, text) => el('li', {}, el('span', { class: 'step-n', text: n }), el('span', { text }));
    fill($('summary'),
      el('h2', { text: any ? 'Inget den här månaden' : 'Kom igång' }),
      any ? el('p', { class: 'muted', text: 'Inga poster gäller den här månaden. Lägg till en avvikelse nedan eller gå till innevarande månad.' })
        : el('ol', { class: 'steps' },
          step('1', 'Lägg in nettolönen och andra inkomster.'),
          step('2', 'Lägg in räkningarna – hyra, el, försäkringar …'),
          step('3', 'Se vad som blir kvar varje månad – och hur mycket du sparar.')),
      // 2026-11-18: posterna börjar först nästa månad – erbjud att flytta dem hit.
      any && month === activeMonth() && rowsForMonth(data, addMonths(month, 1)).length ? el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'btn filled', text: `Börja posterna i ${monthLabel(month).toLowerCase()}`,
          on: { click: () => withUndo('Posterna flyttades en månad bakåt', () => { shiftMonths(data, -1); data = loadData(data); }) } })) : null,
      el('div', { class: 'actions' },
        any ? el('button', { type: 'button', class: 'btn tonal', text: 'Till innevarande månad', on: { click: () => setMonth(activeMonth()) } })
          : el('button', { type: 'button', class: 'btn filled', text: 'Lägg till inkomst', on: { click: () => focusAdd('income') } })));
    return;
  }

  const pct = t.income ? Math.min(100, Math.round((t.expense / t.income) * 100)) : (t.expense ? 100 : 0);
  const barFill = el('div', { class: 'bar-fill' + (t.left < 0 ? ' over' : '') });
  barFill.style.width = pct + '%'; // CSSOM, allowed by CSP
  // Mer synligt (2026-11-17): fördelning av inkomsten (kostnader / sparande / kvar), jämförelse med förra månaden, saldo.
  // 2026-12-23: jämförelsen med förra månaden (▲/▼ mot …) borttagen på användarens begäran.
  const savPay = t.savings - (t.pre || 0) - (t.extra || 0);   // bara sparande från lönen syns i stapeln (2026-11-21)
  const base = Math.max(t.income, t.costs, 1);
  const seg = (cls, v, label) => { const x = el('span', { class: 'seg ' + cls, title: label }); x.style.width = Math.max(0, (v / base) * 100) + '%'; return x; };
  const leftWord = 'Efter räkningar';
  shownLeft = t.left;   // för uppräkningen vid månadsbyte (changeMonth)
  const legend = (cls, label) => el('span', { class: 'lgd' }, el('span', { class: 'dot ' + cls }), label);
  // 2026-12-23 (önskemål): det som blev kvar fylls i och visas i månaden själv och följer inte med till nästa
  // (raden Kvar från … överst borttagen). Sparas som förut under nästa månad (LEFT_NAME), som inte räknar in den.
  const outLeft = leftEntry(addMonths(month, 1));
  const stop = (fn) => (e) => { e.preventDefault(); e.stopPropagation(); fn(); };   // knapparna ligger i rubriken (summary)
  // 2026-12-23 (önskemål): Utfall står till höger om Efter räkningar – planerat och verkligt bredvid varandra. Tryck för att
  // fylla i eller ändra (innevarande och tidigare månader).
  const nextPay = payDay() > 1 ? monthName(addMonths(month, 1)) + 'lönen' : 'nästa lön';
  const outBox = month <= activeMonth() ? el('button', { type: 'button', class: 'sum-out' + (outLeft ? '' : ' empty'),
    'aria-label': outLeft ? `Utfall: ${kr(signedLeft(outLeft), true)} kvar dagen före ${nextPay}${t.left > 0 ? ` (${Math.round((signedLeft(outLeft) / t.left) * 100)} % av efter räkningar)` : ''}. Ändra` : `Fyll i utfall: kvar på kontot dagen före ${nextPay}`,
    on: { click: stop(() => openLeftDialog()) } },
    // Liten knapp i samma rad som beloppet: "Utfall +3 744 kr", eller bara "Utfall" innan det är ifyllt (2026-12-23; ingen penna).
    el('span', { class: 'sum-out-l', text: 'Utfall' }),
    outLeft ? el('span', { class: 'sum-out-n ' + (signedLeft(outLeft) < 0 ? 'neg' : ''), text: kr(signedLeft(outLeft), true) }) : null,
    // 2026-12-23 (önskemål): utfallet i procent av Efter räkningar – hur stor del av det planerade som blev kvar.
    outLeft && t.left > 0 ? el('span', { class: 'sum-out-p', text: `${Math.round((signedLeft(outLeft) / t.left) * 100)} %` }) : null) : null;
  fill($('summary'), fold('kvar', [
    el('h2', { text: leftWord }),
    el('div', { class: 'big-row' }, el('p', { class: 'big ' + (t.left < 0 ? 'neg' : 'pos'), text: kr(t.left, true) }), outBox),
    // 2026-11-18: beloppen står i korten nedan – här bara stapeln och färgernas namn.
    el('div', { class: 'segbar', role: 'img', 'aria-label': `Av inkomsten: kostnader ${kr(t.costs - savPay)}, sparande ${kr(savPay)}, ${leftWord.toLowerCase()} ${kr(Math.max(0, t.left))}` },
      seg('s-exp', t.costs - savPay, 'Kostnader'), seg('s-sav', savPay, 'Sparande'), seg('s-left', Math.max(0, t.left), leftWord)),
    el('div', { class: 'lgds' }, legend('s-exp', 'Kostnader'), savPay ? legend('s-sav', 'Sparande') : null,
      t.left > 0 ? legend('s-left', leftWord) : null),
    ],
    perPerson(rows)));

  // Empty card: one quiet line with a text link to Poster (like follow-diet-tracker), not a big button.
  const emptyMsg = (text, label, type) => el('p', { class: 'empty-line muted' }, text + ' ',
    el('button', { type: 'button', class: 'link', text: label, on: { click: () => focusAdd(type) } }));

  const costs = t.costs;      // allt som lämnar lönekontot, sparande från lönen inräknat
  // 2026-11-21: inkomster och kostnader i samma kort, två rader som fälls ut var för sig.
  fill($('income-card'), fold('inc',
    el('h2', { class: 'split' }, el('span', {}, 'Inkomster ', el('small', { class: 'netto', text: '(netto)' })), el('span', { text: kr(t.income) })),
    income.length ? el('ul', { class: 'list' }, income.map((r) => monthRow(r)))
      : emptyMsg('Inga inkomster den här månaden.', 'Lägg till', 'income')),
    fold('exp',
    el('h2', { class: 'split' }, el('span', { text: 'Kostnader' }),
      el('span', { text: kr(costs) })),   // hopfällt: bara summan (2026-11-21)
    expense.length ? expenseGroups(expense)
      : emptyMsg('Inga kostnader den här månaden.', 'Lägg till', 'expense')));   // 2026-12-23 runda 4: raden Sparat i månaden borttagen (sparandet syns som kategorin Sparande)
  $('expense-card').hidden = true;
}

// Vad blev kvar (2026-12-23): skrivs in i månaden och blir avvikelsen "Kvar från förra månaden" (inkomst; underskott =
// kostnad i Övrigt) i nästa månad. Bara en sådan per månad.
const monthName = (m) => new Intl.DateTimeFormat('sv-SE', { month: 'long' }).format(toDate(m));
// "novembers lön", "mars lön" (genitiv: inget extra s efter s).
const salaryOf = (m) => { const n = monthName(m); return `${n.endsWith('s') ? n : n + 's'} lön`; };
const leftEntry = (m) => data.oneOffs.find((o) => o.month === m && o.name === LEFT_NAME) || null;
const signedLeft = (o) => (o.type === 'income' ? o.amount : -o.amount);
// 2026-12-23: m = månaden det blev kvar i (den som visas).
let leftMonth = null;
function openLeftDialog(m = month) {
  leftMonth = m;
  const next = addMonths(m, 1), cur = leftEntry(next), t = monthTotals(data, m);
  $('ld-title').textContent = payDay() > 1 ? `Utfall för ${salaryOf(m)}` : `Utfall för ${monthName(m)}`;
  $('ld-label').textContent = `Kvar på kontot dagen före ${payDay() > 1 ? monthName(addMonths(m, 1)) + 'lönen' : 'nästa lön'} (${unit()})`;
  $('ld-sub').textContent = `Planerat: ${kr(t.left, true)}. Följer inte med till nästa månad.`;
  $('ld-amount').value = cur ? (cur.type === 'expense' && cur.amount ? '-' : '') + krInput(cur.amount) : '';
  $('ld-delete').hidden = !cur;
  $('ld-error').textContent = '';
  $('left-dialog').showModal();
  $('left-dialog').focus();
}
function setLeft(v) {   // v = öre (negativt = underskott), null = ta bort
  const next = addMonths(leftMonth, 1);
  data.oneOffs = data.oneOffs.filter((o) => !(o.month === next && o.name === LEFT_NAME));
  if (v != null) data.oneOffs.push({ id: newId(), month: next, name: LEFT_NAME, type: v < 0 ? 'expense' : 'income', amount: Math.abs(v),
    category: v < 0 ? 'other' : 'income-other', person: null });
  data = loadData(data);
}
$('ld-cancel').addEventListener('click', () => $('left-dialog').close());
$('ld-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const raw = $('ld-amount').value.trim(), neg = /^[-−]/.test(raw), ore = parseKr(neg ? raw.slice(1) : raw);
  if (ore == null) { $('ld-error').textContent = 'Skriv beloppet, t.ex. 5 000 eller -500.'; return; }
  $('left-dialog').close();
  withUndo(`Utfall ${monthName(leftMonth)}: ${kr(neg ? -ore : ore, true)}`, () => setLeft(neg ? -ore : ore));
});
$('ld-delete').addEventListener('click', () => {
  $('left-dialog').close();
  withUndo('Kvar på kontot borttaget', () => setLeft(null));
});

// Största kategorierna som små rader under rubriken (syns även hopfällt).
function topCats(expense) {
  const sums = new Map();
  for (const r of expense) sums.set(r.category, (sums.get(r.category) || 0) + r.amount);
  const top = [...sums].sort((a, b) => b[1] - a[1]).slice(0, 3), all = expense.reduce((a, r) => a + r.amount, 0) || 1;
  return el('ul', { class: 'top-cats' }, top.map(([id, v]) => {
    const f = el('span', { class: 'cg-bar' }); f.style.width = Math.round((v / all) * 100) + '%';
    return el('li', {}, el('span', { text: catName(id) }), el('span', { class: 'cg-track' }, f), el('span', { class: 'amount', text: kr(v) }));
  }));
}

// Hopfällbart kort (2026-11-17): rubriken (och det viktigaste) syns alltid, resten fälls ut. Läget sparas i openCats.
function fold(key, head, ...body) {
  // Inget att fälla ut (t.ex. Per person utan personer): ett vanligt block utan pil (2026-12-23, polering).
  if (!body.some(Boolean)) return el('div', { class: 'fold-plain' }, head);
  const d = el('details', { class: 'fold', open: openCats.has('#' + key) }, el('summary', {}, head), ...body);
  d.addEventListener('toggle', () => { if (d.open) openCats.add('#' + key); else openCats.delete('#' + key); });
  return d;
}

// Kostnader per kategori (2026-11-17): en rad per kategori med summa och andel; tryck för att fälla ut posterna.
const openCats = new Set();
function expenseGroups(expense) {
  const total = expense.reduce((a, r) => a + r.amount, 0) || 1;
  const groups = new Map();
  for (const r of expense) { if (!groups.has(r.category)) groups.set(r.category, []); groups.get(r.category).push(r); }
  // 2026-12-23 (önskemål): Visa alla kostnader öppnar alla kategorier på en gång; Fäll ihop stänger dem.
  const allOpen = [...groups.keys()].every((id) => openCats.has(id));
  const toggleAll = groups.size > 1 ? el('button', { type: 'button', class: 'link show-all', text: allOpen ? 'Fäll ihop kategorierna' : 'Visa alla kostnader',
    on: { click: () => { for (const id of groups.keys()) { if (allOpen) openCats.delete(id); else openCats.add(id); } renderMonth(); } } }) : null;
  return el('div', { class: 'cat-groups' }, [...groups].map(([id, rs]) => [id, rs, rs.reduce((a, r) => a + r.amount, 0)])
    .sort((a, b) => b[2] - a[2]).map(([id, rs, sum]) => {
      const bar = el('span', { class: 'cg-bar' }); bar.style.width = Math.max(2, Math.round((sum / total) * 100)) + '%';
      const d = el('details', { class: 'cat-group', open: openCats.has(id) },
        el('summary', {},
          el('span', { class: 'cg-name' }, el('span', { text: catName(id) }), el('span', { class: 'cg-n', text: rs.length === 1 ? '1 post' : `${rs.length} poster` })),
          el('span', { class: 'cg-sum', text: kr(sum) }),
          el('span', { class: 'cg-track', 'aria-hidden': 'true' }, bar)),
        el('ul', { class: 'list' }, rs.map((r) => monthRow(r, true))));
      d.addEventListener('toggle', () => { if (d.open) openCats.add(id); else openCats.delete(id);
        // 2026-12-23: texten följer med när kategorierna fälls ut en och en
        if (toggleAll) toggleAll.textContent = [...groups.keys()].every((k) => openCats.has(k)) ? 'Fäll ihop kategorierna' : 'Visa alla kostnader'; });
      return d;
    }), toggleAll);   // Visa alla / Fäll ihop sist, som Visa fler i Historik (2026-12-23)
}

// Per person: income, costs and left for each person + "Gemensamt" (only when people are used).
function perPerson(rows) {
  if (!hasPeople()) return null;
  const groups = [...data.settings.people.map((p) => ({ id: p.id, name: p.name })), { id: null, name: 'Gemensamt' }];
  const lines = groups.map((g) => ({ ...g, ...totals(rows.filter((r) => (r.person || null) === g.id)) }))
    .filter((g) => g.income || g.expense);
  if (!lines.length) return null;
  return el('table', { class: 'per-person' },
    el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Person' }), el('th', { scope: 'col', text: 'In' }),
      el('th', { scope: 'col', text: 'Ut' }), el('th', { scope: 'col', text: 'Kvar' }))),   // planerat per person (2026-11-21); Kvar (2026-12-23) – bröts på två rader
    el('tbody', {}, lines.map((g) => el('tr', {}, el('th', { scope: 'row', text: g.name }),
      el('td', { text: kr(g.income) }), el('td', { text: kr(g.expense) }),
      el('td', { class: g.left < 0 ? 'neg' : '', text: kr(g.left, true) })))),
    sharedSplit(lines));
}
// Delat lika (2026-11-17): gemensamt (in och ut) fördelat jämnt på personerna, så att Gemensamt-raden inte vilseleder.
function sharedSplit(lines) {
  const shared = lines.find((g) => g.id === null), people = data.settings.people;
  if (!shared || !people.length || !(shared.income || shared.expense)) return null;
  const share = Math.round(shared.left / people.length / 100) * 100;   // hela kronor
  return el('tfoot', {}, el('tr', { class: 'split-row' }, el('th', { scope: 'row', colspan: '4' },
    el('span', { text: 'Delat lika: ' }),
    ...people.map((p, i) => { const g = lines.find((x) => x.id === p.id) || { left: 0 }, v = g.left + share;
      return el('span', { class: v < 0 ? 'neg' : 'pos', text: `${i ? ' · ' : ''}${p.name} ${kr(v, true)}` }); }))));
}


function changeMonth(n) {
  const from = shownLeft, oldSegs = [...document.querySelectorAll('#summary .segbar .seg')].map((s) => s.style.width);
  setMonth(addMonths(month, n));
  if (!(typeof motionOk === 'function' && motionOk())) return;
  // 2026-12-23 (polering): bara listkortet glider in från det håll man bläddrar åt; i översikten räknas beloppet
  // mjukt till det nya och stapeln glider till sina nya delar (förut hoppade allt).
  $('income-card').animate([{ opacity: 0, transform: `translateX(${n > 0 ? 18 : -18}px)` }, { opacity: 1, transform: 'none' }],
    { duration: 240, easing: 'cubic-bezier(.2, 0, 0, 1)' });
  document.querySelectorAll('#summary .segbar .seg').forEach((s, i) => {
    if (oldSegs[i] != null && oldSegs[i] !== s.style.width) s.animate([{ width: oldSegs[i] }, { width: s.style.width }], { duration: 420, easing: 'cubic-bezier(.2, 0, 0, 1)' });
  });
  const big = document.querySelector('#summary .big'), to = shownLeft;
  if (!big || from == null || from === to) return;
  const t0 = performance.now(), D = 420, ease = (p) => 1 - Math.pow(1 - p, 3);
  const step = (now) => {
    if (!big.isConnected) return;
    const p = Math.min(1, (now - t0) / D), v = Math.round((from + (to - from) * ease(p)) / 100) * 100;
    big.textContent = kr(p < 1 ? v : to, true);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
let shownLeft = null;
function setMonth(m) { if (sel) endSel(); month = m; renderMonth(); }
$('sel-cancel').addEventListener('click', endSel);
$('sel-delete').addEventListener('click', () => {
  if (!sel || !sel.size) return;
  const ids = { rec: [], one: [] };
  for (const k of sel) { const [kind, id] = k.split(':'); ids[kind].push(id); }
  const n = sel.size;
  endSel();
  withUndo(n === 1 ? '1 post ligger i papperskorgen' : `${n} poster ligger i papperskorgen`, () => {
    if (ids.rec.length) trashItems(data, 'rec', ids.rec, isoToday());
    if (ids.one.length) trashItems(data, 'one', ids.one, isoToday());
  });
});
// Flytta till kategori (2026-12-23, önskemål): markerade poster av samma slag (bara kostnader eller bara inkomster) får ny kategori.
const selItems = () => [...(sel || [])].map((k) => { const [kind, id] = k.split(':'); return (kind === 'rec' ? data.recurring : data.oneOffs).find((x) => x.id === id); }).filter(Boolean);
function fillMove() {
  const items = selItems(), types = new Set(items.map((x) => x.type)), type = types.size === 1 ? [...types][0] : null;
  const box = $('sel-move');
  box.replaceChildren(el('option', { value: '', text: !items.length ? 'Flytta till …' : type ? 'Flytta till …' : 'Flytta: markera bara kostnader eller bara inkomster' }),
    ...(type ? data.settings.categories.filter((c) => c.type === type).map((c) => el('option', { value: c.id, text: c.name })) : []));
  box.value = ''; box.disabled = !type;
}
$('sel-move').addEventListener('change', () => {
  const cat = $('sel-move').value, c = data.settings.categories.find((x) => x.id === cat);
  const ids = selItems().filter((x) => c && x.type === c.type).map((x) => x.id);
  if (!c || !ids.length) return;
  endSel();
  withUndo(ids.length === 1 ? `1 post flyttad till ${c.name}` : `${ids.length} poster flyttade till ${c.name}`, () => {
    for (const x of [...data.recurring, ...data.oneOffs]) if (ids.includes(x.id) && x.type === c.type) x.category = cat;
    data = loadData(data);
  });
});
// Byte av flik i menyn släpper lagren (Nav.reset) – då avslutas markeringsläget också.
$('nav').addEventListener('click', () => { if (sel) { sel = null; renderMonth(); } });
$('prev-month').addEventListener('click', () => changeMonth(-1));
$('next-month').addEventListener('click', () => changeMonth(1));
$('month-title').addEventListener('click', () => setMonth(activeMonth()));

// Swipe left/right anywhere on the screen (not the menu, inputs or dialogs), like follow-diet-tracker:
// Månad and Statistik change month, Översikt changes year.
let touchX = null, touchY = null;
document.addEventListener('touchstart', (e) => {
  touchX = e.target.closest('input, select, textarea, #nav, dialog') || e.touches.length > 1 ? null : e.touches[0].clientX;
  touchY = e.touches[0].clientY;
}, { passive: true });
document.addEventListener('touchend', (e) => {
  if (touchX == null) return;
  const dx = e.changedTouches[0].clientX - touchX, dy = e.changedTouches[0].clientY - touchY;
  touchX = null;
  if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  const dir = dx < 0 ? 1 : -1, tab = store.get(CONFIG.tabKey);
  if (tab === 'month') changeMonth(dir);
});

// ---------- Row dialog (adjust a recurring item for one month / edit a one-off) ----------
// Category select: only categories of the given type (income/expense).
function fillCategorySelect(sel, value, type = 'expense') {
  // 2026-12-23 (v9): sparande är en vanlig kostnad i kategorin Sparande – den går att välja igen.
  const cats = data.settings.categories.filter((c) => c.type === type);
  sel.replaceChildren(...cats.map((c) => el('option', { value: c.id, text: c.name })));
  sel.value = cats.some((c) => c.id === value) ? value : FALLBACK_CAT[type];
}
// Person select: "Gemensamt" (empty value) + people.
function fillPersonSelect(sel, value) {
  // 2026-12-18: utan personer finns bara ett val – då döljs fältet (förut ett avkapat "Gemensamt (lägg till personer under In…").
  const box = sel.closest('.person-field'); if (box) box.hidden = !hasPeople();
  sel.replaceChildren(el('option', { value: '', text: 'Gemensamt' }),
    ...data.settings.people.map((p) => el('option', { value: p.id, text: p.name })));
  sel.value = data.settings.people.some((p) => p.id === value) ? value : '';
}
const personValue = (sel) => sel.value || null;

function openRowDialog(r) {
  dialogRow = r || null;
  const isNew = !r, isOne = isNew || r.kind === 'one';
  $('rd-type').closest('label').hidden = false;
  $('rd-title').textContent = isNew ? 'Ny engångspost' : r.name;
  $('rd-sub').textContent = isNew ? `Gäller bara ${monthLabel(month).toLowerCase()}.`
    : r.kind === 'rec' ? `Belopp för ${monthLabel(month).toLowerCase()}. Ordinarie ${kr(r.base)}.` : `Engångspost i ${monthLabel(month).toLowerCase()}.`;
  $('rd-oneoff-fields').hidden = !isOne;
  $('rd-ahead-row').hidden = isOne; $('rd-ahead').checked = false;
  $('rd-ahead-text').textContent = `Nytt belopp varje månad från ${monthName(month)}`;
  $('rd-name').value = isOne && !isNew ? r.name : '';
  $('rd-type').value = isOne && !isNew ? r.type : 'expense';
  fillCategorySelect($('rd-cat'), isOne && !isNew ? r.category : null, $('rd-type').value);   // 2026-12-23: kategorin tillbaka (önskemål)
  fillPersonSelect($('rd-person'), isOne && !isNew ? r.person : null);
  $('rd-amount').value = isNew ? '' : krInput(r.amount);
  $('rd-delete').hidden = isNew;
  $('rd-delete').textContent = r && r.kind === 'rec' ? 'Ta bort posten' : 'Ta bort';
  // En ruta per post (2026-11-18): det som gäller alla månader ligger hopfällt under beloppet.
  const rec = r && r.kind === 'rec' ? data.recurring.find((x) => x.id === r.id) : null;
  $('rd-all').hidden = !rec; $('rd-mer').open = false;
  if (rec) {
    $('f-name').value = rec.name;
    $('f-amount').value = krInput(rec.amount);
    fillCategorySelect($('f-cat'), rec.category, rec.type);
    fillPersonSelect($('f-person'), rec.person);
    $('f-start').value = rec.start;
    $('f-end').value = rec.end || '';
  }
  $('rd-amount').dataset.orig = $('rd-amount').value;
  $('rd-mer').hidden = isNew;   // ny avvikelse: inget under Mer
  $('rd-error').textContent = '';
  $('row-dialog').showModal();
  $('row-dialog').focus();   // inget tangentbord direkt (2026-11-21)
}

// 2026-11-18: en knapp ＋ Lägg till; rutan frågar vad. Avvikelse öppnar radrutan, resten rutan Ny post.
$('add-any').addEventListener('click', () => {
  addStep(null);
  $('add-dialog').showModal();
});
// 2026-12-23: Inkomst/Kostnad → steg 2 i samma ruta: Återkommande eller Engång.
let addType = null;
function addStep(type) {
  addType = type;
  $('add-dialog').querySelector('.add-pick:not(#add-step)').hidden = !!type;
  $('add-step').hidden = !type;
  $('add-title').textContent = type === 'income' ? 'Ny inkomst' : type === 'expense' ? 'Ny kostnad' : 'Lägg till';
  $('add-once-sub').textContent = `Bara ${monthLabel(month).toLowerCase()}, t.ex. ${type === 'income' ? 'en bonus' : 'en resa'}`;
}
$('add-rec').addEventListener('click', () => { const t = addType; $('add-dialog').close(); setTimeout(() => focusAdd(t), 0); });
$('add-once').addEventListener('click', () => { const t = addType; $('add-dialog').close(); setTimeout(() => openOnceDialog(t), 0); });
function openOnceDialog(type) {
  openRowDialog(null);
  $('rd-type').value = type;
  fillCategorySelect($('rd-cat'), null, type);
  $('rd-type').closest('label').hidden = true;   // typen är redan vald
  $('rd-title').textContent = type === 'income' ? 'Ny engångsinkomst' : 'Ny engångskostnad';
}
$('add-cancel').addEventListener('click', () => $('add-dialog').close());
$('add-dialog').addEventListener('click', (e) => {
  const step = e.target.closest('button[data-step]')?.dataset.step;
  if (step) { addStep(step); return; }
  const kind = e.target.closest('button[data-add]')?.dataset.add;
  if (!kind) return;
  $('add-dialog').close();
  setTimeout(() => focusAdd(kind), 0);
});
$('rd-type').addEventListener('change', () => fillCategorySelect($('rd-cat'), null, $('rd-type').value));
$('rd-cancel').addEventListener('click', () => $('row-dialog').close());

$('rd-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const amount = parseKr($('rd-amount').value);
  if (amount == null) { $('rd-error').textContent = 'Skriv ett belopp, t.ex. 1 250 eller 99,50.'; return; }
  const r = dialogRow;
  let item = null;
  if (r && r.kind === 'rec') {   // fälten under "Ändra posten" kontrolleras först, innan något ändras
    const rec = data.recurring.find((x) => x.id === r.id);
    const name = cleanName($('f-name').value), base = parseKr($('f-amount').value);
    const start = $('f-start').value, end = $('f-end').value || null;
    const err = !name ? 'Skriv ett namn.' : base == null ? 'Skriv ett ordinarie belopp, t.ex. 1 250 eller 99,50.'
      : !isMonth(start) ? 'Välj från vilken månad.' : end && (!isMonth(end) || end < start) ? 'Till-månaden måste vara efter från-månaden.' : '';
    if (err) { $('rd-mer').open = true; $('rd-error').textContent = err; return; }
    if (rec) item = { ...rec, name, amount: base, start, end,
      category: $('f-cat').value, person: personValue($('f-person')) };
  }
  if (!r || r.kind === 'one') {
    const name = cleanName($('rd-name').value);
    if (!name) { $('rd-error').textContent = 'Skriv ett namn.'; return; }
    const type = $('rd-type').value === 'income' ? 'income' : 'expense';
    const o = { id: r ? r.id : newId(), month, name, type,
      amount, category: $('rd-cat').value, person: personValue($('rd-person')), ...(r?.src ? { src: r.src } : {}) };   // äldre källa behålls
    if (r) data.oneOffs = data.oneOffs.map((x) => (x.id === r.id ? o : x)); else data.oneOffs.push(o);
  } else {
    if (item) {
      data.recurring = data.recurring.map((x) => (x.id === item.id ? item : x));
      // Månadens belopp: oförändrat fält följer ordinarie (eller behåller en tidigare avvikelse); ändrat = avvikelse.
      const changed = $('rd-amount').value !== $('rd-amount').dataset.orig;
      if ($('rd-ahead').checked && amount !== item.amount) setAmountAhead(item, amount);
      else if (changed ? amount === item.amount : !r.adjusted) clearAdjustment(r.id);
      else if (changed) (data.adjustments[month] ||= {})[r.id] = amount;
    }
  }
  data = loadData(data);
  $('row-dialog').close();
  save();
});

// Nytt belopp från den visade månaden och framåt (2026-12-23): tidigare månader behåller det gamla. Börjar posten
// den här månaden (eller senare) ändras bara beloppet; annars avslutas den förra månaden och en ny post med samma namn,
// kategori och person tar vid (avvikelser i kommande månader följer med).
function setAmountAhead(item, amount) {
  clearAdjustment(item.id);
  if (item.start >= month) { data.recurring = data.recurring.map((x) => (x.id === item.id ? { ...x, amount } : x)); return; }
  const next = { ...item, id: newId(), start: month, amount };
  data.recurring = data.recurring.map((x) => (x.id === item.id ? { ...x, end: addMonths(month, -1) } : x));
  data.recurring.push(next);
  for (const [m, map] of Object.entries(data.adjustments)) if (m > month && Object.hasOwn(map, item.id)) { map[next.id] = map[item.id]; delete map[item.id]; }
}
function clearAdjustment(id) {
  const a = data.adjustments[month];
  if (!a) return;
  delete a[id];
  if (!Object.keys(a).length) delete data.adjustments[month];
}
$('rd-delete').addEventListener('click', () => {
  const r = dialogRow;
  $('row-dialog').close();
  withUndo(`${r.name} ligger i papperskorgen`, () => trashItems(data, r.kind === 'rec' ? 'rec' : 'one', [r.id], isoToday()));
});
