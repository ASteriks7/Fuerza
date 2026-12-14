// Lectura y análisis de la copia de seguridad de Fuerza (fuerza-respaldo.json). Sin dependencias.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DAY = 86_400_000;

/** Busca la copia: un archivo .json o una carpeta (busca Fuerza/fuerza-respaldo.json o el respaldo más reciente). */
export function resolveBackupPath(input) {
  if (!input) throw new Error('Indica la copia con --backup <archivo.json> o --folder <carpeta>.');
  if (!existsSync(input)) throw new Error(`No existe: ${input}`);
  if (statSync(input).isFile()) return input;
  const direct = [join(input, 'Fuerza', 'fuerza-respaldo.json'), join(input, 'fuerza-respaldo.json')].find(existsSync);
  if (direct) return direct;
  const found = [];
  const walk = (dir, depth) => {
    if (depth > 3) return;
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      let st;
      try {
        st = statSync(p);
      } catch {
        continue;
      }
      if (st.isDirectory() && !name.startsWith('.')) walk(p, depth + 1);
      else if (/^fuerza-respaldo.*\.json$/i.test(name)) found.push({ p, t: st.mtimeMs });
    }
  };
  walk(input, 0);
  if (!found.length) throw new Error(`No encontré fuerza-respaldo*.json dentro de ${input}`);
  return found.sort((a, b) => b.t - a.t)[0].p;
}

export function loadBackup(path) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  if (data?.app !== 'fuerza' || !data.tables) throw new Error('El archivo no es una copia de Fuerza.');
  return makeStore(data, path);
}

