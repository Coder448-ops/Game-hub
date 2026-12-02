import '@fontsource-variable/inter';
import '@fontsource-variable/outfit';
import './style.css';
import { PhysicsWorld, FixedRunner, INITIAL_SPEED } from './physics';
import { balls, loadPreferences, savePreferences, type BallSkin } from './roster';
import { ArenaRenderer } from './renderer';
import { ContactAudio } from './audio';

const prefs = loadPreferences();
let world = new PhysicsWorld(),
  active = 0,
  rate = 1,
  previous = 0,
  lastHud = -1;
const runner = new FixedRunner(),
  audio = new ContactAudio();
audio.enabled = prefs.sound;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.querySelector<HTMLDivElement>('#app')!;
root.innerHTML = `
<header class="topbar"><a class="brand" href="./" aria-label="Anime Ball home"><span class="brand-mark"><i></i><i></i></span>ball / ball<span class="brand-tag">ANIME EDITION</span></a><div class="top-note"><span class="live-dot"></span>NO ATTACKS. JUST PHYSICS.</div><button id="help" class="icon-button" aria-label="How to play">?</button></header>
<main>
  <section class="intro"><div><div class="eyebrow">TWO BALLS. ZERO BEEF.</div><h1>Anime ball<span class="versus"> vs </span>anime ball<span class="period">.</span></h1><p>Pick your pair. Set a direction. Let physics do its thing.</p></div><div class="edition"><span>001</span><small>THE COLLISION LAB</small></div></section>
  <div class="workspace">
    <aside class="setup panel"><div class="panel-heading"><span class="step">01</span><h2>Pick your pair</h2><span class="tiny-label">4 SKINS</span></div><div class="player-tabs" role="group" aria-label="Choose ball to edit"><button data-player="0" class="player-tab" aria-pressed="true"><i class="blue-dot"></i>Ball 01<span data-player-name="0"></span></button><button data-player="1" class="player-tab" aria-pressed="false"><i class="orange-dot"></i>Ball 02<span data-player-name="1"></span></button></div><div class="skin-grid">${balls.map((skin) => `<button class="skin-card" data-skin="${skin.id}" aria-label="Choose ${skin.name}"><span class="skin-art" style="--skin:${skin.color}"><img src="${skin.image}" alt="${skin.name} original fan-style ball"/><span class="skin-assignment"></span></span><strong>${skin.name}</strong><small>${skin.series}</small></button>`).join('')}</div><p class="skin-note">Same size. Same mass. No character powers.<br/>These are visual skins, not combat kits.</p><div class="divider"></div><div class="panel-heading"><span class="step">02</span><h2>Set the direction</h2></div><label class="angle-label" for="angle"><span id="angle-name">Ball 01 launch angle</span><output id="angle-value">25°</output></label><div class="angle-control"><span>0° →</span><input id="angle" aria-label="Launch angle" type="range" min="0" max="359" step="1" value="25"/><span>359°</span></div><p class="aim-note">Or drag a direction in the arena.<br/>Right = 0° · down = 90° · left = 180°.</p><button id="shuffle" class="shuffle-button"><span>⤨</span> Shuffle pair & directions</button><div class="setup-lock" id="setup-lock" hidden>Directions locked. Reset to change your setup.</div></aside>
    <section class="arena-section" aria-label="Physics simulation"><div class="arena-toolbar"><div><span class="status-dot" id="status-dot"></span><strong id="phase">Ready to roll</strong><span id="arena-note">Aim first. Then let go.</span></div><span class="arena-type">SQUARE ARENA / 01</span></div><div class="canvas-shell"><canvas id="arena" width="720" height="720" tabindex="0" aria-label="Two anime balls in a square physics arena. Drag to aim before launch."></canvas><div class="arena-corner">ELASTIC COLLISIONS</div></div><div class="transport"><button id="launch" class="launch-button"><span id="launch-icon">↗</span><span id="launch-label">Launch both balls</span><kbd>SPACE</kbd></button><button id="reset" class="reset-button" aria-label="Reset simulation"><span>↺</span>Reset</button><div class="speed-control" role="group" aria-label="Playback speed">${[0.5, 1, 2].map((speed) => `<button data-rate="${speed}" aria-pressed="${speed === 1}">${speed}×</button>`).join('')}</div></div><p class="transport-note" id="transport-note">One launch. No steering, no attacks. Just two balls bouncing.</p></section>
    <aside class="telemetry"><section class="panel readout"><div class="panel-heading"><span class="step">↗</span><h2>Live readout</h2></div><div class="big-counter"><span id="contacts">00</span><small>BALL-TO-BALL HITS</small></div><div class="metric"><span>Elapsed</span><strong id="elapsed">0:00</strong></div><div class="metric"><span>Wall bounces</span><strong id="walls">0</strong></div><div class="metric"><span>Peak impact</span><strong><span id="peak">0</span><small> px/s</small></strong></div><div class="energy-readout"><div><span>System energy</span><strong id="energy">—</strong></div><div class="energy-track"><i id="energy-bar"></i></div><p>Elastic collisions exchange motion.<br/>No damage. Nobody loses.</p></div><div class="ball-readout" data-readout="0"><i class="blue-dot"></i><div><strong data-speed-name="0"></strong><span><b data-disc-speed="0">0</b> px/s</span></div><span class="readout-arrow">↗</span></div><div class="ball-readout" data-readout="1"><i class="orange-dot"></i><div><strong data-speed-name="1"></strong><span><b data-disc-speed="1">0</b> px/s</span></div><span class="readout-arrow">↙</span></div></section><section class="settings-panel"><label><span>Motion trails</span><input type="checkbox" id="trails" ${prefs.trails ? 'checked' : ''}/></label><label><span>Collision sounds</span><input type="checkbox" id="sound" ${prefs.sound ? 'checked' : ''}/></label><p>Local simulation.<br/>No accounts. No network matches.</p></section><div class="philosophy"><span>✳</span><p>Nothing to unlock.<br/>Nothing to fight.<br/><strong>Just one more bounce.</strong></p></div></aside>
  </div>
  <section class="how-strip"><div><span>01</span><p><strong>Pick two favorites.</strong> Every skin follows the same physics.</p></div><div><span>02</span><p><strong>Aim & launch.</strong> You choose the first direction, not the outcome.</p></div><div><span>03</span><p><strong>Watch it unfold.</strong> The walls and collisions take it from here.</p></div></section>
</main><footer><span class="footer-brand">ball / ball</span><p>Unofficial anime fan-style physics toy. Inspired by the spectator format of Roblox Ball VS Ball. No affiliation.</p><button id="about">About this rebuild ↗</button></footer>
<dialog id="help-dialog"><form method="dialog"><button class="dialog-close" aria-label="Close guide">×</button><span class="eyebrow">LESS FIGHTING. MORE BOUNCING.</span><h2>Set it in motion.</h2><p>Select Ball 01 or Ball 02, then choose a skin. Use the angle slider or drag in the arena to set that ball’s first direction.</p><p><strong>Launch both balls</strong> starts the simulation. Once moving, there are no movement keys, attacks, health bars or automatic skills. The balls exchange momentum on contact and rebound off the walls.</p><p><kbd>Space</kbd> launch / pause / resume · <kbd>R</kbd> reset · <kbd>Esc</kbd> pause. Or use the buttons. Playback speed does not change the fixed physics step.</p><p>Switch tabs and the simulation pauses. Reset to pick a new pair. Sound is off by default; motion trails respect reduced-motion preferences.</p><button class="launch-button">Got it. Let’s roll.</button></form></dialog>
<dialog id="about-dialog"><form method="dialog"><button class="dialog-close" aria-label="Close about">×</button><span class="eyebrow">A CLEAN START</span><h2>Only ball vs ball.</h2><p>The old game hub, Breakout, ability database, combat AI and attack systems have been removed. This is a single top-down physics toy with four original fan-style skins.</p><p>The Roblox reference was researched before rebuilding. Its official listing includes automatic skills; this version intentionally omits them at your request. No Roblox code, screenshots or assets are shipped here.</p><p><a href="https://www.roblox.com/games/96510596525082/Ball-VS-Ball" target="_blank" rel="noopener noreferrer">Official reference ↗</a> · <a href="https://www.sportskeeda.com/roblox-news/ball-vs-ball-a-beginner-s-guide" target="_blank" rel="noopener noreferrer">Gameplay overview ↗</a></p><button class="launch-button">Back to the arena</button></form></dialog>`;
const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const canvas = $<HTMLCanvasElement>('#arena'),
  renderer = new ArenaRenderer(canvas, balls);
