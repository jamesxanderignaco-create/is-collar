/* Is-collar | CVSU Animal Welfare - external script (no libraries)
   Features:
1. Dark mode button (saved in localStorage)
2. Animal search + type filter (directory page)
3. Favorite animals (saved in localStorage)
4. Emergency report form with validation, saved in localStorage
5. Mobile menu toggle
6. Hero banner photo slider (index page)
7. Picture fallback when a photo is missing
8. Quick Reference Table search (directory page)
9. Animal preview pop-up (click a card)
10. Delete selected reports (emergency page)
*/

// ---------- helpers for safe localStorage use ----------
function loadData(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}
function saveData(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) { /* storage may be blocked; ignore */ }
}

// ---------- 1. Dark mode ----------
const themeBtn = document.getElementById('themeToggle');
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  if (themeBtn) themeBtn.textContent = theme === 'dark' ? '☀️ Light' : '🌙 Dark';
}
applyTheme(loadData('iscollar-theme', 'light'));
if (themeBtn) {
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    saveData('iscollar-theme', next);
  });
}

// ---------- 5. Mobile menu ----------
const menuBtn = document.getElementById('menuToggle');
const nav = document.getElementById('mainNav');
if (menuBtn && nav) {
  menuBtn.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', open);
  });
}

// ---------- 3. Favorites (works on any page that has .fav-btn) ----------
let favorites = loadData('iscollar-favorites', []);
let previewDialog = null;   // the animal preview pop-up (built the first time a card is clicked)
let previewCard = null;     // the card currently shown in the pop-up
function refreshFavButtons() {
  document.querySelectorAll('.fav-btn').forEach(btn => {
    const on = favorites.includes(btn.dataset.id);
    btn.classList.toggle('on', on);
    btn.textContent = on ? '♥' : '♡';
    btn.setAttribute('aria-pressed', on);
    btn.setAttribute('aria-label', (on ? 'Remove ' : 'Add ') + btn.dataset.id + (on ? ' from' : ' to') + ' favorites');
  });
  updatePreviewFav(); // keep the pop-up's heart in sync
}
function toggleFavorite(id) {
  favorites = favorites.includes(id) ? favorites.filter(f => f !== id) : [...favorites, id];
  saveData('iscollar-favorites', favorites);
  refreshFavButtons();
  filterAnimals(); // re-apply in case "favorites only" is on
}
document.querySelectorAll('.fav-btn').forEach(btn => {
  btn.addEventListener('click', () => toggleFavorite(btn.dataset.id));
});
refreshFavButtons();

// ---------- 2. Search + filter (directory page) ----------
const searchInput = document.getElementById('searchInput');
const typeFilter = document.getElementById('typeFilter');
const locationFilter = document.getElementById('locationFilter');
const favOnly = document.getElementById('favOnly');
const cards = [...document.querySelectorAll('#dogsGrid .animal, #catsGrid .animal')];
const locCards = [...document.querySelectorAll('#locationSections .animal')];
const emptyMsg = document.getElementById('empty');
const countMsg = document.getElementById('count');

function filterAnimals() {
  if (!cards.length || !searchInput) return;
  const q = searchInput.value.trim().toLowerCase();
  const type = typeFilter.value;
  const loc = locationFilter ? locationFilter.value : 'all';
  let shown = 0;

  cards.forEach(card => {
    const matchText = card.dataset.search.includes(q);
    const matchType = type === 'all' || card.dataset.type === type;
    const matchLoc = loc === 'all' || card.dataset.loc === loc;
    const matchFav = !favOnly.checked || favorites.includes(card.dataset.id);
    const visible = matchText && matchType && matchLoc && matchFav;
    card.hidden = !visible;
    if (visible) shown++;
  });

  locCards.forEach(card => {
    const matchText = card.dataset.search.includes(q);
    const matchType = type === 'all' || card.dataset.type === type;
    const matchLoc = loc === 'all' || card.dataset.loc === loc;
    const matchFav = !favOnly.checked || favorites.includes(card.dataset.id);
    card.hidden = !(matchText && matchType && matchLoc && matchFav);
  });

  const dogsGroup = document.getElementById('dogsGroup');
  const catsGroup = document.getElementById('catsGroup');
  if (dogsGroup) {
    dogsGroup.hidden = !dogsGroup.querySelector('.animal:not([hidden])');
  }
  if (catsGroup) {
    catsGroup.hidden = !catsGroup.querySelector('.animal:not([hidden])');
  }

  document.querySelectorAll('.location-group').forEach(group => {
    group.hidden = !group.querySelector('.animal:not([hidden])');
  });

  const locHeader = document.querySelector('#locationSections > .section-head');
  if (locHeader) {
    locHeader.hidden = !document.querySelector('#locationSections .location-group:not([hidden])');
  }

  emptyMsg.classList.toggle('show', shown === 0);
  countMsg.textContent = 'Showing ' + shown + ' of ' + cards.length + ' animals';
}

