import { useRef, useState } from 'react';
import { CheckCircle2, FileDown, FileUp, FolderOpen, NotebookPen, RefreshCw, TriangleAlert } from 'lucide-react';
import { saveSetting, useSettings } from '../../db/settings';
import { exportHistoryCsv, importHistory, planHistoryImport, type ImportPlan } from '../../db/historyIO';
import { FORMAT_LABELS, parseHistoryCsv, type HistoryParse } from '../../domain/historyImport';
import { shareFile } from '../../lib/share';
import { folderSupported, pickFolder } from '../../lib/folder';
import { BACKUP_FILE, exportAllNow, useExportStatus } from '../../lib/autoExport';
import { Toggle } from '../../components/ui/Toggle';
import { BottomSheet } from '../../components/ui/BottomSheet';

const dateFmt = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Exportar/importar historial (CSV) y exportación automática a una carpeta (Obsidian). */
export function DataSection({ onMessage }: { onMessage: (m: { text: string; error?: boolean }) => void }) {
  const s = useSettings();
  const status = useExportStatus();
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ parsed: HistoryParse; plan: ImportPlan; lbs: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const exportCsv = async () => {
    const { csv, workouts } = await exportHistoryCsv();
    await shareFile(`fuerza-historial-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv', 'Historial de Fuerza');
    onMessage({ text: `Historial exportado (${workouts} entrenamientos).` });
  };

  const load = async (text: string, lbs: boolean) => {
    const parsed = parseHistoryCsv(text, { lbs });
    if (!parsed.workouts.length) throw new Error('No encontré entrenamientos en el archivo.');
    setPreview({ parsed, plan: await planHistoryImport(parsed), lbs, text });
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      await load(await file.text(), false);
    } catch (e) {
      onMessage({ text: (e as Error).message, error: true });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const doImport = async () => {
    if (!preview) return;
    setBusy('import');
    try {
      const r = await importHistory(preview.parsed, preview.plan);
      onMessage({
        text: `Importados ${r.workouts} entrenamientos y ${r.sets} series${r.created ? ` (${r.created} ejercicios nuevos)` : ''}.`,
      });
      setPreview(null);
    } catch (e) {
      onMessage({ text: (e as Error).message, error: true });
    } finally {
      setBusy(null);
    }
  };

  const chooseFolder = async () => {
    try {
      const f = await pickFolder();
      if (f) await saveSetting('exportFolder', f);
    } catch (e) {
      onMessage({ text: (e as Error).message, error: true });
    }
  };

  const exportAll = async () => {
    setBusy('all');
    try {
      const n = await exportAllNow();
      onMessage({ text: s.exportNotes ? `Listo: ${n} notas escritas en “${s.exportFolder?.name}”.` : 'Copia escrita en la carpeta.' });
    } catch (e) {
      onMessage({ text: (e as Error).message, error: true });
    } finally {
      setBusy(null);
    }
  };

  const range = preview && {
    from: preview.parsed.workouts[0].startedAt,
    to: preview.parsed.workouts.at(-1)!.startedAt,
    sets: preview.parsed.workouts.reduce((t, w) => t + w.sets.length, 0),
  };
  const plainWeight = preview && (preview.parsed.format === 'strong' || preview.parsed.format === 'fitnotes' || preview.parsed.format === 'generic');

  return (
    <>
      <section className="card flex flex-col gap-3 p-4">
        <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">Historial</h2>
        <button onClick={() => void exportCsv()} className="btn btn-ghost justify-start">
          <FileDown size={20} /> Exportar historial (CSV para Excel)
        </button>
        <button onClick={() => fileRef.current?.click()} className="btn btn-ghost justify-start">
          <FileUp size={20} /> Importar desde otra app (Strong, Hevy, FitNotes…)
        </button>
        <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
        <p className="text-xs text-muted">
          Importar solo agrega entrenamientos: no borra nada y salta los que ya tienes (misma fecha y hora).
        </p>
      </section>

      <section className="card flex flex-col gap-1 px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-muted uppercase">
          <NotebookPen size={16} /> Obsidian y copia automática
        </h2>
        {!folderSupported ? (
          <p className="py-2 text-sm text-muted">
            Disponible en la app de Android: elige una carpeta (por ejemplo, tu bóveda de Obsidian) y cada entrenamiento se guarda ahí
            como nota Markdown al terminarlo.
          </p>
        ) : (
          <>
            <p className="pb-1 text-sm text-muted">
              Al terminar cada entrenamiento se escribe una nota Markdown con propiedades (fecha, volumen, series…) y una copia de seguridad
              siempre al día. Elige tu bóveda de Obsidian o una carpeta que sincronices.
            </p>
            <button onClick={() => void chooseFolder()} className="flex min-h-14 items-center gap-3 rounded-xl bg-surface-2 px-3 text-left">
              <FolderOpen size={22} className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{s.exportFolder ? s.exportFolder.name : 'Elegir carpeta'}</span>
                <span className="block text-xs text-muted">{s.exportFolder ? 'Toca para cambiarla' : 'Ninguna carpeta elegida'}</span>
              </span>
            </button>
            {s.exportFolder && (
              <>
                <Toggle
                  label="Nota por entrenamiento"
                  hint={`En ${s.notesPath}/`}
                  checked={s.exportNotes}
                  onChange={(v) => saveSetting('exportNotes', v)}
                />
                {s.exportNotes && (
                  <label className="flex items-center gap-2 pb-2">
                    <span className="shrink-0 text-sm text-muted">Subcarpeta</span>
                    <input
                      defaultValue={s.notesPath}
                      onBlur={(e) => {
                        const v = e.target.value.trim().replace(/^\/+|\/+$/g, '') || 'Fuerza/Entrenamientos';
                        if (v !== s.notesPath) void saveSetting('notesPath', v);
                      }}
                      className="field h-10 flex-1 text-sm"
                      aria-label="Subcarpeta de las notas"
                    />
                  </label>
                )}
                <Toggle
                  label="Copia de seguridad"
                  hint={`${BACKUP_FILE} (sin fotos). La puede leer el servidor MCP.`}
                  checked={s.exportBackup}
                  onChange={(v) => saveSetting('exportBackup', v)}
                />
                <button onClick={() => void exportAll()} disabled={busy === 'all'} className="btn btn-ghost my-1">
                  <RefreshCw size={18} className={busy === 'all' ? 'animate-spin' : ''} /> Exportar todo el historial ahora
                </button>
                {status.error ? (
                  <p className="flex items-start gap-2 pb-1 text-xs text-danger">
                    <TriangleAlert size={14} className="mt-0.5 shrink-0" /> {status.error}
                  </p>
                ) : status.at ? (
                  <p className="flex items-center gap-2 pb-1 text-xs text-muted">
                    <CheckCircle2 size={14} className="text-ok" /> Última exportación: {timeFmt.format(status.at)}
                  </p>
                ) : null}
              </>
            )}
          </>
        )}
      </section>

      <BottomSheet open={!!preview} onClose={() => setPreview(null)} title="Importar historial" full>
        {preview && range && (
          <div className="flex min-h-0 flex-1 flex-col gap-3 px-4">
            <div className="rounded-xl bg-surface-2 p-3 text-sm">
              <p>
                Formato: <b>{FORMAT_LABELS[preview.parsed.format]}</b>
              </p>
              <p>
                <b>{preview.parsed.workouts.length}</b> entrenamientos · <b>{range.sets}</b> series · {dateFmt.format(range.from)} – {dateFmt.format(range.to)}
              </p>
              {preview.plan.duplicates > 0 && <p className="text-muted">Se saltarán {preview.plan.duplicates} que ya tienes.</p>}
              {preview.parsed.skipped > 0 && <p className="text-muted">{preview.parsed.skipped} filas sin datos se ignoran.</p>}
            </div>
            {plainWeight && (
              <div className="flex items-center gap-2 text-sm">
                <span className="flex-1 text-muted">Los pesos del archivo están en</span>
                {(['kg', 'lb'] as const).map((u) => (
                  <button
                    key={u}
                    onClick={() => void load(preview.text, u === 'lb')}
                    className={`h-9 rounded-lg px-3 font-semibold ${preview.lbs === (u === 'lb') ? 'bg-accent text-accent-fg' : 'bg-surface-2'}`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            )}
            <h3 className="text-xs font-semibold tracking-wider text-muted uppercase">Ejercicios ({preview.plan.mapping.length})</h3>
            <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
              {preview.plan.mapping.map((m) => (
                <li key={m.raw} className="flex items-center gap-2 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate text-muted">{m.raw}</span>
                  <span className="text-muted">→</span>
                  <span className={`min-w-0 flex-1 truncate font-semibold ${m.isNew ? 'text-top' : m.fuzzy ? 'text-amber-300' : ''}`}>
                    {m.name}
                    {m.isNew ? ' (nuevo)' : m.fuzzy ? ' (≈)' : ''}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted">
              <span className="text-amber-300">≈</span> coincidencia aproximada · <span className="text-top">nuevo</span> se creará como ejercicio
              propio (puedes editarlo después).
            </p>
            <button onClick={() => void doImport()} disabled={busy === 'import'} className="btn btn-primary">
              {busy === 'import' ? 'Importando…' : 'Importar'}
            </button>
          </div>
        )}
      </BottomSheet>
    </>
  );
}
