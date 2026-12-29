import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, Clock, History, Layers, Weight } from 'lucide-react';
import { db } from '../../db/schema';
import type { Exercise, Workout } from '../../db/types';
import { bestSet, tonnage } from '../../domain/volume';
import { fmtDate, fmtDuration, fmtNum, fmtTime } from '../../lib/format';

export function HistoryPage() {
  const workouts = useLiveQuery(() => db.workouts.where('status').equals('done').reverse().sortBy('startedAt'), []);
  const exercises = useLiveQuery(() => db.exercises.toArray(), []);
  const byId = new Map((exercises ?? []).map((e) => [e.id, e]));

  return (
    <div className="flex flex-col gap-3 px-4 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <header className="flex items-end justify-between">
        <h1 className="page-title">Historial</h1>
        {!!workouts?.length && (
          <span className="pb-1 text-sm text-muted">
            {workouts.length} {workouts.length === 1 ? 'entrenamiento' : 'entrenamientos'}
          </span>
        )}
      </header>
      {workouts?.length === 0 && (
        <div className="card mt-4 flex flex-col items-center gap-3 p-8 text-center">
          <span className="icon-badge size-14 rounded-3xl">
            <History size={28} />
          </span>
          <p className="font-bold">Aún no hay entrenamientos</p>
          <p className="text-sm text-muted">Cuando termines tu primer entrenamiento aparecerá aquí con su volumen y mejores series.</p>
        </div>
      )}
      {workouts?.map((w, i) => {
        const prev = workouts[i - 1];
        const month = monthFmt.format(w.startedAt);
        const showMonth = !prev || monthFmt.format(prev.startedAt) !== month;
        return (
          <div key={w.id} className="flex flex-col gap-3">
            {showMonth && <h2 className="mt-2 text-xs font-bold tracking-wider text-muted uppercase first-letter:uppercase">{month}</h2>}
            <WorkoutCard workout={w} exercises={byId} />
          </div>
        );
      })}
    </div>
  );
}

const monthFmt = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' });
const dayNum = new Intl.DateTimeFormat('es', { day: 'numeric' });
const weekday = new Intl.DateTimeFormat('es', { weekday: 'short' });

function WorkoutCard({ workout, exercises }: { workout: Workout; exercises: Map<number, Exercise> }) {
  const sets = useLiveQuery(() => db.sets.where('workoutId').equals(workout.id).toArray(), [workout.id]) ?? [];
  const duration = (workout.endedAt ?? workout.startedAt) - workout.startedAt;

  return (
    <Link to={`/history/${workout.id}`} className="card block p-4 transition active:scale-[.99] active:bg-surface-2">
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-surface-2">
          <span className="text-[10px] font-bold text-muted uppercase">{weekday.format(workout.startedAt).replace('.', '')}</span>
          <span className="text-lg leading-none font-black">{dayNum.format(workout.startedAt)}</span>
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-bold">{workout.name ?? 'Entrenamiento libre'}</h2>
          <p className="text-xs text-muted capitalize">
            {fmtDate(workout.startedAt)} · {fmtTime(workout.startedAt)}
          </p>
        </div>
        <ChevronRight size={20} className="shrink-0 text-muted" />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-semibold">
        <span className="flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1">
          <Clock size={13} className="text-accent" /> {fmtDuration(duration)}
        </span>
        <span className="flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1">
          <Weight size={13} className="text-accent" /> {fmtNum(Math.round(tonnage(sets)))} kg
        </span>
        <span className="flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1">
          <Layers size={13} className="text-accent" /> {sets.filter((s) => s.completedAt != null && s.type !== 'warmup').length} series
        </span>
      </div>
      <ul className="mt-3 flex flex-col gap-1.5 border-t border-line pt-3 text-sm">
        {workout.exerciseOrder.map((exId) => {
          const exSets = sets.filter((s) => s.exerciseId === exId);
          const best = bestSet(exSets);
          return (
            <li key={exId} className="flex justify-between gap-2">
              <span className="truncate">
                <span className="text-muted tabular-nums">{exSets.length}×</span> {exercises.get(exId)?.name ?? 'Ejercicio'}
              </span>
              {best && (
                <span className="shrink-0 font-semibold tabular-nums">
                  {fmtNum(best.weight)} × {best.reps}
                  {best.rpe ? <span className="font-normal text-muted"> @{fmtNum(best.rpe)}</span> : ''}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </Link>
  );
}