if (searchInput) {
  searchInput.addEventListener('input', filterAnimals);
  typeFilter.addEventListener('change', filterAnimals);
  if (locationFilter) locationFilter.addEventListener('change', filterAnimals);
  favOnly.addEventListener('change', filterAnimals);
  filterAnimals();
}

// ---------- 4. Emergency report form ----------
const form = document.getElementById('reportForm');
const historyBody = document.getElementById('historyBody');
const historyEmpty = document.getElementById('historyEmpty');
const clearBtn = document.getElementById('clearHistory');
const deleteBtn = document.getElementById('deleteSelected');
const selectAll = document.getElementById('selectAllReports');
const historyMsg = document.getElementById('historyMsg');
let reports = loadData('iscollar-reports', []);
// older saved reports had no id: give each one so it can be picked for deletion
reports.forEach((r, i) => { if (!r.id) r.id = Date.now() + '-' + i; });

function showError(field, message) {
  const input = form.elements[field];
  const err = document.getElementById(field + 'Error');
  input.classList.toggle('invalid', Boolean(message));
  err.textContent = message;
  return !message;
}

function validateForm() {
  const v = n => form.elements[n].value.trim();
  let ok = true;
  ok = showError('name', v('name').length < 2 ? 'Please enter your name.' : '') && ok;
  // accepts an email OR a Philippine mobile number like 09123456789 / +639123456789
  const phoneOnly = v('contact').replace(/[\s\-().]/g, ''); // lets people type 0912 345 6789 or 0912-345-6789
  const contactOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('contact')) || /^(09|\+639)\d{9}$/.test(phoneOnly);
  ok = showError('contact', contactOk ? '' : 'Enter a valid email or mobile number (09XXXXXXXXX).') && ok;
  ok = showError('animal', v('animal') === '' ? 'Please choose an animal.' : '') && ok;
  ok = showError('concern', v('concern') === '' ? 'Please choose the type of concern.' : '') && ok;
  ok = showError('place', v('place').length < 3 ? 'Please tell us where the animal is.' : '') && ok;
  ok = showError('details', v('details').length < 10 ? 'Please describe the situation (at least 10 characters).' : '') && ok;
  return ok;
}

function updateDeleteControls() {
  if (!historyBody) return;
  const boxes = [...historyBody.querySelectorAll('.report-check')];
  const checked = boxes.filter(b => b.checked).length;
  if (deleteBtn) {
    deleteBtn.disabled = checked === 0;
    deleteBtn.textContent = checked ? 'Delete selected (' + checked + ')' : 'Delete selected';
  }
  if (selectAll) {
    selectAll.disabled = boxes.length === 0;
    selectAll.checked = boxes.length > 0 && checked === boxes.length;
    selectAll.indeterminate = checked > 0 && checked < boxes.length;
  }
}

function renderHistory() {
  if (!historyBody) return;
  historyBody.innerHTML = '';
  reports.forEach(r => {
    const tr = document.createElement('tr');
    const pick = document.createElement('td');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.className = 'report-check';
    box.dataset.id = r.id;
    box.setAttribute('aria-label', 'Select the report about ' + r.animal + ' from ' + r.date);
    pick.appendChild(box);
    tr.appendChild(pick);
    [r.date, r.animal, r.concern, r.place].forEach(text => {
      const td = document.createElement('td');
      td.textContent = text; // textContent keeps user input safe
      tr.appendChild(td);
    });
    historyBody.appendChild(tr);
  });
  historyEmpty.classList.toggle('show', reports.length === 0);
  updateDeleteControls();
}

