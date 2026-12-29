import { useRef, useState } from 'react';
import { Disc3, Download, Minus, Plus, ShieldCheck, Timer, Upload, Volume2 } from 'lucide-react';
import { ALL_PLATES, saveSetting, useSettings, type AppSettings } from '../../db/settings';
import { downloadJson, exportBackup, importBackup, parseBackup, type Backup } from '../../db/backup';
import { beep, isNativeApp, notificationsSupported, requestNotifyPermission, unlockAudio, vibrate, VIBRATE_REST_DONE } from '../../lib/alerts';
import { fmtClock, fmtNum } from '../../lib/format';
import { Toggle } from '../../components/ui/Toggle';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { CloudSection } from './CloudSection';
import { DataSection } from './DataSection';
import { PlacesSection } from './PlacesSection';
import { speak } from '../../lib/voice';

export function SettingsPage() {
  const s = useSettings();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);

  const toggleNotify = async (on: boolean) => {
    if (!on) return saveSetting('restNotify', false);
    const granted = await requestNotifyPermission();
    await saveSetting('restNotify', granted);
    if (!granted) {
      setMsg({
        text: 'Permiso de notificaciones denegado. Actívalo en los ajustes del navegador para esta app.',
        error: true,
      });
    }
  };

  const doExport = async () => {
    const data = await exportBackup();
    downloadJson(data, `fuerza-respaldo-${new Date().toISOString().slice(0, 10)}.json`);
    setMsg({ text: `Respaldo exportado (${data.tables.workouts.length} entrenamientos).` });
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPending(parseBackup(await file.text()));
    } catch (e) {
      setMsg({ text: (e as Error).message, error: true });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-4 px-4 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <h1 className="page-title">Ajustes</h1>

      <section className="card px-4 py-2">
        <h2 className="settings-title pt-2">
          <Timer /> Descanso y avisos
        </h2>
        <Stepper label="Series efectivas" k="restWorkingSec" value={s.restWorkingSec} />
        <Stepper label="Calentamiento" k="restWarmupSec" value={s.restWarmupSec} />
        <Toggle label="Sonido" checked={s.restSound} onChange={(v) => saveSetting('restSound', v)} />
        <Toggle label="Vibración" checked={s.restVibrate} onChange={(v) => saveSetting('restVibrate', v)} />
        {notificationsSupported() && (
          <Toggle
            label="Notificación con pantalla bloqueada"
            hint="Avisa aunque la app esté en segundo plano"
            checked={s.restNotify}
            onChange={toggleNotify}
          />
        )}
        <Toggle
          label="Voz que guía el descanso"
          hint="Avisa a falta de 10 s y dice la siguiente serie (peso y reps)."
          checked={s.voiceCoach}
          onChange={(v) => {
            void saveSetting('voiceCoach', v);
            if (v) speak('Voz activada');
          }}
        />
        {isNativeApp && (
          <Toggle
            label="Notificación de entrenamiento en curso"
            hint="Fija en la barra de notificaciones mientras entrenas (necesita permiso de notificaciones)."
            checked={s.workoutNotification}
            onChange={(v) => saveSetting('workoutNotification', v)}
          />
        )}
        <Stepper label="Mini descanso (rest-pause, cluster)" k="restMiniSec" value={s.restMiniSec} step={5} min={5} />
        <Toggle
          label="Mantener pantalla encendida"
          hint="Durante el entrenamiento. El temporizador es más fiable así."
          checked={s.keepScreenOn}
          onChange={(v) => saveSetting('keepScreenOn', v)}
        />
        <button
          onClick={() => {
            unlockAudio();
            beep();
            vibrate(VIBRATE_REST_DONE);
          }}
          className="btn btn-ghost my-2 w-full"
        >
          <Volume2 size={20} /> Probar alerta
        </button>
      </section>

      <section className="card flex flex-col gap-3 p-4">
        <h2 className="settings-title">
          <Disc3 /> Discos y cargas
        </h2>
        <div className="flex flex-col gap-2">
          <span className="font-medium">Discos disponibles</span>
          <div className="flex flex-wrap gap-2">
            {ALL_PLATES.map((p) => {
              const on = s.availablePlates.includes(p);
              return (
                <button
                  key={p}
                  className="chip h-11 min-w-14 justify-center text-base"
                  data-active={on}
                  onClick={() =>
                    saveSetting(
                      'availablePlates',
                      on ? s.availablePlates.filter((x) => x !== p) : [...s.availablePlates, p],
                    )
                  }
                >
                  {fmtNum(p)}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-medium">Redondeo de cargas por %1RM</span>
          <div className="flex gap-2">
            {[1.25, 2.5, 5].map((inc) => (
              <button
                key={inc}
                className="chip h-11 min-w-16 justify-center text-base"
                data-active={s.loadIncrement === inc}
                onClick={() => saveSetting('loadIncrement', inc)}
              >
                {fmtNum(inc)} kg
              </button>
            ))}
          </div>
        </div>
      </section>

      <PlacesSection />

      <CloudSection />

      <section className="card flex flex-col gap-2 p-4">
        <h2 className="settings-title">
          <ShieldCheck /> Copia de seguridad
        </h2>
        <p className="text-sm text-muted">
          Tus datos viven en este dispositivo (y en la nube si activas la sincronización). Exporta un respaldo de vez en cuando.
        </p>
        <button onClick={doExport} className="btn btn-ghost w-full">
          <Download size={20} /> Exportar JSON
        </button>
        <button onClick={() => fileRef.current?.click()} className="btn btn-ghost w-full">
          <Upload size={20} /> Importar JSON
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </section>

      <DataSection onMessage={setMsg} />

      {msg && (
        <p role="status" className={`sticky bottom-24 rounded-xl bg-surface-2 p-3 text-sm shadow-lg ${msg.error ? 'text-danger' : 'text-ok'}`}>
          {msg.text}
        </p>
      )}

      <p className="pb-4 text-center text-xs text-muted">Fuerza · v0.8.0</p>

      <ConfirmDialog
        open={pending !== null}
        onClose={() => setPending(null)}
        title="¿Reemplazar todos los datos?"
        message={
          pending
            ? `El respaldo del ${new Date(pending.exportedAt).toLocaleDateString('es')} contiene ${pending.tables.workouts.length} entrenamientos. Se borrará todo lo que hay ahora en este dispositivo.`
            : undefined
        }
        confirmLabel="Reemplazar"
        danger
        onConfirm={async () => {
          if (!pending) return;
          try {
            await importBackup(pending);
            setMsg({ text: 'Respaldo importado correctamente.' });
          } catch (e) {
            setMsg({ text: `No se pudo importar: ${(e as Error).message}`, error: true });
          }
        }}
      />
    </div>
  );
}

type SecKey = { [K in keyof AppSettings]-?: AppSettings[K] extends number ? K : never }[keyof AppSettings];

function Stepper({ label, k, value, step = 15, min = 15 }: { label: string; k: SecKey; value: number; step?: number; min?: number }) {
  const set = (v: number) => saveSetting(k, Math.min(900, Math.max(min, v)));
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 py-2">
      <span className="font-medium">{label}</span>
      <div className="flex items-center gap-2">
        <button onClick={() => set(value - step)} className="btn btn-ghost size-11 px-0" aria-label={`Menos ${step} segundos`}>
          <Minus size={18} />
        </button>
        <span className="w-14 text-center text-lg font-bold tabular-nums">{fmtClock(value)}</span>
        <button onClick={() => set(value + step)} className="btn btn-ghost size-11 px-0" aria-label={`Más ${step} segundos`}>
          <Plus size={18} />
        </button>
      </div>
    </div>
  );
}
