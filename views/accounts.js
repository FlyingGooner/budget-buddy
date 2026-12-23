// Budget buddy – Sparkonton. Vanligt skript (delar globalt scope med app.js), laddas i ordningen i index.html.
// ---------- Sparkonton (balances entered by hand, separate from Kvar) ----------
let dialogAcc = null;
function openAccDialog(a) {
  dialogAcc = a;
  const cur = balanceAt(a, month);
  const isNew = !data.accounts.some((x) => x.id === a.id);   // 2026-11-21: nytt konto direkt, utan sparpost
  $('ad-title').textContent = isNew ? 'Nytt sparkonto' : a.name;
  $('ad-name').value = a.name || '';
  $('ad-delete').hidden = isNew;
  // Nytt konto: namnet överst; befintligt: namnet under Fler inställningar (2026-11-21).
  if (isNew) $('ad-name-new').append($('ad-name-wrap')); else $('ad-more').querySelector('summary').after($('ad-name-wrap'));
  $('ad-more').open = false;
  $('ad-sub').textContent = !cur ? '' : cur.month === month ? `Ifyllt i ${monthLabel(month).toLowerCase()}.` : `Senast ifyllt ${kr(cur.amount)} i ${monthLabel(cur.month).toLowerCase()} – förslaget här är det plus sparandet sedan dess.`;
  const est = estBalance(data, a, month);
  $('ad-amount').value = Object.hasOwn(a.balances, month) ? krInput(a.balances[month]) : '';
  $('ad-amount').placeholder = est && est.estimated ? krInput(est.amount) : '';
  $('ad-pay').value = a.pay ? krInput(a.pay.amount) : '';   // v5: sparande från lönen ligger på kontot
  $('ad-error').textContent = '';
  $('acc-dialog').showModal();
  $('acc-dialog').focus();   // 2026-11-21: inget tangentbord direkt
}
$('ad-cancel').addEventListener('click', () => $('acc-dialog').close());
$('ad-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const raw = $('ad-amount').value.trim();
  const amount = raw ? parseKr(raw) : null;
  if (raw && (amount == null || !isAmount(amount))) { $('ad-error').textContent = 'Skriv ett saldo, t.ex. 45 000 eller 1250,50.'; return; }
  const num = (id) => { const v = $(id).value.trim(); return v ? parseKr(v) : 0; };
  const payAmt = num('ad-pay');
  if (payAmt == null || payAmt < 0) { $('ad-error').textContent = 'Skriv ett belopp, t.ex. 3 400 – eller lämna fältet tomt.'; return; }
  const name = cleanName($('ad-name').value, 30);
  if (!name) { $('ad-error').textContent = 'Skriv ett namn på kontot.'; return; }
  if (data.accounts.some((x) => x.id !== dialogAcc.id && x.name.toLowerCase() === name.toLowerCase())) { $('ad-error').textContent = `Det finns redan ett konto som heter ${name}.`; return; }
  const isNewAcc = !data.accounts.some((x) => x.id === dialogAcc.id);
  if (isNewAcc && data.accounts.length >= MAX_ACCOUNTS) { $('ad-error').textContent = `Max ${MAX_ACCOUNTS} sparkonton – ta bort något först.`; return; }
  const before = JSON.stringify(data);   // Ångra (2026-11-21)
  const old = data.accounts.find((x) => x.id === dialogAcc.id);
  if (!raw && !old?.feeds?.length && !payAmt && !Object.keys(old?.balances || {}).length) { $('ad-error').textContent = 'Skriv ett saldo, t.ex. 45 000 eller 1250,50.'; return; }
  let a = old;
  if (!a) { a = { id: dialogAcc.id, name, balances: {}, feeds: [] }; data.accounts.push(a); }
  a.name = name;
  if (raw) a.balances[month] = amount;
  if (payAmt) a.pay = { amount: payAmt, from: a.pay?.from && a.pay.from <= month ? a.pay.from : month, ...(a.pay?.end ? { end: a.pay.end } : {}) }; else delete a.pay;
  // äldre kopplingar (feeds) behålls som de är
  data = loadData(data);
  $('acc-dialog').close();
  save();
  snackbar(isNewAcc ? `${name} skapat` : `${name} sparat`, 'Ångra', () => { data = loadData(JSON.parse(before)); save(); });
});
$('ad-delete').addEventListener('click', () => {
  const a = dialogAcc;
  $('acc-dialog').close();
  withUndo(`${a.name} ligger i papperskorgen`, () => trashItems(data, 'acc', [a.id], isoToday()));
});

function newAccount() {
  if (data.accounts.length >= MAX_ACCOUNTS) { snackbar(`Max ${MAX_ACCOUNTS} sparkonton – ta bort något först.`); return; }
  openAccDialog({ id: 'a' + newId().slice(-10), name: '', balances: {}, feeds: [] });
}

// ＋ Lägg till → Sparande: välj konto (eller skapa nytt), kontodialogen öppnas.
function openAccPick() {
  if (!data.accounts.length) { newAccount(); return; }
  fill($('ap-list'), data.accounts.map((a) => el('li', {}, el('button', { type: 'button', class: 'acc-set-row',
    on: { click: () => { $('accpick-dialog').close(); setTimeout(() => openAccDialog(a), 0); } } },
    el('span', { text: a.name }), el('span', { class: 'muted', text: (() => { const e = estBalance(data, a, month); return e ? (e.estimated ? '≈ ' : '') + kr(e.amount) : '–'; })() })))));   // värdet, så att man ser vilket konto
  $('accpick-dialog').showModal();
}
$('ap-new').addEventListener('click', () => { $('accpick-dialog').close(); setTimeout(newAccount, 0); });
$('ap-cancel').addEventListener('click', () => $('accpick-dialog').close());
