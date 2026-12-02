import type { BallEvent } from './AnimeBallWorld';
export interface JournalEntry {
  id: number;
  time: number;
  text: string;
  kind: 'cast' | 'hit';
}
/** Presentation-only history; never feeds decisions, physics or saved simulation state. */
export class MatchJournal {
  entries: JournalEntry[] = [];
  damageTaken = new Map<number, number>();
  private nextId = 1;
  record(time: number, events: BallEvent[], actors: { id: number; name: string }[]) {
    for (const event of events) {
      const actor = actors.find((a) => a.id === event.actor);
      if (!actor) continue;
      if (event.type === 'cast' && event.ability)
        this.add(time, `${actor.name} · ${event.ability.name}`, 'cast');
      if (event.type === 'hit' && event.amount !== undefined && event.amount > 0) {
        this.damageTaken.set(actor.id, (this.damageTaken.get(actor.id) ?? 0) + event.amount);
        this.add(
          time,
          `${actor.name} took ${Math.round(event.amount)} · ${event.ability?.name ?? 'Contact'}`,
          'hit',
        );
      }
    }
  }
  private add(time: number, text: string, kind: JournalEntry['kind']) {
    this.entries.unshift({ id: this.nextId++, time, text, kind });
    this.entries.length = Math.min(6, this.entries.length);
  }
}
