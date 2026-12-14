import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Copy } from 'lucide-react';
import { db } from '../../db/schema';
import { useSettings } from '../../db/settings';
import type { Equipment } from '../../db/types';
import { buildRoutinePrompt, type AiPromptInput } from '../../domain/aiPrompt';
import { weightAt } from '../../domain/body';
import { EQUIPMENT_LABELS } from '../../lib/labels';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { NumInput } from '../../components/ui/NumInput';

const ALL_EQ = Object.keys(EQUIPMENT_LABELS).filter((e) => e !== 'bodyweight') as Equipment[];
const GOALS = ['Fuerza máxima en sentadilla, banca y peso muerto', 'Hipertrofia (ganar músculo)', 'Fuerza e hipertrofia', 'Preparar una competición de powerlifting'];
const LEVELS: AiPromptInput['level'][] = ['principiante', 'intermedio', 'avanzado'];

/** Prepara un prompt para pedirle una rutina a una IA y pegar la respuesta en Importar → Texto. */
export function AiPromptSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { places, activePlace } = useSettings();
  const exercises = useLiveQuery(() => db.exercises.toArray(), []);
  const sets = useLiveQuery(() => db.sets.where('completedAt').above(Date.now() - 120 * 86_400_000).toArray(), []);
  const logs = useLiveQuery(() => db.bodyLogs.toArray(), []);
  const place = places.find((p) => p.id === activePlace);

  const [goal, setGoal] = useState(GOALS[0]);
  const [days, setDays] = useState<number | undefined>(4);
  const [minutes, setMinutes] = useState<number | undefined>(75);
  const [level, setLevel] = useState<AiPromptInput['level']>('intermedio');
  const [equipment, setEquipment] = useState<Equipment[]>(place?.equipment ?? ALL_EQ);
  const [notes, setNotes] = useState('');
  const [copied, setCopied] = useState(false);

  const maxes = useMemo(() => {
    const best = (slot: 'S' | 'B' | 'D') => {
      const ex = exercises?.find((e) => e.sbdSlot === slot && !e.archived);
      const v = Math.max(0, ...(sets ?? []).filter((s) => s.exerciseId === ex?.id && !s.unit).map((s) => s.e1rm ?? 0));
      return v || undefined;
    };
    return { squat: best('S'), bench: best('B'), deadlift: best('D') };
  }, [exercises, sets]);

  const prompt = buildRoutinePrompt({
    goal,
    daysPerWeek: days ?? 4,
    minutes: minutes ?? 75,
    level,
    equipment,
    maxes,
    bodyweight: logs ? weightAt(logs) : undefined,
    notes,
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
    } catch {
      /* sin portapapeles: el texto se puede seleccionar a mano */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Pedir rutina a una IA" full>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-2 [&>*]:shrink-0">
        <p className="text-sm text-muted">
          Copia este prompt, pégalo en Claude, ChatGPT u otra IA, y pega su respuesta en la pestaña <b className="text-fg">Texto</b>. La app no envía
          nada: tus datos solo salen si tú pegas el prompt.
        </p>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Objetivo</span>
          <div className="flex flex-wrap gap-2">
            {GOALS.map((g) => (
              <button key={g} className="chip" data-active={goal === g} onClick={() => setGoal(g)}>
                {g}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-center text-[11px] font-semibold text-muted">
            Días por semana
            <NumInput value={days} onCommit={setDays} integer ariaLabel="Días por semana" className="text-fg" />
          </label>
          <label className="text-center text-[11px] font-semibold text-muted">
            Minutos por sesión
            <NumInput value={minutes} onCommit={setMinutes} integer ariaLabel="Minutos por sesión" className="text-fg" />
          </label>
        </div>
        <div className="flex gap-1 rounded-xl bg-surface-2 p-1">
          {LEVELS.map((l) => (
            <button key={l} onClick={() => setLevel(l)} className={`h-9 flex-1 rounded-lg text-sm font-semibold capitalize ${level === l ? 'bg-surface text-fg' : 'text-muted'}`}>
              {l}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {ALL_EQ.map((e) => (
            <button
              key={e}
              className="chip"
              data-active={equipment.includes(e)}
              onClick={() => setEquipment((cur) => (cur.includes(e) ? cur.filter((x) => x !== e) : [...cur, e]))}
            >
              {EQUIPMENT_LABELS[e]}
            </button>
          ))}
        </div>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notas: lesiones, ejercicios que prefieres o evitas…"
          rows={2}
          className="field py-2 text-sm"
        />
        <pre className="max-h-48 overflow-y-auto rounded-xl bg-surface-2 p-3 text-xs whitespace-pre-wrap text-muted">{prompt}</pre>
        <button onClick={() => void copy()} className="btn btn-primary">
          {copied ? <Check size={20} /> : <Copy size={20} />} {copied ? 'Copiado' : 'Copiar prompt'}
        </button>
        <button
          onClick={() => {
            onClose();
            onDone();
          }}
          className="btn btn-ghost"
        >
          Ya tengo la respuesta: pegarla
        </button>
      </div>
    </BottomSheet>
  );
}
