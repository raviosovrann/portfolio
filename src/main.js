import { encode, validate } from './fix.js';
import { skills } from './content.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = reducedQuery.matches;
const allSkills = skills.flatMap(([, items]) => items);
let scene = null;

function showVerdict(el, v) {
  el.dataset.ok = v.ok;
  el.textContent = v.ok ? `Passed. ${v.reason}` : `Rejected. ${v.reason}`;
}

/* Navigation */
const menu = $('menu'), nav = $('nav');
const setMenu = (open) => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); };
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
});

/* Test a message */
const form = $('fix-form'), verdict = $('verdict');
let seq = 1, sending = 0;
function fillRaw() {
  const f = form.elements;
  f.raw.value = encode({
    side: f.side.value,
    symbol: f.symbol.value.toUpperCase().replace(/[^A-Z0-9.]/g, ''),
    qty: f.qty.value, price: f.price.value, fault: f.fault.value, seq,
  });
}
form.addEventListener('input', (e) => {
  verdict.textContent = '';
  sending++;
  if (e.target.name !== 'raw') fillRaw();
});
form.noValidate = true; // The gate does the validating, which is the point.
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = form.elements.raw.value, v = validate(text), id = ++sending;
  let shown = false;
  const show = () => { if (!shown && id === sending) showVerdict(verdict, v); shown = true; };
  if (!scene || scene.isPaused()) return show();
  verdict.scrollIntoView({ block: 'nearest' });
  verdict.removeAttribute('data-ok');
  verdict.textContent = 'On its way to the gate…';
  scene.send({ text, verdict: v, onGate: show });
  setTimeout(show, 3500);
});
fillRaw();

/* Skills */
const skillButtons = [...document.querySelectorAll('.skill')], note = $('skill-note'), lightAll = $('light-all');
const lit = (b) => b.getAttribute('aria-pressed') === 'true';
function setSkill(i, on) { skillButtons[i].setAttribute('aria-pressed', on); scene?.light(i, on); }
function skillSummary() {
  const n = skillButtons.filter(lit).length;
  lightAll.textContent = n === skillButtons.length ? 'Turn the lights off' : 'Light the whole skyline';
  return `${n} of ${skillButtons.length} buildings lit.`;
}
skillButtons.forEach((b, i) => b.addEventListener('click', () => {
  const on = !lit(b);
  setSkill(i, on);
  const [name, uses] = allSkills[i], count = skillSummary();
  if (!on) note.textContent = count;
  else if (uses) note.textContent = `${name}. ${uses.map(([where, what]) => `${what} at ${where}`).join('. ')}. ${count}`;
  else note.textContent = `${name} is part of my toolkit. ${count}`;
}));
lightAll.addEventListener('click', () => {
  const on = !skillButtons.every(lit);
  skillButtons.forEach((_, i) => setSkill(i, on));
  note.textContent = skillSummary();
});

/* Certification cards tilt toward the pointer */
if (!reduced && matchMedia('(hover: hover)').matches) {
  for (const card of document.querySelectorAll('.cert')) {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 18}deg`);
      card.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 18}deg`);
    });
    card.addEventListener('pointerleave', () => { card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); });
  }
}

/* Order readout */
const readout = $('readout');
function closeReadout() { readout.hidden = true; scene?.clearSelection(); }
$('readout-close').addEventListener('click', closeReadout);

/* Scroll moves the camera between section views */
const sections = [...document.querySelectorAll('[data-cam]')];
function onScroll() {
  if (!scene || playing) return;
  const mid = innerHeight / 2;
  // Each view holds while its section covers the middle of the screen, then blends near the edges.
  let i = sections.findIndex((s) => s.getBoundingClientRect().bottom > mid);
  if (i < 0) i = sections.length - 1;
  const r = sections[i].getBoundingClientRect(), blend = innerHeight * 0.45;
  let a = i, b = i, t = 0;
  if (mid - r.top < blend && i > 0) { a = i - 1; t = 0.5 + (mid - r.top) / blend / 2; }
  else if (r.bottom - mid < blend && i < sections.length - 1) { b = i + 1; t = 0.5 - (r.bottom - mid) / blend / 2; }
  t = reduced ? Math.round(t) : t * t * (3 - 2 * t);
  scene.setView(sections[a].dataset.cam, sections[b].dataset.cam, t);
}