const skinFor = (id: string) => balls.find((ball) => ball.id === id)!;
const skins = (): [BallSkin, BallSkin] => [skinFor(prefs.picks[0]), skinFor(prefs.picks[1])];
function updateSetup() {
  const locked = world.phase !== 'ready';
  document.querySelectorAll<HTMLButtonElement>('[data-player]').forEach((button) => {
    button.disabled = locked;
    button.setAttribute('aria-pressed', String(Number(button.dataset.player) === active));
  });
  document.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((button) => {
    const id = button.dataset.skin!;
    const owner = prefs.picks.indexOf(id);
    button.disabled = locked || owner === 1 - active;
    button.setAttribute('aria-pressed', String(owner === active));
    button.classList.toggle('other-player', owner === 1 - active);
    button.querySelector('.skin-assignment')!.textContent = owner >= 0 ? `0${owner + 1}` : '';
  });
  prefs.picks.forEach((id, i) => {
    const name = skinFor(id).name;
    $(`[data-player-name="${i}"]`).textContent = name;
    $(`[data-speed-name="${i}"]`).textContent = name;
  });
  $<HTMLInputElement>('#angle').disabled = locked;
  $<HTMLInputElement>('#angle').value = String(prefs.angles[active]);
  $('#angle-name').textContent = `Ball 0${active + 1} launch angle`;
  $('#angle-value').textContent = `${prefs.angles[active]}°`;
  $<HTMLButtonElement>('#shuffle').disabled = locked;
  $('#setup-lock').hidden = !locked;
  savePreferences(prefs);
}
function updateHud() {
  const running = world.phase === 'running',
    ready = world.phase === 'ready';
  $('#phase').textContent = ready ? 'Ready to roll' : running ? 'In motion' : 'Taking a breather';
  $('#status-dot').classList.toggle('running', running);
  $('#arena-note').textContent = ready
    ? 'Aim first. Then let go.'
    : running
      ? 'Physics has the wheel.'
      : 'All motion is paused.';
  $('#launch-label').textContent = ready
    ? 'Launch both balls'
    : running
      ? 'Pause simulation'
      : 'Resume simulation';
  $('#launch-icon').textContent = running ? 'Ⅱ' : ready ? '↗' : '▶';
  $('#contacts').textContent = String(world.contacts).padStart(2, '0');
  $('#elapsed').textContent =
    `${Math.floor(world.time / 60)}:${String(Math.floor(world.time % 60)).padStart(2, '0')}`;
  $('#walls').textContent = String(world.discs.reduce((sum, disc) => sum + disc.walls, 0));
  $('#peak').textContent = String(Math.round(world.peakImpact));
  const energy = ready ? 0 : (world.energy / (INITIAL_SPEED * INITIAL_SPEED)) * 100;
  $('#energy').textContent = ready ? 'At rest' : `${energy.toFixed(1)}%`;
  $('#energy-bar').style.width = `${Math.min(100, energy)}%`;
  world.discs.forEach((disc, i) => {
    $(`[data-disc-speed="${i}"]`).textContent = String(Math.round(Math.hypot(disc.vx, disc.vy)));
  });
}
function toggle() {
  audio.unlock();
  if (world.phase === 'ready') world.launch(prefs.angles);
  else world.togglePause();
  runner.reset();
  previous = 0;
  updateSetup();
  updateHud();
}
function reset() {
  world = new PhysicsWorld();
  runner.reset();
  renderer.reset();
  previous = 0;
  updateSetup();
  updateHud();
  $('#transport-note').textContent =
    'One launch. No steering, no attacks. Just two balls bouncing.';
}
$('#launch').addEventListener('click', toggle);
$('#reset').addEventListener('click', reset);
document.querySelectorAll<HTMLButtonElement>('[data-player]').forEach((button) =>
  button.addEventListener('click', () => {
    if (world.phase === 'ready') {
      active = Number(button.dataset.player);
      updateSetup();
    }
  }),
);
document.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((button) =>
  button.addEventListener('click', () => {
    const id = button.dataset.skin!;
    if (world.phase === 'ready' && id !== prefs.picks[1 - active]) {
      prefs.picks[active] = id;
      updateSetup();
    }
  }),
);
$('#angle').addEventListener('input', () => {
  if (world.phase === 'ready') {
    prefs.angles[active] = Number($<HTMLInputElement>('#angle').value);
    updateSetup();
  }
});
$('#shuffle').addEventListener('click', () => {
  if (world.phase !== 'ready') return;
  const choices = [...balls];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  prefs.picks = [choices[0].id, choices[1].id];
  prefs.angles = [Math.floor(Math.random() * 360), Math.floor(Math.random() * 360)];
  updateSetup();
});
document.querySelectorAll<HTMLButtonElement>('[data-rate]').forEach((button) =>
  button.addEventListener('click', () => {
    rate = Number(button.dataset.rate);
    document
      .querySelectorAll<HTMLButtonElement>('[data-rate]')
      .forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.rate) === rate)));
  }),
);
$('#trails').addEventListener('change', () => {
  prefs.trails = $<HTMLInputElement>('#trails').checked;
  savePreferences(prefs);
});
$('#sound').addEventListener('change', () => {
  prefs.sound = $<HTMLInputElement>('#sound').checked;
  audio.enabled = prefs.sound;
  audio.unlock();
  savePreferences(prefs);
});
for (const [button, id] of [
  ['#help', '#help-dialog'],
  ['#about', '#about-dialog'],
])
  $(button).addEventListener('click', () => {
    if (world.phase === 'running') {
      world.togglePause();
      runner.reset();
      updateHud();
    }
    $<HTMLDialogElement>(id).showModal();
  });
