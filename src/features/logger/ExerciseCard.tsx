import { useCallback, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowUp, CircleHelp, Disc3, Link2, Link2Off, Minus, MoreVertical, Pencil, Plus, Replace, StickyNote, Timer, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { ExercisePicker } from '../exercises/ExercisePicker';
import { ExerciseForm } from '../exercises/ExerciseForm';
import { NoteSheet } from '../../components/ui/NoteSheet';
import { useSettings } from '../../db/settings';
import { RULE_LABELS, suggestByRule } from '../../domain/progressionRules';
import { ProgressionSheet } from '../exercises/ProgressionSheet';
import { PlateCalculator } from '../plates/PlateCalculator';
import type { Exercise, SetType, WorkoutSet } from '../../db/types';
import { addSet, deleteSet, getPreviousSets, getRecentSessions, moveExercise, removeExercise, replaceExerciseInWorkout, setExerciseNote, toggleSupersetWithNext, updateSet } from '../../db/workouts';
import { restAfter } from '../../domain/rest';
import { sayLoad } from '../../lib/voice';
import { Stopwatch } from './Stopwatch';
import { RPE_VALUES, rirFromRpe, roundE1RM } from '../../domain/e1rm';
import { bestSet } from '../../domain/volume';
import { fmtNum } from '../../lib/format';
import { SET_TYPE_ORDER, SET_TYPES, setLabels } from '../../lib/labels';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ExerciseGuideSheet } from '../exercises/ExerciseGuideSheet';
import { SET_GRID, SetRow } from './SetRow';

interface Props {
  workoutId: number;
  exercise: Exercise;
  sets: WorkoutSet[];
  isFirst: boolean;
  isLast: boolean;
  restSec?: number;
  /** Sesión de descarga: no se sugiere subir carga. */
  deload?: boolean;
  /** Contexto de la sesión para el descanso y las superseries. */
  workoutSets: WorkoutSet[];
  exerciseOrder: number[];
  supersets?: Record<number, string>;
  /** Pasa al siguiente ejercicio de la superserie. */
  onSupersetNext: (fromExerciseId: number) => void;
  /** Nombre de otro ejercicio de la sesión (para la voz). */
  nameOf: (exerciseId: number) => string | undefined;
  /** Nota del ejercicio en esta sesión. */
  note?: string;
}

type Sheet =
  | { kind: 'type'; setId: number }
  | { kind: 'rpe'; setId: number }
  | { kind: 'menu' }
  | { kind: 'plates' }
  | { kind: 'guide' }
  | { kind: 'stopwatch' }
  | { kind: 'progression' }
  | { kind: 'note' }
  | { kind: 'replace' }
  | { kind: 'edit' }
  | null;

