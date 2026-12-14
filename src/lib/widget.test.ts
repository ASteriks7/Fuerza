import { describe, expect, it } from 'vitest';
import type { Exercise, Workout, WorkoutSet } from '../db/types';
import { widgetText } from './widget';

describe('textos del widget', () => {
  it('semana, último y total', () => {
    const now = new Date(2026, 11, 16, 12).getTime(); // miércoles
    const ex: Exercise[] = (['S', 'B', 'D'] as const).map((slot, i) => ({ id: i + 1, name: slot, category: 'squat', equipment: 'barbell', sbdSlot: slot, isCustom: false, archived: 0 }));
    const w = (id: number, d: number): Workout => ({ id, startedAt: new Date(2026, 11, d, 10).getTime(), status: 'done', name: `Día ${id}`, exerciseOrder: [] });
    const workouts = [w(1, 8), w(2, 14), w(3, 15)];
    const sets: WorkoutSet[] = [1, 2, 3].map((exId) => ({ id: exId, workoutId: 3, exerciseId: exId, order: 0, type: 'working', weight: 100, reps: 5, e1rm: 200, completedAt: workouts[2].startedAt }));
    const t = widgetText(workouts, sets, ex, now);
    expect(t.week).toBe('2 entrenamientos esta semana · 1.500 kg'.replace('1.500', (1500).toLocaleString()));
    expect(t.last).toBe('Último: Día 3 · ayer');
    expect(t.extra).toContain('Total SBD 600 kg');
    expect(t.extra).toContain('racha 2 sem.');
  });
});
