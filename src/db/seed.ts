import type { EntityTable, Table } from 'dexie';
import type { Equipment, Exercise, ExerciseCategory, Muscle, MuscleMap } from './types';

type Seed = Omit<Exercise, 'id' | 'isCustom' | 'archived'>;

/** m('quads glutes', 'adductors') → { primary: [...], secondary: [...] } */
function m(primary: string, secondary = ''): MuscleMap {
  const split = (s: string) => s.split(/\s+/).filter(Boolean) as Muscle[];
  return { primary: split(primary), secondary: split(secondary) };
}

const bb = (name: string, category: ExerciseCategory, muscles: MuscleMap, extra: Partial<Seed> = {}): Seed => ({
  name,
  category,
  equipment: 'barbell',
  barWeight: 20,
  muscles,
  ...extra,
});

const other = (name: string, category: ExerciseCategory, equipment: Equipment, muscles: MuscleMap): Seed => ({
  name,
  category,
  equipment,
  muscles,
});

// Patrones de músculos reutilizados.
const SQ = m('quads glutes', 'adductors lowerBack abs');
const FRONT_SQ = m('quads', 'glutes upperBack abs');
const BENCH = m('chest triceps', 'frontDelts');
const CG_BENCH = m('triceps chest', 'frontDelts');
const INCLINE = m('chest frontDelts', 'triceps');
const DL = m('glutes hamstrings lowerBack', 'quads traps upperBack forearms');
const SUMO = m('glutes quads adductors', 'hamstrings lowerBack traps forearms');
const RDL = m('hamstrings glutes', 'lowerBack forearms');
const OHP = m('frontDelts triceps', 'sideDelts upperBack abs');
const ROW = m('lats upperBack', 'rearDelts biceps lowerBack');
const VERT_PULL = m('lats', 'biceps upperBack forearms');

// Halterofilia
const SNATCH = m('quads glutes hamstrings traps', 'lowerBack upperBack frontDelts triceps abs');
const POWER_SNATCH = m('glutes hamstrings traps', 'quads lowerBack upperBack frontDelts triceps');
const CLEAN = m('quads glutes hamstrings traps', 'lowerBack upperBack abs');
const POWER_CLEAN = m('glutes hamstrings traps', 'quads lowerBack upperBack');
const PULL = m('glutes hamstrings traps', 'quads lowerBack upperBack forearms');
const JERK = m('frontDelts triceps quads', 'glutes sideDelts upperBack abs');
const OH_SQ = m('quads glutes frontDelts', 'upperBack triceps abs');

// Pliometría
const JUMP = m('quads glutes', 'calves hamstrings');
const HORIZ_JUMP = m('glutes quads hamstrings', 'calves');
const REACTIVE = m('quads calves glutes', 'hamstrings');

