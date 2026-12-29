import { describe, expect, it } from 'vitest';
import type { PlannedExercise, WorkoutSet } from '../db/types';
import { normalizePlanned, togglePlannedSuperset } from './supersets';
import { normalizeSupersets } from '../db/workouts';
import { parseSetType } from './routineImport';
import { detectPRs, describePRs } from './records';
import { parseSeconds, fmtSeconds } from '../lib/format';

const pe = (id: number, superset?: string): PlannedExercise => ({ exerciseId: id, sets: [], ...(superset && { superset }) });

describe('superseries en la rutina', () => {
  it('une y separa con el siguiente, con letras consecutivas', () => {
    let list = [pe(1), pe(2), pe(3), pe(4)];
    list = togglePlannedSuperset(list, 2);
    expect(list.map((x) => x.superset)).toEqual([undefined, undefined, 'A', 'A']);
    list = togglePlannedSuperset(list, 0);
    expect(list.map((x) => x.superset)).toEqual(['A', 'A', 'B', 'B']);
    list = togglePlannedSuperset(list, 1); // une 2 con 3 → un solo grupo de 4
    expect(list.map((x) => x.superset)).toEqual(['A', 'A', 'A', 'A']);
    list = togglePlannedSuperset(list, 1); // separa 2|3
    expect(list.map((x) => x.superset)).toEqual(['A', 'A', 'B', 'B']);
  });
  it('quita grupos de un solo ejercicio', () => {
    expect(normalizePlanned([pe(1, 'A'), pe(2), pe(3, 'B'), pe(4, 'B')]).map((x) => x.superset)).toEqual([undefined, undefined, 'A', 'A']);
  });
  it('en la sesión, normalizeSupersets reetiqueta según el orden', () => {
    expect(normalizeSupersets([5, 6, 7], { 6: 'x', 7: 'x' })).toEqual({ 6: 'A', 7: 'A' });
    expect(normalizeSupersets([6, 5, 7], { 6: 'x', 7: 'x' })).toBeUndefined();
  });
});

describe('tipos de serie nuevos al importar', () => {
  it('drop set, rest-pause y cluster', () => {
    expect(parseSetType('drop set')).toBe('drop');
    expect(parseSetType('Rest-pause')).toBe('restpause');
    expect(parseSetType('myo reps')).toBe('restpause');
    expect(parseSetType('cluster')).toBe('cluster');
    expect(parseSetType('top set')).toBe('top');
  });
});

describe('series por tiempo y distancia', () => {
  it('parseSeconds y fmtSeconds', () => {
    expect(parseSeconds('1:30')).toBe(90);
    expect(parseSeconds('90')).toBe(90);
    expect(parseSeconds('45s')).toBe(45);
    expect(parseSeconds('')).toBeUndefined();
    expect(fmtSeconds(90)).toBe('1:30');
    expect(fmtSeconds(45)).toBe('45');
  });
  it('récord de tiempo con al menos el mismo peso', () => {
    const s = (reps: number, weight = 0, at = 1): WorkoutSet => ({ id: at, workoutId: 1, exerciseId: 1, order: 0, type: 'working', weight, reps, unit: 's', completedAt: at });
    const prior = [s(60, 0, 1), s(40, 20, 2)];
    expect(describePRs(detectPRs(s(75, 0, 3), prior))).toEqual(['Récord de tiempo: 1:15 min (antes 1:00 min)']);
    expect(detectPRs(s(50, 20, 4), prior)).toHaveLength(1);
    expect(detectPRs(s(55, 0, 5), prior)).toEqual([]);
  });
});

describe('superseries al importar texto', () => {
  it('marca las líneas con “superserie” y quita la palabra del nombre', async () => {
    const { parseExerciseLine } = await import('./routineImport');
    expect(parseExerciseLine('Press banca 3x8 @8 superserie')).toMatchObject({ rawName: 'Press banca', superset: '_ss' });
    expect(parseExerciseLine('Superserie B: Remo con barra 3x10')).toMatchObject({ rawName: 'Remo con barra', superset: '_ssb' });
    expect(parseExerciseLine('Sentadilla 3x5')?.superset).toBeUndefined();
    expect(normalizePlanned([pe(1, '_ss'), pe(2, '_ss'), pe(3)]).map((x) => x.superset)).toEqual(['A', 'A', undefined]);
  });
});

describe('Bilbo al importar texto', () => {
  it('reconoce el tipo de serie', () => {
    expect(parseSetType('bilbo')).toBe('bilbo');
  });
});
