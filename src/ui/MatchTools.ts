import type { GameSession } from '../games/GameSession';
import { rallyGoal } from '../games/breakout/rally';

export function mountMatchTools(session: GameSession) {
  const root = document.querySelector<HTMLElement>('#match-tools')!;
  if ('fighters' in session.world) {
    root.innerHTML = `<div class="spectator-tools"><div><span class="tool-eyebrow">DIRECTOR’S DESK</span><strong>Watch the rivalry unfold</strong></div><div class="playback-controls" role="group" aria-label="Battle playback speed">${[0.5, 1, 2].map((speed) => `<button data-speed="${speed}" aria-pressed="${speed === 1}">${speed}×</button>`).join('')}</div><details class="battle-journal"><summary>Battle log <span data-journal-count>0</span></summary><div class="journal-panel"><ol aria-label="Recent battle events"></ol><p>Actual casts and damage · latest six events · this visit</p></div></details></div>`;
    root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((button) => {
      button.addEventListener('click', () => {
        session.setPlaybackRate(Number(button.dataset.speed));
        root
          .querySelectorAll<HTMLButtonElement>('[data-speed]')
          .forEach((b) =>
            b.setAttribute(
              'aria-pressed',
              String(Number(b.dataset.speed) === session.playbackRate),
            ),
          );
      });
    });
  } else {
    root.innerHTML = `<div class="breakout-tools"><div class="serve-controls"><label for="serve-aim"><span class="tool-eyebrow">PRECISION SERVE</span><span>Choose your opening angle</span></label><span aria-hidden="true">↖</span><input id="serve-aim" aria-label="Serve angle" type="range" min="-1" max="1" step="0.05" value="${session.world.serveAim}"/><span aria-hidden="true">↗</span><button class="secondary small" id="serve-ball">Serve <kbd>Space</kbd></button></div><div class="rally-meter"><span class="tool-eyebrow">ARCADE RALLY REWARD</span><strong data-rally-label></strong><progress aria-label="Rally rescue charge" max="${rallyGoal}" value="0"></progress><small>Five paddle returns earn one floor rescue. Temporary companions do not charge it.</small></div></div>`;
    root.querySelector<HTMLInputElement>('#serve-aim')!.addEventListener('input', (event) => {
      if (!('fighters' in session.world) && !session.world.launched && !session.paused)
        session.world.serveAim = Number((event.target as HTMLInputElement).value);
    });
    root.querySelector('#serve-ball')!.addEventListener('click', () => session.serve());
  }
  updateMatchTools(session);
}

export function updateMatchTools(session: GameSession) {
  const root = document.querySelector<HTMLElement>('#match-tools');
  if (!root) return;
  if ('fighters' in session.world) {
    const entries = session.journal.entries;
    const signature = entries[0]?.id.toString() ?? '0';
    const list = root.querySelector('ol');
    if (list && list.getAttribute('data-latest') !== signature) {
      list.setAttribute('data-latest', signature);
      list.replaceChildren(
        ...entries.map((entry) => {
          const li = document.createElement('li');
          li.className = entry.kind;
          const time = document.createElement('time');
          time.textContent = `${Math.floor(entry.time / 60)}:${String(Math.floor(entry.time % 60)).padStart(2, '0')}`;
          li.append(time, document.createTextNode(entry.text));
          return li;
        }),
      );
      const count = root.querySelector('[data-journal-count]');
      if (count) count.textContent = String(entries.length);
    }
  } else {
    const w = session.world;
    const slider = root.querySelector<HTMLInputElement>('#serve-aim');
    const serve = root.querySelector<HTMLButtonElement>('#serve-ball');
    if (slider) {
      slider.disabled = w.launched || session.paused || w.phase === 'ended';
      if (document.activeElement !== slider) slider.value = String(w.serveAim);
    }
    if (serve) serve.disabled = w.launched || session.paused || w.phase === 'ended';
    const label = root.querySelector('[data-rally-label]');
    if (label)
      label.textContent = w.rescueReady
        ? 'RESCUE READY · one save'
        : `${w.rally} / ${rallyGoal} returns`;
    const progress = root.querySelector('progress');
    if (progress) progress.value = w.rally;
  }
}
