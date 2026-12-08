// Budget buddy – Statistik. Vanligt skript (delar globalt scope med app.js), laddas i ordningen i index.html.
// ---------- Statistik (for the month chosen in Månad) ----------
// SVG helper: createElementNS + setAttribute only (no markup strings).
function svg(tag, attrs = {}, ...children) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (/^(on|style$|href$|src$|xlink:href$)/i.test(k)) throw new Error('svg: unsafe attribute ' + k);
    n.setAttribute(k, String(v));
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) n.append(c);
  return n;
}
const stat = (value, label) => el('div', { class: 'stat' }, el('span', { class: 'stat-n', text: value }), el('span', { text: label }));

// Översikt (2026-11-18, förenklad): förra stängda månaden – förbrukat, sparat, kvar – och jämförelse med månaden innan.
// Konsumtion (2026-11-18) = kvar efter räkningar och sparande (planerat) − det som faktiskt blev över.
function closedSummary(m) {
  const t = monthTotals(data, m);
  return { m, spent: t.planned - t.left, saved: t.savings, left: t.left };
}
// Totalt sparat på kontona i slutet av månad m, i hemvalutan (hela kronor). null utan konton.
const accTotal = (m) => data.accounts.length ? Math.round(data.accounts.reduce((s, a) => s + toSek(estBalance(data, a, m)?.amount || 0, a.currency), 0) / 100) * 100 : null;
const closedMonths = () => Object.keys(data.closed).sort().reverse();
function renderStats() {
  const ms = closedMonths(), box = $('last-month');
  if (!ms.length) {
    fill(box, el('h2', { text: 'Förra månaden' }),
      el('p', { class: 'muted', text: 'Stäng månaden dagen före lön, så ser du här vad du konsumerade och sparade.' }),
      el('button', { type: 'button', class: 'btn tonal', text: 'Till Månad', on: { click: () => showTab('month') } }));
  } else {
    const c = closedSummary(ms[0]), p = ms[1] ? closedSummary(ms[1]) : null;
    const big = (v, label, key, good, prev = p && p[key]) => {
      const d = prev != null ? v - prev : 0;
      return el('div', { class: 'lm-stat' }, el('span', { class: 'lm-n', text: kr(v, key === 'left') }), el('span', { class: 'lm-l', text: label }),
        d ? el('span', { class: 'lm-d ' + ((d > 0) === good ? 'pos' : 'neg'), text: `${d > 0 ? '▲' : '▼'} ${kr(Math.abs(d))}` }) : null);
    };
    fill(box, el('h2', { class: 'split' }, el('span', { text: monthLabel(c.m) }), el('span', { text: '✓ Stängd' })),
      el('div', { class: 'lm-stats' }, big(c.spent, 'Konsumtion', 'spent', false), (accTotal(c.m) != null
        ? big(accTotal(c.m), '🐷 Totalt sparat', 'total', true, accTotal(addMonths(c.m, -1)))   // 2026-11-18: summan på kontona mot månaden innan
        : big(c.saved, '🐷 Sparat', 'saved', true)), big(c.left, 'Kvar på kontot', 'left', true)),
      p ? el('p', { class: 'muted small', text: `▲▼ mot ${monthLabel(p.m).toLowerCase()}` }) : null);   // 2026-11-23: den stängda månaden som jämförs
  }
  renderCatCmp();
  renderAccounts();
}
// Jämförelse (2026-12-08): vald månads kostnader per kategori mot snittet av de 6 månaderna före (⚠️ när en kategori ligger
// mer än 20 % och minst 100 kr över), och månaden mot samma månad i fjol.
function renderCatCmp() {
  const box = $('cat-cmp'), m = month, cats = catCosts(data, m), avg = catAvg(data, m);
  const ly = addMonths(m, -12), tNow = monthTotals(data, m), tLy = monthTotals(data, ly), lyHas = rowsForMonth(data, ly).length > 0;
  if (!cats.length || (!Object.keys(avg).length && !lyHas)) { box.hidden = true; return; }
  box.hidden = false;
  const max = Math.max(...cats.map((c) => Math.max(c.amount, avg[c.category] || 0)), 1);
  const over = cats.filter((c) => overAvg(c.amount, avg[c.category]));
  const diff = (a, b, good) => { const d = a - b; return d ? el('span', { class: 'lm-d ' + ((d > 0) === good ? 'pos' : 'neg'), text: `${d > 0 ? '▲' : '▼'} ${kr(Math.abs(d))}` }) : el('span', { class: 'muted', text: '±0' }); };
  fill(box, el('h2', { text: `Jämfört – ${monthLabel(m).toLowerCase()}` }),
    Object.keys(avg).length ? [
      over.length ? el('p', { class: 'cmp-warn', text: `⚠️ Över snittet: ${over.map((c) => catName(c.category)).join(', ')}` }) : el('p', { class: 'muted small', text: 'Alla kategorier ligger nära sitt snitt.' }),
      el('ul', { class: 'top-cats cmp-cats' }, cats.map((c) => {
        const a = avg[c.category] || 0, f = el('span', { class: 'cg-bar' + (overAvg(c.amount, a) ? ' over' : '') }), mark = el('span', { class: 'cg-avg' });
        f.style.width = Math.round((c.amount / max) * 100) + '%'; mark.style.left = Math.round((a / max) * 100) + '%';
        return el('li', {}, el('span', { text: (overAvg(c.amount, a) ? '⚠️ ' : '') + catName(c.category) }), el('span', { class: 'cg-track' }, f, a ? mark : null), el('span', { class: 'amount', text: kr(c.amount) }));
      })),
      el('p', { class: 'muted small', text: 'Strecket = snittet de 6 månaderna före.' })] : null,
    lyHas ? [el('h3', { class: 'cmp-h', text: `Mot ${monthLabel(ly).toLowerCase()}` }),
      el('dl', { class: 'cmp-ly' },
        el('dt', { text: 'Inkomster' }), el('dd', {}, el('span', { text: kr(tNow.income) }), diff(tNow.income, tLy.income, true)),
        el('dt', { text: 'Kostnader' }), el('dd', {}, el('span', { text: kr(tNow.costs) }), diff(tNow.costs, tLy.costs, false)),
        el('dt', { text: 'Kvar' }), el('dd', {}, el('span', { text: kr(tNow.left, true) }), diff(tNow.left, tLy.left, true)))] : null);
}
