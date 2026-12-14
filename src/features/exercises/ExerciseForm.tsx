import { useEffect, useState } from 'react';
import { estimate1RM } from '../../domain/e1rm';
import { db } from '../../db/schema';
import type { Equipment, Exercise, ExerciseCategory, Measure, Muscle, MuscleMap } from '../../db/types';
import { parseNum } from '../../lib/format';
import { CATEGORY_LABELS, EQUIPMENT_LABELS, MUSCLE_LABELS, MUSCLES } from '../../lib/labels';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { ProgressionSheet } from './ProgressionSheet';
import { RULE_LABELS } from '../../domain/progressionRules';
import { builtInGuide, safeUrl } from '../../domain/exerciseGuides';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Si se pasa, edita; si no, crea. */
  exercise?: Exercise;
  initialName?: string;
  onSaved?: (id: number) => void;
}

const CATEGORIES = Object.keys(CATEGORY_LABELS) as ExerciseCategory[];
const EQUIPMENT = Object.keys(EQUIPMENT_LABELS) as Equipment[];

/** ninguno → principal → secundario → ninguno */
function cycleMuscle(cur: MuscleMap, mu: Muscle): MuscleMap {
  const primary = cur.primary.filter((x) => x !== mu);
  const secondary = cur.secondary.filter((x) => x !== mu);
  if (cur.primary.includes(mu)) return { primary, secondary: [...secondary, mu] };
  if (cur.secondary.includes(mu)) return { primary, secondary };
  return { primary: [...primary, mu], secondary };
}

