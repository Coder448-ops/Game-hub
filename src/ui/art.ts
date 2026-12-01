import { isLocalPortraitPath } from '../database/profileSchema';
import type { Character } from '../database/schema';
export function vectorPortrait(c: Character): string {
  const a = c.appearance;
  const id = c.id;
  let accessory = '';
  if (a.feature === 'headband')
    accessory = `<path d="M25 35h50v12H25z" fill="#525872"/><rect x="34" y="36" width="32" height="9" rx="2" fill="#b0bac8"/><path d="m48 38 7 4-8 2 2-5" fill="none" stroke="#3a4357"/>`;
  if (a.feature === 'blindfold') accessory = '<path d="m23 38 53-3 1 15-53 4z" fill="#151523"/>';
  if (a.feature === 'strawhat')
    accessory =
      '<ellipse cx="49" cy="32" rx="43" ry="9" fill="#d5b378"/><path d="M24 30v-9Q48-4 75 21v11" fill="#d5b378"/><path d="M24 24h51v7H24z" fill="#bb4a53"/>';
  if (a.feature === 'tattoos')
    accessory =
      '<path d="m37 45 9 3m10-3 8 3M43 58l7 4 7-4M31 51l4 7m28-8-3 8m-11-34v10" stroke="#292238" fill="none" stroke-width="2"/>';
  if (a.feature === 'mask')
    accessory =
      id === 'nezuko'
        ? '<rect x="32" y="58" width="37" height="9" rx="4" fill="#76ad6e"/>'
        : '<path d="M29 50h43L62 71H41z" fill="#343b4a"/>';
  if (a.feature === 'horns')
    accessory = '<path d="M27 36 10 9l3 26 17 14m42-15L90 9l-4 29-15 12" fill="#e3dfd5"/>';
  if (a.feature === 'scar')
    accessory = '<path d="m31 41 5 18m-8-13 10 5" stroke="#9f6965" stroke-width="2"/>';
  if (a.feature === 'boar')
    accessory =
      '<path d="M26 28 16 9l22 14m35 5L85 9 68 24" fill="#8f9cad"/><ellipse cx="50" cy="48" rx="29" ry="28" fill="#8b98ac"/><ellipse cx="50" cy="62" rx="14" ry="10" fill="#c695a2"/><path d="M42 61v4m14-4v4" stroke="#4a424b" stroke-width="3"/><circle cx="35" cy="43" r="6" fill="#a7d9ef"/><circle cx="65" cy="43" r="6" fill="#a7d9ef"/>';
  if (a.feature === 'ears')
    accessory = '<path d="M25 47 7 32l11 25 10 2m46-12 18-15-11 25-10 2" fill="#699268"/>';
  const hair =
    a.feature === 'bald'
      ? ''
      : `<path d="m21 41-6-25 18 7-2-20 17 15L61 0l5 22 22-8-9 25-17-9-11 17-10-13-15 15z" fill="${a.hair}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><defs><radialGradient id="bg"><stop stop-color="${a.accent}" stop-opacity=".45"/><stop offset="1" stop-color="#151727"/></radialGradient></defs><rect width="100" height="110" fill="url(#bg)"/><path d="M9 110 23 81l27-13 28 13 14 29" fill="${a.coat}" stroke="${a.accent}88"/><path d="m39 76 11 30 13-30" fill="#171c2a"/><path d="M27 31Q50 16 74 32L71 59 55 76H45L29 59z" fill="${['piccolo', 'cell'].includes(id) ? '#79a567' : a.skin}"/>${hair}<path d="m35 49 9 1m12 0 9-2" stroke="#313246" stroke-width="3"/><path d="m45 63 10-1" stroke="#996d6a"/>${accessory}${id === 'naruto' ? '<path d="m27 55 10 3m-10 1 10 3m26-7-10 3m10 1-10 3" stroke="#8b624b"/>' : ''}${a.feature === 'sword' ? '<path d="m78 110 8-59 4 1-3 58" fill="#afb9c9"/>' : ''}</svg>`;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}
export const portrait = (c: Character) =>
  c.portrait.status === 'approved' && isLocalPortraitPath(c.portrait.localPath)
    ? c.portrait.localPath
    : ['gojo', 'goku'].includes(c.id)
      ? `./assets/${c.id}-portrait.png`
      : vectorPortrait(c);
export const artLabel = (c: Character) =>
  c.portrait.status === 'approved' && isLocalPortraitPath(c.portrait.localPath)
    ? 'Source-cleared local portrait'
    : c.art === 'original-fan-sprite'
      ? 'Original fan illustration'
      : 'Stylized fan portrait · full sprite pending';