if (form) {
  form.addEventListener('submit', e => {
    e.preventDefault();
    const msg = document.getElementById('formMsg');
    msg.textContent = '';
    if (historyMsg) historyMsg.textContent = '';
    if (!validateForm()) return;
    const v = n => form.elements[n].value.trim();
    reports.unshift({
      date: new Date().toLocaleString('en-PH'),
      name: v('name'), contact: v('contact'),
      animal: v('animal'), concern: v('concern'),
      place: v('place'), details: v('details'),
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 6)
    });
    saveData('iscollar-reports', reports);
    renderHistory();
    form.reset();
    msg.textContent = 'Report saved! You can see it under "My saved reports" below. Please also call or message the contacts listed above so responders can act right away.';
    // bring the new row into view and highlight it
    if (historyBody.firstElementChild) historyBody.firstElementChild.classList.add('new-row');
    const savedBox = historyBody.closest('.table-wrap');
    if (savedBox) savedBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  clearBtn.addEventListener('click', () => {
    if (reports.length && !confirm('Clear ALL saved reports on this device?')) return;
    reports = [];
    saveData('iscollar-reports', reports);
    if (historyMsg) historyMsg.textContent = '';
    renderHistory();
  });

  // tick the box beside a report, then press "Delete selected"
  historyBody.addEventListener('change', updateDeleteControls);
  if (selectAll) {
    selectAll.addEventListener('change', () => {
      historyBody.querySelectorAll('.report-check').forEach(b => { b.checked = selectAll.checked; });
      updateDeleteControls();
    });
  }
  if (deleteBtn) {
    deleteBtn.addEventListener('click', () => {
      const ids = [...historyBody.querySelectorAll('.report-check:checked')].map(b => b.dataset.id);
      if (!ids.length) return;
      if (!confirm('Delete ' + ids.length + ' selected report' + (ids.length > 1 ? 's' : '') + '?')) return;
      reports = reports.filter(r => !ids.includes(String(r.id)));
      saveData('iscollar-reports', reports);
      renderHistory();
      if (historyMsg) historyMsg.textContent = ids.length + ' report' + (ids.length > 1 ? 's' : '') + ' deleted.';
    });
  }
  renderHistory();

  // opened from an animal preview ("Report this animal"): pre-select that animal
  const wanted = new URLSearchParams(window.location.search);
  const wantedName = wanted.get('animal');
  if (wantedName) {
    const select = form.elements['animal'];
    const options = [...select.options];
    const n = normName(wantedName);
    const nLoc = normName(wantedName + (wanted.get('loc') || ''));
    const match = options.find(o => normName(o.textContent) === n)
      || options.find(o => normName(o.textContent) === nLoc)
      || options.find(o => n && normName(o.textContent).startsWith(n));
    if (match) {
      select.value = match.value;
      form.scrollIntoView({ block: 'start' });
    }
  }
}

// ---------- 6. Hero banner photo slider (smooth crossfade) ----------
const heroSlides = [...document.querySelectorAll('.hero-slides img')];
const prevSlideBtn = document.querySelector('.hero-prev');
const nextSlideBtn = document.querySelector('.hero-next');
const heroDots = [...document.querySelectorAll('.hero-dots .dot')];
const heroEl = document.querySelector('.hero');

if (heroSlides.length > 1) {
  let currentSlide = 0;
  let autoTimer = null;
  const SLIDE_DELAY = 6000; // ms between automatic slides
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function goToSlide(index) {
    const target = (index + heroSlides.length) % heroSlides.length;
    if (target === currentSlide) return;
    heroSlides[currentSlide].classList.remove('active');
    heroSlides[target].classList.add('active');
    currentSlide = target;
    heroDots.forEach((dot, i) => dot.classList.toggle('active', i === currentSlide));
  }

  function startAuto() {
    stopAuto();
    if (!reduceMotion) autoTimer = setInterval(() => goToSlide(currentSlide + 1), SLIDE_DELAY);
  }
  function stopAuto() {
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = null;
  }
  function manual(index) {
    goToSlide(index);
    startAuto(); // restart the timer after the visitor interacts
  }

  if (prevSlideBtn) prevSlideBtn.addEventListener('click', () => manual(currentSlide - 1));
  if (nextSlideBtn) nextSlideBtn.addEventListener('click', () => manual(currentSlide + 1));
  heroDots.forEach((dot, index) => dot.addEventListener('click', () => manual(index)));

  if (heroEl) {
    // pause while hovering (desktop)
    heroEl.addEventListener('mouseenter', stopAuto);
    heroEl.addEventListener('mouseleave', startAuto);

    // swipe left/right on phones and tablets
    let touchStartX = 0;
    heroEl.addEventListener('touchstart', e => { touchStartX = e.changedTouches[0].clientX; }, { passive: true });
    heroEl.addEventListener('touchend', e => {
      const diff = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(diff) > 50) manual(currentSlide + (diff < 0 ? 1 : -1));
    }, { passive: true });
  }

  // don't run the timer while the tab is hidden
  document.addEventListener('visibilitychange', () => (document.hidden ? stopAuto() : startAuto()));
  startAuto();
}

