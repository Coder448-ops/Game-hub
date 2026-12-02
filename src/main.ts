import '@fontsource-variable/inter';
import '@fontsource-variable/outfit';
import './style.css';
import { balls, skinById, loadPreferences, savePreferences } from './roster';
import {
  defaultConfig,
  cloneConfig,
  setCount,
  arrange,
  randomize,
  applyPreset,
  configurationErrors,
  saveConfiguration,
  loadConfiguration,
  modeInfo,
  modes,
  themes,
  massOf,
  type Configuration,
} from './config';
import { PhysicsWorld } from './physics';
import { Session } from './session';
import { ArenaRenderer } from './renderer';
import { ContactAudio } from './audio';
type Screen = 'menu' | 'balls' | 'setup' | 'physics' | 'simulation' | 'results';
let screen: Screen = 'menu',
  config = defaultConfig(),
  selected = 0,
  preview = new PhysicsWorld(cloneConfig(config)),
  session: Session | null = null,
  rate = 1,
  previous = 0,
  lastHud = 0,
  reportedEnd = false;
const prefs = loadPreferences(),
  audio = new ContactAudio(prefs),
  reduced = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.querySelector<HTMLDivElement>('#app')!;
root.innerHTML = `<header><a class="brand" href="./" aria-label="Anime Ball home"><span class="brand-symbol">◈</span><span>ANIME<span class="brand-thin">BALL</span><small>THE PHYSICS COLLECTION</small></span></a><nav aria-label="Main navigation"><button data-screen="menu">Overview</button><button data-screen="balls">Collection <b>06</b></button><button data-screen="setup">The lab</button></nav><div class="header-right"><span class="local-dot"></span><span>LOCAL SIMULATION</span><button id="help" class="icon-button" aria-label="How to play">?</button></div></header>
<main><section class="page-heading"><div><div class="eyebrow" id="eyebrow">PHYSICS, WITH PERSONALITY.</div><h1 id="title">Set it in motion<span>.</span></h1><p id="subtitle">Original anime-inspired spheres. Unscripted collisions. Your experiment.</p></div><div class="edition">VOL. 02<span>THE COLLISION<br>COLLECTION</span></div></section>
<div id="workspace" class="workspace"><aside id="controls" class="panel"></aside><section class="arena-section"><div class="arena-heading"><span><i class="status-dot"></i> <strong id="phase">Preview / ready</strong></span><span id="theme-label">NEON COURT · 720 × 720</span></div><div class="canvas-frame"><canvas id="arena" width="720" height="720" tabindex="0" aria-label="Anime Ball square physics arena. In setup, drag a ball to position it, or choose aim mode and drag a direction."></canvas><div class="arena-stamp">AB / PHYSICS LABORATORY</div></div><div id="transport"></div><div class="live-strip" aria-label="Live simulation statistics"><div><span>ELAPSED</span><strong id="elapsed">0.0s</strong></div><div><span>BALL CONTACTS</span><strong id="contacts">0</strong></div><div><span>WALL IMPACTS</span><strong id="walls">0</strong></div><div><span>ACTIVE / RESTING</span><strong id="active">4 / 0</strong></div></div><p class="arena-caption" id="arena-caption">Drag spheres to set their starting positions. All movement after launch is autonomous.</p></section></div>
<section id="results" hidden></section><section class="principles"><div><span>01</span><p><strong>Compose your cast.</strong> Six original skins. Distinct physical materials.</p></div><div><span>02</span><p><strong>Make it your experiment.</strong> Set positions, launch directions and motion.</p></div><div><span>03</span><p><strong>Let the arena take over.</strong> Every rebound follows the same physics.</p></div></section></main>
<footer><span>ANIME / BALL</span><p>Original artwork & synthesized sound. No accounts. No external game assets.</p><span>BUILT FOR THE BOUNCE ↗</span></footer><div id="toast" role="status" aria-live="polite"></div>
<dialog id="guide" aria-labelledby="guide-title"><button id="close-help" class="icon-button close" aria-label="Close guide">×</button><div class="eyebrow">A LITTLE DIRECTION.</div><h2 id="guide-title">You set it up.<br>Physics takes it from here.</h2><p>Choose 2–8 original spheres. In The lab, drag a sphere to reposition it or switch to Aim and drag a launch arrow. Numeric position and angle controls are available too. Overlaps block Start.</p><p>Materials change mass, bounce and surface friction. Physics settings control floor friction and linear/angular drag. Balls naturally slow and rest; contact can wake them again.</p><p>Free simulation and Sandbox run until you end them. Time challenge ends at the timer. Last ball standing uses a shrinking safe square, not damage. Tournament runs three independent timed trials and awards points for distance traveled.</p><p><kbd>Space</kbd> pause/resume · <kbd>R</kbd> restart · <kbd>Esc</kbd> pause. Switching tabs pauses. No steering after launch. Replay repeats the exact starting configuration.</p><button id="guide-done" class="primary">Back to the lab ↗</button></dialog><input id="import-file" type="file" accept="application/json,.json" hidden>`;
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const canvas = $<HTMLCanvasElement>('#arena'),
  renderer = new ArenaRenderer(canvas);
