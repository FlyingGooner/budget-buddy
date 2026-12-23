// Budget buddy – Månad + raddialogen. Vanligt skript (delar globalt scope med app.js), laddas i ordningen i index.html.
// ---------- Month view ----------
function markers(r) {
  return el('span', { class: 'markers', 'aria-hidden': 'true' },
    r.kind === 'rec' ? '↻' : '★', r.adjusted ? '✎' : null);
}
function rowLabel(r) {
  const bits = [r.kind === 'rec' ? 'återkommande' : 'avvikelse'];
  if (r.adjusted) bits.push('justerad denna månad');
  return bits.join(', ');
}

function monthRow(r) {
  const li = el('li', { class: 'row' });
  li.append(el('button', { type: 'button', class: 'row-main', 'aria-label': `${r.name}, ${kr(r.amount)}, ${rowLabel(r)}. Ändra`,
    on: { click: () => (r.kind === 'acc' ? openAccDialog(data.accounts.find((a) => a.id === r.id)) : openRowDialog(r)) } },
    el('span', { class: 'row-name' }, el('span', { text: r.name }), el('span', { class: 'row-sub', text: subLine(r) })),
    el('span', { class: 'amount', text: kr(r.amount) }), markers(r)));
  return li;
}

function renderMonth() {
  $('month-title').replaceChildren(...monthTitle(month));
  // 2026-11-18: störst belopp först, lika belopp i bokstavsordning – samma ordning i alla kort och i Alla poster.
  const rows = rowsForMonth(data, month).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'sv'));
  const t = monthTotals(data, month);
  const bal = balanceAfter(data, month);

  const income = rows.filter((r) => r.type === 'income');
  // 2026-11-21: sparande från lönen är en kostnad och står bland kostnaderna (kategorin Sparande); före och utöver lönen inte.
  const expense = rows.filter((r) => r.type === 'expense' && !(r.category === SAVINGS_CAT && r.src));
  const saving = rows.filter((r) => r.type === 'expense' && r.category === SAVINGS_CAT);   // eget kort (2026-11-17)

  // Nothing at all this month: one welcoming card instead of three empty ones.
  const blank = !rows.length;
  $('income-card').hidden = $('expense-card').hidden = blank;
  $('savings-card').hidden = blank || (!saving.length && !data.accounts.length);
  monthHints(blank ? [] : rows);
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
  const prevT = monthTotals(data, addMonths(month, -1));
  const delta = t.left - prevT.left, hasPrev = prevT.income || prevT.expense;
  const savPay = t.savings - (t.pre || 0) - (t.extra || 0);   // bara sparande från lönen syns i stapeln (2026-11-21)
  const base = Math.max(t.income, t.costs, 1);
  const seg = (cls, v, label) => { const x = el('span', { class: 'seg ' + cls, title: label }); x.style.width = Math.max(0, (v / base) * 100) + '%'; return x; };
  const leftWord = 'Efter räkningar';
  const legend = (cls, label) => el('span', { class: 'lgd' }, el('span', { class: 'dot ' + cls }), label);
  // 2026-12-23: överst det som blev kvar förra månaden, t.ex. "Kvar från december: +5 000 kr" i januari. Ifyllt (inkomsten
  // Kvar från förra månaden) går före; annars förra månadens efter räkningar (≈).
  const prevName = monthName(addMonths(month, -1)), inLeft = leftEntry(month), outLeft = leftEntry(addMonths(month, 1));
  const prevLeft = inLeft ? signedLeft(inLeft) : prevT.left;
  const stop = (fn) => (e) => { e.preventDefault(); e.stopPropagation(); fn(); };   // knapparna ligger i rubriken (summary)
  fill($('summary'), fold('kvar', [inLeft || hasPrev ? el('p', { class: 'prev-left' }, el('span', { text: `Kvar från ${prevName}:` }),
      el('strong', { class: prevLeft < 0 ? 'neg' : 'pos', text: (inLeft ? '' : '≈ ') + kr(prevLeft, true) })) : null,
    el('h2', { text: leftWord }),
    el('div', { class: 'big-row' }, el('p', { class: 'big ' + (t.left < 0 ? 'neg' : 'pos'), text: kr(t.left, true) })),
    // 2026-11-18: beloppen står i korten nedan – här bara jämförelsen, stapeln och färgernas namn.
    hasPrev && delta ? el('p', { class: 'delta ' + (delta < 0 ? 'neg' : 'pos'), text: `${delta > 0 ? '▲' : '▼'} ${kr(Math.abs(delta))} mot ${monthShortLabel(addMonths(month, -1)).toLowerCase()}` }) : null,
    el('div', { class: 'segbar', role: 'img', 'aria-label': `Av inkomsten: kostnader ${kr(t.costs - savPay)}, sparande ${kr(savPay)}, ${leftWord.toLowerCase()} ${kr(Math.max(0, t.left))}` },
      seg('s-exp', t.costs - savPay, 'Kostnader'), seg('s-sav', savPay, 'Sparande'), seg('s-left', Math.max(0, t.left), leftWord)),
    el('div', { class: 'lgds' }, legend('s-exp', 'Kostnader'), savPay ? legend('s-sav', 'Sparande') : null,
      t.left > 0 ? legend('s-left', leftWord) : null),
    // 2026-12-23: fyll i vad som blev kvar – blir inkomst i nästa månad.
    month <= activeMonth() ? el('p', { class: 'left-entry' }, el('button', { type: 'button', class: 'link', on: { click: stop(openLeftDialog) },
      text: outLeft ? `✎ Kvar på kontot: ${kr(signedLeft(outLeft), true)} · följer med till ${monthName(addMonths(month, 1))}` : '✎ Fyll i vad som blev kvar' })) : null,
    bal == null ? null : el('p', { class: 'muted small', text: `Saldo efter månaden: ${kr(bal)}` })],
    perPerson(rows)));

  // Empty card: one quiet line with a text link to Poster (like follow-diet-tracker), not a big button.
  const emptyMsg = (text, label, type) => el('p', { class: 'empty-line muted' }, text + ' ',
    el('button', { type: 'button', class: 'link', text: label, on: { click: () => focusAdd(type) } }));

  const fromPay = t.savings - (t.pre || 0) - (t.extra || 0);   // sparande som dras från nettolönen
  const costs = t.costs;      // allt som lämnar lönekontot, sparande från lönen inräknat
  const pctSaved = t.income + (t.pre || 0) ? Math.round((t.savings / (t.income + (t.pre || 0))) * 100) : 0;
  const savedParts = [fromPay ? `${kr(fromPay)} från lönen` : null, t.pre ? `${kr(t.pre)} före lön` : null, t.extra ? `${kr(t.extra)} utöver` : null].filter(Boolean);
  // 2026-11-21: inkomster och kostnader i samma kort, två rader som fälls ut var för sig.
  fill($('income-card'), fold('inc',
    el('h2', { class: 'split' }, el('span', {}, 'Inkomster ', el('small', { class: 'netto', text: '(netto)' })), el('span', { text: kr(t.income) })),
    income.length ? el('ul', { class: 'list' }, income.map(monthRow))
      : emptyMsg('Inga inkomster den här månaden.', 'Lägg till', 'income')),
    fold('exp',
    el('h2', { class: 'split' }, el('span', { text: 'Kostnader' }),
      el('span', { text: kr(costs) })),   // hopfällt: bara summan (2026-11-21)
    expense.length ? expenseGroups(expense)
      : emptyMsg('Inga kostnader den här månaden.', 'Lägg till', 'expense')),
    // 2026-11-21: inkomster − kostnader (sparande från lönen inräknat) = efter räkningar, samma belopp som överst.
    // Sparat i månaden = allt sparande: från lönen, före lön och utöver.
    el('div', { class: 'ie-sum' },
      el('h2', { class: 'split ie-total' }, el('span', { text: 'Efter räkningar' }), el('span', { class: t.left < 0 ? 'neg' : null, text: kr(t.left, true) })),
      t.savings ? el('p', { class: 'ie-sav muted' }, `Sparat i månaden: ${kr(t.savings)} (${pctSaved} %)` + (savedParts.length > 1 ? ` – ${savedParts.join(', ')}` : '')) : null));
  $('expense-card').hidden = true;
  renderSavingsCard(saving, t);
}

