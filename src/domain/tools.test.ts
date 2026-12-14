import { describe, expect, it } from 'vitest';
import { kgToLb, meetAttempts, oneRmFormulas, percentTable, rpeTable, warmupSets } from './tools';

describe('calculadoras', () => {
  it('fórmulas de 1RM', () => {
    const f = oneRmFormulas(100, 5);
    expect(f.find((x) => x.name === 'Epley')?.value).toBeCloseTo(116.7, 1);
    expect(f.find((x) => x.name === 'Brzycki')?.value).toBeCloseTo(112.5, 1);
    expect(oneRmFormulas(150, 1)).toEqual([{ name: 'Real', value: 150 }]);
  });
  it('tablas de RPE y %', () => {
    const t = rpeTable(200, [8, 10], 3, 2.5);
    expect(t[0]).toEqual({ reps: 1, weights: [182.5, 200] }); // 1 rep @8 = 3 hasta el fallo; single @10 = 1RM
    expect(percentTable(200, 2.5).slice(0, 3)).toEqual([{ pct: 100, kg: 200 }, { pct: 95, kg: 190 }, { pct: 90, kg: 180 }]);
  });
  it('calentamiento hasta 180 kg con barra de 20', () => {
    expect(warmupSets(180, 20, 2.5).map((s) => s.weight)).toEqual([20, 72.5, 107.5, 135, 157.5]);
    expect(warmupSets(60, 20, 2.5).map((s) => s.weight)).toEqual([20, 25, 35, 45]);
    expect(warmupSets(20, 20, 2.5)).toEqual([]);
  });
  it('intentos y conversión', () => {
    expect(meetAttempts(200)).toEqual({ first: 182.5, second: 192.5, third: 200, pr: 205 });
    expect(kgToLb(100)).toBeCloseTo(220.46, 2);
  });
});