let tool: 'position' | 'aim' = 'position',
  toastTimer: ReturnType<typeof setTimeout>;
const escapeHtml = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
function toast(text: string) {
  $('#toast').textContent = text;
  $('#toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 3200);
}
function num(label: string, key: string, value: number, min: number, max: number, step = 1) {
  return `<label class="field"><span>${label}</span><input type="number" data-property="${key}" value="${value}" min="${min}" max="${max}" step="${step}" required></label>`;
}
function select(
  label: string,
  key: string,
  value: string,
  options: { value: string; label: string }[],
) {
  return `<label class="field"><span>${label}</span><select data-config="${key}">${options.map((o) => `<option value="${o.value}" ${o.value === value ? 'selected' : ''}>${o.label}</option>`).join('')}</select></label>`;
}
function slots() {
  return `<div class="slot-list" role="group" aria-label="Select individual ball">${config.balls.map((b, i) => `<button data-slot="${i}" class="slot ${selected === i ? 'selected' : ''}" aria-pressed="${selected === i}" aria-label="Edit ball ${i + 1}: ${skinById(b.skin).name}"><img src="${skinById(b.skin).image}" alt=""><span>${String(i + 1).padStart(2, '0')}</span></button>`).join('')}</div>`;
}
function preferenceControls() {
  return `<div class="preferences"><label class="toggle"><span>Motion trails</span><input id="trails" type="checkbox" ${prefs.trails ? 'checked' : ''}></label><label class="toggle"><span>Impact camera shake</span><input id="shake" type="checkbox" ${prefs.shake ? 'checked' : ''}></label><label class="toggle"><span>Mute all audio</span><input id="muted" type="checkbox" ${prefs.muted ? 'checked' : ''}></label><label class="field"><span>Collision & event volume <output id="effects-value">${Math.round(prefs.effectsVolume * 100)}%</output></span><input aria-label="Collision and event volume" id="effectsVolume" type="range" min="0" max="1" step=".01" value="${prefs.effectsVolume}"></label><label class="field"><span>Interface volume <output id="ui-value">${Math.round(prefs.uiVolume * 100)}%</output></span><input aria-label="Interface volume" id="uiVolume" type="range" min="0" max="1" step=".01" value="${prefs.uiVolume}"></label><button data-action="sound-test" class="text-button">Test collision sound ♪</button></div>`;
}
function renderControls() {
  const b = config.balls[selected],
    skin = skinById(b.skin);
  let html = '';
  if (screen === 'menu')
    html = `<div class="panel-kicker">ONE ARENA. INFINITE POSSIBILITIES.</div><h2>Small spheres.<br><em>Big chain reactions.</em></h2><p class="muted">A hands-off physics playground with an anime soul. Pick your materials, compose the scene, then see what happens.</p><button class="primary large" data-screen="balls">Create an experiment <span>↗</span></button><button class="secondary" data-action="load">Load saved configuration</button><div class="menu-art"><img src="./balls/violet.svg" alt="Violet Oracle, original anime-style sphere"><img src="./balls/ember.svg" alt="Ember Runner, original anime-style sphere"><span>ORIGINAL SPHERES / 01—06</span></div><div class="menu-notes"><span>◎ 2–8 independent bodies</span><span>◇ Five ways to experiment</span><span>↗ Fixed-step, material-driven motion</span></div><button class="text-button" data-screen="physics">Physics & audio settings →</button>`;
  if (screen === 'balls')
    html = `<div class="panel-kicker">01 / THE COLLECTION</div><h2>Pick a personality.</h2><p class="muted">Choose a slot, then its skin. Material defaults are applied with each selection.</p>${slots()}<div class="skin-grid">${balls.map((s) => `<button data-skin="${s.id}" class="skin-card ${s.id === b.skin ? 'selected' : ''}" aria-pressed="${s.id === b.skin}"><span class="skin-image" style="--skin:${s.color}"><img src="${s.image}" alt="${s.name} original sphere artwork"><i>${s.id === b.skin ? '✓' : '↗'}</i></span><strong>${s.name}</strong><small>${s.title}</small></button>`).join('')}</div><div class="material-note"><b id="material-name">${skin.name}</b><span>${massOf(b).toFixed(2)} mass · ${b.radius}px radius · ${b.restitution.toFixed(2)} bounce</span></div><button class="primary" data-screen="setup">Compose the arena <span>→</span></button>`;
  if (screen === 'setup')
    html = `<div class="panel-kicker">02 / COMPOSE THE SCENE</div><div class="panel-title"><h2>Your experiment.</h2><button class="icon-button" data-action="randomize" aria-label="Randomize configuration">⤨</button></div><div class="field-grid">${select(
      'Game mode',
      'mode',
      config.mode,
      modes.map((m) => ({ value: m, label: modeInfo[m].name })),
    )}<label class="field"><span>Number of balls</span><select data-config="count">${[2, 3, 4, 5, 6, 7, 8].map((n) => `<option ${config.balls.length === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div><p class="mode-description" id="mode-description">${modeInfo[config.mode].description}</p><div class="field-grid">${select(
      'Arena theme',
      'theme',
      config.theme,
      themes.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) })),
    )}${num('Duration / trial (s)', 'duration', config.duration, 3, 300)}</div><label class="field"><span>Simulation preset</span><select id="preset"><option value="">Choose a material preset…</option><option value="balanced">Balanced materials</option><option value="calm">Slow drift</option><option value="pinball">High bounce</option><option value="ideal">Ideal / no losses</option></select></label><div class="divider"></div><div class="section-label">INDIVIDUAL LAUNCH SETTINGS</div>${slots()}<div class="selected-name"><img src="${skin.image}" alt=""><strong>Ball ${selected + 1} / ${skin.name}</strong><button class="text-button" data-screen="balls">Change ↗</button></div><div class="segmented" aria-label="Arena pointer tool"><button data-tool="position" aria-pressed="${tool === 'position'}">Move ball</button><button data-tool="aim" aria-pressed="${tool === 'aim'}">Aim launch</button></div><div class="field-grid">${num('Position X', 'x', b.x, EDGE_MIN(b.radius), 720 - EDGE_MIN(b.radius))}${num('Position Y', 'y', b.y, EDGE_MIN(b.radius), 720 - EDGE_MIN(b.radius))}${num('Launch angle °', 'angle', b.angle, 0, 359)}${num('Starting speed px/s', 'speed', b.speed, 0, 650)}</div><div id="validation" role="status"></div><button id="start" data-action="start" class="primary">Start simulation <span>↗</span></button><div class="button-row"><button class="secondary" data-screen="physics">Physics settings</button><button class="secondary" data-action="arrange">Auto arrange</button></div><div class="button-row"><button class="text-button" data-action="save">Save setup</button><button class="text-button" data-action="export">Export JSON</button><button class="text-button" data-action="import">Import</button></div>`;
  if (screen === 'physics')
    html = `<div class="panel-kicker">03 / MATERIAL STUDIO</div><h2>The rules of motion.</h2><p class="muted">Tune size, density, bounce and spin. All changes apply before launch.</p>${slots()}<div class="selected-name"><img src="${skin.image}" alt=""><strong>${skin.name}</strong></div><div class="field-grid">${num('Radius (px)', 'radius', b.radius, 18, 48)}${num('Density', 'density', b.density, 0.4, 5, 0.05)}${num('Restitution', 'restitution', b.restitution, 0.4, 1, 0.01)}${num('Surface friction', 'friction', b.friction, 0, 0.5, 0.01)}${num('Initial spin rad/s', 'spin', b.spin, -12, 12, 0.1)}<div class="derived"><span>Derived mass</span><strong id="mass">${massOf(b).toFixed(3)}</strong></div></div><p class="hint">Mass = density × π × radius² / 3600. Contact friction exchanges tangential motion and spin.</p><div class="divider"></div><div class="section-label">GLOBAL MOTION</div><div class="field-grid">${num('Linear drag /s', 'linearDamping', config.linearDamping, 0, 0.5, 0.005)}${num('Angular drag /s', 'angularDamping', config.angularDamping, 0, 2, 0.01)}${num('Floor friction', 'floorFriction', config.floorFriction, 0, 0.5, 0.005)}</div><p class="hint">Drag is exponential. Floor friction removes linear speed at a constant rate. Sleeping spheres wake when hit.</p><div id="validation" role="status"></div><div class="divider"></div><div class="section-label">SOUND & DISPLAY</div>${preferenceControls()}<button class="primary" data-screen="setup">Back to arena setup →</button>`;
  if (screen === 'simulation') {
    const w = session!.world;
    html = `<div class="panel-kicker">EXPERIMENT IN PROGRESS</div><h2>${modeInfo[config.mode].name}<span class="accent">.</span></h2><p class="mode-description">${modeInfo[config.mode].description}</p><div class="trial-label" id="trial-label">${config.mode === 'tournament' ? `TRIAL ${session!.trial + 1} / 3` : 'AUTONOMOUS MOTION'}</div><div class="live-balls">${w.discs.map((d) => `<div class="live-ball" data-live-ball="${d.id}"><img src="${skinById(d.skin).image}" alt=""><div><strong>${skinById(d.skin).name} <small>#${d.id + 1}</small></strong><span data-speed="${d.id}">0 px/s</span></div><i data-rest="${d.id}">●</i></div>`).join('')}</div><div class="divider"></div><div class="section-label">OBSERVATION SETTINGS</div>${preferenceControls()}<p class="hint">Setup is locked. There is no steering after launch. Switch tabs to pause automatically.</p><div class="performance" id="performance">Measuring visible render cadence…</div><button data-action="end" class="secondary">End experiment & view results →</button>`;
  }
  $('#controls').innerHTML = html;
  updateValidation();
  renderTransport();
}
function EDGE_MIN(r: number) {
  return 30 + r;
}
function updateValidation() {
  const errors = configurationErrors(config),
    el = $('#validation');
  if (el) {
    el.textContent = errors.join(' ');
    el.classList.toggle('invalid', errors.length > 0);
  }
  const start = $<HTMLButtonElement>('#start');
  if (start) start.disabled = errors.length > 0;
  const mass = $('#mass');
  if (mass) mass.textContent = massOf(config.balls[selected]).toFixed(3);
}
function renderTransport() {
  const sim = screen === 'simulation';
  $('#transport').innerHTML = sim
    ? `<div class="transport"><button class="primary" id="pause" data-action="pause">${session!.world.phase === 'paused' ? '▶ Resume' : 'Ⅱ Pause'} <kbd>SPACE</kbd></button><button class="secondary" data-action="restart">↺ Restart</button><div class="segmented speed">${[0.5, 1, 2].map((r) => `<button data-rate="${r}" aria-pressed="${rate === r}">${r}×</button>`).join('')}</div></div>`
    : `<div class="preview-note"><span class="local-dot"></span> LIVE SETUP PREVIEW <span>${config.balls.length} SPHERES / ${config.theme.toUpperCase()} COURT</span></div>`;
}
const headings: Record<Screen, [string, string, string]> = {
  menu: [
    'PHYSICS, WITH PERSONALITY.',
    'Set it in motion.',
    'Original anime-inspired spheres. Unscripted collisions. Your experiment.',
  ],
  balls: [
    'MEET THE COLLECTION.',
    'A cast made to collide.',
    'Six original designs. Every sphere brings a different material to the experiment.',
  ],
  setup: [
    'YOUR RULES. REAL REBOUNDS.',
    'Compose the scene.',
    'Place your spheres. Set the first direction. Let the rest happen.',
  ],
  physics: [
    'A LITTLE SCIENCE. A LOT OF POSSIBILITY.',
    'Fine-tune the feeling.',
    'Mass, bounce, friction and spin. Make the motion your own.',
  ],
  simulation: [
    'HANDS OFF. EYES ON.',
    'Watch it unfold.',
    'Nothing scripted. Nothing to control. Just the beautiful consequence of your setup.',
  ],
  results: [
    'EXPERIMENT COMPLETE.',
    'Every bounce, accounted for.',
    'A snapshot of motion. Replay the same configuration or try something new.',
  ],
};
function show(next: Screen) {
  if (next !== 'simulation' && screen === 'simulation' && session && !session.completed) {
    session.world.phase = 'paused';
    session.runner.reset();
  }
  screen = next;
  document.body.dataset.screen = next;
  $('#arena-caption').textContent =
    next === 'simulation'
      ? 'Autonomous motion. Setup is locked; only pause, playback and observation controls remain.'
      : 'Drag spheres in The lab to set starting positions, or use the numeric position controls.';
  window.scrollTo({ top: 0, behavior: 'instant' });
  selected = Math.min(selected, config.balls.length - 1);
  const [e, t, s] = headings[next];
  $('#eyebrow').textContent = e;
  $('#title').innerHTML = escapeHtml(t.slice(0, -1)) + '<span>.</span>';
  $('#subtitle').textContent = s;
  $('#workspace').hidden = next === 'results';
  $('#results').hidden = next !== 'results';
  document
    .querySelectorAll<HTMLButtonElement>('[data-screen]')
    .forEach((b) => b.setAttribute('aria-current', b.dataset.screen === next ? 'page' : 'false'));
  if (next === 'results') renderResults();
  else renderControls();
  previous = 0;
  renderer.reset();
  updateHud();
}
function refreshPreview() {
  if (!configurationErrors(config).length) {
    preview = new PhysicsWorld(cloneConfig(config));
    renderer.reset();
  } else {
    config.balls.forEach((candidate, i) => {
      const body = preview.discs[i];
      if (
        body &&
        Number.isFinite(candidate.x) &&
        Number.isFinite(candidate.y) &&
        Number.isFinite(candidate.angle)
      ) {
        body.x = body.px = Math.max(30 + body.radius, Math.min(690 - body.radius, candidate.x));
        body.y = body.py = Math.max(30 + body.radius, Math.min(690 - body.radius, candidate.y));
        preview.config.balls[i].angle = candidate.angle;
      }
    });
  }
  updateValidation();
}
function start(source = config) {
  if (configurationErrors(source).length) {
    toast('Fix the highlighted setup before starting.');
    return;
  }
  config = cloneConfig(source);
  session = new Session(config);
  session.launch();
  reportedEnd = false;
  rate = 1;
  frameTimes.length = 0;
  audio.unlock();
  audio.play('start', 350);
  show('simulation');
}
function renderResults() {
  if (!session) {
    show('setup');
    return;
  }
  const r = session.results,
    total = {
      duration: r.reduce((a, b) => a + b.duration, 0),
      walls: r.reduce((a, b) => a + b.walls, 0),
      contacts: r.reduce((a, b) => a + b.contacts, 0),
      peak: Math.max(0, ...r.map((b) => b.peak)),
      distance: r.reduce((a, b) => a + b.distance, 0),
    },
    last = r.at(-1)!,
    winners = session.winners;
  $('#results').innerHTML =
    `<div class="result-top panel"><div><div class="panel-kicker">${modeInfo[config.mode].name.toUpperCase()} / ${r.length} ${r.length > 1 ? 'TRIALS' : 'RUN'}</div><h2>${winners.length ? `${winners.map((i) => skinById(config.balls[i].skin).name).join(' + ')}${winners.length > 1 ? ' / tied' : ' / first'}` : config.mode === 'last' ? 'Safe-zone draw.' : 'Motion, measured.'}</h2><p class="muted">${escapeHtml(last.reason)}. ${config.mode === 'tournament' ? 'Trial winners are ranked by total physical distance traveled.' : config.mode === 'last' ? 'Only the shrinking safe boundary eliminates spheres.' : 'No winner is assigned in this observational mode.'}</p></div><div class="result-art">${(winners.length
      ? winners
      : [0, 1]
    )
      .slice(0, 2)
      .map(
        (i) =>
          `<img src="${skinById(config.balls[i].skin).image}" alt="${skinById(config.balls[i].skin).name}">`,
      )
      .join('')}</div></div><div class="results-metrics">${[
      ['Duration', total.duration.toFixed(2) + 's'],
      ['Wall collisions', total.walls],
      ['Ball contacts', total.contacts],
      ['Peak closing speed', Math.round(total.peak) + ' px/s'],
      ['Total travel', Math.round(total.distance) + ' px'],
    ]
      .map(([l, v]) => `<div class="panel"><span>${l}</span><strong>${v}</strong></div>`)
      .join(
        '',
      )}</div><div class="panel result-table"><div class="panel-title"><h2>Final positions</h2><span class="muted">${config.mode === 'tournament' ? 'LAST TRIAL · SCORES ACROSS ALL TRIALS' : 'ARENA COORDINATES / PX'}</span></div><div class="table-scroll"><table><thead><tr><th>Sphere</th><th>Final X</th><th>Final Y</th><th>Distance</th><th>State</th>${config.mode === 'tournament' ? '<th>Points</th>' : ''}</tr></thead><tbody>${last.positions.map((b) => `<tr><td><img src="${skinById(b.skin).image}" alt="">#${b.id + 1} ${skinById(b.skin).name}</td><td>${b.x.toFixed(1)}</td><td>${b.y.toFixed(1)}</td><td>${b.distance.toFixed(1)} px</td><td>${b.active ? 'In arena' : 'Outside safe zone'}</td>${config.mode === 'tournament' ? `<td>${session!.points[b.id]}</td>` : ''}</tr>`).join('')}</tbody></table></div></div>${config.mode === 'tournament' ? `<div class="trial-results">${r.map((v, i) => `<section class="panel"><div class="panel-kicker">TRIAL ${i + 1} / ROTATION +${i * 47}°</div><h3>${v.winners.map((id) => skinById(config.balls[id].skin).name).join(' + ') || 'No distance recorded'}</h3><p>${v.duration.toFixed(2)}s · ${v.contacts} contacts · ${v.walls} wall impacts</p></section>`).join('')}</div>` : ''}<div class="result-actions"><button class="primary" data-action="replay">↻ Replay exact setup</button><button class="secondary" data-action="restart">Restart</button><button class="secondary" data-screen="setup">Return to setup</button><button class="secondary" data-action="save">Save configuration</button><button class="text-button" data-action="export-results">Export results ↓</button></div><p class="hint">Replay is a deterministic re-simulation of the original configuration, including tournament direction offsets. It is not a video recording.</p>`;
}
function download(name: string, value: unknown) {
  const url = URL.createObjectURL(
      new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
    ),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
root.addEventListener('click', (event) => {
  if ((event.target as Element).closest('a.brand')) {
    event.preventDefault();
    session = null;
    show('menu');
    return;
  }
  const button = (event.target as Element).closest<HTMLButtonElement>('button');
  if (!button || button.disabled) return;
  audio.unlock();
  audio.play('ui');
  const next = button.dataset.screen as Screen | undefined;
  if (next) {
    if (screen === 'simulation' && session && !session.completed) {
      session = null;
      renderer.reset();
    }
    show(next);
    return;
  }
  if (button.dataset.slot !== undefined) {
    selected = Number(button.dataset.slot);
    renderControls();
    return;
  }
  if (button.dataset.skin) {
    const s = skinById(button.dataset.skin);
    Object.assign(config.balls[selected], {
      skin: s.id,
      radius: s.radius,
      density: s.density,
      restitution: s.restitution,
      friction: s.friction,
    });
    refreshPreview();
    renderControls();
    return;
  }
  if (button.dataset.tool) {
    tool = button.dataset.tool as typeof tool;
    renderControls();
    return;
  }
  if (button.dataset.rate) {
    rate = Number(button.dataset.rate);
    renderTransport();
    return;
  }
  const action = button.dataset.action;
  if (action === 'start') start();
  if (action === 'pause' && session) {
    session.world.togglePause();
    session.runner.reset();
    previous = 0;
    renderTransport();
    updateHud();
  }
  if (action === 'restart' || action === 'replay') start(session?.original ?? config);
  if (action === 'end' && session) {
    session.end();
    finish();
  }
  if (action === 'randomize') {
    randomize(config);
    refreshPreview();
    renderControls();
  }
  if (action === 'arrange') {
    arrange(config);
    refreshPreview();
    renderControls();
  }
  if (action === 'save')
    toast(
      saveConfiguration(config)
        ? 'Configuration saved on this device.'
        : 'Could not save: check setup validity or browser storage.',
    );
  if (action === 'load') {
    const saved = loadConfiguration();
    if (saved) {
      config = saved;
      selected = 0;
      refreshPreview();
      show('setup');
      toast('Saved configuration loaded.');
    } else toast('No valid saved configuration is available on this device.');
  }
  if (action === 'export') {
    if (configurationErrors(config).length) toast('Correct the configuration before exporting.');
    else download('anime-ball-configuration.json', config);
  }
  if (action === 'import') $('#import-file').click();
  if (action === 'export-results' && session)
    download('anime-ball-results.json', {
      configuration: session.original,
      trials: session.results,
      points: session.points,
    });
  if (action === 'sound-test') audio.play('ball', 500);
  if (button.id === 'help') {
    pause();
    $<HTMLDialogElement>('#guide').showModal();
  }
  if (button.id === 'close-help' || button.id === 'guide-done')
    $<HTMLDialogElement>('#guide').close();
});
const globalKeys = ['duration', 'linearDamping', 'angularDamping', 'floorFriction'] as const;
root.addEventListener('input', (event) => {
  const input = event.target as HTMLInputElement;
  if (['trails', 'shake', 'muted', 'effectsVolume', 'uiVolume'].includes(input.id)) {
    if (input.type === 'checkbox')
      (prefs as unknown as Record<string, unknown>)[input.id] = input.checked;
    else (prefs as unknown as Record<string, unknown>)[input.id] = Number(input.value);
    savePreferences(prefs);
    if ($('#effects-value'))
      $('#effects-value').textContent = Math.round(prefs.effectsVolume * 100) + '%';
    if ($('#ui-value')) $('#ui-value').textContent = Math.round(prefs.uiVolume * 100) + '%';
    return;
  }
  if (screen === 'simulation' || screen === 'results') return;
  const key = input.dataset.property;
  if (!key) return;
  const value = input.value === '' ? NaN : Number(input.value);
  if ((globalKeys as readonly string[]).includes(key))
    (config as unknown as Record<string, unknown>)[key] = value;
  else (config.balls[selected] as unknown as Record<string, unknown>)[key] = value;
  refreshPreview();
});
root.addEventListener('change', (event) => {
  const select = event.target as HTMLSelectElement;
  if (screen === 'simulation' || screen === 'results') return;
  const key = select.dataset.config;
  if (key === 'count') {
    setCount(config, Number(select.value));
    selected = Math.min(selected, config.balls.length - 1);
  } else if (key === 'mode') config.mode = select.value as Configuration['mode'];
  else if (key === 'theme') config.theme = select.value as Configuration['theme'];
  else if (select.id === 'preset' && select.value) applyPreset(config, select.value);
  else return;
  refreshPreview();
  renderControls();
});
$('#import-file').addEventListener('change', async (event) => {
  const input = event.target as HTMLInputElement,
    file = input.files?.[0];
  if (!file) return;
  try {
    if (file.size > 50000) throw new Error('Configuration files must be smaller than 50KB.');
    const value: unknown = JSON.parse(await file.text());
    const errors = configurationErrors(value);
    if (errors.length) throw new Error(errors[0]);
    config = cloneConfig(value as Configuration);
    selected = 0;
    session = null;
    refreshPreview();
    show('setup');
    toast('Configuration imported. Inspect it before launch.');
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Invalid configuration file.');
  }
  input.value = '';
});
function pause() {
  if (session?.world.phase === 'running') {
    session.world.togglePause();
    session.runner.reset();
    previous = 0;
    renderTransport();
    updateHud();
  }
}
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('keydown', (event) => {
  if ($<HTMLDialogElement>('#guide').open || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.code === 'Escape') {
    pause();
    return;
  }
  if ((event.target as Element)?.closest('input,select,button,a,textarea')) return;
  if (screen !== 'simulation') return;
  if (event.code === 'Space') {
    event.preventDefault();
    if (!event.repeat) {
      session!.world.togglePause();
      session!.runner.reset();
      renderTransport();
    }
  }
  if (event.code === 'KeyR' && !event.repeat) start(session!.original);
});
let drag: number | null = null;
function pointer(event: PointerEvent) {
  if (screen !== 'setup') return;
  const rect = canvas.getBoundingClientRect(),
    x = ((event.clientX - rect.left) * 720) / rect.width,
    y = ((event.clientY - rect.top) * 720) / rect.height,
    b = config.balls[selected];
  if (tool === 'position') {
    b.x = Math.round(Math.max(30 + b.radius, Math.min(690 - b.radius, x)));
    b.y = Math.round(Math.max(30 + b.radius, Math.min(690 - b.radius, y)));
  } else b.angle = (Math.round((Math.atan2(y - b.y, x - b.x) * 180) / Math.PI) + 360) % 360;
  refreshPreview();
  for (const k of ['x', 'y', 'angle'] as const) {
    const input = $<HTMLInputElement>(`[data-property="${k}"]`);
    if (input) input.value = String(b[k]);
  }
}
canvas.addEventListener('pointerdown', (event) => {
  if (screen !== 'setup') return;
  event.preventDefault();
  const rect = canvas.getBoundingClientRect(),
    x = ((event.clientX - rect.left) * 720) / rect.width,
    y = ((event.clientY - rect.top) * 720) / rect.height;
  const hit = config.balls.findIndex((b) => Math.hypot(b.x - x, b.y - y) <= b.radius + 8);
  if (hit >= 0) {
    selected = hit;
    renderControls();
  }
  drag = event.pointerId;
  canvas.setPointerCapture(drag);
  canvas.focus({ preventScroll: true });
  pointer(event);
});
canvas.addEventListener('pointermove', (e) => {
  if (drag === e.pointerId) pointer(e);
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
  canvas.addEventListener(event, () => {
    drag = null;
  });
function finish() {
  if (reportedEnd) return;
  reportedEnd = true;
  audio.play('end', 350);
  show('results');
}
function updateHud() {
  const w = screen === 'simulation' && session ? session.world : preview;
  $('#elapsed').textContent = w.time.toFixed(1) + 's';
  $('#contacts').textContent = String(w.contacts);
  $('#walls').textContent = String(w.wallCount);
  $('#active').textContent =
    `${w.activeCount} / ${w.discs.filter((b) => b.active && b.sleeping).length}`;
  $('#phase').textContent =
    screen === 'simulation'
      ? w.phase === 'paused'
        ? 'Paused / resume when ready'
        : config.mode === 'tournament'
          ? `Trial ${session!.trial + 1} / 3 · in motion`
          : 'Simulation / in motion'
      : 'Preview / ready';
  $('#theme-label').textContent =
    `${config.theme.toUpperCase()} COURT · ${config.balls.length} SPHERES`;
  if (screen === 'simulation') {
    const trial = $('#trial-label');
    if (trial)
      trial.textContent =
        config.mode === 'tournament'
          ? `TRIAL ${session!.trial + 1} / 3`
          : `${config.mode === 'time' ? Math.max(0, config.duration - w.time).toFixed(1) + 's REMAINING' : w.activeCount + ' ACTIVE SPHERES'}`;
    for (const b of w.discs) {
      const speed = $(`[data-speed="${b.id}"]`),
        rest = $(`[data-rest="${b.id}"]`);
      if (speed)
        speed.textContent = b.active
          ? `${Math.round(Math.hypot(b.vx, b.vy))} px/s · (${Math.round(b.x)}, ${Math.round(b.y)})`
          : 'Outside safe zone';
      if (rest) {
        rest.textContent = !b.active ? '×' : b.sleeping ? 'z' : '●';
        rest.classList.toggle('out', !b.active);
      }
    }
  }
}
const frameTimes: number[] = [];
let frameHandle = 0;
function frame(now: number) {
  const dt = previous ? (now - previous) / 1000 : 0;
  previous = now;
  if (screen === 'simulation' && session) {
    const prior = session.world;
    session.advance(dt, rate);
    if (session.world !== prior) {
      renderer.reset();
      renderControls();
    }
    if (session.completed) finish();
    if (dt > 0 && dt < 0.25 && session.world.phase === 'running' && !document.hidden) {
      frameTimes.push(dt * 1000);
      if (frameTimes.length > 600) frameTimes.shift();
    }
  }
  const w = screen === 'simulation' && session ? session.world : preview;
  if (screen !== 'results') {
    renderer.consume(
      w,
      (e) => {
        if (screen === 'simulation') audio.play(e.kind, e.speed);
      },
      reduced.matches,
    );
    renderer.render(
      w,
      screen === 'simulation' ? -1 : selected,
      screen === 'simulation' && session ? session.runner.alpha : 1,
      prefs.trails,
      reduced.matches,
      prefs.shake,
      dt,
    );
  }
  if (now - lastHud > 100) {
    updateHud();
    lastHud = now;
    const el = $('#performance');
    if (el && frameTimes.length > 10) {
      const sorted = [...frameTimes].sort((a, b) => a - b),
        mean = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
      el.textContent = `Observed cadence: ${(1000 / mean).toFixed(0)} frames/s · p95 ${sorted[Math.floor(sorted.length * 0.95)].toFixed(1)}ms (${frameTimes.length} samples). Not a hardware benchmark.`;
    }
  }
  frameHandle = requestAnimationFrame(frame);
}
show('menu');
frameHandle = requestAnimationFrame(frame);
window.addEventListener('pagehide', (event) => {
  pause();
  if (!event.persisted) {
    cancelAnimationFrame(frameHandle);
    audio.dispose();
    clearTimeout(toastTimer);
  }
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    previous = 0;
    cancelAnimationFrame(frameHandle);
    frameHandle = requestAnimationFrame(frame);
  }
});
if (import.meta.env.PROD && location.protocol !== 'file:' && 'serviceWorker' in navigator)
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('./service-worker.js', { updateViaCache: 'none' })
      .catch(() => toast('Offline cache unavailable; online simulation is unaffected.'));
  });
