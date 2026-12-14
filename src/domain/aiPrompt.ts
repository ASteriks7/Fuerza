import type { Equipment } from '../db/types';
import { EQUIPMENT_LABELS } from '../lib/labels';

// Prompt para pedirle una rutina a cualquier IA (Claude, ChatGPT…) en el formato de texto que Fuerza importa.
// No se envía nada desde la app: la persona copia el prompt, lo pega en la IA y pega la respuesta en Importar → Texto.

export interface AiPromptInput {
  goal: string;
  daysPerWeek: number;
  minutes: number;
  level: 'principiante' | 'intermedio' | 'avanzado';
  equipment: Equipment[];
  /** 1RM estimados (kg) de los básicos. */
  maxes?: { squat?: number; bench?: number; deadlift?: number };
  bodyweight?: number;
  notes?: string;
  /** Semanas del bloque (para descarga). */
  weeks?: number;
}

const r = (n: number) => Math.round(n * 2) / 2;

export function buildRoutinePrompt(p: AiPromptInput): string {
  const eq = p.equipment.length ? p.equipment.map((e) => EQUIPMENT_LABELS[e].toLowerCase()).join(', ') : 'solo peso corporal';
  const maxes = [
    p.maxes?.squat && `sentadilla ${r(p.maxes.squat)} kg`,
    p.maxes?.bench && `press banca ${r(p.maxes.bench)} kg`,
    p.maxes?.deadlift && `peso muerto ${r(p.maxes.deadlift)} kg`,
  ].filter(Boolean);
  const lines = [
    `Diseña una rutina de entrenamiento de fuerza para mí.`,
    ``,
    `Datos:`,
    `- Objetivo: ${p.goal}`,
    `- Días por semana: ${p.daysPerWeek}, unos ${p.minutes} minutos por sesión`,
    `- Nivel: ${p.level}`,
    `- Equipo disponible: ${eq}`,
    ...(maxes.length ? [`- 1RM estimados: ${maxes.join(', ')}`] : []),
    ...(p.bodyweight ? [`- Peso corporal: ${r(p.bodyweight)} kg`] : []),
    ...(p.weeks ? [`- Bloque de ${p.weeks} semanas (la última de descarga)`] : []),
    ...(p.notes?.trim() ? [`- Notas: ${p.notes.trim()}`] : []),
    ``,
    `Responde SOLO con la rutina, en texto plano y exactamente con este formato (lo importa una app):`,
    `- Una línea con el nombre de cada día, terminada en dos puntos. Ejemplo: "Día 1 · Sentadilla y banca:"`,
    `- Debajo, una línea por ejercicio: nombre, series×reps, carga y descanso. Ejemplos:`,
    `  Sentadilla 1x3 @8 top set descanso 4 min`,
    `  Sentadilla 3x5 75% back-off descanso 3 min`,
    `  Press banca 4x6 @7 descanso 3 min`,
    `  Remo con barra 3x8-10 descanso 2 min`,
    `  Plancha 3x45 descanso 1 min (segundos)`,
    `- Carga: "75%" (del 1RM), "@8" (RPE) o "100 kg". Tipos opcionales: top set, back-off, calentamiento, al fallo, drop set, rest-pause.`,
    `- Para una superserie, escribe "superserie" en la línea de los dos ejercicios.`,
    `- Nombres de ejercicios en español y comunes (Sentadilla, Press banca, Peso muerto, Press militar, Dominadas…).`,
    `- Sin tablas, sin markdown, sin explicaciones antes ni después.`,
  ];
  return lines.join('\n');
}