function pauseOnLeave() {
  if (world.phase === 'running') {
    world.togglePause();
    runner.reset();
    previous = 0;
    updateHud();
    $('#transport-note').textContent = 'Paused while you were away. Resume when you’re ready.';
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseOnLeave();
});
window.addEventListener('blur', pauseOnLeave);
window.addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]') || event.ctrlKey || event.altKey || event.metaKey)
    return;
  if (event.target instanceof Element && event.target.closest('input,button,a,select,textarea'))
    return;
  if (event.code === 'Space') {
    event.preventDefault();
    if (!event.repeat) toggle();
  }
  if (event.code === 'KeyR' && !event.repeat) reset();
  if (event.code === 'Escape') pauseOnLeave();
});
let dragging: number | null = null;
function aim(event: PointerEvent) {
  if (world.phase !== 'ready') return;
  const rect = canvas.getBoundingClientRect(),
    x = ((event.clientX - rect.left) * 720) / rect.width,
    y = ((event.clientY - rect.top) * 720) / rect.height;
  const disc = world.discs[active];
  if (Math.hypot(x - disc.x, y - disc.y) < 6) return;
  prefs.angles[active] =
    (Math.round((Math.atan2(y - disc.y, x - disc.x) * 180) / Math.PI) + 360) % 360;
  updateSetup();
}
canvas.addEventListener('pointerdown', (event) => {
  if (world.phase !== 'ready') return;
  event.preventDefault();
  dragging = event.pointerId;
  canvas.setPointerCapture(event.pointerId);
  canvas.focus({ preventScroll: true });
  aim(event);
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId === dragging) aim(event);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
  canvas.addEventListener(type, () => {
    dragging = null;
  });
updateSetup();
updateHud();
function frame(now: number) {
  const elapsed = previous ? (now - previous) / 1000 : 0;
  previous = now;
  const before = world.time;
  runner.advance(world, elapsed, rate);
  for (const impact of world.impacts)
    if (impact.time > before) audio.play(impact.speed, impact.kind === 'ball');
  renderer.render(world, skins(), prefs.angles, active, prefs.trails, reducedMotion.matches);
  if (now - lastHud > 90) {
    updateHud();
    lastHud = now;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('./service-worker.js', { updateViaCache: 'none' })
      .catch(() => {
        $('#transport-note').textContent =
          'Offline cache unavailable. The simulation still works online.';
      });
  });
