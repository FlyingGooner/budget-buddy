// Budget buddy – Nya poster (2026-11-18: sidan Poster borttagen, formulären i rutan Ny post). Vanligt skript (delar globalt scope med app.js), laddas i ordningen i index.html.
// ---------- Items (recurring): separate cards for income and expenses ----------
// Fyller formulärens val (kategori, person, valuta); anropas vid varje render.
function renderItems() {
  for (const f of [$('inc-form'), $('exp-form')]) {
    fillCategorySelect(f.elements.category, f.elements.category.value, f.dataset.type);
    fillPersonSelect(f.elements.person, f.elements.person.value);
  }
}

// Quick add: name + amount (+ category). Every month (v9), from the month being viewed.
function setupAddForm(form) {
  const type = form.dataset.type;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = form.elements, err = form.querySelector('.error');
    // Income has no name field: the category is the name ("Lön", "Barnbidrag" …).
    const name = f.name ? cleanName(f.name.value) : catName(f.category.value);
    const amount = parseKr(f.amount.value);
    if (!name) { err.textContent = 'Skriv ett namn.'; (f.name || f.category).focus(); return; }
    if (amount == null) { err.textContent = 'Skriv ett belopp, t.ex. 1 250 eller 99,50.'; f.amount.focus(); return; }
    if (data.recurring.length >= MAX_RECURRING) { err.textContent = `Max ${MAX_RECURRING} poster.`; return; }
    err.textContent = '';
    const id = newId();
    data.recurring.push({ id, name, amount, type, category: f.category.value, person: personValue(f.person),
      start: month, end: null });
    data = loadData(data);
    save();
    if (f.name) f.name.value = ''; f.amount.value = '';
    $('new-dialog').close();
    snackbar(`${name} lades till`, null, null, 3000);
  });
}
setupAddForm($('inc-form'));
setupAddForm($('exp-form'));

// Öppnar rutan Ny post med rätt formulär.
const NEW_TITLES = { income: 'Ny inkomst', expense: 'Ny kostnad' };
function focusAdd(type) {
  const id = { income: 'inc-form', expense: 'exp-form' }[type];
  for (const f of ['inc-form', 'exp-form']) $(f).hidden = f !== id;
  $(id).querySelector('.error').textContent = '';
  $('nd-title').textContent = NEW_TITLES[type];
  if (!$('new-dialog').open) $('new-dialog').showModal();
  const els = $(id).elements;
  $('new-dialog').focus();   // 2026-11-21: inget tangentbord direkt
}
$('nd-cancel').addEventListener('click', () => $('new-dialog').close());
