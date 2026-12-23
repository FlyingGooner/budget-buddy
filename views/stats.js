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

// 2026-12-23: kortet Förra månaden (konsumtion i stängda månader) borttaget med Stäng månad.
function renderStats() {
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
