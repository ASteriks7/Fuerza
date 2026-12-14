import { describe, expect, it } from 'vitest';
import type { BodyLog } from '../db/types';
import { dots, dotsLevel, latestMeasure, ratio, weightAt, weightTrend, wilks } from './body';

const DAY = 86_400_000;
const log = (day: number, extra: Partial<BodyLog>): BodyLog => ({ id: day, date: day * DAY, ...extra });

describe('peso corporal', () => {
  const logs = [log(10, { weight: 101 }), log(1, { weight: 100 }), log(5, { measures: { waist: 95 } }), log(12, { weight: 99, measures: { waist: 93 } })];

  it('weightAt devuelve el último peso hasta la fecha', () => {
    expect(weightAt(logs, 11 * DAY)).toBe(101);
    expect(weightAt(logs, 3 * DAY)).toBe(100);
    expect(weightAt(logs, 0)).toBe(100); // antes del primero: el primero
    expect(weightAt([], 5)).toBeUndefined();
  });

  it('latestMeasure da el último valor y el cambio', () => {
    expect(latestMeasure(logs, 'waist')).toEqual({ value: 93, date: 12 * DAY, delta: -2 });
    expect(latestMeasure(logs, 'arm')).toBeUndefined();
  });

  it('weightTrend promedia 7 días', () => {
    const t = weightTrend(logs);
    expect(t.map((p) => p.avg)).toEqual([100, 101, 100]);
  });
});

describe('fuerza relativa', () => {
  it('ratio', () => {
    expect(ratio(200, 100)).toBe(2);
    expect(ratio(150, undefined)).toBeUndefined();
  });

  it('DOTS y Wilks coinciden con las tablas publicadas', () => {
    // 600 kg de total con 100 kg de peso corporal (hombre).
    expect(dots(600, 100, 'm')).toBeCloseTo(369.3, 0);
    expect(wilks(600, 100, 'm')).toBeCloseTo(365.1, 0);
    // 400 kg con 60 kg (mujer).
    expect(dots(400, 60, 'f')).toBeCloseTo(443.4, 0);
    expect(dotsLevel(369)).toBe('Avanzado');
  });
});
