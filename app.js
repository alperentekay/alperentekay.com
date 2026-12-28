const menu = document.querySelector('.menu');
const nav = document.querySelector('nav');
function toggleMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
}
menu.onclick = () => toggleMenu(!nav.classList.contains('open'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});

const filters = document.querySelectorAll('[data-filter]');
const projects = document.querySelectorAll('[data-tags]');
const projectToggle = document.querySelector('#project-toggle');
const projectHeading = document.querySelector('#projects h2');
const matches = (card, tag) => tag === 'all' || card.dataset.tags.split(' ').includes(tag);
let selectedFilter = '';
function showProjects(tag) {
  selectedFilter = tag;
  filters.forEach(item => item.setAttribute('aria-pressed', String(item.dataset.filter === tag)));
  projects.forEach((card, i) => card.hidden = tag ? !matches(card, tag) : i >= 6);
  projectHeading.textContent = tag ? projectHeading.dataset.all : projectHeading.dataset.selected;
  projectToggle.setAttribute('aria-expanded', String(!!tag));
  projectToggle.querySelector('span').textContent = tag ? projectToggle.dataset.collapse : projectToggle.dataset.expand;
}
filters.forEach(filter => {
  const tag = filter.dataset.filter;
  filter.querySelector('span').textContent = Array.from(projects).filter(card => matches(card, tag)).length;
  filter.onclick = () => showProjects(tag);
});
projectToggle.onclick = () => {
  const expand = !selectedFilter;
  showProjects(expand ? 'all' : '');
  const first = expand ? projects[6].querySelector('a') : document.querySelector('#projects');
  first.focus({preventScroll:true});
  first.scrollIntoView({block:'start'});
};

const initialFilter = new URLSearchParams(location.search).get('view');
if (Array.from(filters).some(item => item.dataset.filter === initialFilter)) showProjects(initialFilter);
const languageLink = document.querySelector('.lang');
const alternatePage = languageLink.getAttribute('href');
function setLanguageTarget() {
  const sections = Array.from(document.querySelectorAll('main section[id]'));
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const visible = sections.filter(el => el.getBoundingClientRect().top <= Math.max(110, innerHeight * 0.28)).at(-1);
  const current = atEnd && visible?.id !== 'awards' ? sections.at(-1) : visible;
  const target = atEnd && location.hash === '#contact' ? sections.at(-1) : current;
  const query = target?.id === 'projects' && selectedFilter ? '?view=' + selectedFilter : '';
  languageLink.setAttribute('href', alternatePage + query + (target ? '#' + target.id : ''));
}
['pointerdown','click','focus','contextmenu'].forEach(event =>
  languageLink.addEventListener(event, setLanguageTarget));

const viewer = document.querySelector('.viewer');
const canvas = viewer.querySelector('.canvas');
const zoom = canvas.querySelector('button');
const fullImage = zoom.querySelector('img');
const dialogs = new Map(Array.from(document.querySelectorAll('.detail'), el => [el.dataset.key, el]));
let active;
let index = 0;

function showSlide(next) {
  const buttons = Array.from(active.querySelectorAll('[data-src]'));
  index = (next + buttons.length) % buttons.length;
  const item = buttons[index];
  const text = item.getAttribute('aria-label');
  const number = (index + 1) + ' / ' + buttons.length;
  const image = active.querySelector('.stage-img img');
  image.src = item.dataset.src;
  image.alt = text;
  active.querySelector('.caption span').textContent = text;
  active.querySelector('output').textContent = number;
  buttons.forEach(button => button.setAttribute('aria-pressed', String(button === item)));
  const strip = item.parentElement;
  strip.scrollLeft = item.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2;
  if (!viewer.open) return;
  zoom.setAttribute('aria-pressed', 'false');
  canvas.scrollTo(0, 0);
  fullImage.src = image.src;
  fullImage.alt = text;
  viewer.querySelector('output').textContent = number;
  viewer.querySelector('span').textContent = text;
  viewer.querySelectorAll('.left,.right').forEach(button => button.hidden = buttons.length === 1);
}
function syncLocation() {
  const key = location.hash.slice(1);
  const target = dialogs.get(key);
  if (active === target) return;
  if (viewer.open) viewer.close();
  if (active) active.close();
  active = target;
  if (!active) return;
  active.showModal();
  active.scrollTop = 0;
  showSlide(history.state?.slide || 0);
}
function closeDetail() {
  if (history.state?.detail === active.dataset.key) {
    history.back();
  } else {
    history.replaceState(null, '', location.pathname + location.search);
    syncLocation();
  }
}
document.querySelectorAll('[data-detail]').forEach(link => {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    history.pushState({detail: link.dataset.detail, slide: Number(link.dataset.slide || 0)}, '', link.hash);
    syncLocation();
  });
});
window.addEventListener('hashchange', syncLocation);
window.addEventListener('popstate', syncLocation);

