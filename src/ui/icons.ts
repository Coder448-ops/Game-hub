export const icon = (name: string, size = 20) => {
  const p: Record<string, string> = {
    home: '<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    swords:
      '<path d="m4 3 13 14m-3 3 6-6M3 3l2 7 9 7 3-3-7-9zm1 17 4-4m-5 1 4 4M20 3 9 14m8 3 3 3M14 7l6-4-3 6"/>',
    users:
      '<circle cx="9" cy="7" r="4"/><path d="M2 21v-3a5 5 0 0 1 5-4h4a5 5 0 0 1 5 4v3M16 3a4 4 0 0 1 0 8m3 3a5 5 0 0 1 3 4v3"/>',
    book: '<path d="M12 5C9 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-3-1-7-2-10 1v15"/>',
    heart: '<path d="m12 21-9-9a5.5 5.5 0 0 1 9-6 5.5 5.5 0 0 1 9 6z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6"/>',
    settings:
      '<path d="m9 3-1 3-3 1-2 4 2 2v4l4 2 2 3 4-2 1-3 3-1 2-4-2-2V7l-4-2-2-3z"/><circle cx="12" cy="12" r="3"/>',
    search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    play: '<path d="m8 4 12 8-12 8z" fill="currentColor" stroke="none"/>',
    check: '<path d="m5 12 4 4L20 5"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    bolt: '<path d="m13 2-9 12h7l-1 8L21 9h-8z"/>',
    controller:
      '<path d="M7 7h10c3 0 4 4 5 9 .5 3-2 5-4 2l-2-2H8l-2 2c-2 3-4.5 1-4-2C3 11 4 7 7 7Z"/><path d="M7 10v5m-2.5-2.5h5M16 11h.01M19 14h.01"/>',
    shield: '<path d="m12 3 8 4v5c0 5-8 9-8 9s-8-4-8-9V7z"/><path d="m8 12 3 3 5-6"/>',
    pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1"/>',
    external: '<path d="M14 3h7v7m0-7L10 14m0-11H3v18h18v-7"/>',
    trophy:
      '<path d="M8 3h8v7a4 4 0 0 1-8 0zM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4M12 14v6m-4 1h8"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    spark: '<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/>',
    volume: '<path d="m11 5-6 4H2v6h3l6 4zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.01"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p[name] || p.spark}</svg>`;
};
export const effectIcon = (effect: string) =>
  ({
    pull: '◎',
    repel: '◉',
    beam: 'ϟ',
    barrier: '⬡',
    stun: '✧',
    slash: '╱',
    melee: '✦',
    flame: '♨',
    domain: '◈',
    teleport: '⌁',
    bomb: '●',
    instinct: '✶',
    summon: '◭',
    rush: '➚',
    disc: '◒',
    transform: '✵',
    heal: '✚',
    chain: 'ϟ',
    drain: '◐',
    ice: '❄',
    trap: '⌖',
    reflect: '◇',
    erase: '⊘',
    burn: '♨',
  })[effect] || '✦';
