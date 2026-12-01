export interface Checkpoint {
  id: 'anime-ball' | 'anime-breakout';
  version: 2;
  data: Record<string, unknown>;
  updated: number;
}
class Checkpoints {
  private db: Promise<IDBDatabase> | null = null;
  private open() {
    return (this.db ??= new Promise((resolve, reject) => {
      const r = indexedDB.open('nexus-rebuild-checkpoints', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('runs', { keyPath: 'id' });
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    }));
  }
  async put(id: Checkpoint['id'], world: object) {
    try {
      const data = JSON.parse(
        JSON.stringify(world, (key, value) =>
          ['brains', 'events'].includes(key)
            ? undefined
            : typeof value === 'function'
              ? undefined
              : value,
        ),
      );
      const db = await this.open();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('runs', 'readwrite');
        tx.objectStore('runs').put({ id, version: 2, data, updated: Date.now() });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      /* Denied or exhausted storage cannot break local gameplay. */
    }
  }
  async get(id: Checkpoint['id']): Promise<Checkpoint | undefined> {
    try {
      const db = await this.open();
      return await new Promise((resolve, reject) => {
        const r = db.transaction('runs').objectStore('runs').get(id);
        r.onsuccess = () => resolve(r.result?.version === 2 ? r.result : undefined);
        r.onerror = () => reject(r.error);
      });
    } catch {
      return undefined;
    }
  }
  async remove(id: Checkpoint['id']) {
    try {
      const db = await this.open();
      db.transaction('runs', 'readwrite').objectStore('runs').delete(id);
    } catch {
      /* Nothing to delete. */
    }
  }
}
export const checkpoints = new Checkpoints();
