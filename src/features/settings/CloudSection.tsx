import { useState } from 'react';
import { Cloud, CloudDownload, CloudUpload, LogOut, RefreshCw } from 'lucide-react';
import { Toggle } from '../../components/ui/Toggle';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { resolveConflict, setCloudEnabled, signOutAndDisable, syncNow } from '../../cloud/controller';
import { useCloud, type CloudStatus } from '../../cloud/state';

const fmtDate = (ms: number) =>
  new Date(ms).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function statusText(status: CloudStatus, message: string | undefined, lastSyncAt: number | null, dirty: boolean): string {
  switch (status) {
    case 'unconfigured':
      return 'Esta versión no tiene Firebase configurado: la app funciona solo en este dispositivo.';
    case 'off':
      return message ?? 'Apagada: tus datos viven solo en este dispositivo.';
    case 'signin':
      return message ?? 'Falta iniciar sesión con Google.';
    case 'syncing':
      return 'Sincronizando…';
    case 'offline':
      return 'Sin conexión. Se sincronizará solo cuando vuelva internet.';
    case 'conflict':
      return 'Hay cambios distintos aquí y en la nube. Elige cuál conservar.';
    case 'error':
      return message ?? 'No se pudo sincronizar.';
    case 'idle':
      return dirty
        ? 'Cambios pendientes: se subirán en unos segundos.'
        : lastSyncAt
          ? `Al día · última sincronización ${fmtDate(lastSyncAt)}`
          : 'Al día.';
  }
}

export function CloudSection() {
  const { p, status, message, user, conflict } = useCloud();
  const [confirm, setConfirm] = useState<'download' | 'upload' | null>(null);
  const busy = status === 'syncing';
  const configured = status !== 'unconfigured';

  return (
    <section className="card flex flex-col gap-2 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-muted uppercase">
        <Cloud size={16} /> Nube (Firebase)
      </h2>

      {configured && (
        <Toggle
          label="Sincronización automática"
          hint={user ? `Cuenta: ${user.email ?? user.name ?? 'Google'}` : 'Usa tu cuenta de Google. Apagada, la app es 100 % local.'}
          checked={p.enabled}
          onChange={(v) => void setCloudEnabled(v)}
        />
      )}

      <p className={`text-sm ${status === 'error' ? 'text-danger' : 'text-muted'}`}>
        {statusText(status, message, p.lastSyncAt, p.dirtyAt != null)}
      </p>

      {status === 'conflict' && conflict && (
        <div className="flex flex-col gap-2 rounded-2xl bg-surface-2 p-3">
          <p className="text-sm">
            <b>En la nube:</b> {conflict.remote.workouts} entrenamientos, subidos el {fmtDate(conflict.remote.updatedAt)}.
            <br />
            <b>En este dispositivo:</b> {conflict.localWorkouts} entrenamientos.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn btn-ghost" onClick={() => setConfirm('upload')}>
              Conservar este dispositivo
            </button>
            <button className="btn btn-ghost" onClick={() => setConfirm('download')}>
              Conservar la nube
            </button>
          </div>
        </div>
      )}

      {p.enabled && user && (
        <div className="grid grid-cols-1 gap-2 pt-1">
          <button className="btn btn-ghost w-full" disabled={busy} onClick={() => void syncNow()}>
            <RefreshCw size={20} /> Sincronizar ahora
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn btn-ghost" disabled={busy} onClick={() => setConfirm('upload')}>
              <CloudUpload size={20} /> Subir
            </button>
            <button className="btn btn-ghost" disabled={busy} onClick={() => setConfirm('download')}>
              <CloudDownload size={20} /> Descargar
            </button>
          </div>
          <button className="btn btn-ghost w-full" onClick={() => void signOutAndDisable()}>
            <LogOut size={20} /> Cerrar sesión y apagar
          </button>
        </div>
      )}

      <ConfirmDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === 'download' ? '¿Reemplazar los datos de este dispositivo?' : '¿Reemplazar la copia de la nube?'}
        message={
          confirm === 'download'
            ? 'Se borrará lo que hay ahora aquí y se usará la copia de la nube.'
            : 'La copia de la nube pasará a ser igual a lo que hay en este dispositivo.'
        }
        confirmLabel="Reemplazar"
        danger
        onConfirm={() => {
          void (status === 'conflict' ? resolveConflict(confirm === 'download' ? 'cloud' : 'device') : syncNow(confirm ?? undefined));
        }}
      />
    </section>
  );
}