const SEED: Seed[] = [
  // Sentadilla
  bb('Sentadilla', 'squat', SQ, { sbdSlot: 'S' }),
  bb('Sentadilla low bar', 'squat', m('glutes quads', 'adductors hamstrings lowerBack')),
  bb('Sentadilla con pausa', 'squat', SQ),
  bb('Sentadilla frontal', 'squat', FRONT_SQ),
  bb('Sentadilla tempo', 'squat', SQ),
  bb('Sentadilla con safety bar', 'squat', m('quads glutes', 'upperBack adductors lowerBack'), { barWeight: 25 }),
  bb('Sentadilla a cajón', 'squat', m('glutes quads', 'hamstrings adductors lowerBack')),
  bb('Pin squat', 'squat', SQ),
  bb('Sentadilla 1¼', 'squat', SQ),
  bb('Sentadilla con bandas o cadenas', 'squat', SQ),
  bb('Sentadilla Zercher', 'squat', m('quads glutes', 'upperBack abs biceps adductors')),
  bb('Sentadilla con talones elevados', 'squat', m('quads', 'glutes adductors')),
  other('Sentadilla goblet', 'squat', 'dumbbell', m('quads glutes', 'abs adductors')),
  other('Sentadilla hack', 'squat', 'machine', m('quads', 'glutes')),
  other('Sentadilla en Smith', 'squat', 'machine', m('quads glutes', 'adductors')),
  other('Belt squat', 'squat', 'machine', m('quads glutes', 'adductors')),
  other('Sentadilla pistol', 'squat', 'bodyweight', m('quads glutes', 'abs adductors calves')),
  bb('Sentadilla Anderson', 'squat', SQ),
  bb('Sentadilla frontal con pausa', 'squat', FRONT_SQ),
  bb('Sentadilla con barra arqueada (camber)', 'squat', m('quads glutes', 'upperBack lowerBack adductors abs'), { barWeight: 30 }),
  bb('Sentadilla Hatfield', 'squat', m('quads glutes', 'adductors lowerBack'), { barWeight: 25 }),
  bb('Sentadilla con pausa a media altura', 'squat', SQ),
  bb('Sentadilla isométrica en pines', 'squat', SQ),
  bb('Sentadilla landmine', 'squat', m('quads glutes', 'abs upperBack')),
  other('Sentadilla frontal con kettlebells', 'squat', 'kettlebell', m('quads glutes', 'abs upperBack')),
  other('Sentadilla sumo con mancuerna', 'squat', 'dumbbell', m('quads glutes adductors', 'hamstrings')),
  other('Sentadilla sissy', 'squat', 'bodyweight', m('quads', 'abs')),
  other('Sentadilla española', 'squat', 'machine', m('quads', 'glutes')),
  bb('Sentadilla con agarre cruzado', 'squat', FRONT_SQ),

  // Press banca
  bb('Press banca', 'bench', BENCH, { sbdSlot: 'B' }),
  bb('Press banca con pausa larga', 'bench', BENCH),
  bb('Press banca agarre cerrado', 'bench', CG_BENCH),
  bb('Press banca agarre ancho', 'bench', m('chest', 'frontDelts triceps')),
  bb('Press banca Larsen', 'bench', BENCH),
  bb('Press banca Spoto', 'bench', BENCH),
  bb('Press banca con tablas', 'bench', CG_BENCH),
  bb('Press banca desde pines', 'bench', CG_BENCH),
  bb('Press banca con bandas o cadenas', 'bench', BENCH),
  bb('Press de suelo', 'bench', CG_BENCH),
  bb('Press banca declinado', 'bench', m('chest triceps', 'frontDelts')),
  bb('Press inclinado con barra', 'bench', INCLINE),
  other('Press banca con mancuernas', 'bench', 'dumbbell', BENCH),
  other('Press inclinado con mancuernas', 'bench', 'dumbbell', INCLINE),
  other('Fondos en paralelas', 'bench', 'bodyweight', m('chest triceps', 'frontDelts')),
  bb('Press banca con pies en alto', 'bench', BENCH),
  bb('Press banca tempo', 'bench', BENCH),
  bb('Press banca 1¼', 'bench', BENCH),
  bb('Press banca isométrico en pines', 'bench', BENCH),
  bb('Press banca con barra multiagarre (suiza)', 'bench', CG_BENCH, { barWeight: 15 }),
  bb('Press banca con barra arqueada', 'bench', BENCH, { barWeight: 25 }),
  bb('Press banca con banda inversa', 'bench', BENCH),
  bb('Press banca agarre inverso', 'bench', m('chest triceps', 'frontDelts biceps')),
  bb('Press inclinado bajo (15-30°)', 'bench', INCLINE),
  other('Press de suelo con mancuernas', 'bench', 'dumbbell', CG_BENCH),
  other('Press en máquina convergente', 'bench', 'machine', m('chest', 'triceps frontDelts')),
  other('Press banca en Smith', 'bench', 'machine', BENCH),

  // Peso muerto
  bb('Peso muerto', 'deadlift', DL, { sbdSlot: 'D' }),
  bb('Peso muerto sumo', 'deadlift', SUMO),
  bb('Peso muerto con déficit', 'deadlift', DL),
  bb('Peso muerto con pausa', 'deadlift', DL),
  bb('Peso muerto rumano', 'deadlift', RDL),
  bb('Peso muerto piernas rígidas', 'deadlift', RDL),
  bb('Peso muerto agarre de arrancada', 'deadlift', m('glutes hamstrings lowerBack upperBack traps', 'quads forearms')),
  bb('Peso muerto desde bloques', 'deadlift', m('glutes lowerBack hamstrings', 'traps upperBack forearms')),
  bb('Peso muerto con bandas o cadenas', 'deadlift', DL),
  bb('Peso muerto Jefferson', 'deadlift', m('glutes adductors quads', 'hamstrings lowerBack obliques')),
  bb('Rack pull', 'deadlift', m('lowerBack glutes traps', 'hamstrings upperBack forearms')),
  bb('Peso muerto con barra hexagonal', 'deadlift', m('quads glutes hamstrings', 'lowerBack traps forearms'), { barWeight: 25 }),
  bb('Peso muerto sumo con déficit', 'deadlift', SUMO),
  bb('Peso muerto sumo con pausa', 'deadlift', SUMO),
  bb('Peso muerto sumo desde bloques', 'deadlift', SUMO),
  bb('Peso muerto con déficit agarre de arrancada', 'deadlift', m('glutes hamstrings lowerBack upperBack traps', 'quads forearms')),
  bb('Peso muerto con pausa bajo la rodilla', 'deadlift', DL),
  bb('Peso muerto tempo', 'deadlift', DL),
  bb('Peso muerto con parada', 'deadlift', DL),
  bb('Peso muerto isométrico en pines', 'deadlift', DL),
  bb('Peso muerto rumano con pausa', 'deadlift', RDL),
  bb('Peso muerto rumano con déficit', 'deadlift', RDL),
  other('Peso muerto con kettlebell', 'deadlift', 'kettlebell', m('glutes hamstrings', 'quads lowerBack forearms')),
  bb('Peso muerto con banda inversa', 'deadlift', DL),
  bb('Peso muerto con barra hexagonal agarre alto', 'deadlift', m('quads glutes', 'hamstrings lowerBack traps forearms'), { barWeight: 25 }),
  bb('Buenos días', 'deadlift', m('hamstrings lowerBack', 'glutes')),
  other('Peso muerto rumano con mancuernas', 'deadlift', 'dumbbell', RDL),
  other('Peso muerto a una pierna', 'deadlift', 'dumbbell', m('hamstrings glutes', 'lowerBack adductors forearms')),
  bb('Peso muerto Zercher', 'deadlift', m('glutes quads upperBack', 'hamstrings lowerBack biceps abs')),
  bb('Buenos días Zercher', 'deadlift', m('hamstrings lowerBack glutes', 'upperBack abs biceps')),
  bb('Zancada Zercher', 'legs', m('quads glutes', 'adductors abs upperBack')),
  bb('Sentadilla búlgara Zercher', 'legs', m('quads glutes', 'adductors abs upperBack')),
  bb('Sentadilla Zercher desde pines', 'squat', m('quads glutes', 'upperBack abs biceps adductors')),
  bb('Isométrico Zercher', 'core', m('abs upperBack biceps', 'obliques lowerBack')),

  // Halterofilia
  bb('Arrancada', 'olympic', SNATCH),
  bb('Arrancada de potencia', 'olympic', POWER_SNATCH),
  bb('Arrancada colgante', 'olympic', SNATCH),
  bb('Arrancada colgante de potencia', 'olympic', POWER_SNATCH),
  bb('Arrancada desde bloques', 'olympic', SNATCH),
  bb('Muscle snatch', 'olympic', m('traps frontDelts sideDelts', 'upperBack triceps glutes hamstrings')),
  bb('Snatch balance', 'olympic', OH_SQ),
  bb('Sentadilla de arrancada (overhead squat)', 'olympic', OH_SQ),
  bb('Tirón de arrancada', 'olympic', PULL),
  bb('Cargada', 'olympic', CLEAN),
  bb('Cargada de potencia', 'olympic', POWER_CLEAN),
  bb('Cargada colgante', 'olympic', CLEAN),
  bb('Cargada colgante de potencia', 'olympic', POWER_CLEAN),
  bb('Cargada desde bloques', 'olympic', CLEAN),
  bb('Tirón de cargada', 'olympic', PULL),
  bb('Tirón alto', 'olympic', m('traps glutes hamstrings', 'sideDelts upperBack lowerBack')),
  bb('Dos tiempos (cargada y envión)', 'olympic', m('quads glutes hamstrings traps frontDelts triceps', 'lowerBack upperBack abs')),
  bb('Envión en tijera', 'olympic', JERK),
  bb('Envión de potencia', 'olympic', JERK),
  bb('Envión desde rack', 'olympic', JERK),

  // Pliometría
  other('Salto al cajón', 'plyo', 'bodyweight', JUMP),
  other('Salto vertical', 'plyo', 'bodyweight', JUMP),
  other('Sentadilla con salto', 'plyo', 'bodyweight', JUMP),
  other('Salto con rodillas al pecho', 'plyo', 'bodyweight', m('quads glutes', 'abs calves')),
  other('Salto de longitud', 'plyo', 'bodyweight', HORIZ_JUMP),
  other('Salto en profundidad (drop jump)', 'plyo', 'bodyweight', REACTIVE),
  other('Saltos de vallas', 'plyo', 'bodyweight', m('calves quads', 'glutes')),
  other('Saltos alternos (bounding)', 'plyo', 'bodyweight', m('glutes hamstrings quads', 'calves adductors')),
  other('Saltos laterales de patinador', 'plyo', 'bodyweight', m('glutes quads', 'adductors calves')),
  bb('Salto con barra hexagonal', 'plyo', m('quads glutes', 'hamstrings calves traps'), { barWeight: 25 }),
  other('Flexiones pliométricas', 'plyo', 'bodyweight', m('chest triceps', 'frontDelts abs')),
  other('Lanzamiento de balón medicinal al pecho', 'plyo', 'medball', m('chest triceps frontDelts', 'abs')),
  other('Lanzamiento de balón medicinal hacia atrás', 'plyo', 'medball', m('glutes hamstrings lowerBack', 'quads frontDelts upperBack')),
  other('Slam con balón medicinal', 'plyo', 'medball', m('abs lats', 'frontDelts triceps obliques')),
  other('Swing con kettlebell', 'plyo', 'kettlebell', m('glutes hamstrings', 'lowerBack frontDelts abs forearms')),
  other('Salto al cajón sentado', 'plyo', 'bodyweight', JUMP),
  other('Sentadilla con salto con mancuernas', 'plyo', 'dumbbell', JUMP),
  bb('Sentadilla con salto con barra', 'plyo', JUMP),
  other('Salto a una pierna', 'plyo', 'bodyweight', m('quads glutes calves', 'hamstrings adductors')),
  other('Pogos (saltos de tobillo)', 'plyo', 'bodyweight', m('calves', 'quads')),
  other('Salto en profundidad al cajón', 'plyo', 'bodyweight', REACTIVE),
  other('Caída desde cajón (drop landing)', 'plyo', 'bodyweight', m('quads glutes', 'hamstrings calves')),
  other('Saltos laterales sobre valla', 'plyo', 'bodyweight', m('quads glutes calves', 'adductors')),
  other('Triple salto', 'plyo', 'bodyweight', HORIZ_JUMP),
  other('Salto con cuerda', 'plyo', 'bodyweight', m('calves', 'quads frontDelts')),
  other('Lanzamiento de balón medicinal por encima de la cabeza', 'plyo', 'medball', m('abs lats frontDelts', 'triceps obliques')),
  other('Lanzamiento rotacional de balón medicinal', 'plyo', 'medball', m('obliques', 'abs glutes frontDelts')),

  // Press militar
  bb('Press militar', 'ohp', OHP),
  bb('Push press', 'ohp', m('frontDelts triceps', 'quads glutes sideDelts upperBack')),
  other('Press de hombro con mancuernas', 'ohp', 'dumbbell', m('frontDelts triceps', 'sideDelts')),

  // Espalda
  bb('Remo con barra', 'back', ROW),
  bb('Remo Pendlay', 'back', ROW),
  other('Dominadas', 'back', 'bodyweight', VERT_PULL),
  other('Jalón al pecho', 'back', 'cable', VERT_PULL),
  other('Remo con mancuerna', 'back', 'dumbbell', m('lats upperBack', 'rearDelts biceps')),
  other('Remo en polea baja', 'back', 'cable', m('lats upperBack', 'rearDelts biceps')),

  // Piernas
  other('Prensa de piernas', 'legs', 'machine', m('quads glutes', 'adductors')),
  bb('Hip thrust', 'legs', m('glutes', 'hamstrings adductors')),
  other('Sentadilla búlgara', 'legs', 'dumbbell', m('quads glutes', 'adductors hamstrings')),
  other('Zancadas', 'legs', 'dumbbell', m('quads glutes', 'adductors hamstrings calves')),
  other('Curl femoral', 'legs', 'machine', m('hamstrings', 'calves')),
  other('Extensión de cuádriceps', 'legs', 'machine', m('quads')),
  other('Elevación de gemelos', 'legs', 'machine', m('calves')),

  // Tren superior
  bb('Curl con barra', 'upper', m('biceps', 'forearms')),
  other('Extensión de tríceps en polea', 'upper', 'cable', m('triceps')),
  bb('Press francés', 'upper', m('triceps'), { barWeight: 10 }),
  other('Elevaciones laterales', 'upper', 'dumbbell', m('sideDelts', 'traps')),
  other('Face pull', 'upper', 'cable', m('rearDelts upperBack', 'traps')),

  // Core
  other('Plancha', 'core', 'bodyweight', m('abs', 'obliques')),
  other('Rueda abdominal', 'core', 'bodyweight', m('abs', 'lats obliques')),
  other('Elevación de piernas colgado', 'core', 'bodyweight', m('abs', 'obliques forearms')),
  other('Plancha lateral', 'core', 'bodyweight', m('obliques', 'abs glutes')),
  other('Plancha Copenhague', 'core', 'bodyweight', m('adductors obliques', 'abs')),
  other('Hollow hold', 'core', 'bodyweight', m('abs', 'obliques')),
  other('Dead bug', 'core', 'bodyweight', m('abs', 'obliques')),
  other('Bird-dog', 'core', 'bodyweight', m('lowerBack glutes', 'abs obliques')),
  other('Dragon flag', 'core', 'bodyweight', m('abs', 'obliques lats')),
  other('L-sit', 'core', 'bodyweight', m('abs', 'triceps obliques')),
  other('Pallof press', 'core', 'cable', m('obliques', 'abs')),
  other('Leñador en polea', 'core', 'cable', m('obliques', 'abs frontDelts')),
  other('Crunch en polea', 'core', 'cable', m('abs', 'obliques')),
  other('Paseo del granjero', 'core', 'dumbbell', m('forearms traps', 'abs obliques glutes')),
  other('Paseo de maleta', 'core', 'dumbbell', m('obliques forearms', 'abs traps')),
  other('Paseo overhead unilateral', 'core', 'kettlebell', m('obliques sideDelts', 'abs traps frontDelts')),

  // Zona lumbar
  other('Hiperextensión lumbar', 'core', 'machine', m('lowerBack', 'glutes hamstrings')),
  other('Hiperextensión de glúteo', 'core', 'machine', m('glutes hamstrings', 'lowerBack')),
  other('Hiperextensión inversa', 'core', 'machine', m('glutes lowerBack', 'hamstrings')),

  // Paseos y cargadas
  bb('Paseo overhead con barra', 'core', m('frontDelts triceps obliques', 'abs traps upperBack sideDelts')),
  other('Paseo overhead con mancuernas', 'core', 'dumbbell', m('frontDelts triceps obliques', 'abs traps sideDelts')),
  bb('Paseo en rack frontal', 'core', m('abs upperBack', 'obliques frontDelts quads traps')),
  bb('Paseo Zercher', 'core', m('abs upperBack', 'biceps obliques quads lowerBack')),
  other('Levantamiento turco (Turkish get-up)', 'core', 'kettlebell', m('obliques frontDelts', 'abs glutes triceps sideDelts')),
  other('Paseo del oso', 'core', 'bodyweight', m('abs frontDelts', 'quads triceps obliques')),
  other('Paseo overhead con disco', 'core', 'bodyweight', m('frontDelts obliques', 'abs traps triceps sideDelts')),
  bb('Paseo overhead agarre de arrancada', 'core', m('frontDelts upperBack obliques', 'abs traps triceps')),
  other('Paseo overhead bottom-up', 'core', 'kettlebell', m('forearms frontDelts', 'obliques sideDelts abs')),
  other('Paseo mixto (rack y overhead)', 'core', 'kettlebell', m('obliques frontDelts', 'abs upperBack traps sideDelts')),
  bb('Zancada overhead caminando', 'legs', m('quads glutes frontDelts', 'abs obliques adductors triceps')),
  other('Paseo con yugo', 'core', 'machine', m('quads glutes upperBack', 'abs lowerBack traps')),
  other('Paseo con saco de arena', 'core', 'machine', m('abs upperBack', 'biceps obliques glutes quads')),

  // Bíceps y tríceps
  other('Curl con mancuernas', 'upper', 'dumbbell', m('biceps', 'forearms')),
  other('Curl martillo', 'upper', 'dumbbell', m('biceps forearms')),
  other('Curl inclinado con mancuernas', 'upper', 'dumbbell', m('biceps', 'forearms')),
  other('Curl predicador', 'upper', 'machine', m('biceps', 'forearms')),
  other('Curl en polea', 'upper', 'cable', m('biceps', 'forearms')),
  bb('Curl con barra Z', 'upper', m('biceps', 'forearms'), { barWeight: 10 }),
  other('Curl concentrado', 'upper', 'dumbbell', m('biceps')),
  other('Curl araña', 'upper', 'dumbbell', m('biceps')),
  bb('Curl invertido', 'upper', m('forearms biceps'), { barWeight: 10 }),
  other('Extensión de tríceps sobre la cabeza con mancuerna', 'upper', 'dumbbell', m('triceps')),
  other('Extensión de tríceps sobre la cabeza en polea', 'upper', 'cable', m('triceps')),
  other('Extensión de tríceps unilateral en polea', 'upper', 'cable', m('triceps')),
  other('Patada de tríceps', 'upper', 'dumbbell', m('triceps')),
  bb('JM press', 'upper', m('triceps', 'chest frontDelts')),
  other('Press francés con mancuernas', 'upper', 'dumbbell', m('triceps')),
  other('Fondos en banco', 'upper', 'bodyweight', m('triceps', 'chest frontDelts')),
  other('Flexiones diamante', 'upper', 'bodyweight', m('triceps chest', 'frontDelts abs')),

  // Remos
  other('Remo con apoyo en pecho', 'back', 'machine', m('upperBack lats', 'rearDelts biceps')),
  bb('Remo Seal', 'back', m('upperBack lats', 'rearDelts biceps')),
  bb('Remo en T', 'back', m('lats upperBack', 'rearDelts biceps lowerBack')),
  other('Remo Kroc', 'back', 'dumbbell', m('lats upperBack', 'rearDelts biceps forearms')),
  other('Remo en máquina', 'back', 'machine', m('lats upperBack', 'rearDelts biceps')),
  other('Remo invertido', 'back', 'bodyweight', m('upperBack lats', 'rearDelts biceps abs')),
  bb('Remo Yates', 'back', m('lats upperBack', 'biceps rearDelts lowerBack')),
  other('Remo unilateral en polea', 'back', 'cable', m('lats upperBack', 'rearDelts biceps')),
  bb('Remo Meadows', 'back', m('lats upperBack', 'rearDelts biceps forearms')),
  other('Pullover en polea', 'back', 'cable', m('lats', 'triceps chest')),

  // Zona lumbar (más variantes)
  other('Superman', 'core', 'bodyweight', m('lowerBack', 'glutes upperBack')),
  other('Extensión lumbar en máquina', 'core', 'machine', m('lowerBack', 'glutes')),
  other('Hiperextensión isométrica', 'core', 'machine', m('lowerBack', 'glutes hamstrings')),
  bb('Buenos días sentado', 'deadlift', m('lowerBack hamstrings', 'glutes')),
  other('Jefferson curl', 'core', 'dumbbell', m('lowerBack hamstrings', 'glutes')),
  other('Puente de glúteo', 'legs', 'bodyweight', m('glutes', 'hamstrings lowerBack')),

  // Habilidades con el propio peso
  other('Pino contra la pared', 'upper', 'bodyweight', m('frontDelts triceps', 'traps abs')),
  other('Caminata de manos (handstand walk)', 'upper', 'bodyweight', m('frontDelts triceps', 'traps abs forearms obliques')),
];


