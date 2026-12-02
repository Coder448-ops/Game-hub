import { mountMatchTools, updateMatchTools } from './ui/MatchTools';
import { installLoadRecovery } from './platform/loadRecovery';
import { franchiseCompletionReport } from './database/globalReport';
import { globalRosterTarget, requiredFranchises } from './database/franchises';
import './styles/main.css';
import { dropSettingsMarkup, bindDropSettings } from './ui/DropSettings';
import {
  characters,
  characterById,
  abilities,
  franchises,
  rosterFor,
  globalCharacters,
} from './database/catalog';
import { ballCharacters, ballIdentityById, ballMoves, ballRoster } from './database/ballRoster';
import { adaptationNotice } from './database/references';
import { rarityColors, rarityWeights } from './database/drops';
import { games, plannedGames, type Game } from './games/registry';
import type { CombatMode, Difficulty, MatchConfig } from './engine/types';
import type { GameSession, SessionOptions } from './games/GameSession';
import { saves } from './platform/SaveStore';
import { checkpoints } from './platform/Checkpoints';
import { sound } from './platform/Sound';
import { portrait, artLabel } from './ui/art';
import { icon, effectIcon } from './ui/icons';
import { cloneBindings, keyLabel, normalizeCode, validateBindings } from './input/bindings';
const app = document.querySelector<HTMLDivElement>('#app')!;
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
let page = 'Home',
  search = '',
  franchise = 'all',
  rosterSearch = '',
  codexSearch = '',
  genre = 'All games';
let session: GameSession | null = null;
let starting = false;
let currentOptions: SessionOptions | null = null;
let selection: [string, string] = [...saves.data.selection];
let selectedPlayer = 0;
let setupGame: Game | null = null;
let setupMode: CombatMode = 'bot',
  setupDifficulty: Difficulty = 'Normal',
  setupBots = 2;