export function ExerciseForm({ open, onClose, exercise, initialName = '', onSaved }: Props) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ExerciseCategory>('squat');
  const [equipment, setEquipment] = useState<Equipment>('barbell');
  const [bar, setBar] = useState('20');
  const [muscles, setMuscles] = useState<MuscleMap>({ primary: [], secondary: [] });
  const [howTo, setHowTo] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [measure, setMeasure] = useState<Measure>('reps');
  const [ruleOpen, setRuleOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(exercise?.name ?? initialName);
    setCategory(exercise?.category ?? 'squat');
    setEquipment(exercise?.equipment ?? 'barbell');
    setBar(String(exercise?.barWeight ?? 20));
    setMuscles(exercise?.muscles ?? { primary: [], secondary: [] });
    setHowTo(exercise?.howTo ?? '');
    setVideoUrl(exercise?.videoUrl ?? '');
    setMeasure(exercise?.measure ?? 'reps');
  }, [open, exercise, initialName]);

  const urlOk = !videoUrl.trim() || !!safeUrl(videoUrl);
  const valid = name.trim().length > 0 && urlOk;

  const save = async () => {
    if (!valid) return;
    const data = {
      name: name.trim(),
      category,
      equipment,
      barWeight: equipment === 'barbell' ? (parseNum(bar) ?? 20) : undefined,
      muscles: muscles.primary.length || muscles.secondary.length ? muscles : undefined,
      howTo: howTo.trim() || undefined,
      videoUrl: safeUrl(videoUrl),
      measure: measure === 'reps' ? undefined : measure,
    };
    let id: number;
    if (exercise) {
      await db.exercises.update(exercise.id, data);
      id = exercise.id;
      // Cambió la unidad: las series ya registradas pasan a la nueva (o vuelven a repeticiones).
      if ((exercise.measure ?? 'reps') !== measure) {
        const unit = measure === 'time' ? 's' : measure === 'distance' ? 'm' : undefined;
        await db.sets
          .where('exerciseId')
          .equals(id)
          .modify((st) => {
            if (unit) {
              st.unit = unit;
              delete st.e1rm;
            } else {
              delete st.unit;
              if (st.completedAt) st.e1rm = estimate1RM(st.weight, st.reps, st.rpe) || undefined;
            }
          });
      }
    } else {
      id = await db.exercises.add({ ...data, isCustom: true, archived: 0 });
    }
    onSaved?.(id);
    onClose();
  };

  const hide = async () => {
    if (!exercise) return;
    // Se archiva en lugar de borrar: el historial sigue referenciándolo.
    await db.exercises.update(exercise.id, { archived: 1 });
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={onClose} title={exercise ? 'Editar ejercicio' : 'Nuevo ejercicio'}>
      <div className="flex flex-col gap-4 pb-2">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-muted">Nombre</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="field" autoFocus={!exercise} />
        </label>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-muted">Grupo</span>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button key={c} className="chip" data-active={category === c} onClick={() => setCategory(c)}>
                {CATEGORY_LABELS[c]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-muted">Equipo</span>
          <div className="flex flex-wrap gap-2">
            {EQUIPMENT.map((e) => (
              <button key={e} className="chip" data-active={equipment === e} onClick={() => setEquipment(e)}>
                {EQUIPMENT_LABELS[e]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-muted">
            Músculos · toca para cambiar: <b className="text-accent">principal</b> → <b className="text-fg">secundario</b> → ninguno
          </span>
          <div className="flex flex-wrap gap-2">
            {MUSCLES.map((mu) => {
              const role = muscles.primary.includes(mu) ? 'primary' : muscles.secondary.includes(mu) ? 'secondary' : null;
              return (
                <button
                  key={mu}
                  onClick={() => setMuscles((cur) => cycleMuscle(cur, mu))}
                  className={`h-10 rounded-full border px-3 text-sm font-semibold ${
                    role === 'primary'
                      ? 'border-accent bg-accent text-accent-fg'
                      : role === 'secondary'
                        ? 'border-accent text-fg'
                        : 'border-line text-muted'
                  }`}
                  aria-label={`${MUSCLE_LABELS[mu]}: ${role === 'primary' ? 'principal' : role === 'secondary' ? 'secundario' : 'no trabaja'}`}
                >
                  {MUSCLE_LABELS[mu]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-muted">Se registra en</span>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['reps', 'Repeticiones'],
                ['time', 'Segundos (planchas, isométricos)'],
                ['distance', 'Metros (paseos)'],
              ] as const
            ).map(([k, label]) => (
              <button key={k} className="chip" data-active={measure === k} onClick={() => setMeasure(k)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {equipment === 'barbell' && (
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-muted">Peso de la barra (kg)</span>
            <input value={bar} onChange={(e) => setBar(e.target.value)} inputMode="decimal" className="field" />
          </label>
        )}

        {exercise && (
          <button onClick={() => setRuleOpen(true)} className="flex min-h-12 items-center justify-between rounded-xl bg-surface-2 px-3 text-left">
            <span>
              <span className="block text-sm font-semibold">Progresión de cargas</span>
              <span className="block text-xs text-muted">{RULE_LABELS[exercise.progression?.kind ?? 'auto'].label}</span>
            </span>
            <span className="text-sm font-semibold text-accent">Cambiar</span>
          </button>
        )}

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-muted">Cómo se hace (opcional)</span>
          <textarea
            value={howTo}
            onChange={(e) => setHowTo(e.target.value)}
            rows={3}
            maxLength={600}
            className="field h-auto py-2"
            placeholder={builtInGuide(name) ? 'Si lo dejas vacío se usa la explicación integrada' : 'Una explicación breve para ti'}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-muted">Enlace a video o imagen (opcional)</span>
          <input
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            inputMode="url"
            autoCapitalize="none"
            className="field"
            placeholder="https://…"
          />
          {!urlOk && <span className="text-xs text-danger">El enlace debe empezar por http o https.</span>}
        </label>

        <button onClick={save} disabled={!valid} className="btn btn-primary w-full">
          Guardar
        </button>
        {exercise && (
          <button onClick={hide} className="btn btn-danger w-full">
            Ocultar de la biblioteca
          </button>
        )}
      </div>
      {exercise && <ProgressionSheet open={ruleOpen} onClose={() => setRuleOpen(false)} exercise={exercise} />}
    </BottomSheet>
  );
}
