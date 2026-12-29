import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Dumbbell, History, ListChecks, Settings, ChevronRight, TrendingUp } from 'lucide-react';
import { getActiveWorkout } from '../db/workouts';
import type { Workout } from '../db/types';
import { RestTimerBar, RestTimerEngine } from '../features/logger/RestTimer';
import { useNow } from '../hooks/useNow';
import { UpdateBanner } from './UpdateBanner';
import { fmtDuration, fmtNum } from '../lib/format';
import { useEffect } from 'react';
import { db } from '../db/schema';
import { useSettings } from '../db/settings';
import { tonnage } from '../domain/volume';
import { clearWorkoutNotification, showWorkoutNotification } from '../lib/workoutNotification';
import { updateWidget, widgetText } from '../lib/widget';
import { isNativeApp } from '../lib/alerts';

const NAV = [
  { to: '/', label: 'Entrenar', icon: Dumbbell },
  { to: '/history', label: 'Historial', icon: History },
  { to: '/progress', label: 'Progreso', icon: TrendingUp },
  { to: '/exercises', label: 'Ejercicios', icon: ListChecks },
  { to: '/settings', label: 'Ajustes', icon: Settings },
];

export function Layout() {
  const { pathname } = useLocation();
  const inWorkout = pathname === '/workout';
  const active = useLiveQuery(async () => (await getActiveWorkout()) ?? null, []);

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <main className="flex-1 pb-48">
        <Outlet />
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg">
        {!inWorkout && <UpdateBanner />}
        {active && !inWorkout && <ActiveWorkoutPill workout={active} />}
        <RestTimerBar />
        {!inWorkout && (
          <nav className="grid grid-cols-5 border-t border-accent/20 bg-bg/90 shadow-[0_-12px_30px_-18px_rgba(224,40,60,0.45)] pb-[env(safe-area-inset-bottom)] backdrop-blur-lg">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `group flex h-[68px] flex-col items-center justify-center gap-1 text-[11px] ${
                    isActive ? 'font-bold text-fg' : 'font-medium text-muted'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`grid h-8 w-14 place-items-center rounded-full transition ${isActive ? 'bg-gradient-to-b from-accent to-blood text-accent-fg shadow-[0_0_16px_-2px_rgba(224,40,60,0.7)]' : 'group-active:bg-surface-2'}`}
                    >
                      <Icon size={20} strokeWidth={isActive ? 2.4 : 2} />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        )}
      </div>

      {/* APK edge-to-edge: franja opaca bajo la barra de estado (0 px en navegador). */}
      <div className="fixed inset-x-0 top-0 z-40 h-[env(safe-area-inset-top)] bg-bg" />
      <RestTimerEngine />
      <WorkoutNotifier />
      <WidgetUpdater />
    </div>
  );
}

/** APK: actualiza el widget de inicio al abrir la app y al terminar entrenamientos. */
function WidgetUpdater() {
  const doneCount = useLiveQuery(() => db.workouts.where('status').equals('done').count(), []);
  useEffect(() => {
    if (!isNativeApp || doneCount === undefined) return;
    void (async () => {
      const [workouts, sets, exercises] = await Promise.all([
        db.workouts.where('status').equals('done').toArray(),
        db.sets.where('completedAt').above(Date.now() - 130 * 86_400_000).toArray(),
        db.exercises.toArray(),
      ]);
      await updateWidget(widgetText(workouts, sets, exercises));
    })();
  }, [doneCount]);
  return null;
}

/** APK: mantiene la notificación fija del entrenamiento en curso (series y volumen). */
function WorkoutNotifier() {
  const { workoutNotification } = useSettings();
  const info = useLiveQuery(async () => {
    const w = await getActiveWorkout();
    if (!w) return null;
    const sets = await db.sets.where('workoutId').equals(w.id).toArray();
    const done = sets.filter((s) => s.completedAt != null && s.type !== 'warmup');
    const kg = Math.round(tonnage(sets));
    return { name: w.name ?? 'Entrenamiento', n: done.length, kg, pending: sets.length - sets.filter((s) => s.completedAt != null).length };
  }, []);
  useEffect(() => {
    if (info === undefined) return;
    if (!info || !workoutNotification) {
      void clearWorkoutNotification();
      return;
    }
    const body = `${info.n} ${info.n === 1 ? 'serie' : 'series'}${info.kg ? ` · ${fmtNum(info.kg)} kg` : ''}${info.pending ? ` · quedan ${info.pending}` : ''}`;
    void showWorkoutNotification(`En curso · ${info.name}`, body);
  }, [info, workoutNotification]);
  return null;
}

function ActiveWorkoutPill({ workout }: { workout: Workout }) {
  const now = useNow(1000);
  return (
    <Link
      to="/workout"
      className="mx-3 mb-2 flex h-14 items-center justify-between rounded-2xl bg-accent px-4 font-semibold text-accent-fg shadow-lg"
    >
      <span className="truncate">
        En curso · <span className="tabular-nums">{fmtDuration(now - workout.startedAt)}</span>
      </span>
      <span className="flex items-center">
        Continuar <ChevronRight size={20} />
      </span>
    </Link>
  );
}