// Sparande (2026-11-17): eget kort med andel av inkomsten, så att det syns att pengarna inte är borta.
// Sparande-kortet (2026-11-17, förenklat): en lista där varje rad är ett sparkonto med sitt månadssparande
// (sparpost + konto hör ihop). Sparposter utan konto får en egen rad. Tryck på en rad för att ändra.
function renderSavingsCard(saving, t) {
  if (!saving.length && !data.accounts.length) {   // 2026-11-21: synlig ingång även utan sparande
    const ie0 = document.querySelector('#income-card .ie-sum');
    if (ie0) ie0.append(el('p', { class: 'split ie-sav' }, el('span', { text: 'Sparkonton' }),
      el('button', { type: 'button', class: 'link', text: '+ Nytt sparkonto', on: { click: newAccount } })));
    return;
  }
  const share = t.income ? Math.round((t.savings / t.income) * 100) : 0;
  const prev = addMonths(month, -1), round = (v) => Math.round(v / 100) * 100;
  const used = new Set();
  // Dolda konton (t.ex. barnens, som inte rörs) räknas i Totalt sparat men visas inte som rad; deras sparposter döljs också.
  const hiddenAcc = data.accounts.filter((a) => a.hidden);
  const rowsAll = data.accounts.map((a) => {
    const cur = estBalance(data, a, month), was = estBalance(data, a, prev);
    const items = saving.filter((r) => (a.feeds || []).includes(r.id)); items.forEach((r) => used.add(r.id));
    return { name: a.name, a, items, monthly: items.reduce((x, r) => x + r.amount, 0), cur,
      now: cur ? round(toSek(cur.amount, a.currency)) : null, diff: cur && was ? round(toSek(cur.amount - was.amount, a.currency)) : null };
  }).concat(saving.filter((r) => r.kind !== 'acc' && !used.has(r.id)).map((r) => ({ name: r.name, items: [r], monthly: r.amount })));
  const rowsOut = rowsAll.filter((r) => !r.a || !r.a.hidden);
  const total = rowsAll.reduce((x, r) => x + (r.now || 0), 0), totalDiff = rowsAll.reduce((x, r) => x + (r.diff || 0), 0);
  const approx = rowsAll.some((r) => r.cur?.estimated || (r.a && r.a.currency !== home()));
  // 2026-11-21: Totalt sparat också i inkomst/kostnadskortet.
  const ie = document.querySelector('#income-card .ie-sum');
  const open = (r) => (r.items.length === 1 ? openRowDialog(r.items[0]) : r.a ? openAccDialog(r.a) : null);
  // Hopfällt (2026-11-17): rubrik och Totalt sparat syns, kontona fälls ut.
  // 2026-11-21: inget eget blått kort – Totalt sparat är en rad i det övre kortet som fälls ut med kontona.
  const savFold = fold('sav',
    el('h2', { class: 'split' }, el('span', { text: data.accounts.length ? 'Totalt sparat' : 'Sparande' }),
      el('span', { text: data.accounts.length ? (approx ? '≈ ' : '') + kr(total) : `${kr(t.savings)}/mån` })),
    totalDiff ? el('p', { class: 'sv-diff ' + (totalDiff < 0 ? 'neg' : 'pos'), text: `${totalDiff > 0 ? '+' : '−'}${kr(Math.abs(totalDiff))} sedan ${monthShortLabel(prev).toLowerCase()}` }) : null,
    el('ul', { class: 'sv-accs' }, rowsOut.map((r) => {
      const foreign = r.a && r.a.currency !== home();
      const sub = [r.monthly ? `+${kr(r.monthly)}/mån` : null, r.a?.pay && r.a.pay.from <= month && (!r.a.pay.end || r.a.pay.end >= month) ? `+${kr(r.a.pay.amount)}/mån från lönen` : null, r.a?.pre && r.a.pre.from <= month ? `+${kr(r.a.pre.amount)}/mån före lön` : null, r.a?.deposits?.[month] ? `+${kr(r.a.deposits[month])} extra` : null, foreign && r.cur ? `(${money(r.cur.amount, r.a.currency)})` : null].filter(Boolean).join(' · ');
      return el('li', {}, el('button', { type: 'button', class: 'sv-row', 'aria-label': `${r.name}. Ändra`, on: { click: () => open(r) } },
        el('span', { class: 'sv-name' }, el('span', { text: r.name }), sub ? el('small', { text: sub }) : null),
        el('span', { class: 'sv-val' }, el('span', { text: r.a ? (r.cur ? ((r.cur.estimated || foreign) ? '≈ ' : '') + kr(r.now) : '–') : '' }),
          r.diff ? el('small', { class: r.diff < 0 ? 'neg' : 'pos', text: `${r.diff > 0 ? '+' : '−'}${kr(Math.abs(r.diff))}` }) : null)),
        r.a ? goalLine(r.a) : null);
    })),
    hiddenAcc.length ? el('p', { class: 'sv-hidden' }, hiddenAcc.length === 1 ? '+ 1 dolt konto: ' : `+ ${hiddenAcc.length} dolda konton: `,   // tryck för att visa igen
      ...hiddenAcc.map((a, i) => el('button', { type: 'button', class: 'link', text: (i ? ', ' : '') + a.name, on: { click: () => openAccDialog(a) } }))) : null,
    el('div', { class: 'sv-foot' },
      el('button', { type: 'button', class: 'link', text: '+ Nytt sparande', on: { click: newAccount } }),
      data.accounts.length ? el('button', { type: 'button', class: 'link', text: 'Utveckling ›', on: { click: () => { showTab('stats'); $('stats-accounts').scrollIntoView({ block: 'start' }); } } }) : null));
  $('savings-card').hidden = true;
  if (ie) ie.append(savFold);
}