/* Game */
const game = $('game'), result = $('result');
let playing = false;
const HELP = 'Automation is off. Stop the red, tumbling orders before the tower.';
function play() {
  closeReadout();
  if (result.open) result.close();
  playing = true;
  root.classList.add('playing');
  game.hidden = false;
  $('g-help').textContent = HELP;
  scene.startGame();
  $('g-reject').focus();
}
function endGame() {
  playing = false;
  scene.stopGame();
  game.hidden = true;
  root.classList.remove('playing');
  onScroll();
}
function onGame(g) {
  $('g-time').textContent = Math.max(g.left, 0);
  $('g-caught').textContent = g.caught;
  $('g-escaped').textContent = g.escaped;
  $('g-false').textContent = g.wrong;
  if (g.event === 'escaped') $('g-help').textContent = 'A bad order got through to production.';
  if (g.event === 'wrong') $('g-help').textContent = 'That order was fine. False alarm.';
  if (g.event === 'caught') $('g-help').textContent = 'Stopped.';
  if (g.event !== 'over') return;
  endGame();
  const total = g.caught + g.escaped;
  $('result-title').textContent = g.escaped ? `${g.escaped} bad ${g.escaped === 1 ? 'order' : 'orders'} reached production` : 'Nothing bad got through';
  $('result-body').textContent = `You stopped ${g.caught} of ${total}, with ${g.wrong} false ${g.wrong === 1 ? 'alarm' : 'alarms'}. That was 40 seconds by hand. Automation does it all day, which is the part I build.`;
  result.showModal();
}
$('play').addEventListener('click', play);
$('again').addEventListener('click', play);
$('done').addEventListener('click', () => result.close());
result.addEventListener('close', () => { if (!playing) $('play').focus({ preventScroll: true }); });
$('g-quit').addEventListener('click', () => { endGame(); $('play').focus({ preventScroll: true }); });
$('g-reject').addEventListener('click', () => scene.rejectNext());
addEventListener('keydown', (e) => {
  if (!playing) { if (e.key === 'Escape' && !readout.hidden) closeReadout(); return; }
  if (e.key === 'Escape') $('g-quit').click();
  // The focused button already handles Space; this covers focus being elsewhere.
  if (e.code === 'Space' && !e.repeat && !e.target.closest('button')) { e.preventDefault(); scene.rejectNext(); }
});

/* Motion */
const motion = $('motion');
const motionLabel = (paused) => {
  motion.textContent = paused ? 'Play motion' : 'Pause motion';
  root.classList.toggle('motion-off', paused);
};
motion.removeAttribute('aria-pressed');
motion.addEventListener('click', () => {
  if (!scene) return;
  scene.setPaused(!scene.isPaused());
  motionLabel(scene.isPaused());
});

/* The page is readable before the scene arrives, and stays so if it never does. */
try {
  const { createScene } = await import('./scene.js');
  scene = createScene($('scene'), {
    small: innerWidth < 701 || matchMedia('(pointer: coarse)').matches,
    reduced,
    skillCount: allSkills.length,
    onGame,
    onInspect(order) {
      showVerdict($('readout-verdict'), order.verdict);
      $('readout-text').textContent = order.text;
      readout.hidden = false;
    },
  });
  skillButtons.forEach((b, i) => scene.light(i, lit(b)));
  root.classList.add('has-3d');
  motionLabel(reduced);
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
  if (import.meta.env.DEV) window.__scene = scene;
} catch (err) {
  console.warn('3D scene unavailable, showing the page without it.', err);
  root.classList.add('no-3d');
  motion.hidden = true;
}
