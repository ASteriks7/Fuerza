// Todos los pesos en kg. Todas las fechas en epoch ms.

export type ExerciseCategory =
  | 'squat'
  | 'bench'
  | 'deadlift'
  | 'ohp'
  | 'back'
  | 'legs'
  | 'upper'
  | 'core'
  | 'olympic'
  | 'plyo';

export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight' | 'kettlebell' | 'medball';

export type Muscle =
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'adductors'
  | 'calves'
  | 'lowerBack'
  | 'lats'
  | 'upperBack'
  | 'traps'
  | 'chest'
  | 'frontDelts'
  | 'sideDelts'
  | 'rearDelts'
  | 'triceps'
  | 'biceps'
  | 'forearms'
  | 'abs'
  | 'obliques';

/** Músculos principales (cuentan 1 serie) y secundarios (cuentan media). */
export interface MuscleMap {
  primary: Muscle[];
  secondary: Muscle[];
}

export type SbdSlot = 'S' | 'B' | 'D';

/**
 * Regla de progresión de un ejercicio.
 * - auto: la sugerencia general (RPE, reps completadas, básicos de pierna suben doble).
 * - linear: mismas reps; si completas todo sube el peso.
 * - double: rango de reps (p. ej. 8-12): sube reps hasta el tope y luego el peso.
 * - volume: suma series hasta un máximo y luego sube el peso.
 * - amrap: la última serie a máximas reps decide (≥ tope sube, < mínimo baja).
 * - bilbo: una sola serie a máximas reps (~50 % del 1RM); sube cada sesión mientras llegues al mínimo (15).
 * - manual: sin sugerencias.
 */
export type ProgressionKind = 'auto' | 'linear' | 'double' | 'volume' | 'amrap' | 'bilbo' | 'manual';

export interface ProgressionRule {
  kind: ProgressionKind;
  /** Reps mínimas y máximas del rango (double, volume, amrap). */
  low?: number;
  high?: number;
  /** Series base y máximo (volume). */
  sets?: number;
  maxSets?: number;
  /** Subida de peso propia (kg); si no, la de Ajustes. */
  increment?: number;
  /** Sesiones seguidas sin cumplir antes de descargar. */
  fails?: number;
  /** Descarga (% del peso) tras esos fallos. */
  deloadPct?: number;
  /** Tope de RPE: por encima no se sube aunque se completen las reps. */
  maxRpe?: number;
}

export interface Exercise {
  id: number;
  name: string;
  category: ExerciseCategory;
  equipment: Equipment;
  /** Indica qué levantamiento cuenta para el Total SBD. */
  sbdSlot?: SbdSlot;
  /** Peso de la barra (kg). Solo para equipment === 'barbell'. */
  barWeight?: number;
  /** 1RM manual (kg) para calcular cargas por %. Si no hay, se usa el mejor e1RM reciente. */
  oneRepMax?: number;
  muscles?: MuscleMap;
  /** Explicación propia de cómo se hace (opcional). Tiene prioridad sobre la guía integrada. */
  howTo?: string;
  /** Enlace propio a un video o imagen de referencia (opcional, solo http/https). */
  videoUrl?: string;
  /** reps (por defecto), segundos (planchas, isométricos) o metros (paseos). */
  measure?: Measure;
  /** Regla de progresión (por defecto, automática). */
  progression?: ProgressionRule;
  isCustom: boolean;
  /** 0 | 1 para poder indexarlo (IndexedDB no indexa booleanos). */
  archived: 0 | 1;
}

export type SetType = 'warmup' | 'working' | 'top' | 'backoff' | 'failure' | 'drop' | 'restpause' | 'cluster' | 'bilbo';

/** Qué se registra en la columna de repeticiones: reps, segundos o metros. */
export type Measure = 'reps' | 'time' | 'distance';

export type LoadTarget =
  | { kind: 'pct1rm'; pct: number }
  | { kind: 'rpe'; rpe: number }
  | { kind: 'kg'; kg: number };

export interface PlannedSet {
  type: SetType;
  reps: number;
  target?: LoadTarget;
}