// Sparmål (2026-11-21, valfritt): stapel och en rad under kontot – bara information, aldrig varning.
function goalLine(a) {
  const g = goalStatus(data, a, month);
  if (!g) return null;
  const m = (v) => money(v, a.currency), ml = (x) => monthShortYear(x).toLowerCase();
  const f = el('div', { class: 'bar-fill' }); f.style.width = g.pct + '%';
  const text = g.reached ? `✓ Målet ${m(g.goal)} är nått`
    : [`${g.pct} % av ${m(g.goal)}`, g.eta ? `klart ≈ ${ml(g.eta)}` : null,
      g.need && (!g.eta || g.eta > g.target) ? `${m(g.need)}/mån för att hinna till ${ml(g.target)}` : null].filter(Boolean).join(' · ');
  return el('div', { class: 'sv-goal' + (g.reached ? ' done' : '') }, el('span', { class: 'bar' }, f), el('small', { text }));
}

// 2026-11-21: två korta rader under knapparna – dagar till nästa lön (innevarande månad) och största kostnadsförändringen mot förra månaden.
function monthHints(rows) {
  const box = $('month-hints'), out = [];
  let prog = null;
  // 2026-11-21: dagar till lön står i rutan bredvid beloppet – ingen stapel eller rad här.
  const byCat = (rs) => { const m = {}; for (const r of rs) if (r.type === 'expense' && r.category !== SAVINGS_CAT) m[r.category] = (m[r.category] || 0) + r.amount; return m; };
  const prevRows = rowsForMonth(data, addMonths(month, -1));
  if (prevRows.length) {
    const a = byCat(rows), b = byCat(prevRows);
    let best = null;
    for (const c of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const d = (a[c] || 0) - (b[c] || 0);
      if (d && (!best || Math.abs(d) > Math.abs(best.d))) best = { c, d };
    }
    if (best) out.push(`Största förändring: ${catName(best.c)} ${kr(best.d, true)} mot ${monthShortLabel(addMonths(month, -1)).toLowerCase()}`);
  }
  box.hidden = !out.length && !prog;
  box.replaceChildren(...(prog ? [prog] : []), ...out.map((t) => el('p', { class: 'muted small', text: t })));
}
// Vad blev kvar (2026-12-23): skrivs in i månaden och blir avvikelsen "Kvar från förra månaden" (inkomst; underskott =
// kostnad i Övrigt) i nästa månad. Bara en sådan per månad.
const LEFT_NAME = 'Kvar från förra månaden';
const monthName = (m) => new Intl.DateTimeFormat('sv-SE', { month: 'long' }).format(toDate(m));
const leftEntry = (m) => data.oneOffs.find((o) => o.month === m && o.name === LEFT_NAME) || null;
const signedLeft = (o) => (o.type === 'income' ? o.amount : -o.amount);
function openLeftDialog() {
  const next = addMonths(month, 1), cur = leftEntry(next), t = monthTotals(data, month);
  $('ld-title').textContent = `Vad blev kvar i ${monthName(month)}?`;
  $('ld-label').textContent = `Kvar på kontot (${unit()})`;
  $('ld-sub').textContent = `Blir inkomsten Kvar från förra månaden i ${monthLabel(next).toLowerCase()}. Planerat: ${kr(t.left, true)}.`;
  $('ld-amount').value = cur ? (cur.type === 'expense' && cur.amount ? '-' : '') + krInput(cur.amount) : '';
  $('ld-delete').hidden = !cur;
  $('ld-error').textContent = '';
  $('left-dialog').showModal();
  $('left-dialog').focus();
}
function setLeft(v) {   // v = öre (negativt = underskott), null = ta bort
  const next = addMonths(month, 1);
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
  withUndo(`${cap(monthName(month))}: ${kr(neg ? -ore : ore, true)} följer med till ${monthName(addMonths(month, 1))}`, () => setLeft(neg ? -ore : ore));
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
  const d = el('details', { class: 'fold', open: openCats.has('#' + key) }, el('summary', {}, head), ...body);
  d.addEventListener('toggle', () => { if (d.open) openCats.add('#' + key); else openCats.delete('#' + key); });
  return d;
}