// ---------- 7. Picture fallback (replaces inline onerror attributes) ----------
function handleBrokenImage(img) {
  if (img.classList.contains('org-cover') || img.closest('.org-logo')) {
    img.remove();                       // organization pictures: the gradient / initials show instead
  } else if (!img.dataset.fallback) {
    img.dataset.fallback = '1';         // animal photos: show the Is-COLLAR picture (only once)
    img.src = 'iskolar.png';
  }
}
document.addEventListener('error', e => {
  if (e.target && e.target.tagName === 'IMG') handleBrokenImage(e.target);
}, true);
// catch pictures that failed before this script started
document.querySelectorAll('img').forEach(img => {
  if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) handleBrokenImage(img);
});

// ---------- 8. Quick Reference Table search (directory page) ----------
const tableSearchForm = document.getElementById('tableSearchForm');
const tableSearch = document.getElementById('tableSearch');
const tableRows = [...document.querySelectorAll('#quickTable tbody tr')];
const tableCount = document.getElementById('tableCount');
const tableEmpty = document.getElementById('tableEmpty');

function filterTable() {
  const q = tableSearch.value.trim().toLowerCase();
  let shown = 0;
  tableRows.forEach(row => {
    const match = row.textContent.toLowerCase().includes(q);
    row.hidden = !match;
    if (match) shown++;
  });
  tableEmpty.classList.toggle('show', shown === 0);
  tableCount.textContent = 'Showing ' + shown + ' of ' + tableRows.length + ' animals';
}

if (tableSearchForm && tableSearch && tableRows.length) {
  tableSearch.addEventListener('input', filterTable);   // filters while typing (also when the search box is cleared)
  tableSearchForm.addEventListener('submit', e => {     // Search button or Enter key
    e.preventDefault();
    filterTable();
  });
  filterTable();
}

// ---------- 9. Animal preview pop-up (click a card to see more) ----------
function normName(s) { return String(s).toLowerCase().replace(/[^a-z0-9]/g, ''); }

// finds this animal's row in the Quick Reference Table (directory page only)
function findCareRow(name, loc) {
  const rows = [...document.querySelectorAll('#quickTable tbody tr')];
  const same = rows.filter(r => normName(r.cells[0].textContent) === normName(name));
  if (same.length <= 1) return same[0] || null;
  return same.find(r => normName(r.cells[8].textContent) === normName(loc)) || same[0];
}

