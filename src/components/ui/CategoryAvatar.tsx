import type { ExerciseCategory } from '../../db/types';
import { CATEGORY_LABELS } from '../../lib/labels';

/** Color de cada categoría (fondo suave + texto) para reconocer los ejercicios de un vistazo. */
export const CATEGORY_COLORS: Record<ExerciseCategory, { bg: string; fg: string }> = {
  squat: { bg: 'rgba(198,244,50,.14)', fg: '#c6f432' },
  bench: { bg: 'rgba(56,189,248,.15)', fg: '#7dd3fc' },
  deadlift: { bg: 'rgba(245,165,36,.15)', fg: '#fbbf24' },
  ohp: { bg: 'rgba(167,139,250,.16)', fg: '#c4b5fd' },
  back: { bg: 'rgba(45,212,191,.15)', fg: '#5eead4' },
  legs: { bg: 'rgba(132,204,22,.14)', fg: '#a3e635' },
  upper: { bg: 'rgba(244,114,182,.15)', fg: '#f9a8d4' },
  core: { bg: 'rgba(251,146,60,.15)', fg: '#fdba74' },
  olympic: { bg: 'rgba(250,204,21,.15)', fg: '#fde047' },
  plyo: { bg: 'rgba(248,113,113,.15)', fg: '#fca5a5' },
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