// Lägg till i en grupp (2026-11-17): öppnar Ny kostnad med samma kategori, person (om alla i gruppen har samma) och hur ofta.
function addLike(rs, label) {
  const same = (f) => rs.every((r) => (f(r) ?? null) === (f(rs[0]) ?? null)) ? f(rs[0]) ?? null : undefined;
  const rec = (r) => data.recurring.find((x) => x.id === r.id);
  return el('button', { type: 'button', class: 'link add-like', text: `+ Lägg till i ${label}`, on: { click: () => {
    const sav = rs[0].category === SAVINGS_CAT;
    if (sav) { newAccount(); return; }   // v5: sparande = ett sparkonto
    focusAdd('expense');
    const f = $('exp-form').elements;
    f.category.value = rs[0].category;
    const person = same((r) => r.person);
    if (person !== undefined && f.person) f.person.value = person || '';
    const every = same((r) => rec(r)?.every);
    if (every) f.every.value = String(every);
  } } });
}

// Kostnader per kategori (2026-11-17): en rad per kategori med summa och andel; tryck för att fälla ut posterna.
const openCats = new Set();
function expenseGroups(expense) {
  const total = expense.reduce((a, r) => a + r.amount, 0) || 1;
  const groups = new Map();
  for (const r of expense) { if (!groups.has(r.category)) groups.set(r.category, []); groups.get(r.category).push(r); }
  return el('div', { class: 'cat-groups' }, [...groups].map(([id, rs]) => [id, rs, rs.reduce((a, r) => a + r.amount, 0)])
    .sort((a, b) => b[2] - a[2]).map(([id, rs, sum]) => {
      const bar = el('span', { class: 'cg-bar' }); bar.style.width = Math.max(2, Math.round((sum / total) * 100)) + '%';
      const d = el('details', { class: 'cat-group', open: openCats.has(id) },
        el('summary', {},
          el('span', { class: 'cg-name' }, el('span', { text: catName(id) }), el('span', { class: 'cg-n', text: rs.length === 1 ? '1 post' : `${rs.length} poster` })),
          el('span', { class: 'cg-sum', text: kr(sum) }),
          el('span', { class: 'cg-track', 'aria-hidden': 'true' }, bar)),
        el('ul', { class: 'list' }, rs.map(monthRow)),
        addLike(rs, catName(id)));
      d.addEventListener('toggle', () => { if (d.open) openCats.add(id); else openCats.delete(id); });
      return d;
    }));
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
      el('th', { scope: 'col', text: 'Ut' }), el('th', { scope: 'col', text: 'Efter räkningar' }))),   // planerat per person (2026-11-21)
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


