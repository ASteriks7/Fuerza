import type { PlannedExercise } from '../db/types';

/**
 * Une el ejercicio `i` de un día de rutina con el siguiente en una superserie, o lo separa si ya
 * estaban unidos. Devuelve la lista con letras normalizadas (A, B, C… solo en grupos de 2+ seguidos).
 */
export function togglePlannedSuperset(list: PlannedExercise[], i: number): PlannedExercise[] {
  if (i < 0 || i >= list.length - 1) return list;
  const groups = list.map((pe) => pe.superset);
  const g = groups[i];
  if (g && groups[i + 1] === g) {
    const fresh = `_${i + 1}`;
    for (let j = i + 1; j < list.length && groups[j] === g; j++) groups[j] = fresh;
  } else {
    const label = g ?? groups[i + 1] ?? `_${i}`;
    const old = groups[i + 1];
    for (let j = 0; j < groups.length; j++) if (old && groups[j] === old) groups[j] = label;
    groups[i] = label;
    groups[i + 1] = label;
  }
  return normalizePlanned(list.map((pe, j) => ({ ...pe, superset: groups[j] })));
}

/** Letras consecutivas y sin grupos de un solo ejercicio. */
export function normalizePlanned(list: PlannedExercise[]): PlannedExercise[] {
  const out = list.map((pe) => ({ ...pe }));
  let letter = 0;
  for (let i = 0; i < out.length; ) {
    const g = out[i].superset;
    let j = i + 1;
    while (g && j < out.length && out[j].superset === g) j++;
    const name = g && j - i >= 2 ? String.fromCharCode(65 + letter++) : undefined;
    for (let k = i; k < j; k++) {
      if (name) out[k].superset = name;
      else delete out[k].superset;
    }
    i = j;
  }
  return out;
}
