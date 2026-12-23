// Budget buddy – Historik (2026-12-23, önskemål). Vanligt skript (delar globalt scope med app.js och views/month.js).
// De senaste 3, 6 eller 12 månaderna (löneperioder) fram till den aktuella: ett linjediagram (inkomster, kostnader,
// efter räkningar och utfall) och en tabell med samma tal. Enkel på begäran: inga nyckeltal. Allt räknas ur data – inget sparas.
// Diagrammet: SVG med createElementNS/setAttribute (aldrig markup), en y-axel i kronor, tunna linjer, punkter ≥ 8 px,
// hårkors + ruta med alla serier vid tryck/hover/piltangenter. Färgerna är en validerad kategorisk palett (dataviz),
// i fast ordning per serie: 1 efter räkningar, 2 kostnader, 3 inkomster, 4 utfall.
'use strict';

const HIST_RANGES = [3, 6, 12];
let histRange = 6;
let histFocus = null;   // index för månaden som hårkorset står på (null = ingen)

function svgEl(tag, attrs = {}, ...children) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null) continue;
    if (/^(on|style$|href$|src$|xlink:href$)/i.test(k)) throw new Error('svg: unsafe attribute ' + k);
    n.setAttribute(k, String(v));
  }
  for (const c of children.flat()) if (c != null && c !== false) n.append(c);
  return n;
}

// Serierna i fast ordning (färgen följer serien, aldrig rangordningen).
const HIST_SERIES = [
  { key: 'left', name: 'Efter räkningar', cls: 'h-s1' },
  { key: 'costs', name: 'Kostnader', cls: 'h-s2' },
  { key: 'income', name: 'Inkomster', cls: 'h-s3' },
  { key: 'outcome', name: 'Utfall', cls: 'h-s4', dots: true },   // bara punkter: finns bara där det är ifyllt
];

function histMonths() {
  const end = activeMonth();
  let ms = Array.from({ length: histRange }, (_, i) => addMonths(end, i - histRange + 1));
  const first = ms.findIndex((m) => rowsForMonth(data, m).length);   // tomma månader innan budgeten började visas inte
  ms = first < 0 ? [] : ms.slice(first);
  return ms.map((m) => {
    const t = monthTotals(data, m), o = leftEntry(addMonths(m, 1));
    return { m, income: t.income, costs: t.costs, left: t.left, savings: t.savings, outcome: o ? signedLeft(o) : null };
  });
}

