import { describe, expect, it } from 'vitest';
import { runSync, type CloudStore, type LocalData, type SyncState } from './engine';
import type { CloudMeta } from './snapshot';

class MemoryCloud implements CloudStore {
  meta: CloudMeta | null = null;
  chunks: string[] = [];
  async getMeta() {
    return this.meta;
  }
  async getChunks() {
    return this.chunks;
  }
  async putSnapshot(meta: CloudMeta, chunks: string[]) {
    this.meta = meta;
    this.chunks = chunks;
  }
}

class FakeLocal implements LocalData {
  constructor(
    public json = '',
    public workouts = 0,
  ) {}
  async exportJson() {
    return { json: this.json, workouts: this.workouts };
  }
  async importJson(json: string) {
    this.json = json;
  }
  async isEmpty() {
    return this.json === '';
  }
}

const clean: SyncState = { lastSyncedRev: null, dirtyAt: null };

describe('runSync', () => {
  it('primera subida: crea la copia y marca el dispositivo al día', async () => {
    const cloud = new MemoryCloud();
    const phone = new FakeLocal('{"datos":"del teléfono 💪"}', 4);
    const r = await runSync(cloud, phone, { ...clean, dirtyAt: 1 }, 'tel');
    expect(r.kind).toBe('uploaded');
    expect(cloud.meta?.rev).toBe(1);
    expect(cloud.meta?.workouts).toBe(4);
    expect(r.state).toEqual({ lastSyncedRev: 1, dirtyAt: null });
  });

  it('un dispositivo nuevo y vacío descarga la copia', async () => {
    const cloud = new MemoryCloud();
    await runSync(cloud, new FakeLocal('{"a":1}', 1), clean, 'tel');
    const tablet = new FakeLocal();
    const r = await runSync(cloud, tablet, clean, 'tab');
    expect(r.kind).toBe('downloaded');
    expect(tablet.json).toBe('{"a":1}');
    expect(r.state.lastSyncedRev).toBe(1);
  });

  it('reparte copias grandes en varios trozos y las reconstruye igual', async () => {
    const cloud = new MemoryCloud();
    const big = JSON.stringify({ x: 'ñ'.repeat(600_000) });
    await runSync(cloud, new FakeLocal(big, 9), clean, 'tel');
    expect(cloud.chunks.length).toBeGreaterThan(2);
    const other = new FakeLocal();
    await runSync(cloud, other, clean, 'tab');
    expect(other.json).toBe(big);
  });

  it('sin cambios no hace nada', async () => {
    const cloud = new MemoryCloud();
    const phone = new FakeLocal('{"a":1}', 1);
    const first = await runSync(cloud, phone, clean, 'tel');
    const r = await runSync(cloud, phone, first.state, 'tel');
    expect(r.kind).toBe('noop');
    expect(cloud.meta?.rev).toBe(1);
  });

  it('si los dos lados cambiaron, avisa de un conflicto y no pisa nada', async () => {
    const cloud = new MemoryCloud();
    const phone = new FakeLocal('{"v":"tel"}', 2);
    const synced = (await runSync(cloud, phone, clean, 'tel')).state;
    // La tablet sube una versión nueva…
    const tablet = new FakeLocal();
    const tabState = (await runSync(cloud, tablet, clean, 'tab')).state;
    tablet.json = '{"v":"tablet"}';
    await runSync(cloud, tablet, { ...tabState, dirtyAt: 5 }, 'tab');
    // …y el teléfono también tiene cambios sin subir.
    phone.json = '{"v":"tel2"}';
    const r = await runSync(cloud, phone, { ...synced, dirtyAt: 9 }, 'tel');
    expect(r.kind).toBe('conflict');
    expect(cloud.chunks.join('')).toBe('{"v":"tablet"}');
    expect(phone.json).toBe('{"v":"tel2"}');
  });

  it('resolver el conflicto: forzar subida sobrescribe la nube; forzar descarga trae la nube', async () => {
    const cloud = new MemoryCloud();
    await runSync(cloud, new FakeLocal('{"v":"nube"}', 1), clean, 'tab');
    const phone = new FakeLocal('{"v":"tel"}', 3);
    const down = await runSync(cloud, phone, clean, 'tel', 'download');
    expect(down.kind).toBe('downloaded');
    expect(phone.json).toBe('{"v":"nube"}');
    phone.json = '{"v":"tel-nuevo"}';
    const up = await runSync(cloud, phone, down.state, 'tel', 'upload');
    expect(up.kind).toBe('uploaded');
    expect(cloud.meta?.rev).toBe(2);
    expect(cloud.chunks.join('')).toBe('{"v":"tel-nuevo"}');
  });

  it('descargar sin copia en la nube da un error claro', async () => {
    await expect(runSync(new MemoryCloud(), new FakeLocal('{}'), clean, 'tel', 'download')).rejects.toThrow('Todavía no hay una copia');
  });

  it('rechaza una copia incompleta en la nube', async () => {
    const cloud = new MemoryCloud();
    await runSync(cloud, new FakeLocal('{"a":1}', 1), clean, 'tel');
    cloud.meta = { ...cloud.meta!, chunkCount: 3 };
    await expect(runSync(cloud, new FakeLocal(), clean, 'tab')).rejects.toThrow('incompleta');
  });
});