export function ExerciseCard({
  workoutId,
  exercise,
  sets,
  isFirst,
  isLast,
  restSec,
  deload,
  workoutSets,
  exerciseOrder,
  supersets,
  onSupersetNext,
  nameOf,
  note,
}: Props) {
  const prevSets = useLiveQuery(() => getPreviousSets(exercise.id, workoutId), [exercise.id, workoutId]) ?? [];
  const sessions = useLiveQuery(() => getRecentSessions(exercise.id, workoutId), [exercise.id, workoutId]) ?? [];
  const [sheet, setSheet] = useState<Sheet>(null);
  const isBarbell = exercise.equipment === 'barbell';
  // Peso para la calculadora: la siguiente serie pendiente (o su valor de la sesión anterior).
  const nextIdx = sets.findIndex((s) => s.completedAt == null);
  const plateWeight =
    nextIdx >= 0 ? (sets[nextIdx].weight ?? prevSets[nextIdx]?.weight) : sets.at(-1)?.weight;
  const [confirmRemove, setConfirmRemove] = useState(false);
  const close = useCallback(() => setSheet(null), []);
  const settings = useSettings();
  const { loadIncrement } = settings;
  const unit = sets[0]?.unit;
  const group = supersets?.[exercise.id];
  const groupMembers = group ? exerciseOrder.filter((id) => supersets![id] === group) : [];
  const nextId = exerciseOrder[exerciseOrder.indexOf(exercise.id) + 1];
  const linkedWithNext = !!group && nextId != null && supersets?.[nextId] === group;
  /** Siguiente serie pendiente: de este ejercicio o, si no quedan, del siguiente con series pendientes. */
  const describeNext = (done: WorkoutSet): string | undefined => {
    const say = (s: WorkoutSet, name: string) => {
      const w = s.weight ?? prevSets[s.order]?.weight;
      const r = s.reps ?? prevSets[s.order]?.reps;
      const load = sayLoad(w, r, s.unit);
      return load ? `${name}, ${load}` : name;
    };
    const mine = sets.filter((s) => s.completedAt == null && s.id !== done.id && s.order > done.order).sort((a, b) => a.order - b.order)[0];
    if (mine) return say(mine, exercise.name);
    for (const id of exerciseOrder.slice(exerciseOrder.indexOf(exercise.id) + 1)) {
      const s = workoutSets.filter((x) => x.exerciseId === id && x.completedAt == null).sort((a, b) => a.order - b.order)[0];
      if (s) return say(s, nameOf(id) ?? 'siguiente ejercicio');
    }
    return undefined;
  };
  const restFor = (s: WorkoutSet) =>
    restAfter(s, {
      exerciseSets: sets,
      exerciseOrder,
      supersets,
      workoutSets,
      restSec,
      restWorkingSec: settings.restWorkingSec,
      restWarmupSec: settings.restWarmupSec,
      restMiniSec: settings.restMiniSec,
    });

  // Progresión de cargas: sugerencia para las series principales pendientes.
  const isMain = (s: WorkoutSet) => s.type === 'working' || s.type === 'top' || s.type === 'failure' || s.type === 'bilbo';
  const mainPending = sets.filter((s) => s.completedAt == null && isMain(s));
  const firstMain = sets.find((s) => s.type === 'working' || s.type === 'top' || s.type === 'failure');
  const suggestion = useMemo(
    () =>
      suggestByRule(exercise.progression, {
        sessions,
        increment: loadIncrement,
        plannedReps: firstMain?.reps,
        targetRpe: firstMain?.target?.kind === 'rpe' ? firstMain.target.rpe : undefined,
        bigLift: exercise.sbdSlot === 'S' || exercise.sbdSlot === 'D',
        unit,
      }),
    [sessions, exercise.progression, loadIncrement, firstMain?.reps, firstMain?.target, exercise.sbdSlot, unit],
  );
  const bodyweight = suggestion?.weight === 0;
  const mainAll = sets.filter(isMain);
  const setsOk = suggestion?.sets == null || mainAll.length === suggestion.sets;
  const alreadyApplied =
    !!suggestion &&
    setsOk &&
    mainPending.every((s) => (bodyweight ? s.reps === suggestion.reps : s.weight === suggestion.weight && s.reps === suggestion.reps));
  const showSuggestion = !deload && !!suggestion && mainPending.length > 0;
  const applySuggestion = async () => {
    if (!suggestion) return;
    const values: Partial<WorkoutSet> = bodyweight ? { reps: suggestion.reps } : { weight: suggestion.weight, reps: suggestion.reps };
    // Bilbo: la serie queda marcada como serie a máximas reps.
    if (suggestion.rule === 'bilbo') values.type = 'bilbo';
    for (const s of mainPending) await updateSet(s.id, values);
    // Progresión por volumen: ajusta el número de series principales.
    if (suggestion.sets != null) {
      let diff = suggestion.sets - mainAll.length;
      for (; diff > 0; diff--) await addSet(workoutId, exercise.id);
      const removable = [...mainPending].reverse();
      for (; diff < 0 && removable.length; diff++) await deleteSet(removable.shift()!.id);
    }
  };

  const labels = setLabels(sets.map((s) => s.type));
  const best = bestSet(sets);
  const sheetSet = sheet && 'setId' in sheet ? sets.find((s) => s.id === sheet.setId) : undefined;

  const pickType = (type: SetType) => {
    if (sheetSet) void updateSet(sheetSet.id, { type });
    close();
  };
  const pickRpe = (rpe: number | undefined) => {
    if (sheetSet) void updateSet(sheetSet.id, { rpe });
    close();
  };

  return (
    <section id={`ex-${exercise.id}`} className={`card scroll-mt-28 p-2 ${group ? 'border-l-4 border-l-top' : ''}`}>
      <header className="flex items-center justify-between gap-2 px-1 pb-1">
        <div className="min-w-0">
          {group && (
            <p className="text-[11px] font-bold tracking-wider text-top uppercase">
              Superserie {group}
              {groupMembers.indexOf(exercise.id) + 1}
            </p>
          )}
          <h3 className="truncate text-lg font-bold text-accent">{exercise.name}</h3>
          {best?.e1rm ? (
            <p className="text-xs text-muted">Mejor e1RM hoy: {fmtNum(roundE1RM(best.e1rm))} kg</p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center">
          {unit === 's' && (
            <button
              onClick={() => setSheet({ kind: 'stopwatch' })}
              className="grid size-11 place-items-center text-muted"
              aria-label="Cronómetro"
            >
              <Timer size={22} />
            </button>
          )}
          {isBarbell && (
            <button
              onClick={() => setSheet({ kind: 'plates' })}
              className="flex h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted"
              aria-label="Calculadora de discos"
            >
              <Disc3 size={20} /> Discos
            </button>
          )}
          <button
            onClick={() => setSheet({ kind: 'guide' })}
            className="grid size-11 place-items-center text-muted"
            aria-label="Cómo se hace"
          >
            <CircleHelp size={22} />
          </button>
          <button
            onClick={() => setSheet({ kind: 'menu' })}
            className="grid size-11 place-items-center text-muted"
            aria-label="Opciones del ejercicio"
          >
            <MoreVertical size={22} />
          </button>
        </div>
      </header>
      {note && (
        <button
          onClick={() => setSheet({ kind: 'note' })}
          className="mx-1 mb-2 flex w-[calc(100%-0.5rem)] items-start gap-2 rounded-lg bg-surface-2 px-3 py-2 text-left text-sm text-fg"
          aria-label="Editar nota del ejercicio"
        >
          <StickyNote size={16} className="mt-0.5 shrink-0 text-accent" />
          <span className="whitespace-pre-wrap">{note}</span>
        </button>
      )}

      {showSuggestion && (
        <div className="mx-1 mb-2 flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2">
          {suggestion.kind === 'up' ? (
            <TrendingUp size={18} className="shrink-0 text-accent" />
          ) : suggestion.kind === 'down' ? (
            <TrendingDown size={18} className="shrink-0 text-amber-400" />
          ) : (
            <Minus size={18} className="shrink-0 text-muted" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold tabular-nums">
              Hoy:{' '}
              {bodyweight
                ? `${suggestion.reps} ${unit === 's' ? 's' : unit === 'm' ? 'm' : 'reps'}`
                : `${fmtNum(suggestion.weight)} kg × ${suggestion.reps}${unit === 's' ? ' s' : unit === 'm' ? ' m' : ''}`}
              {suggestion.delta !== 0 && (
                <span className={suggestion.delta > 0 ? 'text-accent' : 'text-amber-400'}>
                  {' '}({suggestion.delta > 0 ? '+' : ''}{fmtNum(suggestion.delta)} kg)
                </span>
              )}
            </p>
            <p className="text-xs leading-snug text-muted">
              {suggestion.sets != null && <b className="text-fg">{suggestion.sets} series · </b>}
              {suggestion.reason}
            </p>
          </div>
          {alreadyApplied ? (
            <span className="shrink-0 text-xs font-semibold text-muted">Aplicado</span>
          ) : (
            <button onClick={() => void applySuggestion()} className="h-9 shrink-0 rounded-lg bg-accent px-3 text-sm font-bold text-accent-fg">
              Aplicar
            </button>
          )}
        </div>
      )}

      <div className={`${SET_GRID} px-1 pb-1 text-[11px] font-semibold tracking-wide text-muted uppercase`}>
        <span className="text-center">Serie</span>
        <span>Anterior</span>
        <span className="text-center">kg</span>
        <span className="text-center">{unit === 's' ? 'Seg' : unit === 'm' ? 'Metros' : 'Reps'}</span>
        <span className="text-center">RPE</span>
        <span />
      </div>

      <div className="flex flex-col gap-1">
        {sets.map((s, i) => (
          <SetRow
            key={s.id}
            set={s}
            label={labels[i]}
            prev={prevSets[i]}
            exercise={exercise}
            restFor={restFor}
            describeNext={describeNext}
            onSupersetNext={() => onSupersetNext(exercise.id)}
            onOpenType={(setId) => setSheet({ kind: 'type', setId })}
            onOpenRpe={(setId) => setSheet({ kind: 'rpe', setId })}
          />
        ))}
      </div>

      <button onClick={() => addSet(workoutId, exercise.id)} className="btn btn-ghost mt-2 h-11 w-full text-sm">
        <Plus size={18} /> Agregar serie
      </button>

      <ExerciseGuideSheet open={sheet?.kind === 'guide'} onClose={close} exercise={exercise} />

      {/* Tipo de serie */}
      <BottomSheet open={sheet?.kind === 'type'} onClose={close} title="Tipo de serie">
        <div className="flex flex-col gap-2 pb-2">
          {SET_TYPE_ORDER.map((t) => (
            <button
              key={t}
              onClick={() => pickType(t)}
              className={`btn justify-start bg-surface-2 ${sheetSet?.type === t ? 'ring-2 ring-accent' : ''}`}
            >
              <span className={`w-6 text-center font-bold ${SET_TYPES[t].color}`}>{SET_TYPES[t].short || '#'}</span>
              {SET_TYPES[t].label}
            </button>
          ))}
          <button
            onClick={() => {
              if (sheetSet) void deleteSet(sheetSet.id);
              close();
            }}
            className="btn btn-danger mt-2 justify-start"
          >
            <Trash2 size={20} /> Eliminar serie
          </button>
        </div>
      </BottomSheet>

      {/* RPE */}
      <BottomSheet open={sheet?.kind === 'rpe'} onClose={close} title="RPE">
        <div className="grid grid-cols-3 gap-2 pb-2">
          {RPE_VALUES.map((v) => (
            <button
              key={v}
              onClick={() => pickRpe(v)}
              className={`flex h-16 flex-col items-center justify-center rounded-xl ${
                sheetSet?.rpe === v ? 'bg-accent text-accent-fg' : 'bg-surface-2'
              }`}
            >
              <span className="text-xl font-bold tabular-nums">{fmtNum(v)}</span>
              <span className="text-[11px] opacity-70">RIR {fmtNum(rirFromRpe(v))}</span>
            </button>
          ))}
          <button onClick={() => pickRpe(undefined)} className="btn btn-ghost col-span-3 mt-1">
            Sin RPE
          </button>
        </div>
      </BottomSheet>

      {/* Menú del ejercicio */}
      <BottomSheet open={sheet?.kind === 'menu'} onClose={close} title={exercise.name}>
        <div className="flex flex-col gap-2 pb-2">
          <button
            disabled={isFirst}
            onClick={() => {
              void moveExercise(workoutId, exercise.id, -1);
              close();
            }}
            className="btn btn-ghost justify-start"
          >
            <ArrowUp size={20} /> Mover arriba
          </button>
          <button
            disabled={isLast}
            onClick={() => {
              void moveExercise(workoutId, exercise.id, 1);
              close();
            }}
            className="btn btn-ghost justify-start"
          >
            <ArrowDown size={20} /> Mover abajo
          </button>
          <button onClick={() => setSheet({ kind: 'note' })} className="btn btn-ghost justify-start">
            <StickyNote size={20} /> {note ? 'Editar nota' : 'Agregar nota'}
          </button>
          <button onClick={() => setSheet({ kind: 'replace' })} className="btn btn-ghost justify-start">
            <Replace size={20} /> Reemplazar ejercicio
          </button>
          <button onClick={() => setSheet({ kind: 'edit' })} className="btn btn-ghost justify-start">
            <Pencil size={20} /> Editar ejercicio
          </button>
          <button onClick={() => setSheet({ kind: 'progression' })} className="btn btn-ghost justify-start">
            <TrendingUp size={20} /> Progresión: {RULE_LABELS[exercise.progression?.kind ?? 'auto'].label}
          </button>
          <button
            disabled={isLast}
            onClick={() => {
              void toggleSupersetWithNext(workoutId, exercise.id);
              close();
            }}
            className="btn btn-ghost justify-start"
          >
            {linkedWithNext ? <Link2Off size={20} /> : <Link2 size={20} />}
            {linkedWithNext ? 'Separar de la superserie' : 'Superserie con el siguiente'}
          </button>
          <button
            onClick={() => {
              close();
              setConfirmRemove(true);
            }}
            className="btn btn-danger justify-start"
          >
            <Trash2 size={20} /> Quitar ejercicio
          </button>
        </div>
      </BottomSheet>

      <ProgressionSheet open={sheet?.kind === 'progression'} onClose={close} exercise={exercise} />

      <NoteSheet
        open={sheet?.kind === 'note'}
        onClose={close}
        title={`Nota · ${exercise.name}`}
        initial={note}
        onSave={(t) => void setExerciseNote(workoutId, exercise.id, t)}
      />

      <ExercisePicker
        open={sheet?.kind === 'replace'}
        onClose={close}
        disabledIds={exerciseOrder}
        title={`Reemplazar ${exercise.name} por…`}
        onSelect={(id) => {
          void replaceExerciseInWorkout(workoutId, exercise.id, id);
          close();
        }}
      />

      <ExerciseForm open={sheet?.kind === 'edit'} exercise={exercise} onClose={close} />

      <Stopwatch
        open={sheet?.kind === 'stopwatch'}
        onClose={close}
        onUse={(sec) => {
          const target = sets.find((s) => s.completedAt == null);
          if (target) void updateSet(target.id, { reps: sec });
          close();
        }}
      />

      <PlateCalculator
        open={sheet?.kind === 'plates'}
        onClose={close}
        initialWeight={plateWeight}
        barWeight={exercise.barWeight ?? 20}
      />

      <ConfirmDialog
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title="¿Quitar ejercicio?"
        message={`Se eliminarán las ${sets.length} series de ${exercise.name} de esta sesión.`}
        confirmLabel="Quitar"
        danger
        onConfirm={() => void removeExercise(workoutId, exercise.id)}
      />
    </section>
  );
}