function changeMonth(n) { setMonth(addMonths(month, n)); }
function setMonth(m) { month = m; renderMonth(); renderStats(); }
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
  // Sparande väljs inte som kostnadskategori – det har en egen knapp (+ Sparande). Kvar för befintliga sparposter.
  const cats = data.settings.categories.filter((c) => c.type === type && (c.id !== SAVINGS_CAT || value === SAVINGS_CAT));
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
  $('rd-title').textContent = isNew ? 'Ny avvikelse' : r.name;
  $('rd-sub').textContent = isNew ? `Gäller bara ${monthLabel(month).toLowerCase()}.`
    : r.kind === 'rec' ? `Belopp för ${monthLabel(month).toLowerCase()}. Ordinarie ${kr(r.base)}.` : `Avvikelse i ${monthLabel(month).toLowerCase()}.`;
  $('rd-oneoff-fields').hidden = !isOne;
  $('rd-name').value = isOne && !isNew ? r.name : '';
  $('rd-type').value = isOne && !isNew ? r.type : 'expense';
  fillCategorySelect($('rd-cat'), isOne && !isNew ? r.category : null, $('rd-type').value);
  fillPersonSelect($('rd-person'), isOne && !isNew ? r.person : null);
  $('rd-amount').value = isNew ? '' : krInput(r.amount);
  $('rd-delete').hidden = isNew;
  $('rd-delete').textContent = r && r.kind === 'rec' ? 'Ta bort posten' : 'Ta bort';
  $('rd-reset').hidden = isNew || r.kind !== 'rec' || !r.adjusted;
  // En ruta per post (2026-11-18): det som gäller alla månader ligger hopfällt under beloppet.
  const rec = r && r.kind === 'rec' ? data.recurring.find((x) => x.id === r.id) : null;
  $('rd-all').hidden = !rec; $('rd-mer').open = false;
  if (rec) {
    $('f-name').value = rec.name;
    $('f-amount').value = krInput(rec.amount);
    fillEverySelect($('f-every'), rec.every);
    $('f-every-wrap').hidden = rec.type === 'income';
    fillCategorySelect($('f-cat'), rec.category, rec.type);
    fillPersonSelect($('f-person'), rec.person);
    $('f-start').value = rec.start;
    $('f-end').value = rec.end || '';
  }
  $('rd-amount').dataset.orig = $('rd-amount').value;
  $('rd-skip').hidden = isNew || r.kind !== 'rec' || (r.adjusted && r.amount === 0);
  $('rd-mer').hidden = isNew;   // ny avvikelse: inget under Mer
  $('rd-error').textContent = '';
  $('row-dialog').showModal();
  $('row-dialog').focus();   // inget tangentbord direkt (2026-11-21)
}

