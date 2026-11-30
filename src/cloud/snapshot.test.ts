import { describe, expect, it } from 'vitest';
import { chunkString, decideSync, joinChunks } from './snapshot';

describe('chunkString', () => {
  it('devuelve un trozo vacío para texto vacío', () => {
    expect(chunkString('')).toEqual(['']);
  });
  it('parte y une sin perder nada', () => {
    const text = 'abcdefghij'.repeat(37);
    const chunks = chunkString(text, 50);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 50)).toBe(true);
    expect(joinChunks(chunks)).toBe(text);
  });
  it('no parte emojis (pares sustitutos) entre dos trozos', () => {
    const text = 'a'.repeat(9) + '💪' + 'b'.repeat(20);
    const chunks = chunkString(text, 10);
    for (const c of chunks) {
      expect(c.charCodeAt(c.length - 1) >= 0xd800 && c.charCodeAt(c.length - 1) <= 0xdbff).toBe(false);
    }
    expect(joinChunks(chunks)).toBe(text);
  });
});

describe('decideSync', () => {
  const base = { remoteRev: null, lastSyncedRev: null, dirty: false, localEmpty: false };
  it('sin nube y con datos locales: sube', () => {
    expect(decideSync(base)).toBe('upload');
  });
  it('sin nube y sin datos: no hace nada', () => {
    expect(decideSync({ ...base, localEmpty: true })).toBe('noop');
  });
  it('dispositivo nuevo y vacío: descarga', () => {
    expect(decideSync({ ...base, remoteRev: 3, localEmpty: true })).toBe('download');
  });
  it('dispositivo nuevo con datos propios y nube con datos: conflicto', () => {
    expect(decideSync({ ...base, remoteRev: 3 })).toBe('conflict');
  });
  it('al día: no hace nada; con cambios locales: sube', () => {
    expect(decideSync({ ...base, remoteRev: 3, lastSyncedRev: 3 })).toBe('noop');
    expect(decideSync({ ...base, remoteRev: 3, lastSyncedRev: 3, dirty: true })).toBe('upload');
  });
  it('la nube avanzó: descarga si no hay cambios locales, conflicto si los hay', () => {
    expect(decideSync({ ...base, remoteRev: 5, lastSyncedRev: 3 })).toBe('download');
    expect(decideSync({ ...base, remoteRev: 5, lastSyncedRev: 3, dirty: true })).toBe('conflict');
  });
});
