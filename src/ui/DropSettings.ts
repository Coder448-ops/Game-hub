import { rarityWeights, rarityColors, validDropWeights } from '../database/drops';
import type { Rarity } from '../database/schema';
import { saves } from '../platform/SaveStore';
const tiers = Object.keys(rarityWeights) as Rarity[];
export function dropSettingsMarkup() {
  return `<section class="panel drop-settings"><div class="panel-heading"><h2>Breakout · global drop odds</h2><button class="text-button" id="reset-drop-weights">Reset odds</button></div><p>Relative weights, not fixed percentages. Every fighter shares the full technique pool. Changes apply to new runs; resumed runs keep their own odds.</p><div class="drop-weight-grid">${tiers.map((r) => `<label class="drop-weight" style="--rarity:${rarityColors[r]}"><span>${r}</span><input aria-label="${r} drop weight" data-drop-weight="${r}" type="number" min="0" max="1000" step="0.1" value="${saves.data.settings.dropWeights[r]}"/><output data-drop-percent="${r}"></output></label>`).join('')}</div><p id="drop-weight-status" role="status"></p></section>`;
}
export function bindDropSettings(root: HTMLElement) {
  const percentages = () => {
    const total = Object.values(saves.data.settings.dropWeights).reduce((a, b) => a + b, 0);
    for (const r of tiers)
      root.querySelector<HTMLOutputElement>(`[data-drop-percent="${r}"]`)!.value =
        `${((saves.data.settings.dropWeights[r] / total) * 100).toFixed(2)}%`;
  };
  for (const input of root.querySelectorAll<HTMLInputElement>('[data-drop-weight]'))
    input.onchange = () => {
      const r = input.dataset.dropWeight as Rarity;
      const next = { ...saves.data.settings.dropWeights, [r]: input.valueAsNumber };
      const status = root.querySelector('#drop-weight-status')!;
      if (!validDropWeights(next)) {
        input.value = String(saves.data.settings.dropWeights[r]);
        status.textContent =
          'Keep at least one positive weight. Each weight must be between 0 and 1000.';
        return;
      }
      saves.data.settings.dropWeights = next;
      saves.persist();
      status.textContent = 'Saved for new Breakout runs on this device.';
      percentages();
    };
  root.querySelector('#reset-drop-weights')!.addEventListener('click', () => {
    saves.data.settings.dropWeights = { ...rarityWeights };
    saves.persist();
    for (const input of root.querySelectorAll<HTMLInputElement>('[data-drop-weight]'))
      input.value = String(rarityWeights[input.dataset.dropWeight as Rarity]);
    root.querySelector('#drop-weight-status')!.textContent = 'Default drop weights restored.';
    percentages();
  });
  percentages();
}
