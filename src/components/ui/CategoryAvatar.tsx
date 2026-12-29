import type { ExerciseCategory } from '../../db/types';
import { CATEGORY_LABELS } from '../../lib/labels';

/** Color de cada categoría (fondo suave + texto) para reconocer los ejercicios de un vistazo. */
export const CATEGORY_COLORS: Record<ExerciseCategory, { bg: string; fg: string }> = {
  squat: { bg: 'rgba(224,40,60,.18)', fg: '#ff5a6a' },
  bench: { bg: 'rgba(148,163,184,.14)', fg: '#cbd5e1' },
  deadlift: { bg: 'rgba(142,15,31,.32)', fg: '#ff8592' },
  ohp: { bg: 'rgba(196,160,98,.16)', fg: '#d8b878' },
  back: { bg: 'rgba(120,113,108,.18)', fg: '#c8bfb9' },
  legs: { bg: 'rgba(190,60,80,.16)', fg: '#f08a98' },
  upper: { bg: 'rgba(168,132,176,.16)', fg: '#d0b4d8' },
  core: { bg: 'rgba(204,120,80,.16)', fg: '#e8a582' },
  olympic: { bg: 'rgba(212,175,55,.15)', fg: '#e3c766' },
  plyo: { bg: 'rgba(240,236,232,.1)', fg: '#eee8e4' },
};

const SHORT: Record<ExerciseCategory, string> = {
  squat: 'S',
  bench: 'B',
  deadlift: 'D',
  ohp: 'OH',
  back: 'Es',
  legs: 'Pi',
  upper: 'Br',
  core: 'Co',
  olympic: 'Ha',
  plyo: 'Pl',
};

export function CategoryAvatar({ category, size = 40 }: { category: ExerciseCategory; size?: number }) {
  const c = CATEGORY_COLORS[category];
  return (
    <span
      className="grid shrink-0 place-items-center rounded-2xl text-sm font-black"
      style={{ background: c.bg, color: c.fg, width: size, height: size }}
      title={CATEGORY_LABELS[category]}
      aria-hidden
    >
      {SHORT[category]}
    </span>
  );
}
