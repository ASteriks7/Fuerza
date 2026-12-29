import { useEffect, useState } from 'react';
import type { Exercise, ProgressionKind, ProgressionRule } from '../../db/types';
import { db } from '../../db/schema';
import { BILBO_MIN_REPS, RULE_DEFAULTS, RULE_LABELS } from '../../domain/progressionRules';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { NumInput } from '../../components/ui/NumInput';
import { RPE_VALUES } from '../../domain/e1rm';
import { fmtNum } from '../../lib/format';

const KINDS: ProgressionKind[] = ['auto', 'linear', 'double', 'volume', 'amrap', 'bilbo', 'manual'];

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-sm font-semibold">{label}</span>
      <span className="w-24 shrink-0">{children}</span>
    </label>
  );
}

/** Editor de la regla de progresión de un ejercicio. */
export function ProgressionSheet({ open, onClose, exercise }: { open: boolean; onClose: () => void; exercise: Exercise }) {
  const [rule, setRule] = useState<ProgressionRule>({ kind: 'auto' });
  useEffect(() => {
    if (open) setRule(exercise.progression ?? { kind: 'auto' });
  }, [open, exercise.progression]);

  const patch = (p: Partial<ProgressionRule>) => setRule((r) => ({ ...r, ...p }));
  const k = rule.kind;
  const usesRange = k === 'double' || k === 'amrap';
  const usesHigh = usesRange || k === 'volume';
  const usesFails = k === 'linear' || k === 'double' || k === 'volume' || k === 'amrap';
  const custom = k !== 'auto' && k !== 'manual';

  const save = async () => {
    const clean: ProgressionRule = { kind: k };
    if (custom) {
      if (usesRange) clean.low = rule.low ?? RULE_DEFAULTS.low;
      if (usesHigh) clean.high = Math.max(rule.high ?? RULE_DEFAULTS.high, clean.low ?? 1);
      if (k === 'volume') {
        clean.sets = rule.sets ?? RULE_DEFAULTS.sets;
        clean.maxSets = Math.max(rule.maxSets ?? RULE_DEFAULTS.maxSets, clean.sets);
      }
      if (usesFails) {
        clean.fails = rule.fails ?? RULE_DEFAULTS.fails;
        clean.deloadPct = rule.deloadPct ?? RULE_DEFAULTS.deloadPct;
      }
      if (k === 'bilbo') clean.low = rule.low ?? BILBO_MIN_REPS;
      if (rule.maxRpe != null && k !== 'bilbo') clean.maxRpe = rule.maxRpe;
    }
    if (k !== 'manual' && rule.increment != null && rule.increment > 0) clean.increment = rule.increment;
    await db.exercises.update(exercise.id, { progression: k === 'auto' && clean.increment == null ? undefined : clean });
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={onClose} title={`Progresión · ${exercise.name}`}>
      <div className="flex flex-col gap-4 overflow-y-auto px-4 pb-2">
        <div className="grid grid-cols-2 gap-2">
          {KINDS.map((kind) => (
            <button
              key={kind}
              onClick={() => patch({ kind })}
              className={`h-11 rounded-xl text-sm font-bold ${k === kind ? 'bg-accent text-accent-fg' : 'bg-surface-2'}`}
            >
              {RULE_LABELS[kind].label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted">{RULE_LABELS[k].hint}</p>

        {custom && (
          <div className="flex flex-col gap-2">
            {usesRange && (
              <Field label="Reps mínimas">
                <NumInput integer value={rule.low ?? RULE_DEFAULTS.low} onCommit={(v) => patch({ low: v })} ariaLabel="Reps mínimas" />
              </Field>
            )}
            {usesHigh && (
              <Field label={k === 'volume' ? 'Reps objetivo' : 'Reps máximas'}>
                <NumInput integer value={rule.high ?? RULE_DEFAULTS.high} onCommit={(v) => patch({ high: v })} ariaLabel="Reps máximas" />
              </Field>
            )}
            {k === 'volume' && (
              <>
                <Field label="Series base">
                  <NumInput integer value={rule.sets ?? RULE_DEFAULTS.sets} onCommit={(v) => patch({ sets: v })} ariaLabel="Series base" />
                </Field>
                <Field label="Máximo de series">
                  <NumInput integer value={rule.maxSets ?? RULE_DEFAULTS.maxSets} onCommit={(v) => patch({ maxSets: v })} ariaLabel="Máximo de series" />
                </Field>
              </>
            )}
            {usesFails && (
              <>
                <Field label="Fallos antes de descargar">
                  <NumInput integer value={rule.fails ?? RULE_DEFAULTS.fails} onCommit={(v) => patch({ fails: v })} ariaLabel="Fallos antes de descargar" />
                </Field>
                <Field label="Descarga (%)">
                  <NumInput integer value={rule.deloadPct ?? RULE_DEFAULTS.deloadPct} onCommit={(v) => patch({ deloadPct: v })} ariaLabel="Porcentaje de descarga" />
                </Field>
              </>
            )}
            {k === 'bilbo' && (
              <Field label="Reps mínimas para subir">
                <NumInput integer value={rule.low ?? BILBO_MIN_REPS} onCommit={(v) => patch({ low: v })} ariaLabel="Reps mínimas para subir" />
              </Field>
            )}
            {k !== 'bilbo' && (
            <div className="flex flex-col gap-1">
              <span className="text-sm font-semibold">Tope de RPE (no subir si se pasa)</span>
              <div className="flex flex-wrap gap-1">
                <button onClick={() => patch({ maxRpe: undefined })} className={`h-9 rounded-lg px-3 text-sm font-semibold ${rule.maxRpe == null ? 'bg-accent text-accent-fg' : 'bg-surface-2'}`}>
                  Sin tope
                </button>
                {RPE_VALUES.filter((v) => v >= 7).map((v) => (
                  <button key={v} onClick={() => patch({ maxRpe: v })} className={`h-9 rounded-lg px-3 text-sm font-semibold tabular-nums ${rule.maxRpe === v ? 'bg-accent text-accent-fg' : 'bg-surface-2'}`}>
                    {fmtNum(v)}
                  </button>
                ))}
              </div>
            </div>
            )}
          </div>
        )}

        {k !== 'manual' && (
          <Field label="Subida de peso (kg)">
            <NumInput value={rule.increment} placeholder="Ajustes" onCommit={(v) => patch({ increment: v })} ariaLabel="Subida de peso en kg" />
          </Field>
        )}

        <button onClick={() => void save()} className="btn btn-primary">
          Guardar
        </button>
      </div>
    </BottomSheet>
  );
}