/** Ejercicios que se registran por tiempo (s) o distancia (m) en vez de repeticiones. */
const MEASURES: Record<string, 'time' | 'distance'> = {
  'Plancha': 'time',
  'Plancha lateral': 'time',
  'Plancha Copenhague': 'time',
  'Hollow hold': 'time',
  'L-sit': 'time',
  'Pino contra la pared': 'time',
  'Hiperextensión isométrica': 'time',
  'Isométrico Zercher': 'time',
  'Sentadilla isométrica en pines': 'time',
  'Press banca isométrico en pines': 'time',
  'Peso muerto isométrico en pines': 'time',
  'Salto con cuerda': 'time',
  'Paseo del granjero': 'distance',
  'Paseo de maleta': 'distance',
  'Paseo overhead unilateral': 'distance',
  'Paseo overhead con barra': 'distance',
  'Paseo overhead con mancuernas': 'distance',
  'Paseo en rack frontal': 'distance',
  'Paseo Zercher': 'distance',
  'Paseo del oso': 'distance',
  'Paseo overhead con disco': 'distance',
  'Paseo overhead agarre de arrancada': 'distance',
  'Paseo overhead bottom-up': 'distance',
  'Paseo mixto (rack y overhead)': 'distance',
  'Paseo con yugo': 'distance',
  'Paseo con saco de arena': 'distance',
  'Caminata de manos (handstand walk)': 'distance',
};

