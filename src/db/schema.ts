import Dexie, { type EntityTable } from 'dexie';
import type { BodyLog, Exercise, Goal, ProgressPhoto, Routine, SettingRow, Workout, WorkoutSet } from './types';
import { SEED_EXERCISES, syncSeedExercises } from './seed';

export class FuerzaDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>;
  routines!: EntityTable<Routine, 'id'>;
  workouts!: EntityTable<Workout, 'id'>;
  sets!: EntityTable<WorkoutSet, 'id'>;
  settings!: EntityTable<SettingRow, 'key'>;
  goals!: EntityTable<Goal, 'id'>;
  bodyLogs!: EntityTable<BodyLog, 'id'>;
  photos!: EntityTable<ProgressPhoto, 'id'>;

  constructor(name = 'fuerza') {
    super(name);
    this.version(1).stores({
      exercises: '++id, name, category, isCustom, archived',
      routines: '++id, name, updatedAt',
      workouts: '++id, startedAt, status, routineId',
      // [exerciseId+completedAt]: “última sesión” y gráficos por ejercicio en una sola consulta.
      // Las series sin completedAt quedan fuera del índice compuesto (justo lo que queremos).
      sets: '++id, workoutId, exerciseId, [exerciseId+completedAt], completedAt',
      settings: 'key',
    });

    // v2: músculos por ejercicio + halterofilia, pliometría y más variantes.
    // Mismo esquema de índices; solo pone al día la biblioteca de quien ya tenía la app.
    this.version(2)
      .stores({})
      .upgrade((tx) => syncSeedExercises(tx.table('exercises')));

    // v3: metas del usuario.
    this.version(3).stores({ goals: '++id, exerciseId' });

    // v4: variantes de sentadilla, banca, peso muerto y Zercher; saltos, paseos, core, lumbar, brazos, remos y habilidades.
    this.version(4)
      .stores({})
      .upgrade((tx) => syncSeedExercises(tx.table('exercises')));

    // v5: registro corporal (peso, medidas) y fotos de progreso.
    this.version(5).stores({ bodyLogs: '++id, &date', photos: '++id, date' });

    // v6: ejercicios por tiempo o distancia (planchas, isométricos, paseos).
    // Las series ya registradas de esos ejercicios pasan a guardar su unidad (sin tonelaje ni e1RM).
    this.version(6)
      .stores({})
      .upgrade(async (tx) => {
        await syncSeedExercises(tx.table('exercises'));
        const measured = (await tx.table<Exercise>('exercises').toArray()).filter((e) => e.measure && e.measure !== 'reps');
        for (const ex of measured) {
          const unit = ex.measure === 'time' ? 's' : 'm';
          await tx
            .table<WorkoutSet>('sets')
            .where('exerciseId')
            .equals(ex.id)
            .modify((st) => {
              st.unit = unit;
              delete st.e1rm;
            });
        }
      });

    this.on('populate', (tx) => {
      tx.table('exercises').bulkAdd(SEED_EXERCISES);
    });
  }
}

export const db = new FuerzaDB();
