import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { fmtSeconds } from '../../lib/format';

/** Cronómetro para series por tiempo (planchas, isométricos): al parar, pone los segundos en la serie. */
export function Stopwatch({ open, onClose, onUse }: { open: boolean; onClose: () => void; onUse: (sec: number) => void }) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [acc, setAcc] = useState(0);
  const [, tick] = useState(0);

  useEffect(() => {
    if (startedAt == null) return;
    const t = setInterval(() => tick((n) => n + 1), 200);
    return () => clearInterval(t);
  }, [startedAt]);

  const elapsed = Math.floor((acc + (startedAt != null ? Date.now() - startedAt : 0)) / 1000);
  const running = startedAt != null;
  const toggle = () => {
    if (running) {
      setAcc((a) => a + Date.now() - startedAt!);
      setStartedAt(null);
    } else setStartedAt(Date.now());
  };
  const reset = () => {
    setStartedAt(null);
    setAcc(0);
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Cronómetro">
      <div className="flex flex-col items-center gap-4 px-4 pb-2">
        <p className="text-7xl font-black tabular-nums" aria-live="polite">
          {fmtSeconds(elapsed).padStart(elapsed >= 60 ? 4 : 1, '0')}
          {elapsed < 60 && <span className="text-3xl text-muted"> s</span>}
        </p>
        <div className="grid w-full grid-cols-3 gap-2">
          <button onClick={reset} className="btn btn-ghost" aria-label="Reiniciar">
            <RotateCcw size={22} />
          </button>
          <button onClick={toggle} className="btn btn-primary" aria-label={running ? 'Pausar' : 'Empezar'}>
            {running ? <Pause size={24} /> : <Play size={24} />}
          </button>
          <button
            disabled={elapsed === 0}
            onClick={() => {
              onUse(elapsed);
              reset();
            }}
            className="btn bg-ok font-bold text-black"
          >
            Usar
          </button>
        </div>
        <p className="text-center text-xs text-muted">“Usar” pone el tiempo en la siguiente serie pendiente.</p>
      </div>
    </BottomSheet>
  );
}