for (const dialog of [...dialogs.values(), viewer]) {
  const close = () => dialog === viewer ? viewer.close() : closeDetail();
  dialog.querySelector('.close').onclick = close;
  dialog.oncancel = event => { event.preventDefault(); close(); };
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) close();
  };
  dialog.querySelector('.left').onclick = () => showSlide(index - 1);
  dialog.querySelector('.right').onclick = () => showSlide(index + 1);
  dialog.querySelectorAll('[data-src]').forEach((thumb, i) => thumb.onclick = () => showSlide(i));
  const stage = dialog.querySelector('.stage-img') || canvas;
  let start;
  stage.addEventListener('touchstart', e => {
    start = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchend', e => {
    if (!start || (viewer.open && zoom.matches('[aria-pressed=true]'))) return;
    const dx = start.clientX - e.changedTouches[0].clientX;
    const dy = start.clientY - e.changedTouches[0].clientY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
      if (e.cancelable) e.preventDefault();
      showSlide(index + Math.sign(dx));
    }
  });
  if (dialog !== viewer) stage.onclick = () => {
    viewer.showModal();
    showSlide(index);
  };
}
zoom.onclick = event => {
  const rect = zoom.getBoundingClientRect();
  const x = event.detail ? (event.clientX - rect.left) / rect.width : 0.5;
  const y = event.detail ? (event.clientY - rect.top) / rect.height : 0.5;
  const enlarge = !zoom.matches('[aria-pressed=true]');
  zoom.setAttribute('aria-pressed', String(enlarge));
  canvas.scrollTo(x * zoom.offsetWidth - canvas.clientWidth / 2, y * zoom.offsetHeight - canvas.clientHeight / 2);
};
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') toggleMenu(false);
  if (!active || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    showSlide(index + (event.key === 'ArrowRight' ? 1 : -1));
  }
});
syncLocation();
const header = document.querySelector('header');
function updateHeader() {
  header.classList.toggle('scrolled', window.scrollY > 40);
}
window.addEventListener('scroll', updateHeader, {passive:true});
updateHeader();

// Cursor preferences and native fallback.
const picker = document.querySelector('.flight-picker');
const trigger = picker.querySelector('.flight-trigger');
const options = picker.querySelector('#flight-options');
const trail = picker.querySelector('#flight-trail');
const vehicles = Array.from(picker.querySelectorAll('[name=cursor]'));
const finePointer = matchMedia('(any-pointer: fine)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const preferenceKey = 'tekay.cursor.v1';

function setPicker(open) {
  options.hidden = !open;
  trigger.setAttribute('aria-expanded', String(open));
  if (open) toggleMenu(false);
}
trigger.onclick = () => setPicker(options.hidden);
function dismissPicker(event) {
  if (!options.hidden && !picker.contains(event.target)) setPicker(false);
}
document.addEventListener('click', dismissPicker);
document.addEventListener('focusin', dismissPicker);
picker.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !options.hidden) {
    setPicker(false);
    trigger.focus();
  }
});

// The SVGs face northwest. Their nose is at (3,3) in a 40-unit viewBox.
const root = document.documentElement;
const nose = 3 * 32 / 40;
const tailUnits = {plane: 37, shuttle: 45, rocket: 45};
const aircraft = document.createElement('img');
aircraft.className = 'flying-vehicle';
aircraft.alt = '';
aircraft.draggable = false;
aircraft.style.transformOrigin = nose + 'px ' + nose + 'px';
const wake = document.createElement('div');
wake.className = 'wake';
wake.setAttribute('aria-hidden', 'true');
const dots = Array.from({length: 48}, () => wake.appendChild(document.createElement('i')));
let nextDot = 0;
let heading;
let anchor;
let lastEmission;

function resetFlight() {
  aircraft.remove();
  delete root.dataset.flying;
  heading = anchor = lastEmission = undefined;
  for (const animation of wake.getAnimations({subtree:true})) animation.cancel();
}