export interface PlannedExercise {
  exerciseId: number;
  restSec?: number;
  /** Letra de superserie: los ejercicios seguidos con la misma letra se alternan. */
  superset?: string;
  notes?: string;
  sets: PlannedSet[];
}

export interface RoutineDay {
  id: string;
  name: string;
  exercises: PlannedExercise[];
}

/** Rutinas: la UI llega en la Fase 2, el esquema existe desde ya. */
export type DeloadStyle = 'volume' | 'intensity' | 'both';

/** Semanas de descarga de una rutina. */
export interface DeloadConfig {
  /** Ciclo en semanas (la última es de descarga); null = sin ciclo automático. */
  everyWeeks: number | null;
  style: DeloadStyle;
  /** Lunes (00:00 local) de la semana 1 del ciclo. */
  anchor: number;
  /** Ajuste manual de una semana concreta (lunes): forzar o saltar la descarga. */
  override?: { week: number; deload: boolean };
}

export interface Routine {
  id: number;
  name: string;
  updatedAt: number;
  days: RoutineDay[];
  deload?: DeloadConfig;
}

export type WorkoutStatus = 'active' | 'done';

export interface Workout {
  id: number;
  routineId?: number;
  /** Día de la rutina con que se empezó (para sugerir el siguiente). */
  dayId?: string;
  routineDayId?: string;
  name?: string;
  startedAt: number;
  endedAt?: number;
  status: WorkoutStatus;
  /** Orden de los ejercicios dentro de la sesión. */
  exerciseOrder: number[];
  /** Descanso por ejercicio definido en la rutina (s). */
  restByExercise?: Record<number, number>;
  /** Superseries de la sesión: ejercicio → letra del grupo. */
  supersets?: Record<number, string>;
  /** Notas por ejercicio en esta sesión (vienen de la rutina y se pueden editar). */
  exerciseNotes?: Record<number, string>;
  notes?: string;
  /** Entrenamiento de semana de descarga (no cuenta para la progresión de cargas). */
  deload?: boolean;
}

export interface WorkoutSet {
  id: number;
  workoutId: number;
  exerciseId: number;
  order: number;
  type: SetType;
  weight?: number;
  reps?: number;
  /** 6–10 en pasos de 0.5. RIR = 10 − RPE. */
  rpe?: number;
  /** undefined = serie aún no completada. */
  completedAt?: number;
  /** Desnormalizado al completar la serie, para gráficos rápidos. */
  e1rm?: number;
  /** Objetivo de la rutina (solo informativo durante el registro). */
  target?: LoadTarget;
  /** Ejercicio por tiempo (s) o distancia (m): `reps` guarda segundos o metros. Sin e1RM ni tonelaje. */
  unit?: 's' | 'm';
}

/** Meta del usuario: e1RM o peso real de un ejercicio, o total SBD (mejores pesos). */
export interface Goal {
  id: number;
  kind: 'e1rm' | 'weight' | 'total';
  exerciseId?: number;
  target: number;
  createdAt: number;
}

/** Medidas corporales (cm). */
export type MeasureKey =
  | 'neck'
  | 'shoulders'
  | 'chest'
  | 'waist'
  | 'belly'
  | 'hips'
  | 'arm'
  | 'forearm'
  | 'thigh'
  | 'calf';

/** Registro corporal de un día: peso, % de grasa y medidas (todo opcional). */
export interface BodyLog {
  id: number;
  /** Medianoche local del día. Un registro por día. */
  date: number;
  weight?: number;
  bodyFat?: number;
  measures?: Partial<Record<MeasureKey, number>>;
  notes?: string;
}

export type PhotoPose = 'front' | 'side' | 'back' | 'other';

/** Foto de progreso (JPEG comprimido en data URL). No se sube a la nube. */
export interface ProgressPhoto {
  id: number;
  date: number;
  pose: PhotoPose;
  dataUrl: string;
  width: number;
  height: number;
  notes?: string;
}

export interface SettingRow {
  key: string;
  value: unknown;
}
