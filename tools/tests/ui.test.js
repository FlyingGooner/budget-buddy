// UI flow tests in dist/budget-buddy.html with tools/tests/ui-seed.json. Run: tools\test.ps1 budget-buddy
const $id = (i) => document.getElementById(i);
const stored = () => JSON.parse(localStorage.getItem('bb.data'));

T.test('appen startar och visar version', () => { T.ok(/^v\d+\.\d+\.\d+$/.test($id('version').textContent), 'versionsetikett'); });
// Imported data is saved normalised (loadData), the seed in localStorage is raw until the first save: compare normalised.
const norm = (d) => JSON.stringify(loadData(d));
T.test('ingen okrypterad export, ingen inklistrad text (2026-12-23), okrypterad fil importeras, med ångra', async () => {
  T.ok(!$id('export-text') && !$id('export-btn'), 'textexporten finns kvar');
  T.ok(!$id('import-text') && !$id('import-btn'), 'Klistra in text finns kvar');
  const txt = exportText(data, isoToday());   // an old unencrypted backup
  const before = stored();
  pickFile([txt.replace('"Hyra"', '"Hyra 2"')]);
  await T.until(() => $id('import-dialog').open, 'bekräftelsedialog');
  T.ok($id('imp-sum').textContent.includes('återkommande poster'), 'sammanfattning');
  $id('imp-ok').click();
  await T.until(() => stored().recurring.some((a) => a.name === 'Hyra 2'), 'importen sparades inte');
  $id('snack-action').click();
  await T.until(() => norm(stored()) === norm(before), 'ångra återställde inte');
});
// Backup file (U5). Since 2026-11-15 the app makes the code itself (bb.pwd): saving is one tap without a dialog,
// a file locked with the saved code opens without a question, another code → the password dialog.
// Downloads are caught at <a download> (no host in the test file).
const PW = 'Bollen-Hoppar-2026!';
const savedPwd = () => localStorage.getItem('bb.pwd');
const catchDownload = async (fn) => {
  let saved = null, blob = null;
  const realClick = HTMLAnchorElement.prototype.click, realUrl = URL.createObjectURL;
  HTMLAnchorElement.prototype.click = function () { saved = { href: this.href, name: this.download }; };
  URL.createObjectURL = (b) => { blob = b; return realUrl.call(URL, b); };   // read the Blob itself: fetch(blob:) is blocked by connect-src
  try { await fn(); await T.real(T.until(() => saved, 'ingen nedladdning')); }
  finally { HTMLAnchorElement.prototype.click = realClick; URL.createObjectURL = realUrl; }
  saved.text = blob ? await blob.text() : null;
  return saved;
};
const pickFile = (parts, name = 'x.txt', type = 'text/plain') => {
  const input = $id('import-file');
  const dt = new DataTransfer(); dt.items.add(new File(parts, name, { type }));
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return input;
};
let encFile = null, otherFile = null;
const closeImport = async () => { $id('import-dialog').querySelector('button[value="cancel"]').click(); await T.until(() => !$id('import-dialog').open, 'importdialogen stängdes inte'); await T.wait(50); };
T.test('backup-fil: ett tryck, krypterad med den sparade koden, budget-buddy-datum.txt', async () => {
  T.ok(savedPwd(), 'koden skapades vid start');
  const saved = await catchDownload(async () => {
    $id('backup-save').click();
    T.ok(!$id('pw-dialog').open, 'ingen lösenordsdialog');
  });
  T.ok(/^budget-buddy-\d{4}-\d{2}-\d{2}\.txt$/.test(saved.name), 'filnamn ' + saved.name);
  T.ok(saved.href.startsWith('blob:'), 'blob-länk');
  T.ok(saved.text && Backup.isEncrypted(saved.text) && !saved.text.includes('Buffert'), 'filen är krypterad');
  const t = await T.real(Backup.decrypt(saved.text, savedPwd(), 'budget-buddy', MAX_IMPORT_CHARS));
  T.ok(t && t.text.includes('Buffert'), 'öppnas med den sparade koden');
  encFile = saved.text;
  otherFile = await T.real(Backup.encrypt(exportText(data, isoToday()), PW, 'budget-buddy'));
});
T.test('förenklat (2026-12-23): ingen Välj egen kod, inga Valutakurser, inga ↻ ★ ✎, ingen + Lägg till i …', () => {
  for (const id of ['pwd-own', 'rates-save', 'rates-reset', 'rate-USD']) T.ok(!$id(id), id + ' finns kvar');
  T.eq(document.querySelectorAll('#tab-month .markers, #tab-month .add-like, #tab-month .ie-total, #tab-month .delta').length, 0);
  T.ok(/ECB/.test($id('rates-note').textContent), 'kursraden under Hemvaluta');
});
T.test('backup-fil: sparade koden → bekräftelse direkt → ersätter, med ångra', async () => {
  T.ok(encFile, 'krypterad fil från tidigare test');
  const before = stored();
  const input = pickFile([encFile], 'vad-som-helst.bin', 'image/png');
  await T.real(T.until(() => $id('import-dialog').open, 'ingen bekräftelsedialog'));
  T.ok(!$id('pw-dialog').open, 'frågade efter lösenord');
  T.eq(input.value, '', 'filväljaren nollställdes inte');
  T.ok($id('imp-sum').textContent.includes('sparade lösenordet'), 'upplåst med sparade koden');
  $id('imp-ok').click();
  await T.until(() => norm(stored()) === norm(before), 'importen ändrade datan');
  T.ok(document.querySelector('#snackbar:not([hidden])'), 'ångra-snackbar');
});
T.test('backup-fil: annan kod → lösenord, fel lösenord ändrar inget, Avbryt ändrar inget', async () => {
  const before = localStorage.getItem('bb.data'), pwd = savedPwd();
  $id('import-error').textContent = '';
  pickFile([otherFile]);
  await T.real(T.until(() => $id('pw-dialog').open, 'ingen lösenordsdialog'));
  T.ok($id('pw-2-row').hidden && !$id('pw-show-row').hidden, 'bara ett fält vid import, Visa lösenord finns');
  T.ok(/sparade lösenordet passade inte/.test($id('pw-text').textContent), 'säger att sparade koden inte passade');
  $id('pw-1').value = 'Fel2026!x'; $id('pw-ok').click();
  await T.real(T.until(() => /Fel lösenord eller skadad fil/.test($id('pw-error').textContent), 'felmeddelande saknas i dialogen'));
  T.ok($id('pw-dialog').open && !$id('import-dialog').open, 'dialogen står kvar för nytt försök');
  $id('pw-cancel').click();
  await T.wait(50);
  pickFile([otherFile]);
  await T.real(T.until(() => $id('pw-dialog').open, 'ingen lösenordsdialog'));
  $id('pw-cancel').click();
  await T.wait(50);
  T.ok(!$id('import-dialog').open, 'dialog öppnades efter Avbryt');
  T.eq(localStorage.getItem('bb.data'), before);
  T.eq(savedPwd(), pwd, 'koden ändrades');
});
T.test('import: fil med annan kod frågar efter lösenord, koden används sedan', async () => {
  const pwd = savedPwd();
  pickFile([otherFile]);
  await T.real(T.until(() => $id('pw-dialog').open, 'ingen lösenordsdialog'));
  $id('pw-1').value = PW; $id('pw-ok').click();
  await T.real(T.until(() => $id('import-dialog').open, 'ingen bekräftelsedialog'));
  await closeImport();
  T.eq(savedPwd(), PW, 'koden från filen sparas');
  localStorage.setItem('bb.pwd', pwd); renderPwd();
});
T.test('backup-fil: okrypterad gammal fil läses in som förut', async () => {
  pickFile([exportText(data, isoToday())]);
  await T.until(() => $id('import-dialog').open, 'ingen bekräftelsedialog');
  T.ok(!$id('pw-dialog').open, 'lösenord krävdes för okrypterad fil');
  await closeImport();
});
T.test('backup-fil: binärfil och fel app avvisas, inget ändras', async () => {
  const before = localStorage.getItem('bb.data');
  for (const [parts, re] of [[[new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xff])], /teckenkodning/], [['{"app":"follow-diet-tracker","format":1,"data":{}}'], /./]]) {
    $id('import-error').textContent = '';
    pickFile(parts);
    await T.until(() => re.test($id('import-error').textContent), 'fel saknas: ' + re).catch((e) => { throw new Error(e.message + ' text=' + $id('import-error').textContent + ' dlg=' + [...document.querySelectorAll('dialog[open]')].map((d) => d.id)); });
    T.ok(!$id('import-dialog').open, 'dialog öppnades ' + re + ' text=' + $id('import-error').textContent + ' sum=' + $id('imp-sum').textContent);
  }
  T.eq(localStorage.getItem('bb.data'), before);
});
T.test('import av fil med fel text visar fel och ändrar inget', async () => {
  const before = localStorage.getItem('bb.data');
  $id('import-error').textContent = '';
  pickFile(['inte json']);
  await T.until(() => $id('import-error').textContent.length > 0, 'felmeddelande');
  T.ok(!$id('import-dialog').open, 'ingen dialog');
  T.eq(localStorage.getItem('bb.data'), before);
});
T.test('elak text visas som text, inga img i sidan', () => { T.eq(document.querySelectorAll('main img:not(.shot)').length, 0); });
T.test('Hjälp: 11 avsnitt (som rubrikerna i docs/MANUAL.md), alla bilder laddas', async () => {
  const help = document.querySelector('#tab-settings .help');
  T.eq(help.querySelectorAll('details').length, 12);
  const imgs = [...help.querySelectorAll('img.shot')];
  T.eq(imgs.length, 2);   // installationsbilderna (Android, iPhone)
  showTab('settings', false);   // loading="lazy": the pictures load only when the tab is shown
  for (let d = help.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;   // Hjälp ligger i hopfällda kort
  help.querySelectorAll('details').forEach((d) => { d.open = true; });
  imgs.forEach((i) => i.scrollIntoView());
  try { await T.until(() => imgs.every((i) => i.complete && i.naturalWidth > 0), 'en bild laddades inte'); } finally { showTab('month', false); }
});

T.test('Radera all data: ligger sist i Data, Avbryt ändrar inget, Radera tömmer', async () => {
  const btn = $id('reset');
  T.ok(btn.closest('#data-card'), 'knappen ligger i kortet Data');
  const before = localStorage.getItem('bb.data');
  const dlg = $id('confirm-dialog');
  btn.click(); T.ok(dlg.open, 'bekräftelsedialog');
  dlg.querySelector('[value="cancel"]').click(); await T.wait();
  T.ok(!dlg.open, 'Avbryt stängde inte');
  T.eq(localStorage.getItem('bb.data'), before, 'Avbryt ändrade data');
  btn.click(); $id('cd-ok').click();
  await T.until(() => !stored().recurring.length, 'datan raderades inte');
});
T.test('Lösenordsgenerator: fyller båda fälten, Kopiera bara för genererat lösenord (U5)', async () => {
  const $id = (id) => document.getElementById(id);
  const done = Backup.askPassword('export');
  T.ok($id('pw-copy').disabled && $id('pw-user').autocomplete === 'username', 'Kopiera avstängd före generering');
  $id('pw-gen').click();
  const pwd = $id('pw-1').value;
  T.ok(/^([A-Za-z2-9]{4}-){3}[A-Za-z2-9]{4}$/.test(pwd) && pwd === $id('pw-2').value && $id('pw-show').checked, 'båda fälten ifyllda och synliga');
  T.ok(!$id('pw-preview').hidden && !$id('pw-copy').hidden && !$id('pw-copy').disabled, 'förhandsvisning och Kopiera');
  $id('pw-1').value += 'x'; $id('pw-1').dispatchEvent(new Event('input'));
  T.ok($id('pw-copy').disabled, 'Kopiera av när lösenordet ändras för hand');
  $id('pw-cancel').click();
  T.eq(await done, null);
  T.eq([$id('pw-1').value, $id('pw-preview').children.length], ['', 0], 'fält och förhandsvisning töms');
});
T.test('bakåt går tillbaka genom besökta flikar', async () => {
  const nav = (t) => document.querySelector(`#nav button[data-tab="${t}"]`).click();
  const shown = () => document.querySelector('.tab:not([hidden])')?.id;
  nav('month'); nav('settings');
  T.eq([shown(), location.hash], ['tab-settings', '#settings']);
  history.back();
  await T.until(() => shown() === 'tab-month', 'bakåt visar Månad');
});
T.test('Lägg till → Kostnad → Engång öppnar engångsrutan med typen vald (2026-12-23)', async () => {
  $id('add-any').click(); await T.wait();
  document.querySelector('#add-dialog [data-step="expense"]').click(); await T.wait();
  T.ok(!$id('add-step').hidden && $id('add-title').textContent === 'Ny kostnad', 'steg 2 visas');
  $id('add-once').click();
  await T.until(() => $id('row-dialog').open, 'engångsrutan öppnades inte');
  T.eq([$id('rd-type').value, $id('rd-type').closest('label').hidden, $id('rd-title').textContent], ['expense', true, 'Ny engångskostnad']);
  $id('rd-cancel').click(); await T.until(() => !$id('row-dialog').open);
  $id('add-any').click(); await T.wait();
  T.ok($id('add-step').hidden, 'Lägg till börjar om från första steget');
  document.querySelector('#add-dialog [data-step="income"]').click(); await T.wait();
  $id('add-rec').click();
  await T.until(() => $id('new-dialog').open, 'Ny inkomst öppnades inte');
  $id('nd-cancel').click(); await T.until(() => !$id('new-dialog').open);
});
T.test('förenklat (2026-12-23): inga sparkonton, Alla poster, Kopiera, Hur ofta eller Hoppa över; engång har kategori', async () => {
  for (const id of ['all-items', 'all-dialog', 'acc-dialog', 'accpick-dialog', 'add-copyprev', 'rd-skip', 'rd-reset', 'f-every'])
    T.ok(!$id(id), id + ' finns kvar');
  T.ok(!$id('exp-form').elements.every, 'Hur ofta i Ny kostnad');
  T.eq([...document.querySelectorAll('#add-dialog [data-step], #add-dialog [data-add]')].map((b) => b.dataset.step || b.dataset.add), ['income', 'expense']);
  // Sparande är en vanlig kostnad: kategorin går att välja i Ny kostnad
  focusAdd('expense'); await T.wait();
  T.ok([...$id('exp-form').elements.category.options].some((o) => o.value === 'savings'), 'Sparande saknas bland kategorierna');
  $id('nd-cancel').click(); await T.until(() => !$id('new-dialog').open);
  // ny engångskostnad hamnar i Övrigt
  openOnceDialog('expense'); await T.wait();
  T.ok(!$id('rd-cat').closest('label').hidden && $id('rd-cat').value === 'other', 'kategorivalet, Övrigt förvalt');
  $id('rd-name').value = 'Resa'; $id('rd-amount').value = '1200';
  $id('rd-save').click();
  await T.until(() => stored().oneOffs.some((o) => o.name === 'Resa'), 'engångsposten sparades inte');
  const o = stored().oneOffs.find((x) => x.name === 'Resa');
  T.eq([o.category, o.month, o.amount], ['other', month, 120000]);
  data.oneOffs = data.oneOffs.filter((x) => x.id !== o.id); save();
});
T.test('Utfall (2026-12-23): fylls i och visas i månaden, följer inte med till nästa', async () => {
  const m0 = month, cur = activeMonth(), next = addMonths(cur, 1);
  data.recurring.push({ id: 'lf2', name: 'Lön L', type: 'income', amount: 100000, category: 'salary', start: '2026-01' });
  save(); setMonth(cur); await T.wait();
  const inc0 = monthTotals(data, next).income;
  document.querySelector('#summary .sum-out').click();
  await T.until(() => $id('left-dialog').open, 'rutan öppnades inte');
  $id('ld-amount').value = '5000'; $id('ld-form').requestSubmit();
  await T.until(() => /\+5\s000\skr/.test(document.querySelector('#summary .sum-out-n').textContent), $id('summary').textContent);
  T.ok(document.querySelector('#summary .big-row .big + .sum-out'), 'Utfall till höger om beloppet');
  T.ok(/^-?\d+ %$/.test(document.querySelector('#summary .sum-out-p')?.textContent || ''), 'procent av efter räkningar');
  T.eq(monthTotals(data, next).income, inc0, 'räknas inte in i nästa månad');
  setMonth(next); await T.wait();
  T.eq(document.querySelectorAll('#summary .prev-left').length, 0, 'ingen Kvar från-rad');
  data.oneOffs = data.oneOffs.filter((o) => o.name !== 'Kvar från förra månaden'); data.recurring = data.recurring.filter((r) => r.id !== 'lf2'); save(); setMonth(m0);
});
T.test('Lönedag (v10, 2026-12-23): perioden står under namnet, byte har Ångra', async () => {
  const m0 = month;
  data.settings.payday = 1; save(); render(); await T.wait();
  T.eq($id('s-payday').value, '1');
  T.eq(document.querySelectorAll('#month-title .m-span').length, 0, 'kalendermånad: inga datum');
  $id('s-payday').value = '25'; $id('s-payday').dispatchEvent(new Event('change'));
  await T.until(() => stored().settings.payday === 25, 'lönedagen sparades inte');
  T.eq(activeMonth(), '2026-10', '9 nov hör till oktober med lönedag 25');
  setMonth('2026-12'); await T.wait();
  T.ok(/Lön 23 dec · till 24 jan/.test($id('month-title').textContent), $id('month-title').textContent);
  T.eq(salaryOf('2026-11'), 'novembers lön'); T.eq(salaryOf('2027-03'), 'mars lön');   // rutans rubrik
  $id('s-payday').value = '1'; $id('s-payday').dispatchEvent(new Event('change'));
  await T.until(() => stored().settings.payday === 1, 'tillbaka');
  setMonth(m0);
});
T.test('Markera flera (2026-12-23): markera två poster och ta bort dem på en gång, Ångra tar tillbaka', async () => {
  data.recurring.push({ id: 'ms1', name: 'Gym', type: 'expense', amount: 30000, category: 'other', start: '2026-01' },
    { id: 'ms2', name: 'Lön M', type: 'income', amount: 100000, category: 'salary', start: '2026-01' });
  save(); setMonth(activeMonth()); await T.wait();
  const n0 = stored().recurring.length + stored().oneOffs.length;
  startSel(null); await T.wait();
  T.ok(!$id('sel-bar').hidden && $id('add-pair').hidden, 'markeringsläget visas');
  T.ok($id('sel-delete').disabled, 'Ta bort avstängd utan markering');
  document.querySelectorAll('#expense-card details').forEach((d) => { d.open = true; });
  const rows = [...document.querySelectorAll('#tab-month .row-main')].slice(0, 2);
  rows[0].click(); await T.wait();
  document.querySelectorAll('#tab-month .row-main')[1].click(); await T.wait();
  T.eq($id('sel-count').textContent, '2 markerade');
  T.eq(document.querySelectorAll('#tab-month .row-main.picked').length, 2);
  T.ok(!$id('row-dialog').open, 'ingen ruta öppnas i markeringsläget');
  $id('sel-delete').click();
  await T.until(() => stored().recurring.length + stored().oneOffs.length === n0 - 2, 'två poster borttagna');
  T.ok($id('sel-bar').hidden && !$id('add-pair').hidden, 'tillbaka till vanligt läge');
  await T.until(() => [...document.querySelectorAll('button')].some((b) => b.textContent === 'Ångra' && b.offsetParent), 'Ångra visas');
  [...document.querySelectorAll('button')].find((b) => b.textContent === 'Ångra' && b.offsetParent).click();
  await T.until(() => stored().recurring.length + stored().oneOffs.length === n0, 'Ångra tog tillbaka');
  startSel(null); await T.wait(); $id('sel-cancel').click(); await T.wait();
  T.ok($id('sel-bar').hidden, 'Avbryt lämnar markeringsläget');
});
T.test('Visa alla kostnader (2026-12-23): öppnar alla kategorier, Fäll ihop stänger', async () => {
  data.recurring.push({ id: 'va1', name: 'El', type: 'expense', amount: 50000, category: 'home', start: '2026-01' },
    { id: 'va2', name: 'Buss', type: 'expense', amount: 40000, category: 'transport', start: '2026-01' });
  save(); setMonth(activeMonth()); await T.wait();
  const b = () => document.querySelector('#income-card .show-all');
  T.ok(b(), 'knappen finns'); T.eq(b().textContent, 'Visa alla kostnader');
  b().click(); await T.wait();
  T.ok([...document.querySelectorAll('#income-card details.cat-group')].every((d) => d.open), 'alla öppna');
  T.eq(b().textContent, 'Fäll ihop kategorierna');
  b().click(); await T.wait();
  T.ok([...document.querySelectorAll('#income-card details.cat-group')].every((d) => !d.open), 'alla stängda');
  data.recurring = data.recurring.filter((r) => !r.id.startsWith('va')); save();
});
T.test('Markera flera: Flytta till kategori (2026-12-23), Ångra tar tillbaka', async () => {
  data.recurring.push({ id: 'mv1', name: 'Spotify', type: 'expense', amount: 12000, category: 'other', start: '2026-01' },
    { id: 'mv2', name: 'Netflix', type: 'expense', amount: 15000, category: 'other', start: '2026-01' });
  save(); setMonth(activeMonth()); await T.wait();
  startSel(null); await T.wait();
  T.ok($id('sel-move').disabled, 'Flytta avstängd utan markering');
  sel.add('rec:mv1'); sel.add('rec:mv2'); renderMonth();
  T.ok(!$id('sel-move').disabled, 'Flytta går att välja');
  $id('sel-move').value = 'home'; $id('sel-move').dispatchEvent(new Event('change'));
  await T.until(() => stored().recurring.filter((r) => r.id.startsWith('mv')).every((r) => r.category === 'home'), 'flyttade');
  T.ok($id('sel-bar').hidden, 'markeringen avslutad');
  [...document.querySelectorAll('button')].find((b) => b.textContent === 'Ångra' && b.offsetParent).click();
  await T.until(() => stored().recurring.filter((r) => r.id.startsWith('mv')).every((r) => r.category === 'other'), 'Ångra');
  data.recurring = data.recurring.filter((r) => !r.id.startsWith('mv')); save();
});
T.test('Långt tryck på en rad startar markeringen (ingen knapp Markera flera)', async () => {
  data.recurring.push({ id: 'lp1', name: 'Tidning', type: 'expense', amount: 9900, category: 'other', start: '2026-01' });
  save(); setMonth(activeMonth()); await T.wait();
  T.ok(!$id('sel-start'), 'knappen finns inte');
  const row = [...document.querySelectorAll('#tab-month .row-main')].find((b) => b.textContent.includes('Tidning'));
  row.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  await T.until(() => !$id('sel-bar').hidden, 'långt tryck startade inte markeringen');
  T.eq($id('sel-count').textContent, '1 markerad');
  endSel(); data.recurring = data.recurring.filter((r) => r.id !== 'lp1'); save();
});
T.test('Nytt belopp varje månad från … (2026-12-23): tidigare månader behåller det gamla', async () => {
  const m0 = month, cur = activeMonth(), prev = addMonths(cur, -1), next = addMonths(cur, 1);
  data.recurring.push({ id: 'ah1', name: 'Bredband', type: 'expense', amount: 39900, category: 'home', start: '2026-01' });
  save(); setMonth(cur); await T.wait();
  openRowDialog(rowsForMonth(data, cur).find((r) => r.id === 'ah1'));
  T.ok(!$id('rd-ahead-row').hidden, 'växeln visas för återkommande');
  $id('rd-amount').value = '449'; $id('rd-ahead').checked = true; $id('rd-form').requestSubmit();
  await T.until(() => !$id('row-dialog').open, 'rutan stängdes inte');
  const amt = (m) => rowsForMonth(data, m).find((r) => r.name === 'Bredband').amount;
  T.eq([amt(prev), amt(cur), amt(next)], [39900, 44900, 44900]);
  T.eq(rowsForMonth(data, cur).filter((r) => r.name === 'Bredband').length, 1, 'bara en post per månad');
  data.recurring = data.recurring.filter((r) => r.name !== 'Bredband'); save(); setMonth(m0);
});
T.test('Tillbaka i appen fäller ihop allt igen (2026-12-23)', async () => {
  data.recurring.push({ id: 'fv1', name: 'El', type: 'expense', amount: 50000, category: 'home', start: '2026-01' },
    { id: 'fv2', name: 'Buss', type: 'expense', amount: 40000, category: 'transport', start: '2026-01' });
  save(); setMonth(activeMonth()); await T.wait();
  document.querySelector('#income-card .show-all').click(); await T.wait();
  T.ok(document.querySelectorAll('#tab-month details.cat-group[open]').length >= 2, 'öppna');
  document.dispatchEvent(new Event('visibilitychange')); await T.wait();
  T.eq(document.querySelectorAll('#tab-month details[open]').length, 0, 'hopfällt');
  data.recurring = data.recurring.filter((r) => !r.id.startsWith('fv')); save();
});
T.test('Historik (2026-12-23): 3/6/12 mån, diagram och tabell, tryck på en månad öppnar den', async () => {
  data.recurring.push({ id: 'hi1', name: 'Lön H', type: 'income', amount: 300000, category: 'salary', start: addMonths(activeMonth(), -8) });
  save();
  showTab('history'); await T.wait();
  T.ok(!$id('tab-history').hidden, 'fliken visas');
  T.eq([...document.querySelectorAll('#hist-range .seg-btn')].map((b) => b.textContent), ['3 mån', '6 mån', '12 mån']);
  const vis = () => [...document.querySelectorAll('#hist-table tbody tr')].filter((r) => !r.closest('[hidden]')).length;
  T.eq(document.querySelectorAll('#hist-table tbody tr').length, 6, '6 månader förvalt');
  T.eq(vis(), 3, 'bara de 3 senaste syns');
  document.querySelector('.h-more-btn').click(); await T.wait();
  T.eq(vis(), 6, 'Visa fler fäller ut');
  [...document.querySelectorAll('#hist-range .seg-btn')][0].click(); await T.wait();
  T.eq(document.querySelectorAll('#hist-table tbody tr').length, 3);
  [...document.querySelectorAll('#hist-range .seg-btn')][2].click(); await T.wait();
  { const n = document.querySelectorAll('#hist-table tbody tr').length; T.ok(n >= 9 && n <= 12, '12 mån (från första månaden med poster): ' + n); }
  T.ok(document.querySelectorAll('#hist-chart polyline.h-line').length === 3, 'tre linjer');
  document.querySelector('#hist-table tbody .h-goto').click(); await T.wait();
  T.ok(!$id('tab-month').hidden && month === activeMonth(), 'öppnar månaden');
  data.recurring = data.recurring.filter((r) => r.id !== 'hi1'); save();
});
