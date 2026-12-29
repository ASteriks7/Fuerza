import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { BellRing, Calculator, CalendarDays, Check, ChevronRight, Disc3, Download, Dumbbell, Flame, Pencil, Play, Plus, Wrench, X } from 'lucide-react';
import type { Workout } from '../../db/types';
import { DAY_MS, startOfDay, startOfWeek } from '../../domain/analytics';
import { nextRoutineDay } from '../../domain/nextDay';
import { GothicSkyline } from '../../components/ui/GothicSkyline';
import { db } from '../../db/schema';
import { getActiveWorkout, startEmptyWorkout } from '../../db/workouts';
import { startWorkoutFromRoutine } from '../../db/routines';
import { PlateCalculator } from '../plates/PlateCalculator';
import { saveSetting, useSettings } from '../../db/settings';
import { notificationsDenied, notificationsSupported, requestNotifyPermission, unlockAudio } from '../../lib/alerts';
import { useNow } from '../../hooks/useNow';
import { fmtDuration } from '../../lib/format';
import { isDeloadWeek } from '../../domain/deload';

export function TrainPage() {
  const navigate = useNavigate();
  const active = useLiveQuery(async () => (await getActiveWorkout()) ?? null, []);
  const now = useNow(active ? 1000 : 60_000);
  const routines = useLiveQuery(() => db.routines.orderBy('updatedAt').reverse().toArray(), []);
  const done = useLiveQuery(() => db.workouts.where('status').equals('done').toArray(), []);
  const [plates, setPlates] = useState(false);

  const start = async () => {
    unlockAudio();
    await startEmptyWorkout();
    navigate('/workout');
  };

  const startDay = async (routineId: number, dayId: string) => {
    unlockAudio();
    await startWorkoutFromRoutine(routineId, dayId);
    navigate('/workout');
  };

  const next = routines && done ? nextRoutineDay(routines, done) : undefined;
  const nextDay = next?.routine.days[next.dayIndex];

  return (
    <div className="flex flex-col gap-5 px-4 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <header>
        <p className="text-sm font-medium text-muted first-letter:uppercase">{longDate.format(now)}</p>
        <h1 className="page-title">{greeting(now)}</h1>
      </header>

      {done && <WeekStrip workouts={done} now={now} />}

      {active === undefined ? null : active ? (
        <Link to="/workout" className="card flex items-center gap-4 border-accent/40 bg-accent/[.07] p-4">
          <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-accent-fg">
            <Dumbbell size={24} />
            <span className="absolute -top-1 -right-1 size-3 animate-pulse rounded-full bg-ok ring-2 ring-surface" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold">Entrenamiento en curso</p>
            <p className="truncate text-sm text-muted tabular-nums">
              {active.name ?? 'Entrenamiento libre'} · {fmtDuration(now - active.startedAt)}
            </p>
          </div>
          <span className="btn btn-primary h-11 px-3">
            <Play size={18} /> Seguir
          </span>
        </Link>
      ) : next && nextDay ? (
        <section className="card relative overflow-hidden border-accent/25 bg-[radial-gradient(110%_55%_at_65%_62%,rgba(224,40,60,0.38),transparent_70%)]">
          <GothicSkyline className="pointer-events-none absolute inset-x-0 bottom-[79px] h-24 w-full text-[#050405]" />
          <div className="relative bg-gradient-to-b from-accent/15 to-transparent p-4 pb-12">
            <p className="text-xs font-bold tracking-[.25em] text-accent uppercase">Te toca hoy</p>
            <h2 className="mt-1 font-gothic text-2xl leading-tight font-black tracking-wide">{nextDay.name}</h2>
            <p className="text-sm text-muted">
              {next.routine.name} · {nextDay.exercises.length} {nextDay.exercises.length === 1 ? 'ejercicio' : 'ejercicios'}
              {isDeloadWeek(next.routine.deload) && <span className="ml-1 font-semibold text-sky-300">· semana de descarga</span>}
            </p>
            <ExercisePreview ids={nextDay.exercises.map((e) => e.exerciseId)} />
          </div>
          <div className="relative grid grid-cols-[1fr_auto] gap-2 bg-[#050405] p-4 pt-3">
            <button onClick={() => void startDay(next.routine.id, nextDay.id)} className="btn btn-primary h-14 text-lg">
              <Play size={22} /> Empezar
            </button>
            <button onClick={() => void start()} className="btn btn-ghost h-14 px-4 text-sm" aria-label="Entrenamiento libre">
              <Plus size={20} /> Libre
            </button>
          </div>
        </section>
      ) : (
        <button onClick={() => void start()} className="btn btn-primary h-16 w-full text-lg">
          <Plus size={24} /> Empezar entrenamiento
        </button>
      )}

      <NotifyPrompt />

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="section-title">
            <CalendarDays size={20} className="text-accent" /> Mis rutinas
          </h2>
          <Link to="/routines" className="flex h-10 items-center rounded-full px-3 text-sm font-semibold text-accent active:bg-surface-2">
            Gestionar <ChevronRight size={18} />
          </Link>
        </div>

        {routines?.length === 0 && (
          <div className="card flex flex-col items-center gap-3 p-6 text-center">
            <span className="icon-badge size-14 rounded-3xl">
              <CalendarDays size={28} />
            </span>
            <div>
              <p className="font-bold">Aún no tienes rutinas</p>
              <p className="text-sm text-muted">Crea una por días o importa una plantilla de fuerza, powerlifting o halterofilia.</p>
            </div>
            <div className="grid w-full grid-cols-2 gap-2">
              <Link to="/routines" className="btn btn-primary">
                <Plus size={18} /> Crear
              </Link>
              <Link to="/routines/import" className="btn btn-ghost">
                <Download size={18} /> Importar
              </Link>
            </div>
          </div>
        )}

        {routines?.map((r) => (
          <div key={r.id} className="card p-2">
            <Link to={`/routines/${r.id}`} className="flex items-center gap-2 px-2 pt-1 pb-2">
              <span className="min-w-0 flex-1 truncate font-bold">{r.name}</span>
              {isDeloadWeek(r.deload) && (
                <span className="shrink-0 rounded-full bg-sky-400/15 px-2 py-0.5 text-xs font-bold text-sky-300">Descarga</span>
              )}
              <Pencil size={16} className="shrink-0 text-muted" />
            </Link>
            <div className="flex flex-col gap-1">
              {r.days.map((d, i) => {
                const isNext = !active && next?.routine.id === r.id && next.dayIndex === i;
                return (
                  <button
                    key={d.id}
                    disabled={!!active || d.exercises.length === 0}
                    onClick={() => void startDay(r.id, d.id)}
                    className={`flex min-h-14 items-center gap-3 rounded-2xl px-3 text-left transition active:scale-[.98] disabled:opacity-40 ${isNext ? 'bg-accent/10' : 'bg-surface-2'}`}
                  >
                    <span className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-black ${isNext ? 'bg-accent text-accent-fg' : 'bg-surface text-muted'}`}>
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{d.name}</span>
                      <span className="block text-xs text-muted">
                        {d.exercises.length} {d.exercises.length === 1 ? 'ejercicio' : 'ejercicios'}
                        {isNext && <b className="text-accent"> · siguiente</b>}
                      </span>
                    </span>
                    <Play size={18} className={isNext ? 'text-accent' : 'text-muted'} />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="section-title">
          <Wrench size={20} className="text-accent" /> Herramientas
        </h2>
        <div className="grid grid-cols-3 gap-2">
          <Link to="/tools" className="card flex flex-col items-center gap-2 p-3 text-center active:bg-surface-2">
            <span className="icon-badge">
              <Calculator size={20} />
            </span>
            <span className="text-xs font-semibold">Calculadoras</span>
          </Link>
          <button onClick={() => setPlates(true)} className="card flex flex-col items-center gap-2 p-3 text-center active:bg-surface-2">
            <span className="icon-badge">
              <Disc3 size={20} />
            </span>
            <span className="text-xs font-semibold">Discos</span>
          </button>
          <Link to="/routines/import" className="card flex flex-col items-center gap-2 p-3 text-center active:bg-surface-2">
            <span className="icon-badge">
              <Download size={20} />
            </span>
            <span className="text-xs font-semibold">Importar rutina</span>
          </Link>
        </div>
      </section>
      <PlateCalculator open={plates} onClose={() => setPlates(false)} />
    </div>
  );
}

const longDate = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' });

function greeting(ts: number): string {
  const h = new Date(ts).getHours();
  return h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
}

/** Lunes a domingo de esta semana: punto lleno los días entrenados, anillo en hoy. */
function WeekStrip({ workouts, now }: { workouts: Workout[]; now: number }) {
  const monday = startOfWeek(now);
  const trained = new Set(workouts.map((w) => startOfDay(w.startedAt)));
  const count = workouts.filter((w) => w.startedAt >= monday).length;
  const weeks = new Set(workouts.map((w) => startOfWeek(w.startedAt)));
  let streak = 0;
  for (let wk = weeks.has(monday) ? monday : startOfWeek(monday - 3 * DAY_MS); weeks.has(wk); wk = startOfWeek(wk - 3 * DAY_MS)) streak++;
  const today = startOfDay(now);
  return (
    <section className="card p-4">
      <div className="flex items-baseline justify-between">
        <p className="font-bold">
          {count ? `${count} ${count === 1 ? 'entrenamiento' : 'entrenamientos'} esta semana` : 'Tu semana'}
        </p>
        {streak >= 2 && (
          <span className="flex items-center gap-1 text-sm font-semibold text-warmup">
            <Flame size={16} /> {streak} semanas
          </span>
        )}
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1">
        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((l, i) => {
          const d = new Date(monday);
          d.setDate(d.getDate() + i);
          const ts = d.getTime();
          const did = trained.has(ts);
          const isToday = ts === today;
          return (
            <div key={l} className="flex flex-col items-center gap-1">
              <span className={`text-[11px] font-semibold ${isToday ? 'text-fg' : 'text-muted'}`}>{l}</span>
              <span
                className={`grid size-9 place-items-center rounded-full text-xs font-bold ${
                  did ? 'bg-accent text-accent-fg' : isToday ? 'ring-2 ring-accent/60 text-fg' : ts > today ? 'bg-surface-2/50 text-muted/50' : 'bg-surface-2 text-muted'
                }`}
              >
                {did ? <Check size={16} strokeWidth={3} /> : d.getDate()}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Primeros ejercicios del día como etiquetas. */
function ExercisePreview({ ids }: { ids: number[] }) {
  const names = useLiveQuery(async () => (await db.exercises.bulkGet(ids.slice(0, 4))).map((e) => e?.name).filter(Boolean) as string[], [ids.join(',')]);
  if (!names?.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {names.map((n) => (
        <span key={n} className="rounded-full bg-black/25 px-2.5 py-1 text-xs font-medium">
          {n}
        </span>
      ))}
      {ids.length > 4 && <span className="rounded-full bg-black/25 px-2.5 py-1 text-xs text-muted">+{ids.length - 4}</span>}
    </div>
  );
}

const DISMISS_KEY = 'fuerza-notify-prompt-dismissed';

/** Invita a activar las notificaciones del descanso (pantalla bloqueada en Android). */
function NotifyPrompt() {
  const settings = useSettings();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [denied, setDenied] = useState(true);
  useEffect(() => {
    void notificationsDenied().then(setDenied, () => setDenied(true));
  }, []);

  if (dismissed || denied || settings.restNotify || !notificationsSupported()) {
    return null;
  }

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* sin almacenamiento */
    }
  };

  const enable = async () => {
    const granted = await requestNotifyPermission();
    await saveSetting('restNotify', granted);
    if (!granted) dismiss();
  };

  return (
    <section className="card relative flex gap-3 p-4 pr-12">
      <button onClick={dismiss} className="absolute top-2 right-2 grid size-10 place-items-center rounded-full text-muted active:bg-surface-2" aria-label="Descartar">
        <X size={20} />
      </button>
      <span className="icon-badge">
        <BellRing size={20} />
      </span>
      <div>
        <h2 className="font-bold">Avísame al terminar el descanso</h2>
        <p className="mt-0.5 text-sm text-muted">Una notificación con vibración, aunque tengas el teléfono bloqueado.</p>
        <button onClick={enable} className="btn btn-primary mt-3 h-10 px-4 text-sm">
          Activar avisos
        </button>
      </div>
    </section>
  );
}