const isWork = (s) => s.completedAt != null && s.type !== 'warmup' && (s.reps ?? 0) > 0;
const isLoad = (s) => isWork(s) && !s.unit;
const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const iso = (ts) => new Date(ts).toISOString().slice(0, 10);
const norm = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export function makeStore(data, source = '(memoria)') {
  const t = data.tables;
  const exercises = new Map(t.exercises.map((e) => [e.id, e]));
  const workouts = t.workouts.filter((w) => w.status === 'done').sort((a, b) => a.startedAt - b.startedAt);
  const sets = t.sets.filter((s) => s.completedAt != null);
  const bodyLogs = (t.bodyLogs ?? []).slice().sort((a, b) => a.date - b.date);
  const name = (id) => exercises.get(id)?.name ?? `#${id}`;

  const findExercise = (q) => {
    const n = norm(q);
    const list = [...exercises.values()];
    return list.find((e) => norm(e.name) === n) ?? list.find((e) => norm(e.name).includes(n)) ?? list.find((e) => n.includes(norm(e.name)));
  };
  const fmtSet = (s) =>
    s.unit === 's' ? `${s.weight ? `${s.weight} kg · ` : ''}${s.reps} s` : s.unit === 'm' ? `${s.weight ? `${s.weight} kg · ` : ''}${s.reps} m` : `${s.weight} kg × ${s.reps}${s.rpe ? ` @${s.rpe}` : ''}`;

  return {
    source,
    exportedAt: data.exportedAt,

    summary() {
      const since = Date.now() - 120 * DAY;
      const sbd = ['S', 'B', 'D'].map((slot) => {
        const ex = [...exercises.values()].find((e) => e.sbdSlot === slot && !e.archived);
        const best = sets.filter((s) => s.exerciseId === ex?.id && isLoad(s) && s.completedAt >= since).sort((a, b) => (b.e1rm ?? 0) - (a.e1rm ?? 0))[0];
        return { levantamiento: ex?.name, e1rm_kg: best?.e1rm ? round(best.e1rm) : null, mejor_serie: best ? fmtSet(best) : null };
      });
      const last = workouts.at(-1);
      const weekAgo = Date.now() - 7 * DAY;
      return {
        copia: { archivo: source, exportada: data.exportedAt },
        entrenamientos_totales: workouts.length,
        ultimo_entrenamiento: last ? { fecha: iso(last.startedAt), nombre: last.name ?? 'Entrenamiento' } : null,
        entrenamientos_ultima_semana: workouts.filter((w) => w.startedAt >= weekAgo).length,
        sbd_ultimos_120_dias: sbd,
        total_sbd_estimado_kg: sbd.every((x) => x.e1rm_kg) ? round(sbd.reduce((a, x) => a + x.e1rm_kg, 0)) : null,
        peso_corporal_kg: bodyLogs.filter((l) => l.weight).at(-1)?.weight ?? null,
      };
    },

    listWorkouts({ desde, hasta, limite = 10 } = {}) {
      const from = desde ? Date.parse(desde) : 0;
      const to = hasta ? Date.parse(hasta) + DAY : Infinity;
      return workouts
        .filter((w) => w.startedAt >= from && w.startedAt < to)
        .slice(-limite)
        .reverse()
        .map((w) => {
          const ws = sets.filter((s) => s.workoutId === w.id);
          return {
            fecha: iso(w.startedAt),
            nombre: w.name ?? 'Entrenamiento',
            duracion_min: w.endedAt ? Math.round((w.endedAt - w.startedAt) / 60_000) : null,
            volumen_kg: Math.round(ws.filter(isLoad).reduce((a, s) => a + (s.weight ?? 0) * s.reps, 0)),
            ejercicios: w.exerciseOrder.map((id) => ({
              ejercicio: name(id),
              series: ws.filter((s) => s.exerciseId === id && s.type !== 'warmup').sort((a, b) => a.order - b.order).map(fmtSet),
            })),
            ...(w.notes ? { notas: w.notes } : {}),
          };
        });
    },

    exerciseProgress({ ejercicio, dias = 180 }) {
      const ex = findExercise(ejercicio);
      if (!ex) return { error: `No encontré el ejercicio “${ejercicio}”.` };
      const since = Date.now() - dias * DAY;
      const mine = sets.filter((s) => s.exerciseId === ex.id && isWork(s));
      const byWorkout = new Map();
      for (const s of mine.filter((x) => x.completedAt >= since)) {
        const arr = byWorkout.get(s.workoutId) ?? [];
        arr.push(s);
        byWorkout.set(s.workoutId, arr);
      }
      const sesiones = [...byWorkout.values()]
        .map((arr) => {
          const best = arr.reduce((b, s) => ((s.e1rm ?? s.reps) > (b.e1rm ?? b.reps) ? s : b));
          return { fecha: iso(arr[0].completedAt), series: arr.length, mejor: fmtSet(best), e1rm_kg: best.e1rm ? round(best.e1rm) : null };
        })
        .sort((a, b) => a.fecha.localeCompare(b.fecha));
      const records = {};
      if (!ex.measure || ex.measure === 'reps')
        for (const n of [1, 2, 3, 5, 8, 10]) {
          const best = mine.filter((s) => isLoad(s) && s.reps >= n).sort((a, b) => b.weight - a.weight || a.completedAt - b.completedAt)[0];
          if (best) records[`${n}RM`] = { kg: best.weight, fecha: iso(best.completedAt), serie: fmtSet(best) };
        }
      return { ejercicio: ex.name, unidad: ex.measure ?? 'reps', sesiones, records };
    },

    weeklyVolume({ semanas = 8 } = {}) {
      const monday = (ts) => {
        const d = new Date(ts);
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
        return d.getTime();
      };
      const now = monday(Date.now());
      const out = [];
      for (let i = semanas - 1; i >= 0; i--) {
        const start = now - i * 7 * DAY;
        const ws = sets.filter((s) => isWork(s) && s.completedAt >= start && s.completedAt < start + 7 * DAY);
        const muscles = {};
        for (const s of ws) {
          const m = exercises.get(s.exerciseId)?.muscles;
          if (!m) continue;
          for (const p of m.primary) muscles[p] = (muscles[p] ?? 0) + 1;
          for (const p of m.secondary) muscles[p] = (muscles[p] ?? 0) + 0.5;
        }
        out.push({
          semana: iso(start),
          series: ws.length,
          tonelaje_kg: Math.round(ws.filter(isLoad).reduce((a, s) => a + (s.weight ?? 0) * s.reps, 0)),
          series_por_musculo: muscles,
        });
      }
      return out;
    },

    body({ dias = 90 } = {}) {
      const since = Date.now() - dias * DAY;
      return bodyLogs.filter((l) => l.date >= since).map((l) => ({ fecha: iso(l.date), peso_kg: l.weight ?? null, grasa_pct: l.bodyFat ?? null, medidas_cm: l.measures ?? {} }));
    },

    searchExercises({ texto }) {
      const n = norm(texto ?? '');
      const counts = new Map();
      for (const s of sets) counts.set(s.exerciseId, (counts.get(s.exerciseId) ?? 0) + 1);
      return [...exercises.values()]
        .filter((e) => !n || norm(e.name).includes(n))
        .map((e) => ({ nombre: e.name, series_registradas: counts.get(e.id) ?? 0, unidad: e.measure ?? 'reps' }))
        .sort((a, b) => b.series_registradas - a.series_registradas)
        .slice(0, 40);
    },
  };
}
