import type { CloudStore } from './engine';
import type { CloudMeta } from './snapshot';
import { getFirebase } from './firebase';

/** Evita que una escritura sin internet se quede colgada para siempre. */
function withTimeout<T>(p: Promise<T>, ms = 30_000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/**
 * Estructura en Firestore (solo el dueño puede leer/escribir, ver firestore.rules):
 *   users/{uid}/backup/meta   → CloudMeta
 *   users/{uid}/backup/c0..cN → { i, d: trozo del JSON del respaldo }
 */
export function firestoreStore(uid: string): CloudStore {
  const ref = async (id: string) => {
    const { db, fsMod } = await getFirebase();
    return { db, fsMod, ref: fsMod.doc(db, 'users', uid, 'backup', id) };
  };
  return {
    async getMeta() {
      const { fsMod, ref: r } = await ref('meta');
      const snap = await withTimeout(fsMod.getDoc(r));
      return snap.exists() ? (snap.data() as CloudMeta) : null;
    },
    async getChunks(meta) {
      const out: string[] = [];
      for (let i = 0; i < meta.chunkCount; i++) {
        const { fsMod, ref: r } = await ref(`c${i}`);
        const snap = await withTimeout(fsMod.getDoc(r));
        if (!snap.exists()) throw new Error('Falta un trozo de la copia en la nube.');
        out.push(String(snap.data().d ?? ''));
      }
      return out;
    },
    async putSnapshot(meta, chunks, previousChunkCount) {
      const { db, fsMod } = await getFirebase();
      const batch = fsMod.writeBatch(db);
      chunks.forEach((d, i) => batch.set(fsMod.doc(db, 'users', uid, 'backup', `c${i}`), { i, d }));
      for (let i = chunks.length; i < previousChunkCount; i++) batch.delete(fsMod.doc(db, 'users', uid, 'backup', `c${i}`));
      batch.set(fsMod.doc(db, 'users', uid, 'backup', 'meta'), meta);
      await withTimeout(batch.commit());
    },
  };
}
