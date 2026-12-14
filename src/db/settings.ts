import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './schema';
import type { Equipment } from './types';

/** Lugar de entrenamiento con el equipo disponible (filtra la lista de ejercicios). */
export interface Place {
  id: string;
  name: string;
  equipment: Equipment[];
}

export interface AppSettings {
  /** Descanso tras series efectivas / top / back-off / fallo (s). */
  restWorkingSec: number;
  /** Descanso tras series de calentamiento (s). */
  restWarmupSec: number;
  /** Mini descanso de rest-pause y cluster (s). */
  restMiniSec: number;
  restSound: boolean;
  restVibrate: boolean;
  /** Notificación del sistema al terminar el descanso con la app en segundo plano. */
  restNotify: boolean;
  /** Wake lock durante el entrenamiento. */
  keepScreenOn: boolean;
  /** Discos disponibles (kg). Se asume cantidad ilimitada de pares. */
  availablePlates: number[];
  /** Redondeo de cargas calculadas por % (kg). */
  loadIncrement: number;
  /** Sexo para DOTS/Wilks (opcional). */
  sex?: 'm' | 'f';
  /** Carpeta para la exportación automática (APK): p. ej. la bóveda de Obsidian. */
  exportFolder?: { uri: string; name: string };
  /** Al terminar un entrenamiento: nota Markdown y/o copia de seguridad en la carpeta. */
  exportNotes: boolean;
  exportBackup: boolean;
  /** Subcarpeta de las notas dentro de la carpeta elegida. */
  notesPath: string;
  /** Lugares de entrenamiento y el activo. */
  places: Place[];
  activePlace?: string;
  /** Voz que anuncia el fin del descanso y la siguiente serie. */
  voiceCoach: boolean;
  /** APK: notificación fija mientras hay un entrenamiento en curso. */
  workoutNotification: boolean;
}

export const ALL_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

export const DEFAULT_SETTINGS: AppSettings = {
  restWorkingSec: 180,
  restWarmupSec: 90,
  restMiniSec: 20,
  restSound: true,
  restVibrate: true,
  restNotify: false,
  keepScreenOn: true,
  availablePlates: ALL_PLATES,
  loadIncrement: 2.5,
  sex: undefined,
  exportFolder: undefined,
  exportNotes: true,
  exportBackup: true,
  notesPath: 'Fuerza/Entrenamientos',
  places: [],
  activePlace: undefined,
  voiceCoach: false,
  workoutNotification: true,
};

export async function getSettings(): Promise<AppSettings> {
  const rows = await db.settings.toArray();
  return merge(rows);
}

export function useSettings(): AppSettings {
  const rows = useLiveQuery(() => db.settings.toArray(), []);
  return merge(rows ?? []);
}

export async function saveSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
  await db.settings.put({ key, value });
}

function merge(rows: { key: string; value: unknown }[]): AppSettings {
  const out: AppSettings = { ...DEFAULT_SETTINGS };
  for (const { key, value } of rows) {
    if (key in out) (out as unknown as Record<string, unknown>)[key] = value;
  }
  return out;
}