export const SEED_EXERCISES: Omit<Exercise, 'id'>[] = SEED.map((e) => ({
  ...e,
  ...(MEASURES[e.name] && { measure: MEASURES[e.name] }),
  isCustom: false,
  archived: 0,
}));

const key = (name: string) =>
  name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();

/**
 * Pone al día la biblioteca de una base existente (actualización de versión o
 * importación de una copia antigua): añade los ejercicios nuevos del catálogo y
 * rellena los músculos de los que no los tengan. Nunca toca lo que ya editaste.
 */
export async function syncSeedExercises(table: EntityTable<Exercise, 'id'> | Table<Exercise, number>): Promise<void> {
  const existing = await table.toArray();
  const byName = new Map(existing.map((e) => [key(e.name), e]));
  const toAdd: Omit<Exercise, 'id'>[] = [];
  for (const seed of SEED_EXERCISES) {
    const found = byName.get(key(seed.name));
    if (!found) toAdd.push(seed);
    else {
      const patch: Partial<Exercise> = {};
      if (!found.muscles && seed.muscles) patch.muscles = seed.muscles;
      if (!found.measure && seed.measure) patch.measure = seed.measure;
      if (Object.keys(patch).length) await table.update(found.id, patch);
    }
  }
  if (toAdd.length) await table.bulkAdd(toAdd as Exercise[]);
}