let modalCleanup: (() => void) | null = null;
let lastFocus: HTMLElement | null = null;
let installPrompt: any = null;
const nav = [
  ['Home', 'home'],
  ['All Games', 'grid'],
  ['Character Roster', 'users'],
  ['Ability Codex', 'book'],
  ['Multiplayer', 'controller'],
  ['Favorites', 'heart'],
  ['Recently Played', 'clock'],
];
function shell() {
  app.innerHTML = `<aside class="sidebar"><a href="#" class="brand" aria-label="Nexus home"><img src="./assets/icon.svg" alt=""/><div>NEXUS<small>CROSSOVER ARCADE</small></div></a><div class="nav-label">YOUR UNIVERSE</div><nav>${nav.map(([name, i]) => `<button class="nav-item ${page === name ? 'active' : ''}" data-page="${name}">${icon(i, 18)}<span>${name}</span>${name === 'All Games' ? '<b>2</b>' : name === 'Character Roster' ? `<b title="Central records, not completed characters">${globalCharacters.length}</b>` : ''}</button>`).join('')}</nav><div class="nav-divider"></div><div class="nav-label">YOUR SPACE</div><nav>${[
    ['Downloads', 'download'],
    ['Settings', 'settings'],
    ['Rebuild Status', 'shield'],
  ]
    .map(
      ([name, i]) =>
        `<button class="nav-item" data-page="${name}">${icon(i, 18)}<span>${name}</span>${name === 'Rebuild Status' ? '<i class="status-dot amber"></i>' : ''}</button>`,
    )
    .join(
      '',
    )}</nav><div class="sidebar-bottom"><div class="local-panel">${icon('shield', 21)}<div><strong>Your PC. Your battleground.</strong><small>No accounts. No online matches.</small></div><i class="status-dot"></i></div><button class="profile" data-page="Settings"><span class="avatar">P1</span><span><strong>Local player</strong><small>READY FOR THE NEXT ROUND</small></span>${icon('settings', 17)}</button></div></aside><div class="main-shell"><header class="topbar"><button class="icon-button mobile-menu" aria-label="Toggle navigation">${icon('menu')}</button><div class="breadcrumbs">Your arcade <span>/</span> <b id="crumb">Discover</b></div><div class="header-right"><label class="global-search">${icon('search', 17)}<input type="search" id="global-search" placeholder="Search games or characters..." aria-label="Search games or characters"/><kbd>/</kbd></label><span class="local-status"><i></i> LOCAL PLAY</span><button class="icon-button" data-help title="Controls guide" aria-label="Controls guide">${icon('controller', 21)}</button><button class="avatar mini" data-page="Settings" aria-label="Settings">P1</button></div></header><main id="content"></main><footer><span><i class="status-dot"></i> Different worlds. One local arcade.</span><span>UNOFFICIAL FAN PROJECT <b>REBUILD 02</b><i>·</i> All progress stays on this device</span></footer></div><div id="modal-root"></div><div id="toast" role="status"></div>`;
  app.querySelector('.brand')!.addEventListener('click', (e) => {
    e.preventDefault();
    navigate('Home');
  });
  app
    .querySelectorAll<HTMLElement>('[data-page]')
    .forEach((b) => (b.onclick = () => navigate(b.dataset.page!)));
  app
    .querySelector('.mobile-menu')!
    .addEventListener('click', () => document.body.classList.toggle('nav-open'));
  app.querySelector('[data-help]')!.addEventListener('click', showControls);
  app.querySelector<HTMLInputElement>('#global-search')!.oninput = (e) => {
    search = (e.target as HTMLInputElement).value;
    render();
  };
  render();
}
function navigate(p: string) {
  page = p;
  search = '';
  franchise = 'all';
  genre = 'All games';
  document.querySelector<HTMLInputElement>('#global-search')!.value = '';
  document.body.classList.remove('nav-open');
  document.querySelector('#crumb')!.textContent = p === 'Home' ? 'Discover' : p;
  document
    .querySelectorAll<HTMLElement>('[data-page]')
    .forEach((b) => b.classList.toggle('active', b.dataset.page === p));
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
const heading = (eyebrow: string, title: string, sub: string) =>
  `<section class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}<span>.</span></h1><p>${sub}</p></div><span class="heading-note">${icon('spark', 16)} YOUR CROSSOVER. YOUR RULES.</span></section>`;
function render() {
  const root = document.querySelector<HTMLElement>('#content')!;
  if (page === 'Settings') {
    settings(root);
    return;
  }
  if (page === 'Downloads') {
    downloads(root);
    return;
  }
  if (page === 'Rebuild Status') {
    statusPage(root);
    return;
  }
  if (page === 'Character Roster') {
    rosterPage(root);
    return;
  }
  if (page === 'Ability Codex') {
    codex(root);
    return;
  }
  const home = page === 'Home' && !search;
  let shown = [...games];
  if (page === 'Favorites') shown = shown.filter((g) => saves.data.favorites.includes(g.id));
  if (page === 'Recently Played')
    shown = saves.data.recent.map((id) => games.find((g) => g.id === id)!).filter(Boolean);
  if (page === 'Multiplayer') shown = shown.filter((g) => g.id === 'anime-ball');
  if (genre !== 'All games') shown = shown.filter((g) => g.genre.includes(genre));
  if (search)
    shown = shown.filter((g) =>
      (g.name + ' ' + g.genre).toLowerCase().includes(search.toLowerCase()),
    );
  const found = search
    ? characters.filter((c) =>
        (c.name + ' ' + c.franchise).toLowerCase().includes(search.toLowerCase()),
      )
    : [];
  root.innerHTML =
    heading(
      'THE NEXT CHAPTER OF YOUR ARCADE',
      page === 'Home' ? 'Welcome to the crossover' : page,
      home
        ? 'Iconic fighters. Their own techniques. Every battle on your PC.'
        : page === 'Favorites'
          ? 'Your favorites, ready for the next round.'
          : 'A smaller library. A deeper fight. Built and tested one game at a time.',
    ) +
    `${home ? `<section class="featured-layout"><article class="hero"><img class="hero-image" src="./assets/crossover-banner.jpg" alt="Original fan illustration of Satoru Gojo and Goku"/><div class="hero-overlay"></div><div class="hero-content"><span class="featured-label"><i></i> FEATURED MATCHUP <b>GOJO × GOKU</b></span><div class="hero-kicker">DIFFERENT WORLDS. ONE BATTLEGROUND.</div><h2>YOUR FIGHTERS.<br/>THEIR POWERS<span>.</span></h2><p>Blue meets Kamehameha. Create your own rivalry<br/>in a character-driven crossover arena.</p><div class="hero-tags"><span>${icon('swords', 13)} Real techniques</span><span>${icon('users', 13)} AI vs AI</span><span>${icon('bolt', 13)} AI opponents</span></div><div class="hero-actions"><button class="primary" data-launch="anime-ball">${icon('play', 17)} Enter the arena</button><button class="text-button light" data-open-roster>Meet the fighters ${icon('arrow', 16)}</button></div></div><div class="hero-foot"><span>ORIGINAL FAN ART · NOT AN OFFICIAL CROSSOVER</span><div><i></i><i></i><i></i></div></div></article><aside class="quick-panel"><span class="eyebrow">${icon('bolt', 15)} YOUR NEXT RIVALRY</span><h2>A legendary<br/><span>first encounter.</span></h2><p>Choose your ball. Watch physics meet two different arsenals.</p><div class="matchup"><div><img src="${portrait(characterById.gojo)}" alt="Gojo original fan portrait"/><strong>GOJO</strong><small>JUJUTSU KAISEN</small></div><span>VS</span><div><img src="${portrait(characterById.goku)}" alt="Goku original fan portrait"/><strong>GOKU</strong><small>DRAGON BALL</small></div></div><button class="quick-play" data-launch="anime-ball">${icon('play', 15)} Build your matchup ${icon('arrow', 15)}</button><div class="quick-note">${icon('shield', 14)} No account. No matchmaking. Just battle.</div></aside></section><section class="feature-strip"><div><span class="feature-icon purple">${icon('users', 21)}</span><span><strong>${ballRoster.length} ball identities admitted</strong><small>45–90 target · expansion pending</small></span></div><div><span class="feature-icon blue">${icon('bolt', 21)}</span><span><strong>${abilities.length} authored techniques</strong><small>Ownership-linked game adaptations</small></span></div><div><span class="feature-icon pink">${icon('controller', 21)}</span><span><strong>One PC. Real rivals.</strong><small>Autonomous Anime Ball · solo Breakout</small></span></div><div><span class="feature-icon green">${icon('shield', 21)}</span><span><strong>Local, by design</strong><small>No gameplay servers</small></span></div></section>` : ''}
 <section class="library"><div class="section-heading"><div><div class="eyebrow">${home ? 'THE PLAYABLE COLLECTION' : 'YOUR GAME LIBRARY'}</div><h2>${home ? 'Choose your battlefield' : search ? 'Search results' : 'Ready when you are'} <span>${shown.length}</span></h2></div><button class="text-button" data-page-link="Rebuild Status">Rebuild progress ${icon('arrow', 16)}</button></div><div class="library-toolbar"><div class="tabs">${['All games', 'Fighting', 'Action', 'Arcade'].map((n) => `<button data-genre="${n}" class="${genre === n ? 'selected' : ''}">${n === 'All games' ? icon('grid', 14) : ''}${n}</button>`).join('')}</div><span class="collection-note">${icon('check', 14)} Playable vertical slices · 13 titles pending</span></div><div class="game-grid">${shown.map(gameCard).join('')}${!shown.length ? `<div class="empty"><h3>${page === 'Favorites' ? 'Find your favorites' : 'No matching games'}</h3><p>${page === 'Favorites' ? 'Use the heart on a game to add it here.' : 'Try a different search or browse the roster below.'}</p><button class="secondary" data-page-link="All Games">Browse games</button></div>` : ''}</div></section>${found.length ? `<section class="roster-preview"><div class="section-heading"><h2>Matching fighters <span>${found.length}</span></h2><button class="text-button" data-open-roster>View roster ${icon('arrow', 15)}</button></div><div class="character-grid">${found.slice(0, 10).map(characterCard).join('')}</div></section>` : ''}
 ${home ? `<section class="roster-preview"><div class="section-heading"><div><div class="eyebrow">CHOOSE A SIDE. OR BREAK THE RULES.</div><h2>Legacy game prototypes <span>${characters.length}</span></h2></div><button class="text-button" data-open-roster>Explore full roster ${icon('arrow', 16)}</button></div><div class="spotlight-roster">${['gojo', 'goku', 'naruto', 'sukuna', 'luffy', 'ichigo'].map((id) => characterCard(characterById[id])).join('')}</div></section><section class="rebuild-banner"><div class="banner-icon">${icon('shield', 26)}</div><div><span class="eyebrow">GAMEPLAY FIRST. NO EMPTY PROMISES.</span><h3>A new foundation. Not another reskin.</h3><p>Two rebuilt games are available. Thirteen more are awaiting their gameplay acceptance gates.</p></div><button class="secondary" data-page-link="Rebuild Status">See the roadmap ${icon('arrow', 15)}</button></section>` : ''}`;
  bindContent(root);
}
function gameCard(g: Game) {
  return `<article class="game-card" style="--accent:${g.color}"><button class="game-cover ${g.id === 'anime-breakout' ? 'breakout-cover' : ''}" data-launch="${g.id}" aria-label="Play ${g.name}"><img src="./assets/${g.image}" alt="${g.name} original cover illustration"/>${g.id === 'anime-breakout' ? '<div class="cover-bricks">' + Array.from({ length: 28 }, (_, i) => `<i style="--row:${Math.floor(i / 7)}"></i>`).join('') + '</div><div class="cover-ball"></div><div class="cover-paddle"></div>' : ''}<span class="cover-gradient"></span><span class="cover-badge">${g.tag}</span><span class="cover-title"><small>ANIME</small>${g.id === 'anime-ball' ? 'BALL' : 'BREAKOUT'}</span><span class="cover-play">${icon('play', 22)}</span></button><button class="favorite ${saves.data.favorites.includes(g.id) ? 'on' : ''}" data-fav="${g.id}" aria-label="${saves.data.favorites.includes(g.id) ? 'Remove' : 'Add'} ${g.name} ${saves.data.favorites.includes(g.id) ? 'from' : 'to'} favorites">${icon('heart', 17)}</button><div class="game-card-content"><div class="card-name"><h3>${g.name}</h3><span>${icon('users', 13)} ${g.id === 'anime-ball' ? 'AI vs AI' : '1 player'}</span></div><p>${g.description}</p><div class="card-bottom"><span><i class="status-dot"></i> ${g.genre}</span><button class="text-button" data-launch="${g.id}">Play now ${icon('arrow', 15)}</button></div></div></article>`;
}
function characterCard(c: (typeof characters)[number]) {
  return `<button class="character-card" data-character-info="${c.id}" style="--char:${c.appearance.accent}"><div class="character-art"><img loading="lazy" src="${portrait(c)}" alt="${c.name} original fan depiction"/><span>${c.abilities.length} TECHNIQUES</span></div><strong>${c.name}</strong><small>${c.franchise}</small><em class="${c.review === 'checked' ? 'reviewed' : ''}">${c.review === 'checked' ? 'REFERENCE REVIEWED' : 'REFERENCE REVIEW PENDING'}</em></button>`;
}
function bindContent(root: HTMLElement) {
  root
    .querySelectorAll<HTMLElement>('[data-launch]')
    .forEach((b) => (b.onclick = () => openSetup(games.find((g) => g.id === b.dataset.launch)!)));
  root
    .querySelectorAll<HTMLElement>('[data-page-link]')
    .forEach((b) => (b.onclick = () => navigate(b.dataset.pageLink!)));
  root
    .querySelectorAll<HTMLElement>('[data-open-roster]')
    .forEach((b) => (b.onclick = () => navigate('Character Roster')));
  root.querySelectorAll<HTMLElement>('[data-fav]').forEach(
    (b) =>
      (b.onclick = () => {
        saves.favorite(b.dataset.fav!);
        render();
      }),
  );
  root.querySelectorAll<HTMLElement>('[data-genre]').forEach(
    (b) =>
      (b.onclick = () => {
        genre = b.dataset.genre!;
        render();
      }),
  );
  root
    .querySelectorAll<HTMLElement>('[data-character-info]')
    .forEach((b) => (b.onclick = () => characterInfo(b.dataset.characterInfo!)));
}
function globalRosterSummary(): string {
  const rows = franchiseCompletionReport();
  return `<section class="panel global-roster-summary"><h2>Global database admission — ${rows.reduce((n, r) => n + r.complete, 0)} / ${globalRosterTarget.minimum} minimum complete</h2><p>All nine required franchises are tracked. Official image availability is not redistribution permission. Counts below do not include aliases or transformations as separate identities.</p><div class="global-table-scroll"><table><caption>Actual shared-database progress by required franchise</caption><thead><tr><th scope="col">Franchise</th><th scope="col">Legacy</th><th scope="col">Research only</th><th scope="col">Cleared portraits</th><th scope="col">Complete / target</th></tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${esc(r.franchise)}</th><td>${r.legacy}</td><td>${r.researchOnly}</td><td>${r.portraitComplete}</td><td>${r.complete} / 5–10</td></tr>`).join('')}</tbody></table></div><p>Global target: 45–90. Separate Anime Ball gate: nine franchises / 45–90, currently two admitted. Neither gate is complete.</p></section>`;
}
function rosterPage(root: HTMLElement) {
  const matches = (c: { name: string; franchise: string }) =>
    (franchise === 'all' || c.franchise === franchise) &&
    (c.name + ' ' + c.franchise).toLowerCase().includes((rosterSearch || search).toLowerCase());
  const research = globalCharacters.filter(
    (c) => c.implementation.status === 'research-only' && matches(c),
  );
  const list = characters.filter(
    (c) =>
      (franchise === 'all' || c.franchise === franchise) &&
      (c.name + ' ' + c.franchise).toLowerCase().includes((rosterSearch || search).toLowerCase()),
  );
  root.innerHTML =
    heading(
      'RECOGNIZABLE FIGHTERS. EXPLICIT OWNERSHIP.',
      'Pick your universe',
      `Main hub target: 5–10 unique, verified characters in each of nine franchises (${globalRosterTarget.minimum}–${globalRosterTarget.maximum} total). Research records and legacy game prototypes are not completed characters.`,
    ) +
    globalRosterSummary() +
    `<div class="filter-bar"><label>${icon('search', 17)}<input type="search" id="roster-search" placeholder="Find a fighter..." value="${esc(rosterSearch)}" aria-label="Search roster"/></label><select id="franchise-filter" aria-label="Filter franchise"><option value="all">All universes</option>${[...new Set([...requiredFranchises, ...franchises])].map((f) => `<option ${franchise === f ? 'selected' : ''}>${f}</option>`).join('')}</select><span>${list.length} PLAYABLE / ${research.length} RESEARCH</span></div><p class="editorial-note">${icon('info', 14)} Legacy prototypes below retain original fan depictions for existing game compatibility, not the required source-cleared portraits. They count as zero completed global characters. Research-only records are text dossiers, not playable characters or placeholder portrait slots. Anime Ball still has its independent two-identity admission gate.</p><h2>Playable prototypes</h2><div class="character-grid">${list.map(characterCard).join('')}</div><section class="panel global-research"><h2>Research-only dossiers (${research.length})</h2><p>Not selectable. Portrait clearance and full ability review remain outstanding.</p>${research.map((c) => `<details><summary>${esc(c.name)} · ${esc(c.franchise)} · RESEARCH ONLY</summary><p>${esc(c.description)}</p><p>Portrait: ${esc(c.portrait.status)}. No approved local image.</p><ul>${c.sources.map((r) => `<li><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.title)}</a> — ${esc(r.kind)}; accessed ${esc(r.accessedOn || 'not reviewed')}</li>`).join('')}</ul></details>`).join('')}</section>`;
  bindContent(root);
  root.querySelector<HTMLInputElement>('#roster-search')!.oninput = (e) => {
    rosterSearch = (e.target as HTMLInputElement).value;
    const caret = (e.target as HTMLInputElement).selectionStart;
    rosterPage(root);
    const input = root.querySelector<HTMLInputElement>('#roster-search')!;
    input.focus();
    input.setSelectionRange(caret, caret);
  };
  root.querySelector<HTMLSelectElement>('#franchise-filter')!.onchange = (e) => {
    franchise = (e.target as HTMLSelectElement).value;
    rosterPage(root);
  };
}
function characterInfo(id: string) {
  const c = characterById[id];
  openModal(
    `<button class="modal-close icon-button" data-close aria-label="Close profile">${icon('close')}</button><div class="profile-modal"><div class="profile-art" style="--char:${c.appearance.accent}"><img src="${portrait(c)}" alt="${c.name} original fan art"/><small>${artLabel(c)}</small></div><div class="profile-copy"><div class="eyebrow">${c.franchise.toUpperCase()}</div><h2>${c.name}</h2><p class="epithet">${c.epithet}</p><p>${esc(c.description)}</p><p class="review-note">Global admission: ${esc(c.implementation.status)}. Portrait: ${esc(c.portrait.status)}. Legacy arcade effects below are not literal canon descriptions.</p><div class="stat-chips"><span>${c.hp} HP</span><span>${c.speed} SPEED</span><span>${Math.round(c.defense * 100)}% DEFENSE</span></div><p class="review-note">${c.review === 'checked' ? 'Selected technique names and ownership reference-reviewed.' : 'Editorial reference review pending. Do not treat this profile as canon-certified.'}</p><details><summary>Global source evidence and canonical concepts</summary><p>Concept-level research only. Full kit/continuity and image admission remain pending.</p>${c.canonAbilities.map((a) => `<h3>${esc(a.name)}</h3><p>${esc(a.canonEffect)}</p><p>${esc(a.conditions)}</p>`).join('')}<ul>${c.sources.map((r) => `<li><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.title)}</a> — ${esc(r.kind)}; ${esc(r.accessedOn || 'not reviewed')}</li>`).join('')}</ul></details><p class="review-note"><strong>Arcade passive:</strong> ${esc(c.passive.description)}</p><h3>Playable arcade adapters</h3><div class="ability-list">${rosterFor(
      id,
    )
      .map(
        (a, i) =>
          `<div class="ability-info"><span class="ability-glyph" style="--power:${a.color}">${effectIcon(a.effect)}</span><div><strong>${i + 1}. ${a.name}</strong><p>${a.description}</p><small>${a.cooldown}s cooldown · ${a.cost} energy · ${a.damage} base damage</small></div></div>`,
      )
      .join(
        '',
      )}</div><p class="fine-print">${adaptationNotice}</p><a class="reference-link" href="${c.source}" target="_blank" rel="noreferrer">Editorial reference (external) ${icon('external', 12)}</a><button class="primary profile-play" id="profile-play">Choose ${c.name.split(' ')[0]} ${icon('arrow', 16)}</button></div></div>`,
    'wide',
  );
  document.querySelector('#profile-play')!.addEventListener('click', () => {
    selection[0] = id;
    if (selection[1] === id) selection[1] = id === 'goku' ? 'gojo' : 'goku';
    closeModal();
    openSetup(
      games.find((g) => g.id === (ballIdentityById[id] ? 'anime-ball' : 'anime-breakout'))!,
    );
    selection[0] = id;
    selection[1] = id === 'goku' ? 'gojo' : 'goku';
    renderSetup();
  });
}
function codex(root: HTMLElement) {
  const list = abilities.filter((a) =>
    (a.name + ' ' + characterById[a.owner].name + ' ' + a.rarity)
      .toLowerCase()
      .includes((codexSearch || search).toLowerCase()),
  );
  root.innerHTML =
    heading(
      'NO RANDOM NAMES. NO BORROWED OWNERSHIP.',
      'The ability codex',
      `${abilities.length} authored techniques. Fighting slots belong to their owner; Breakout drops use this entire database.`,
    ) +
    `<div class="filter-bar"><label>${icon('search', 17)}<input type="search" id="codex-search" aria-label="Search abilities" placeholder="Search technique, owner, or rarity..." value="${esc(codexSearch)}"/></label><span>${list.length} TECHNIQUES</span></div><div class="rarity-strip">${Object.entries(
      rarityWeights,
    )
      .map(
        ([r, w]) =>
          `<span style="color:${rarityColors[r as keyof typeof rarityColors]}"><i></i>${r} <b>${w}%</b></span>`,
      )
      .join(
        '',
      )}</div><p class="editorial-note">${icon('info', 14)} All numbers and Breakout effects are balanced game adaptations. A linked reference does not mean the entry has completed editorial review.</p><div class="codex-grid">${list.map((a) => `<article class="codex-card" style="--power:${a.color}"><div><span class="ability-glyph">${effectIcon(a.effect)}</span><span class="rarity" style="color:${rarityColors[a.rarity]}">${a.rarity}</span></div><h3>${a.name}</h3><p class="owner">${characterById[a.owner].name} <span>· ${characterById[a.owner].franchise}</span></p><p>${a.description}</p><div class="ability-stats">${a.damage} DMG <i>·</i> ${a.cooldown}s CD <i>·</i> ${a.cost} ENERGY</div><details><summary>Breakout adaptation</summary><p>${a.breakoutDescription}</p></details><span class="review-tag">${a.review === 'checked' ? 'REFERENCE REVIEWED' : 'REFERENCE REVIEW PENDING'}</span></article>`).join('')}</div>`;
  root.querySelector<HTMLInputElement>('#codex-search')!.oninput = (e) => {
    codexSearch = (e.target as HTMLInputElement).value;
    const pos = (e.target as HTMLInputElement).selectionStart;
    codex(root);
    const input = root.querySelector<HTMLInputElement>('#codex-search')!;
    input.focus();
    input.setSelectionRange(pos, pos);
  };
}
function openModal(html: string, cls = '') {
  modalCleanup?.();
  modalCleanup = null;
  lastFocus = document.activeElement as HTMLElement;
  document.querySelector('#modal-root')!.innerHTML =
    `<div class="modal-backdrop"><section class="modal ${cls}" role="dialog" aria-modal="true" aria-label="Nexus Arcade dialog">${html}</section></div>`;
  document.body.classList.add('modal-open');
  document.querySelectorAll<HTMLElement>('[data-close]').forEach((b) => (b.onclick = closeModal));
  document.querySelector('.modal-backdrop')!.addEventListener('click', (e) => {
    if (e.target === e.currentTarget && !session) closeModal();
  });
  setTimeout(
    () => document.querySelector<HTMLElement>('.modal button,.modal input,.modal select')?.focus(),
    20,
  );
}
function closeModal() {
  if (session) return;
  modalCleanup?.();
  modalCleanup = null;
  document.querySelector('#modal-root')!.innerHTML = '';
  document.body.classList.remove('modal-open');
  lastFocus?.focus();
}
function openSetup(g: Game) {
  setupGame = g;
  setupMode = g.id === 'anime-ball' ? 'spectate' : 'bot';
  if (g.id === 'anime-ball') selection = [ballRoster[0].character, ballRoster[1].character];
  selectedPlayer = 0;
  setupDifficulty = saves.data.settings.difficulty as Difficulty;
  renderSetup();
}
function renderSetup() {
  const g = setupGame!;
  const isBall = g.id === 'anime-ball';
  const c = characterById[selection[selectedPlayer]];
  openModal(
    `<button class="modal-close icon-button" data-close aria-label="Close setup">${icon('close')}</button><div class="setup-heading"><div><span class="eyebrow">${g.genre.toUpperCase()} / ${g.tag}</span><h2>${g.name}</h2><p>${isBall ? 'Choose two spherical characters. Press READY; both AIs battle after a 3-second countdown. Physics milestone: 2 admitted identities, not the final roster.' : 'Pick your identity. Every technique stays in the global drop pool.'}</p></div><span class="setup-local">${icon('shield', 15)} SAME PC. NO SERVERS.</span></div><div class="match-settings">${
      isBall
        ? `<span class="mode-tag">AUTONOMOUS BALL BATTLE · AI vs AI</span><label>AI DECISION DIFFICULTY<select id="ai-difficulty">${['Easy', 'Normal', 'Hard', 'Expert'].map((d) => `<option ${setupDifficulty === d ? 'selected' : ''}>${d}</option>`).join('')}</select></label>`
        : '<span class="mode-tag">SINGLE PLAYER · INFINITE STAGES</span><span class="global-pool-note">' +
          icon('bolt', 15) +
          ' ALL ' +
          abilities.length +
          ' TECHNIQUES AVAILABLE TO EVERY CHARACTER</span>'
    }</div><div class="setup-layout"><div class="roster-picker"><div class="fighter-tabs">${[0, ...(isBall ? [1] : [])].map((p) => `<button data-select-player="${p}" class="${selectedPlayer === p ? 'chosen' : ''}"><span>${isBall ? (p === 0 ? 'YOUR BALL · AI' : 'RIVAL BALL · AI') : 'PLAYER 1'}</span><strong>${characterById[selection[p]].name}</strong>${selectedPlayer === p ? icon('check', 15) : ''}</button>`).join('')}</div><div class="picker-filter"><label>${icon('search', 15)}<input id="picker-search" type="search" placeholder="Find a fighter..." aria-label="Search character selection"/></label><select id="picker-franchise" aria-label="Character selection franchise"><option value="all">All universes</option>${(isBall ? [...new Set(ballCharacters.map((c) => c.franchise))] : franchises).map((f) => `<option>${f}</option>`).join('')}</select></div><div class="picker-grid" id="picker-grid"></div></div><aside class="fighter-preview" style="--char:${c.appearance.accent}"><div class="preview-art"><img src="${isBall ? ballIdentityById[c.id].sphereArt : portrait(c)}" alt="${c.name} original fan depiction"/><small>${c.franchise}</small></div><h3>${c.name}</h3><p>${c.style} <span>· ${c.hp} HP</span></p><div class="preview-abilities">${(isBall
      ? ballMoves(c.id)
      : rosterFor(c.id)
    )
      .map(
        (a, i) =>
          `<div><kbd>${isBall ? 'AI' : keyLabel(saves.data.settings.bindings[selectedPlayer].slots[i])}</kbd><span>${effectIcon(a.effect)} ${a.name}</span><small>${a.cooldown}s</small></div>`,
      )
      .join(
        '',
      )}</div>${!isBall && c.id === 'subaru' ? `<p class="preview-review">${esc(c.passive.description)}</p>` : ''}<span class="preview-review">${c.review === 'checked' ? 'Reference reviewed' : 'Reference review pending'} · ${isBall ? 'Authored spherical vector · physics adaptation' : artLabel(c)}</span><button class="text-button" id="fighter-details">Technique details ${icon('external', 12)}</button></aside></div><div class="setup-bottom"><div>${icon('controller', 19)}<p>${isBall ? 'Both balls use autonomous decisions. No movement or combat input after READY.<br/><small>Gravity · friction · momentum · rolling · bounded collisions. Esc pauses.</small>' : 'Move: A / D or mouse / touch. Serve: 1 or click. Number keys activate drops.'}</p></div><button class="secondary" id="resume-checkpoint" hidden>Resume checkpoint</button><button class="primary" id="review-controls">${isBall ? 'Review battle' : 'Review controls'} ${icon('arrow', 16)}</button></div>`,
    'setup-modal',
  );
  renderPicker();
  document.querySelectorAll<HTMLElement>('[data-mode]').forEach(
    (b) =>
      (b.onclick = () => {
        setupMode = b.dataset.mode as CombatMode;
        renderSetup();
      }),
  );
  document.querySelectorAll<HTMLElement>('[data-select-player]').forEach(
    (b) =>
      (b.onclick = () => {
        selectedPlayer = +b.dataset.selectPlayer!;
        renderSetup();
      }),
  );
  document
    .querySelector<HTMLSelectElement>('#ai-difficulty')
    ?.addEventListener(
      'change',
      (e) => (setupDifficulty = (e.target as HTMLSelectElement).value as Difficulty),
    );
  document
    .querySelector<HTMLSelectElement>('#bots-count')
    ?.addEventListener('change', (e) => (setupBots = +(e.target as HTMLSelectElement).value));
  document.querySelector('#picker-search')!.addEventListener('input', renderPicker);
  document.querySelector('#picker-franchise')!.addEventListener('change', renderPicker);
  document.querySelector('#fighter-details')!.addEventListener('click', () => characterInfo(c.id));
  document.querySelector('#review-controls')!.addEventListener('click', preflight);
  void checkpoints.get(g.id).then(async (record) => {
    if (
      !record ||
      setupGame?.id !== g.id ||
      (g.id === 'anime-ball' && record.data.model !== 'spherical-autobattle-v1')
    )
      return;
    if (g.id === 'anime-breakout') {
      const { parseBreakoutCheckpoint } = await import('./games/breakout/checkpoint');
      if (
        typeof record.data.character !== 'string' ||
        !parseBreakoutCheckpoint(record.data, record.data.character)
      )
        return;
      if (setupGame?.id !== g.id) return;
    }
    const b = document.querySelector<HTMLButtonElement>('#resume-checkpoint');
    if (b) {
      b.hidden = false;
      b.onclick = () => {
        const config = (
          'config' in record.data
            ? record.data.config
            : {
                characters: [record.data.character, 'goku'],
                mode: 'bot',
                difficulty: 'Normal',
                bots: 1,
              }
        ) as MatchConfig;
        currentOptions = { game: g, match: config };
        void startGame(currentOptions, record.data);
      };
    }
  });
}
function renderPicker() {
  const input = document.querySelector<HTMLInputElement>('#picker-search'),
    filter = document.querySelector<HTMLSelectElement>('#picker-franchise');
  if (!input || !filter) return;
  const list = (setupGame?.id === 'anime-ball' ? ballCharacters : characters).filter(
    (c) =>
      (filter.value === 'all' || c.franchise === filter.value) &&
      (c.name + ' ' + c.franchise).toLowerCase().includes(input.value.toLowerCase()),
  );
  document.querySelector('#picker-grid')!.innerHTML = list
    .map(
      (c) =>
        `<button class="picker-character ${selection[selectedPlayer] === c.id ? 'chosen' : ''}" data-pick="${c.id}" style="--char:${c.appearance.accent}" title="${c.name} · ${c.franchise}"><img src="${setupGame?.id === 'anime-ball' ? ballIdentityById[c.id].sphereArt : portrait(c)}" alt=""/><span>${c.name}</span><small>${c.franchise}</small>${selection[selectedPlayer] === c.id ? '<i>' + icon('check', 11) + '</i>' : ''}</button>`,
    )
    .join('');
  document.querySelectorAll<HTMLElement>('[data-pick]').forEach(
    (b) =>
      (b.onclick = () => {
        const next = b.dataset.pick!;
        if (setupGame?.id === 'anime-ball' && selection[1 - selectedPlayer] === next)
          selection[1 - selectedPlayer] = selection[selectedPlayer];
        selection[selectedPlayer] = next;
        renderSetup();
      }),
  );
}
function preflight() {
  const g = setupGame!;
  saves.data.selection = [...selection];
  saves.persist();
  currentOptions = {
    game: g,
    match: {
      characters: [...selection],
      mode: setupMode,
      difficulty: setupDifficulty,
      bots: setupBots,
    },
  };
  const isBall = g.id === 'anime-ball';
  openModal(
    `<div class="preflight"><button class="modal-close icon-button" data-close aria-label="Close controls">${icon('close')}</button><span class="eyebrow">BEFORE YOU ENTER THE ARENA</span><h2>${isBall ? 'Ready. Roll. Battle.' : 'Know your moves.'}</h2><p>${isBall ? 'READY starts a 3-second countdown. Both character balls then act autonomously, rolling, bouncing, colliding and choosing equipped abilities. Keyboard, controller, pointer and HUD combat inputs do not control either ball. Esc pauses. A match ends at a K.O. or 120 seconds (remaining health percentage decides).' : 'Move with A / D, mouse or touch. Click or press 1 to serve. Use the angle slider before serving, or Space to serve. Your number keys activate your character’s owned techniques; catch crystals for foreign techniques. Each key is one press, one attempt; cooldowns and energy apply.'}</p>${isBall ? `<p class="editorial-note">Physics milestone: ${ballRoster.length} spherical identities admitted. The requested 5–10 per franchise is NOT complete. These are arcade adaptations, not canon power-scaling.</p>${selection.map((id) => `<h3>${characterById[id].name}</h3><p>${ballIdentityById[id].adaptation}</p>`).join('')}` : controlsMarkup()}<div class="preflight-actions"><button class="secondary" id="back-setup">Change matchup</button><button class="primary" id="start-match">${icon('play', 17)} ${isBall ? 'READY' : 'Enter the arena'}</button></div></div>`,
    'controls-modal',
  );
  document.querySelector('#back-setup')!.addEventListener('click', renderSetup);
  document
    .querySelector('#start-match')!
    .addEventListener('click', () => startGame(currentOptions!));
}
function controlsMarkup() {
  return `<div class="controls-grid">${saves.data.settings.bindings
    .map(
      (b, p) =>
        `<div><h3>PLAYER ${p + 1}</h3><div class="move-keys">${Object.values(b.move)
          .map((k) => `<kbd>${keyLabel(k)}</kbd>`)
          .join(
            '',
          )}<span>MOVEMENT</span></div><div class="control-rows">${b.slots.map((key, i) => `<div><kbd>${keyLabel(key)}</kbd><span>Ability ${i + 1}</span></div>`).join('')}</div></div>`,
    )
    .join(
      '',
    )}</div><p class="control-extra"><strong>Breakout:</strong> left / right moves the paddle; aim slider sets the next serve · <strong>Space / click:</strong> serve · <strong>Esc:</strong> pause<br/><strong>Controllers:</strong> left stick + A / X / Y / B / LB / RB / LT / RT for slots 1–8. P2 has seven keyboard slots.</p>`;
}
function showControls() {
  openModal(
    `<div class="preflight"><button class="modal-close icon-button" data-close aria-label="Close guide">${icon('close')}</button><span class="eyebrow">EXACT DEFAULTS. REBINDABLE IN SETTINGS.</span><h2>Your hands. Your power.</h2>${controlsMarkup()}<button class="primary" data-close>Got it</button></div>`,
    'controls-modal',
  );
}
async function startGame(options: SessionOptions, snapshot?: Record<string, unknown>) {
  if (starting) return;
  starting = true;
  session?.destroy(false);
  session = null;
  const button = document.querySelector<HTMLButtonElement>('#start-match');
  if (button) {
    button.disabled = true;
    button.textContent = 'Preparing your arena…';
  }
  document.querySelector('#modal-root')!.innerHTML =
    '<div class="game-screen" role="status">Preparing your arena…</div>';
  document.body.classList.add('modal-open', 'in-game');
  try {
    const { GameSession } = await import('./games/GameSession');
    document.querySelector('#modal-root')!.innerHTML =
      `<div class="game-screen"><header class="game-top"><button class="text-button" id="game-exit">${icon('arrow', 15)} Back to hub</button><div><strong>${options.game.name}</strong><span>${options.game.id === 'anime-breakout' ? 'SOLO · GLOBAL DROP POOL' : `AUTONOMOUS · ${options.match.difficulty.toUpperCase()} AI`}</span></div><div><button class="icon-button" id="game-fullscreen" aria-label="Fullscreen">${icon('external', 17)}</button><button class="secondary small" id="game-pause">${icon('pause', 14)} Pause <kbd>Esc</kbd></button></div></header><div class="canvas-wrap"><canvas id="game-canvas" aria-label="${options.game.name} gameplay arena"></canvas><div id="game-overlay"></div><div id="game-notice" role="status"></div></div><div class="ability-hud" id="ability-hud"></div><section id="match-tools" aria-label="Match tools"></section><div class="game-bottom"><span>${icon('shield', 14)} No network gameplay · local saves</span><span>Named techniques · balanced game adaptations</span><button class="text-button" id="match-controls">Controls ${icon('controller', 14)}</button></div></div>`;
    document.body.classList.add('modal-open', 'in-game');
    const s = await GameSession.create(
      document.querySelector('#game-canvas')!,
      options,
      {
        pause: (value) => (value ? pauseOverlay() : clearOverlay()),
        end: (won, title) => endOverlay(won, title),
        hud: updateHud,
        notice: notice,
      },
      snapshot,
    );
    session = s;
    currentOptions = options;
    mountMatchTools(s);
    saves.play(options.game.id);
    document.querySelector('#game-pause')!.addEventListener('click', () => session?.toggle());
    document.querySelector('#game-exit')!.addEventListener('click', () => {
      if (session && !session.paused) session.toggle();
      confirmExit();
    });
    document.querySelector('#match-controls')!.addEventListener('click', () => {
      if (session && !session.paused) session.toggle();
      pauseOverlay(true);
    });
    document.querySelector('#game-fullscreen')!.addEventListener('click', () => {
      const screen = document.querySelector<HTMLElement>('.game-screen')!;
      if (document.fullscreenElement) void document.exitFullscreen();
      else
        void screen
          .requestFullscreen()
          .catch(() => toast('Fullscreen is unavailable in this preview.'));
    });
    document.querySelector('#ability-hud')!.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]');
      if (b) session?.cast(+b.dataset.player!, +b.dataset.slot!);
    });
    updateHud();
  } catch (e) {
    console.error(e);
    session?.destroy(false);
    session = null;
    document.body.classList.remove('in-game');
    document.querySelector('#modal-root')!.innerHTML =
      `<div class="game-dialog" role="alert"><h2>The game could not load.</h2><p>A website update or interrupted download may have left this tab out of date. Your saved progress has not been deleted.</p><button class="primary" id="reload-game">Reload latest version</button><button class="secondary" id="load-back">Back to hub</button></div>`;
    document.querySelector('#reload-game')!.addEventListener('click', () => location.reload());
    document.querySelector('#load-back')!.addEventListener('click', closeModal);
  } finally {
    starting = false;
  }
}
function updateHud() {
  if (!session) return;
  updateMatchTools(session);
  const root = document.querySelector<HTMLElement>('#ability-hud');
  if (!root) return;
  const w = session.world;
  const rows =
    'fighters' in w
      ? w.fighters.map((f) => ({
          character: f.character,
          cd: f.cooldowns,
          energy: f.energy,
          player: f.player,
          dodge: 0,
        }))
      : [{ character: w.character, cd: w.cooldowns, energy: w.energy, player: 0, dodge: 0 }];
  const signature = rows.map((r) => `${r.character}:${r.player}`).join(',');
  if (root.dataset.signature !== signature) {
    root.dataset.signature = signature;
    root.innerHTML = rows
      .map(
        (r, index) =>
          `<div class="player-slots"><div class="slots-label"><span>${r.player === null ? 'CPU' : `PLAYER ${r.player + 1}`} · ${characterById[r.character].name}</span><small data-energy></small></div><div class="slot-row">${Array.from(
            { length: r.player === 1 ? 7 : 8 },
            (_, i) => {
              const a = (r.player === null ? ballMoves(r.character) : rosterFor(r.character))[i],
                key = saves.data.settings.bindings[r.player === 1 ? 1 : 0].slots[i];
              if (!a)
                return `<div class="ability-slot inactive"><kbd>${r.player === null ? 'AI' : keyLabel(key)}</kbd><span>—</span><small>INACTIVE</small></div>`;
              return `<${r.player === null ? 'div' : 'button'} class="ability-slot" data-hud-slot="${i}" ${r.player !== null ? `data-slot="${i}" data-player="${r.player}" aria-label="${a.name}, player ${r.player + 1}"` : ''} style="--power:${a.color}" title="${a.name}: ${a.description} ${a.cost} energy / ${a.cooldown}s cooldown"><kbd>${r.player === null ? 'AI' : keyLabel(key)}</kbd><span>${effectIcon(a.effect)}</span><small>${a.name}</small><b hidden></b></${r.player === null ? 'div' : 'button'}>`;
            },
          ).join('')}</div></div>`,
      )
      .join('');
  }
  root.querySelectorAll<HTMLElement>('.player-slots').forEach((row, index) => {
    const r = rows[index];
    row.querySelector('[data-energy]')!.textContent =
      `${Math.floor(r.energy)} ENERGY${'fighters' in w ? ' · AUTONOMOUS' : ''}`;
    row.querySelectorAll<HTMLElement>('[data-hud-slot]').forEach((slot) => {
      const i = +slot.dataset.hudSlot!,
        a = (r.player === null ? ballMoves(r.character) : rosterFor(r.character))[i],
        cd = r.cd[i] || 0;
      const blocked = 'fighters' in w ? null : w.activationBlocker(a);
      slot.classList.toggle('cooling', cd > 0 || r.energy < a.cost || !!blocked);
      slot.title = `${a.name}: ${'fighters' in w ? a.description : a.breakoutDescription}${blocked ? ' · ' + blocked : ''}`;
      slot.setAttribute('aria-disabled', String(cd > 0 || r.energy < a.cost || !!blocked));
      slot.style.setProperty('--cooldown', `${(cd / a.cooldown) * 100}%`);
      const timer = slot.querySelector('b')!;
      timer.hidden = cd <= 0;
      timer.textContent = cd > 0 ? cd.toFixed(1) : '';
    });
  });
}
function clearOverlay() {
  document.querySelector('#game-overlay')!.innerHTML = '';
}
function pauseOverlay(controls = false) {
  document.querySelector('#game-overlay')!.innerHTML =
    `<div class="game-dialog"><span class="eyebrow">YOUR MATCH IS RIGHT HERE</span><h2>${controls ? 'Know your moves.' : 'Battle paused.'}</h2><p>Take your time. Nothing moves while paused.</p>${session?.options.game.id === 'anime-ball' ? '<p>Both balls are AI-controlled. Esc pauses / resumes. Movement and combat controls are disabled.</p>' : controls ? controlsMarkup() : `<div class="pause-summary">${icon('controller', 28)}<div><strong>One press. One technique.</strong><span>Aim your serve. Build a rally for a floor rescue. Esc to resume.</span></div></div>`}<label class="volume-row">${icon('volume', 17)}<input id="match-volume" type="range" min="0" max="100" value="${saves.data.settings.volume}" aria-label="Match sound volume"/><span>${saves.data.settings.volume}%</span></label><button class="primary" id="resume-match">${icon('play', 16)} Resume match</button><div class="dialog-row"><button class="secondary" id="restart-match">${icon('refresh', 15)} Restart</button><button class="secondary" id="leave-match">Exit to hub</button></div></div>`;
  document.querySelector('#resume-match')!.addEventListener('click', () => session?.toggle());
  document.querySelector('#restart-match')!.addEventListener('click', restart);
  document.querySelector('#leave-match')!.addEventListener('click', confirmExit);
  bindVolume('#match-volume');
}
function confirmExit() {
  document.querySelector('#game-overlay')!.innerHTML =
    `<div class="game-dialog compact"><span class="eyebrow">LEAVE THIS BATTLEGROUND?</span><h2>See you next round.</h2><p>An unfinished match will be checkpointed on this device when storage is available.</p><button class="primary" id="confirm-exit">Return to hub</button><button class="secondary" id="cancel-exit">Stay in the arena</button></div>`;
  document.querySelector('#confirm-exit')!.addEventListener('click', exitGame);
  document.querySelector('#cancel-exit')!.addEventListener('click', () => {
    if (session?.world.phase === 'ended') {
      endOverlay(false, 'MATCH ENDED');
    } else pauseOverlay();
  });
}
function exitGame() {
  session?.destroy();
  session = null;
  if (document.fullscreenElement) void document.exitFullscreen();
  document.body.classList.remove('modal-open', 'in-game');
  document.querySelector('#modal-root')!.innerHTML = '';
  render();
}
function restart() {
  if (!currentOptions) return;
  session?.destroy(false);
  session = null;
  void checkpoints.remove(currentOptions.game.id);
  void startGame(currentOptions);
}
function endOverlay(won: boolean, title: string) {
  if (!session) return;
  const w = session.world;
  document.querySelector('#game-overlay')!.innerHTML =
    `<div class="game-dialog result"><div class="trophy">${icon(won ? 'trophy' : 'swords', 42)}</div><span class="eyebrow">${won ? 'A RIVALRY TO REMEMBER' : 'NEW STRATEGY. FRESH START.'}</span><h2>${title}</h2><p>${won ? 'That is how legends are made. Another round?' : 'Every match teaches you something. Take it into the next.'}</p><div class="result-stats"><div><strong>${w.score.toLocaleString()}</strong><span>SCORE</span></div><div><strong>${Math.floor(w.time / 60)}:${Math.floor(
      w.time % 60,
    )
      .toString()
      .padStart(
        2,
        '0',
      )}</strong><span>TIME PLAYED</span></div><div><strong>${'stage' in w ? w.stage : w.fighters.reduce((sum, f) => sum + f.casts, 0)}</strong><span>${'stage' in w ? 'STAGE REACHED' : 'AI CASTS'}</span></div></div>${
      'fighters' in w
        ? `<p class="match-detail-stats">${w.fighters
            .slice(0, 2)
            .map(
              (f) =>
                `${f.name}: ${f.casts} techniques · ${f.impacts} collisions · ${Math.round(session!.journal.damageTaken.get(f.id) ?? 0)} damage taken this visit`,
            )
            .join('<br/>')}</p>`
        : `<p class="match-detail-stats">${w.destroyed} bricks destroyed · best chain ${w.bestCombo}<br/>${w.paddleReturns} paddle returns · ${w.rescues} rally rescues</p>`
    }<span class="save-notice">${icon('check', 13)} ${saves.available ? 'Record saved on this device' : 'Storage unavailable; record is temporary'}</span><button class="primary" id="rematch">${icon('refresh', 16)} Run it back</button><div class="dialog-row"><button class="secondary" id="new-matchup">Change matchup</button><button class="secondary" id="end-exit">Back to hub</button></div></div>`;
  document.querySelector('#rematch')!.addEventListener('click', restart);
  document.querySelector('#new-matchup')!.addEventListener('click', () => {
    session?.destroy(false);
    session = null;
    document.body.classList.remove('in-game');
    renderSetup();
  });
  document.querySelector('#end-exit')!.addEventListener('click', exitGame);
}
function bindVolume(selector: string) {
  document.querySelector<HTMLInputElement>(selector)!.oninput = (e) => {
    const input = e.target as HTMLInputElement;
    saves.data.settings.volume = +input.value;
    saves.persist();
    input.nextElementSibling!.textContent = input.value + '%';
  };
}
function settings(root: HTMLElement) {
  root.innerHTML =
    heading(
      'EXACT DEFAULTS. YOUR PREFERENCES.',
      'Make it yours',
      'Bindings are validated across both players. Rebinding never silently changes the defaults.',
    ) +
    `<div class="settings-layout"><section class="panel"><div class="panel-heading">${icon('volume')}<h2>Sound & local preferences</h2></div><label class="setting-row"><div><strong>Master volume</strong><p>Synthesized ability and impact effects</p></div><div class="volume-row"><input id="volume" type="range" min="0" max="100" value="${saves.data.settings.volume}" aria-label="Master volume"/><span>${saves.data.settings.volume}%</span></div></label><label class="setting-row"><div><strong>Impact effects</strong><p>Motion trails, sparks and light camera shake. Disable for a calmer view.</p></div><input id="impact-effects" type="checkbox" aria-label="Impact effects" ${saves.data.settings.effects ? 'checked' : ''}/></label><button class="secondary small" id="test-sound">${icon('volume', 15)} Test sound</button><label class="setting-row"><div><strong>Default bot difficulty</strong><p>Changes reactions and decisions, not base stats.</p></div><select id="default-ai">${['Easy', 'Normal', 'Hard', 'Expert'].map((d) => `<option ${d === saves.data.settings.difficulty ? 'selected' : ''}>${d}</option>`).join('')}</select></label><div class="setting-row"><div><strong>Local data</strong><p>${Object.values(saves.data.records).reduce((s, r) => s + r.matches, 0)} finished matches · browser-specific saves</p></div><button class="secondary small" id="backup">Export records</button></div></section><section class="panel"><div class="panel-heading">${icon('controller')}<h2>Controllers & keyboard</h2></div><p>Standard controllers map their face buttons and shoulders to ability slots. The keyboard mappings below are the mandatory defaults until you explicitly rebind them.</p><div class="hardware-note">${icon('info', 17)} OS shortcuts cannot all be intercepted. Two-player Ctrl/Alt chords can be limited by the browser or keyboard rollover. A packaged desktop build still needs hardware QA.</div><button class="secondary small" id="controller-check">${icon('refresh', 14)} Check connected controllers</button></section>${dropSettingsMarkup()}<section class="panel binding-panel"><div class="panel-heading">${icon('settings')}<h2>Keyboard bindings</h2><button class="text-button" id="reset-bindings">Restore exact defaults ${icon('refresh', 14)}</button></div><div class="binding-columns">${saves.data.settings.bindings.map((b, p) => `<div><h3>PLAYER ${p + 1}</h3>${[...Object.entries(b.move).map(([action, key]) => ({ label: `Move ${action}`, key, kind: 'move', action })), ...b.slots.map((key, i) => ({ label: `Ability slot ${i + 1}`, key, kind: 'slot', action: String(i) }))].map((a) => `<div class="binding-row"><span>${a.label}</span><button data-rebind="${p}:${a.kind}:${a.action}" aria-label="Rebind player ${p + 1} ${a.label}">${keyLabel(a.key)}</button></div>`).join('')}</div>`).join('')}</div></section></div>`;
  bindVolume('#volume');
  bindDropSettings(root);
  root.querySelector<HTMLInputElement>('#impact-effects')!.onchange = (e) => {
    saves.data.settings.effects = (e.target as HTMLInputElement).checked;
    saves.persist();
  };
  root.querySelector('#test-sound')!.addEventListener('click', () => {
    sound.unlock();
    sound.play('win');
  });
  root.querySelector<HTMLSelectElement>('#default-ai')!.onchange = (e) => {
    saves.data.settings.difficulty = (e.target as HTMLSelectElement).value;
    saves.persist();
  };
  root
    .querySelector('#controller-check')!
    .addEventListener('click', () =>
      toast(
        `${Array.from(navigator.getGamepads()).filter(Boolean).length} controllers detected. Press a button to activate a connected pad.`,
      ),
    );
  root.querySelector('#reset-bindings')!.addEventListener('click', () => {
    saves.data.settings.bindings = cloneBindings();
    saves.persist();
    settings(root);
    toast('Mandatory defaults restored.');
  });
  root
    .querySelectorAll<HTMLElement>('[data-rebind]')
    .forEach((b) => (b.onclick = () => rebind(b.dataset.rebind!)));
  root.querySelector('#backup')!.addEventListener('click', () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(saves.data, null, 2)], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nexus-rebuild-records.json';
    a.click();
    URL.revokeObjectURL(url);
    toast('Records exported. Full match checkpoints remain in IndexedDB.');
  });
}
function rebind(spec: string) {
  const [p, kind, action] = spec.split(':');
  openModal(
    `<div class="preflight capture"><button class="modal-close icon-button" data-close aria-label="Cancel rebind">${icon('close')}</button><span class="eyebrow">PLAYER ${+p + 1} · ${kind === 'slot' ? 'ABILITY ' + (+action + 1) : action.toUpperCase()}</span><h2>Press your new key.</h2><p>Conflicts with either player are rejected. Esc cancels.</p><div class="capture-key">${icon('controller', 38)}</div><button class="secondary" data-close>Cancel</button></div>`,
  );
  const listener = (e: KeyboardEvent) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.code === 'Escape') {
      closeModal();
      return;
    }
    const bindings = structuredClone(saves.data.settings.bindings);
    const player = bindings[+p as 0 | 1];
    if (kind === 'slot') player.slots[+action] = normalizeCode(e.code);
    else player.move[action as keyof typeof player.move] = normalizeCode(e.code);
    const errors = validateBindings(bindings);
    if (errors.length) {
      toast(errors[0]);
      closeModal();
      return;
    }
    saves.data.settings.bindings = bindings;
    saves.persist();
    closeModal();
    render();
    toast('Binding saved for this device.');
  };
  window.addEventListener('keydown', listener, { capture: true });
  modalCleanup = () => window.removeEventListener('keydown', listener, { capture: true });
}
function downloads(root: HTMLElement) {
  root.innerHTML =
    heading(
      'TAKE YOUR ARCADE WITH YOU',
      'Disconnect. Keep playing',
      'The production browser build precaches every current game, database, font, and art asset.',
    ) +
    `<section class="download-hero"><img src="./assets/icon.svg" alt="Nexus"/><div><span class="eyebrow">LOCAL BY DESIGN</span><h2>A whole crossover.<br/>Right on your PC.</h2><p>No accounts. No game servers. No cloud saves.<br/>Your records stay where you play.</p><button class="primary" id="install-app">${icon('download', 17)} ${installPrompt ? 'Install browser app' : 'Browser installation guide'}</button></div><div class="download-decoration">${icon('controller', 170)}</div></section><div class="settings-layout"><section class="panel"><div class="panel-heading">${icon('shield')}<h2>Browser offline cache</h2></div><p>Build production, open it once online, and wait until all assets are cached before disconnecting. An unopened game is included in the precache, too.</p><div id="cache-state" class="cache-state">Checking cache…</div><button class="secondary small" id="check-cache">${icon('refresh', 14)} Check cache</button><p class="fine-print">Development servers do not register an offline cache. Use npm run build, then npm run preview.</p></section><section class="panel"><div class="panel-heading">${icon('download')}<h2>Windows desktop</h2><span class="pending-badge">NOT RELEASED</span></div><p>The Electron wrapper and Windows build workflow are retained as packaging infrastructure. There is no tested downloadable Windows installer for this rebuild.</p><div class="code-block">npm ci<br/>npm run dist:win</div><p class="fine-print">Run packaging on Windows, then verify the installer with the internet disconnected. Source-level tests are not Windows certification.</p><button class="secondary small" id="desktop-guide">Packaging checklist ${icon('arrow', 14)}</button></section></div>`;
  void cacheStatus();
  root.querySelector('#check-cache')!.addEventListener('click', cacheStatus);
  root.querySelector('#install-app')!.addEventListener('click', () => {
    if (installPrompt) void installPrompt.prompt();
    else
      openModal(
        `<div class="preflight"><button class="modal-close icon-button" data-close aria-label="Close installation guide">${icon('close')}</button><h2>Install from your browser.</h2><p>On the production build, wait for the cache to finish. In Chrome or Edge use the browser menu → Install Nexus Arcade. Installation requires HTTPS or localhost and a browser that supports installed web apps.</p><p>Caches can be removed by storage pressure or by clearing site data. The packaged desktop edition instead bundles assets, but has not yet been Windows-tested.</p><button class="primary" data-close>Got it</button></div>`,
      );
  });
  root
    .querySelector('#desktop-guide')!
    .addEventListener('click', () =>
      openModal(
        `<div class="preflight"><button class="modal-close icon-button" data-close aria-label="Close packaging guide">${icon('close')}</button><span class="eyebrow">WINDOWS 10 / 11 X64</span><h2>Build. Test. Then release.</h2><ol><li>Install Node.js 22.12+ and run npm ci.</li><li>Run npm test and npm run build.</li><li>Run npm run dist:win on Windows.</li><li>Find NSIS and portable executables in release/.</li><li>Install on a clean Windows machine.</li><li>Disconnect the network and test every available character, ability, game, and input mode.</li></ol><p>The workflow is configured, not executed or Windows-certified here. See docs/WINDOWS.md for the full checklist.</p><button class="primary" data-close>Understood</button></div>`,
      ),
    );
}
async function cacheStatus() {
  const el = document.querySelector('#cache-state');
  if (!el) return;
  if (!import.meta.env.PROD) {
    el.textContent = 'Development mode · production cache disabled';
    return;
  }
  const keys = await caches.keys();
  el.innerHTML = keys.some((k) => k.startsWith('nexus-'))
    ? icon('check', 15) + ' Production assets cached'
    : icon('clock', 15) + ' Preparing cache. Check again shortly.';
}
function statusPage(root: HTMLElement) {
  root.innerHTML =
    heading(
      'CONTROLLED REBUILD. HONEST ACCEPTANCE GATES.',
      'Gameplay before game count',
      'A passing data schema is not canon certification. A browser launch is not a Windows release.',
    ) +
    globalRosterSummary() +
    `<section class="panel status-summary"><span class="pending-badge">REBUILD IN PROGRESS</span><h2>A new engine, not a renamed library.</h2><p>The humanoid/homing-rally Anime Ball system has been replaced by autonomous rigid-body spheres. Only Gojo/Goku are admitted to this physics milestone. The requested 5–10 unique identities EACH from nine franchises (45–90 total) remains incomplete. The ${characters.length} legacy gameplay adapters are not that admitted roster.</p><div class="status-numbers"><div><strong>${characters.length}</strong><span>LEGACY ADAPTERS</span></div><div><strong>${abilities.length}</strong><span>NAMED TECHNIQUES</span></div><div><strong>${characters.filter((c) => c.review === 'checked').length} / ${characters.length}</strong><span>REFERENCE REVIEWS</span></div><div><strong>2 / 15</strong><span>PLAYABLE SLICES</span></div></div></section><div class="settings-layout"><section class="panel"><h2>Current acceptance gate</h2><ul class="acceptance-list"><li>${icon('check', 16)} New central character and ability ownership model</li><li>${icon('check', 16)} Exact, rebindable, edge-triggered player input</li><li>${icon('check', 16)} New ability-driven combat and fair AI resource rules</li><li>${icon('check', 16)} Autonomous sphere physics + READY countdown</li><li>${icon('clock', 16)} 45–90 identity canon, kit and sphere-art admission gate</li><li>${icon('check', 16)} Breakout global pool and seven rarities</li><li>${icon('clock', 16)} Main hub: nine franchises × 5–10 (45–90), verified kits and permitted local portraits</li><li>${icon('clock', 16)} Physical controllers and sustained performance QA</li><li>${icon('clock', 16)} Windows packaging and disconnected acceptance</li></ul></section><section class="panel"><h2>Next gameplay gates</h2><p>These are a roadmap, not playable cards or completed games.</p><ol class="planned-list">${plannedGames.map((n) => `<li>${n}<span>PENDING REBUILD</span></li>`).join('')}</ol></section></div>`;
}
function toast(text: string) {
  const el = document.querySelector('#toast')!;
  el.textContent = text;
  el.classList.add('visible');
  setTimeout(() => el.classList.remove('visible'), 3800);
}
let noticeTimer = 0;
function notice(text: string) {
  const el = document.querySelector('#game-notice');
  if (!el) return;
  el.textContent = text;
  el.classList.add('visible');
  clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => el.classList.remove('visible'), 1300);
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
});
window.addEventListener('keydown', (e) => {
  if (session) return;
  if (e.key === 'Escape') closeModal();
  if (e.key === '/' && !(e.target instanceof HTMLInputElement)) {
    e.preventDefault();
    document.querySelector<HTMLInputElement>('#global-search')?.focus();
  }
  if (e.key === 'Tab' && document.querySelector('.modal')) {
    const focusable = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.modal button:not(:disabled):not([hidden]),.modal input,.modal select:not(:disabled),.modal a',
      ),
    );
    const first = focusable[0],
      last = focusable.at(-1);
    if (e.shiftKey && document.activeElement === first) {
      last?.focus();
      e.preventDefault();
    } else if (!e.shiftKey && document.activeElement === last) {
      first?.focus();
      e.preventDefault();
    }
  }
});
installLoadRecovery();
shell();
if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol !== 'file:')
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('./service-worker.js')
      .catch(() => toast('Offline cache could not be prepared. Check browser storage.'));
  });
