import type { BodyLog, MeasureKey } from '../db/types';

// Composición corporal y fuerza relativa (puros, sin base de datos).

export type Sex = 'm' | 'f';

export const MEASURE_LABELS: Record<MeasureKey, string> = {
  neck: 'Cuello',
  shoulders: 'Hombros',
  chest: 'Pecho',
  waist: 'Cintura',
  belly: 'Abdomen',
  hips: 'Cadera',
  arm: 'Brazo',
  forearm: 'Antebrazo',
  thigh: 'Muslo',
  calf: 'Pantorrilla',
};
export const MEASURE_KEYS = Object.keys(MEASURE_LABELS) as MeasureKey[];

/** Registros ordenados del más antiguo al más reciente. */
export function sortLogs(logs: BodyLog[]): BodyLog[] {
  return [...logs].sort((a, b) => a.date - b.date);
}

/** Último peso corporal registrado en o antes de `at` (si no hay, el primero posterior). */
export function weightAt(logs: BodyLog[], at = Date.now()): number | undefined {
  const withW = sortLogs(logs).filter((l) => l.weight != null && l.weight > 0);
  if (!withW.length) return undefined;
  let best: BodyLog | undefined;
  for (const l of withW) if (l.date <= at) best = l;
  return (best ?? withW[0]).weight;
}

/** Último valor de una medida y su cambio frente al valor anterior registrado. */
export function latestMeasure(logs: BodyLog[], key: MeasureKey): { value: number; date: number; delta?: number } | undefined {
  const withM = sortLogs(logs).filter((l) => l.measures?.[key] != null);
  const last = withM.at(-1);
  if (!last) return undefined;
  const prev = withM.at(-2);
  const value = last.measures![key]!;
  return { value, date: last.date, delta: prev ? round1(value - prev.measures![key]!) : undefined };
}

/**
 * Media móvil de 7 días del peso (suaviza agua y comida). Un punto por registro con peso.
 */
export function weightTrend(logs: BodyLog[]): { date: number; weight: number; avg: number }[] {
  const pts = sortLogs(logs).filter((l) => l.weight != null && l.weight > 0);
  return pts.map((p) => {
    const win = pts.filter((q) => q.date <= p.date && q.date > p.date - 7 * 86_400_000);
    const avg = win.reduce((t, q) => t + q.weight!, 0) / win.length;
    return { date: p.date, weight: p.weight!, avg: round1(avg) };
  });
}

/** Fuerza relativa: kg levantados por kg de peso corporal. */
export function ratio(lift: number | undefined, bodyweight: number | undefined): number | undefined {
  if (!lift || !bodyweight || bodyweight <= 0) return undefined;
  return Math.round((lift / bodyweight) * 100) / 100;
}

/**
 * Puntos DOTS (fórmula de la IPF desde 2019). Permite comparar totales entre pesos corporales.
 * El peso corporal se acota al rango de la fórmula (40-210 kg hombres, 40-150 kg mujeres).
 */
export function dots(total: number, bodyweight: number, sex: Sex): number {
  const [a, b, c, d, e] =
    sex === 'm'
      ? [-0.000001093, 0.0007391293, -0.1918759221, 24.0900756, -307.75076]
      : [-0.0000010706, 0.0005158568, -0.1126655495, 13.6175032, -57.96288];
  const bw = Math.min(Math.max(bodyweight, 40), sex === 'm' ? 210 : 150);
  const denom = a * bw ** 4 + b * bw ** 3 + c * bw ** 2 + d * bw + e;
  return round1((total * 500) / denom);
}

/** Puntos Wilks (coeficientes clásicos, previos a 2020). */
export function wilks(total: number, bodyweight: number, sex: Sex): number {
  const [a, b, c, d, e, f] =
    sex === 'm'
      ? [-216.0475144, 16.2606339, -0.002388645, -0.00113732, 7.01863e-6, -1.291e-8]
      : [594.31747775582, -27.23842536447, 0.82112226871, -0.00930733913, 4.731582e-5, -9.054e-8];
  const bw = Math.min(Math.max(bodyweight, 40), sex === 'm' ? 201.9 : 154.53);
  const denom = a + b * bw + c * bw ** 2 + d * bw ** 3 + e * bw ** 4 + f * bw ** 5;
  return round1((total * 500) / denom);
}

/** Nivel orientativo según DOTS (escala habitual en powerlifting sin equipo). */
export function dotsLevel(score: number): string {
  if (score < 200) return 'Principiante';
  if (score < 300) return 'Intermedio';
  if (score < 400) return 'Avanzado';
  if (score < 500) return 'Élite nacional';
  return 'Élite internacional';
}

/** Redimensiona una foto a un máximo de `max` px y la comprime a JPEG (solo navegador). */
export async function compressPhoto(file: Blob, max = 1280, quality = 0.82): Promise<{ dataUrl: string; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return { dataUrl: canvas.toDataURL('image/jpeg', quality), width, height };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
