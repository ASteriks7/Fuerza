import { LocalNotifications } from '@capacitor/local-notifications';
import { isNativeApp } from './alerts';

// APK: notificación fija (no se puede deslizar) mientras hay un entrenamiento en curso.
// Tocarla abre la app. Se actualiza al completar series y se quita al terminar.

const ID = 2;
const CHANNEL = 'workout';
let channelReady = false;
let last = '';

async function ensureChannel() {
  if (channelReady) return;
  await LocalNotifications.createChannel({
    id: CHANNEL,
    name: 'Entrenamiento en curso',
    description: 'Muestra el entrenamiento activo mientras entrenas',
    importance: 2, // baja: sin sonido ni vibración
    visibility: 1,
    vibration: false,
  });
  channelReady = true;
}

export async function showWorkoutNotification(title: string, body: string): Promise<void> {
  if (!isNativeApp) return;
  const key = `${title}|${body}`;
  if (key === last) return;
  try {
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
    await ensureChannel();
    await LocalNotifications.schedule({
      notifications: [{ id: ID, title, body, channelId: CHANNEL, ongoing: true, autoCancel: false, smallIcon: 'ic_stat_rest' }],
    });
    last = key;
  } catch {
    /* sin permiso o sin soporte */
  }
}

export async function clearWorkoutNotification(): Promise<void> {
  if (!isNativeApp || !last) return;
  last = '';
  try {
    await LocalNotifications.cancel({ notifications: [{ id: ID }] });
  } catch {
    /* nada */
  }
}