function buildPreview() {
  const d = document.createElement('dialog');
  d.className = 'animal-modal';
  d.setAttribute('aria-labelledby', 'pvName');
  d.innerHTML =
    '<button class="pv-close" type="button" aria-label="Close preview">✕</button>' +
    '<img class="pv-photo" alt="">' +
    '<div class="pv-body">' +
      '<h3 id="pvName"></h3>' +
      '<dl class="pv-facts"></dl>' +
      '<div class="pv-actions">' +
        '<button class="btn btn-light pv-fav" type="button"></button>' +
        '<a class="btn pv-report" href="emergency.html">Report this animal</a>' +
      '</div>' +
    '</div>';
  document.body.appendChild(d);

  d.querySelector('.pv-close').addEventListener('click', () => d.close());
  d.addEventListener('click', e => { if (e.target === d) d.close(); });      // click outside the card
  d.addEventListener('close', () => { document.body.classList.remove('modal-open'); previewCard = null; });
  d.querySelector('.pv-fav').addEventListener('click', () => { if (previewCard) toggleFavorite(previewCard.dataset.id); });
  return d;
}

function updatePreviewFav() {
  if (!previewDialog || !previewCard) return;
  const on = favorites.includes(previewCard.dataset.id);
  const btn = previewDialog.querySelector('.pv-fav');
  btn.textContent = on ? '♥ In your favorites' : '♡ Add to favorites';
  btn.setAttribute('aria-pressed', on);
}

function openPreview(card) {
  if (!previewDialog) previewDialog = buildPreview();
  previewCard = card;
  const name = card.querySelector('h3').textContent.trim();
  const loc = card.dataset.loc || '';
  const photo = previewDialog.querySelector('.pv-photo');
  const cardImg = card.querySelector('img');
  photo.src = cardImg.currentSrc || cardImg.src;
  photo.alt = cardImg.alt || name;
  previewDialog.querySelector('#pvName').textContent = name;

  // facts: type/gender, kapon, rabies, location (+ care details when the table is on the page)
  const facts = [];
  const lines = [...card.querySelectorAll('.animal-info p')].map(p => p.textContent.replace('📍', '').trim());
  const [type, gender] = (lines[0] || '').split('·').map(s => s.trim());
  facts.push(['Type', type], ['Gender', gender]);
  lines.slice(1).forEach(l => { const i = l.indexOf(':'); if (i > 0) facts.push([l.slice(0, i), l.slice(i + 1).trim()]); });
  facts.push(['Location', loc]);
  const row = findCareRow(name, loc);
  if (row) {
    const c = [...row.cells].map(td => td.textContent.trim());
    facts.push(['Temperament', c[3]], ['Dewormed', c[5] === 'No' ? 'No' : 'Yes'], ['Vaccine', c[6] === 'No' ? 'No' : 'Yes (' + c[6] + ')']);
  }
  const dl = previewDialog.querySelector('.pv-facts');
  dl.innerHTML = '';
  facts.forEach(([label, value]) => {
    if (!value) return;
    const box = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    box.append(dt, dd);
    dl.appendChild(box);
  });

  previewDialog.querySelector('.pv-report').href =
    'emergency.html?animal=' + encodeURIComponent(name) + '&loc=' + encodeURIComponent(loc);
  updatePreviewFav();
  document.body.classList.add('modal-open');
  previewDialog.showModal();
}

// click a card (but not its heart) to open the preview
document.addEventListener('click', e => {
  if (e.target.closest('.fav-btn') || e.target.closest('dialog')) return;
  const card = e.target.closest('.animal');
  if (card) openPreview(card);
});
// keyboard: Tab to a card, then press Enter or Space
document.querySelectorAll('.animal').forEach(card => {
  card.tabIndex = 0;
  card.setAttribute('aria-haspopup', 'dialog');
});
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('animal')) {
    e.preventDefault();
    openPreview(e.target);
  }
});
// a link like directory.html?animal=adobo opens that animal's preview directly (handy for QR codes)
const linkedAnimal = new URLSearchParams(window.location.search).get('animal');
if (linkedAnimal && !form) {
  const target = [...document.querySelectorAll('.animal')].find(c => c.dataset.id === linkedAnimal);
  if (target) { target.scrollIntoView({ block: 'center' }); openPreview(target); }
}