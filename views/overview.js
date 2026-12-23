// Budget buddy – Översikt: senaste och kommande månader. Vanligt skript (delar globalt scope med app.js), laddas i ordningen i index.html.
// 2026-12-23: Månad för månad (konsumtion i stängda månader) och prognosen borttagna med Stäng månad.
function renderOverview() {
  fill($('overview'), aheadCard());
}

// Kommande 12 månader (2026-11-21): efter räkningar per månad. Tryck på en rad → öppnar månaden.
// 2026-11-21: tre månader syns, resten fälls ut. De tre senaste månaderna står överst.
const AHEAD_SHOWN = 3, PAST_SHOWN = 3;
let aheadOpen = false;
function aheadCard() {
  const start = activeMonth(), ms = Array.from({ length: 12 }, (_, i) => addMonths(start, i));
  const rows = ms.map((m) => ({ m, plan: monthTotals(data, m).left }));
  const past = Array.from({ length: PAST_SHOWN }, (_, i) => addMonths(start, i - PAST_SHOWN)).map((m) => ({ m, plan: monthTotals(data, m).left })).filter((r) => r.plan);
  if (!rows.some((r) => r.plan) && !past.length) return null;
  const cell = (v, cls = '') => el('td', { class: (cls + (v < 0 ? ' neg' : '')).trim(), text: kr(v, true) });
  const open = (m) => () => { showTab('month'); setMonth(m); };
  // 2026-11-23: raderna går att nå med tangentbord och skärmläsare (Enter/mellanslag öppnar månaden).
  const rowAttrs = (m, cls = '') => ({ class: cls, tabindex: '0', role: 'link', 'aria-label': `Öppna ${monthLabel(m).toLowerCase()}`,
    on: { click: open(m), keydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(m)(); } } } });
  return el('div', { class: 'card' },
    el('h2', { text: 'Senaste och kommande månader' }),
    el('table', { class: 'ahead' },
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Månad' }), el('th', { scope: 'col', text: 'Efter räkningar' }))),
      el('tbody', {},
        past.map((r) => el('tr', rowAttrs(r.m, 'past'), el('td', { text: monthShortYear(r.m) }), cell(r.plan))),
        rows.slice(0, aheadOpen ? 12 : AHEAD_SHOWN).map((r, i) => el('tr', rowAttrs(r.m, i === 0 && past.length ? 'now' : ''),
          el('td', { text: monthShortYear(r.m) }), cell(r.plan))))),
    el('button', { type: 'button', class: 'link ahead-more', 'aria-expanded': String(aheadOpen), text: aheadOpen ? 'Visa färre' : `Visa alla 12 månader ›`,
      on: { click: () => { aheadOpen = !aheadOpen; renderOverview(); } } }));
}