// 2026-11-18: en knapp ＋ Lägg till; rutan frågar vad. Avvikelse öppnar radrutan, resten rutan Ny post.
$('add-any').addEventListener('click', () => {
  // Kopiera från förra månaden (2026-12-08): förra månadens avvikelser, när det finns några som inte redan finns här.
  const n = copyableOneOffs(data, addMonths(month, -1), month);
  $('add-copyprev').hidden = !n;
  $('add-copyprev-sub').textContent = n === 1 ? '1 avvikelse från ' + monthLabel(addMonths(month, -1)).toLowerCase() : `${n} avvikelser från ${monthLabel(addMonths(month, -1)).toLowerCase()}`;
  $('add-dialog').showModal();
});
$('add-cancel').addEventListener('click', () => $('add-dialog').close());
$('add-dialog').addEventListener('click', (e) => {
  const kind = e.target.closest('button[data-add]')?.dataset.add;
  if (!kind) return;
  $('add-dialog').close();
  if (kind === 'copyprev') {
    const from = addMonths(month, -1), n = copyableOneOffs(data, from, month);
    if (n) withUndo(n === 1 ? '1 avvikelse kopierad' : `${n} avvikelser kopierade`, () => copyOneOffs(data, from, month));
    return;
  }
  setTimeout(() => (kind === 'oneoff' ? openRowDialog(null) : kind === 'account' ? openAccPick() : focusAdd(kind)), 0);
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
    if (rec) item = { ...rec, name, amount: base, every: rec.type === 'income' ? 1 : Number($('f-every').value), start, end,
      category: $('f-cat').value, person: personValue($('f-person')) };
  }
  if (!r || r.kind === 'one') {
    const name = cleanName($('rd-name').value);
    if (!name) { $('rd-error').textContent = 'Skriv ett namn.'; return; }
    const o = { id: r ? r.id : newId(), month, name, type: $('rd-type').value === 'income' ? 'income' : 'expense',
      amount, category: $('rd-cat').value, person: personValue($('rd-person')), ...(r?.src ? { src: r.src } : {}) };   // äldre källa behålls
    if (r) data.oneOffs = data.oneOffs.map((x) => (x.id === r.id ? o : x)); else data.oneOffs.push(o);
  } else {
    if (item) {
      data.recurring = data.recurring.map((x) => (x.id === item.id ? item : x));
      // Månadens belopp: oförändrat fält följer ordinarie (eller behåller en tidigare avvikelse); ändrat = avvikelse.
      const changed = $('rd-amount').value !== $('rd-amount').dataset.orig;
      if (changed ? amount === item.amount : !r.adjusted) clearAdjustment(r.id);
      else if (changed) (data.adjustments[month] ||= {})[r.id] = amount;
    }
  }
  data = loadData(data);
  $('row-dialog').close();
  save();
});

function clearAdjustment(id) {
  const a = data.adjustments[month];
  if (!a) return;
  delete a[id];
  if (!Object.keys(a).length) delete data.adjustments[month];
}
$('rd-reset').addEventListener('click', () => { clearAdjustment(dialogRow.id); $('row-dialog').close(); save(); });
$('rd-skip').addEventListener('click', () => {
  const r = dialogRow;
  $('row-dialog').close();
  withUndo(`${r.name} hoppas över i ${monthLabel(month).toLowerCase()}`, () => { (data.adjustments[month] ||= {})[r.id] = 0; });
});
$('rd-delete').addEventListener('click', () => {
  const r = dialogRow;
  $('row-dialog').close();
  withUndo(`${r.name} ligger i papperskorgen`, () => trashItems(data, r.kind === 'rec' ? 'rec' : 'one', [r.id], isoToday()));
});