// "12 000" → "12k", "1 250 000" → "1,3 mn" – korta axeltal (sv). Beloppen i ören.
function shortKr(ore) {
  const v = Math.round(ore / 100), a = Math.abs(v);
  if (a >= 1e6) return `${(v / 1e6).toFixed(1).replace('.', ',')} mn`;
  if (a >= 1e3) return `${Math.round(v / 1e3)}k`;
  return String(v);
}
function niceStep(range, n) {
  const raw = range / n, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

function renderHistory() {
  const box = $('tab-history');
  if (!box) return;
  const rows = histMonths();
  $('hist-range').replaceChildren(...HIST_RANGES.map((n) => el('button', { type: 'button', class: 'seg-btn', 'aria-pressed': n === histRange ? 'true' : 'false',
    text: `${n} mån`, on: { click: () => { histRange = n; histFocus = null; histMore = false; renderHistory(); } } })));
  const sub = rows.length ? `${monthLabel(rows[0].m)} – ${monthLabel(rows[rows.length - 1].m)}` : '';
  $('hist-sub').textContent = sub;
  if (rows.length < 2) {
    $('hist-table').hidden = true;
    fill($('hist-chart'), el('p', { class: 'muted hist-empty', text: rows.length ? 'Historiken fylls på månad för månad – kom tillbaka nästa månad.' : 'Lägg till inkomster och kostnader under Månad, så växer historiken här.' }));
    return;
  }
  $('hist-table').hidden = false;
  renderHistChart(rows);
  renderHistTable(rows);
}

function renderHistChart(rows) {
  const host = $('hist-chart');
  const W = Math.max(280, Math.round(host.clientWidth || 340) - 28), H = 210;
  const padL = 40, padR = 18, padT = 12, padB = 26;   // padR 18: sista månaden (Dec) klipptes
  const vals = rows.flatMap((r) => HIST_SERIES.map((s) => r[s.key]).filter((v) => v != null));
  let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
  if (hi === lo) hi = lo + 100000;
  const step = niceStep(hi - lo, 4);
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const x = (i) => padL + (rows.length === 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (rows.length - 1));
  const y = (v) => padT + ((hi - v) * (H - padT - padB)) / (hi - lo);
  const grid = [];
  for (let v = lo; v <= hi + 1; v += step) {
    grid.push(svgEl('line', { class: v === 0 ? 'h-zero' : 'h-grid', x1: padL, x2: W - padR, y1: y(v), y2: y(v) }),
      svgEl('text', { class: 'h-ylab', x: padL - 6, y: y(v) + 4, 'text-anchor': 'end' }, shortKr(v)));
  }
  const every = rows.length > 6 ? 2 : 1;   // 12 månader: varannan etikett, så att de inte krockar
  const xl = rows.map((r, i) => ((rows.length - 1 - i) % every ? null : svgEl('text', { class: 'h-xlab', x: x(i), y: H - 8, 'text-anchor': 'middle' }, monthShortLabel(r.m))));
  const series = HIST_SERIES.map((s) => {
    const pts = rows.map((r, i) => (r[s.key] == null ? null : [x(i), y(r[s.key])]));
    const line = s.dots ? null : svgEl('polyline', { class: 'h-line ' + s.cls, points: pts.filter(Boolean).map((p) => p.join(',')).join(' ') });
    const dots = pts.map((p) => (p ? (s.dots
      ? svgEl('rect', { class: 'h-dot h-diamond ' + s.cls, x: p[0] - 4.5, y: p[1] - 4.5, width: 9, height: 9, transform: `rotate(45 ${p[0]} ${p[1]})` })
      : svgEl('circle', { class: 'h-dot ' + s.cls, cx: p[0], cy: p[1], r: 4 })) : null));
    return svgEl('g', { class: 'h-series' }, line, dots);
  });
  const cross = svgEl('line', { class: 'h-cross', x1: 0, x2: 0, y1: padT, y2: H - padB, visibility: 'hidden' });
  const svg = svgEl('svg', { class: 'h-svg', viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', tabindex: '0',
    'aria-label': `Diagram: inkomster, kostnader, efter räkningar och utfall ${monthLabel(rows[0].m)} – ${monthLabel(rows[rows.length - 1].m)}. Samma tal finns i tabellen nedan.` },
    grid, xl, series, cross);
  const tip = el('div', { class: 'h-tip', hidden: true, 'aria-live': 'polite' });
  const legend = el('ul', { class: 'h-legend' }, HIST_SERIES.filter((s) => !s.dots || rows.some((r) => r.outcome != null)).map((s) =>
    el('li', {}, el('span', { class: 'h-key ' + s.cls + (s.dots ? ' h-key-dot' : ''), 'aria-hidden': 'true' }), el('span', { text: s.name }))));
  const show = (i) => {
    if (i == null) { cross.setAttribute('visibility', 'hidden'); tip.hidden = true; histFocus = null; return; }
    histFocus = i;
    const r = rows[i];
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    fill(tip, el('p', { class: 'h-tip-m', text: monthLabel(r.m) }),
      HIST_SERIES.filter((s) => r[s.key] != null).map((s) => el('p', { class: 'h-tip-r' },
        el('strong', { text: kr(r[s.key], s.key === 'left' || s.key === 'outcome') }), el('span', { class: 'h-key ' + s.cls + (s.dots ? ' h-key-dot' : ''), 'aria-hidden': 'true' }), el('span', { text: s.name }))));
    tip.hidden = false;
    const px = (x(i) / W) * svg.getBoundingClientRect().width;
    const tw = tip.offsetWidth || 160, bw = host.clientWidth;
    tip.style.left = Math.max(0, Math.min(bw - tw, px + 14 - (px > bw / 2 ? tw + 28 : 0))) + 'px';
  };
  const nearest = (ev) => {
    const b = svg.getBoundingClientRect(), vx = ((ev.clientX - b.left) / b.width) * W;
    let best = 0;
    rows.forEach((_, i) => { if (Math.abs(x(i) - vx) < Math.abs(x(best) - vx)) best = i; });
    return best;
  };
  svg.addEventListener('pointermove', (ev) => show(nearest(ev)));
  svg.addEventListener('pointerdown', (ev) => show(nearest(ev)));
  svg.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') show(null); });
  svg.addEventListener('blur', () => show(null));
  svg.addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    ev.preventDefault();
    const i = histFocus == null ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, histFocus + (ev.key === 'ArrowRight' ? 1 : -1)));
    show(i);
  });
  fill(host, legend, el('div', { class: 'h-plot' }, svg, tip));
  if (histFocus != null && histFocus < rows.length) show(histFocus);
}

// Tabellen (2026-12-23, enkel): de 3 senaste månaderna syns, resten fälls ut med Visa fler – så att det inte blir rörigt.
const HIST_SHOW = 3;
let histMore = false;
function renderHistTable(rows) {
  const head = ['Månad', 'In', 'Ut', 'Efter räkn.', 'Utfall'];
  const tr = (r) => el('tr', {},
    el('th', { scope: 'row' }, el('button', { type: 'button', class: 'link h-goto', text: monthShortYear(r.m), 'aria-label': `Visa ${monthLabel(r.m).toLowerCase()} under Månad`,
      on: { click: () => { month = r.m; showTab('month'); render(); } } })),
    el('td', { class: 'num', text: kr(r.income) }),
    el('td', { class: 'num', text: kr(r.costs) }),
    el('td', { class: 'num ' + (r.left < 0 ? 'neg' : ''), text: kr(r.left, true) }),
    el('td', { class: 'num ' + (r.outcome != null && r.outcome < 0 ? 'neg' : ''), text: r.outcome == null ? '–' : kr(r.outcome, true) }));
  const newest = rows.slice().reverse(), rest = newest.slice(HIST_SHOW);
  fill($('hist-table'),
    el('div', { class: 'h-table-wrap' }, el('table', { class: 'h-table' },
      el('thead', {}, el('tr', {}, head.map((h, i) => el('th', { scope: 'col', class: i ? 'num' : '', text: h })))),
      el('tbody', {}, newest.slice(0, HIST_SHOW).map(tr)),
      rest.length ? el('tbody', { class: 'h-more', hidden: !histMore }, rest.map(tr)) : null)),
    rest.length ? el('button', { type: 'button', class: 'link h-more-btn', 'aria-expanded': histMore ? 'true' : 'false',
      text: histMore ? 'Visa färre' : (rest.length === 1 ? 'Visa 1 månad till' : `Visa ${rest.length} månader till`),
      on: { click: () => { histMore = !histMore; renderHistTable(rows); } } }) : null);
}

let histW = 0;
addEventListener('resize', () => { const w = $('hist-chart')?.clientWidth || 0; if (w && w !== histW && !$('tab-history').hidden) { histW = w; renderHistory(); } });