function emit(x, y, time) {
  const prev = lastEmission;
  const gap = prev ? Math.hypot(x - prev.x, y - prev.y) : 0;
  if (prev && time - prev.time < 80 && gap < 4) return;
  // Fill short gaps between samples, but never connect a jump across the page.
  const count = prev && time - prev.time < 50 && gap < 55 ? Math.ceil(gap / 6) : 1;
  for (let i = count - 1; i >= 0; --i) {
    const px = i ? x + (prev.x - x) * i / count : x;
    const py = i ? y + (prev.y - y) * i / count : y;
    const point = dots[nextDot++ % dots.length];
    const position = 'translate(' + px + 'px,' + py + 'px)';
    point.animate([
      {transform:position, opacity:0.9},
      {transform:position + ' scale(.12)', opacity:0}
    ], {duration:200, easing:'ease-out'});
  }
  lastEmission = {x,y,time};
}

function fly(event) {
  if (event.pointerType !== 'mouse' || event.target.closest('.stage-img, .canvas, .vehicles, .trail-option')) {
    if (anchor || lastEmission) resetFlight();
    return;
  }
  const {clientX:x, clientY:y, timeStamp:time} = event;
  const vehicle = root.dataset.cursor;
  if (!vehicle) {
    if (!event.buttons && !event.target.closest('dialog')) emit(x, y, time);
    return;
  }
  if (!aircraft.naturalWidth) return;
  // A modal sits in the browser's top layer, above every body-level overlay.
  const host = event.target.closest('dialog') || document.body;
  if (aircraft.parentNode !== host) {
    if (wake.isConnected) host.append(wake);
    host.append(aircraft);
    root.dataset.flying = '';
  }
  const dx = anchor ? x - anchor.x : event.movementX;
  const dy = anchor ? y - anchor.y : event.movementY;
  const distance = Math.hypot(dx, dy);
  if (distance >= 2) {
    const target = Math.atan2(dy, dx);
    // Smooth small movements along the shortest arc, including ±180° crossings.
    if (heading === undefined || time - anchor.time > 150) heading = target;
    else {
      const delta = target - heading;
      heading += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, distance / 6);
    }
    anchor = {x,y,time};
  } else if (!anchor) anchor = {x,y,time};
  const angle = heading ?? -3 * Math.PI / 4;
  const turn = angle + 3 * Math.PI / 4;
  aircraft.style.transform = 'translate(' + (x - nose) + 'px,' + (y - nose) + 'px) rotate(' + turn + 'rad)';
  if (wake.isConnected && !event.buttons && heading !== undefined) {
    const length = tailUnits[vehicle] * 32 / 40;
    // A sharp reversal should not draw a stripe through the fuselage.
    if (lastEmission && Math.cos(angle - lastEmission.angle) < 0.7) lastEmission = undefined;
    emit(x - length * Math.cos(angle), y - length * Math.sin(angle), time);
    lastEmission.angle = angle;
  }
}

function applyCursor() {
  resetFlight();
  const choice = vehicles.find(input => input.checked) || vehicles[0];
  if (choice.value === 'default' || !finePointer.matches) delete root.dataset.cursor;
  else root.dataset.cursor = choice.value;
  if (root.dataset.cursor) aircraft.src = choice.nextElementSibling.querySelector('img').src;
  const motion = finePointer.matches && !reducedMotion.matches;
  if (motion && trail.checked) document.body.append(wake);
  else wake.remove();
  if (motion && (root.dataset.cursor || trail.checked)) document.addEventListener('pointermove', fly, {passive:true});
  else document.removeEventListener('pointermove', fly);
}
document.documentElement.addEventListener('pointerleave', resetFlight);
document.addEventListener('pointercancel', resetFlight);
window.addEventListener('blur', resetFlight);
const modalChanges = new MutationObserver(resetFlight);
for (const dialog of [...dialogs.values(), viewer]) {
  modalChanges.observe(dialog, {attributes:true, attributeFilter:['open']});
}
function readCursor() {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey));
    const choice = vehicles.find(input => input.value === saved?.cursor);
    if (choice) choice.checked = true;
    trail.checked = saved?.trail === true;
  } catch { /* The controls work without browser storage. */ }
  applyCursor();
}
options.onchange = () => {
  applyCursor();
  const cursor = vehicles.find(input => input.checked).value;
  try {
    localStorage.setItem(preferenceKey, JSON.stringify({cursor, trail:trail.checked}));
  } catch { /* Keep the selection for this page. */ }
};
finePointer.addEventListener('change', () => { setPicker(false); applyCursor(); });
reducedMotion.addEventListener('change', applyCursor);
window.addEventListener('pageshow', readCursor);
window.addEventListener('storage', event => {
  if (event.key === preferenceKey) readCursor();
});
readCursor();
