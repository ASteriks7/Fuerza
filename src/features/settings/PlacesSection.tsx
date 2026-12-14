import { useState } from 'react';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { saveSetting, useSettings, type Place } from '../../db/settings';
import type { Equipment } from '../../db/types';
import { EQUIPMENT_LABELS } from '../../lib/labels';
import { BottomSheet } from '../../components/ui/BottomSheet';

const ALL = Object.keys(EQUIPMENT_LABELS).filter((e) => e !== 'bodyweight') as Equipment[];
const PRESETS: { name: string; equipment: Equipment[] }[] = [
  { name: 'Gimnasio', equipment: ALL },
  { name: 'Casa', equipment: ['dumbbell', 'kettlebell'] },
  { name: 'Viaje', equipment: [] },
];

/** Lugares de entrenamiento: con uno activo, al agregar ejercicios solo salen los que puedes hacer ahí. */
export function PlacesSection() {
  const { places, activePlace } = useSettings();
  const [edit, setEdit] = useState<Place | null>(null);

  const save = async (list: Place[], active = activePlace) => {
    await saveSetting('places', list);
    if (active !== activePlace) await saveSetting('activePlace', active);
  };
  const add = (preset: { name: string; equipment: Equipment[] }) => {
    const p: Place = { id: `p${Date.now()}`, name: preset.name, equipment: preset.equipment };
    void save([...places, p], activePlace ?? p.id);
    setEdit(p);
  };

  return (
    <section className="card flex flex-col gap-2 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-muted uppercase">
        <MapPin size={16} /> Lugares de entrenamiento
      </h2>
      <p className="text-sm text-muted">Con un lugar activo, al agregar ejercicios solo ves los que puedes hacer con su equipo.</p>
      {places.map((p) => (
        <div key={p.id} className="flex items-center gap-2">
          <button
            onClick={() => void save(places, activePlace === p.id ? undefined : p.id)}
            className={`grid size-11 shrink-0 place-items-center rounded-xl ${activePlace === p.id ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-muted'}`}
            aria-label={activePlace === p.id ? `Desactivar ${p.name}` : `Activar ${p.name}`}
          >
            <MapPin size={20} />
          </button>
          <button onClick={() => setEdit(p)} className="min-w-0 flex-1 text-left">
            <span className="block font-semibold">{p.name}</span>
            <span className="block truncate text-xs text-muted">
              {p.equipment.length ? p.equipment.map((e) => EQUIPMENT_LABELS[e]).join(', ') : 'Solo peso corporal'}
            </span>
          </button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2 pt-1">
        {PRESETS.filter((pr) => !places.some((p) => p.name === pr.name)).map((pr) => (
          <button key={pr.name} onClick={() => add(pr)} className="chip">
            <Plus size={14} /> {pr.name}
          </button>
        ))}
        <button onClick={() => add({ name: 'Nuevo lugar', equipment: [] })} className="chip">
          <Plus size={14} /> Otro
        </button>
      </div>

      <BottomSheet open={!!edit} onClose={() => setEdit(null)} title="Lugar">
        {edit && (
          <div className="flex flex-col gap-3 px-4 pb-2">
            <input
              defaultValue={edit.name}
              onBlur={(e) => {
                const name = e.target.value.trim() || edit.name;
                const next = { ...edit, name };
                setEdit(next);
                void save(places.map((p) => (p.id === edit.id ? next : p)));
              }}
              className="field"
              aria-label="Nombre del lugar"
            />
            <span className="text-sm text-muted">Equipo disponible (el peso corporal siempre cuenta)</span>
            <div className="flex flex-wrap gap-2">
              {ALL.map((eq) => {
                const on = edit.equipment.includes(eq);
                return (
                  <button
                    key={eq}
                    className="chip"
                    data-active={on}
                    onClick={() => {
                      const next = { ...edit, equipment: on ? edit.equipment.filter((x) => x !== eq) : [...edit.equipment, eq] };
                      setEdit(next);
                      void save(places.map((p) => (p.id === edit.id ? next : p)));
                    }}
                  >
                    {EQUIPMENT_LABELS[eq]}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => {
                void save(
                  places.filter((p) => p.id !== edit.id),
                  activePlace === edit.id ? undefined : activePlace,
                );
                setEdit(null);
              }}
              className="btn btn-danger"
            >
              <Trash2 size={18} /> Eliminar lugar
            </button>
          </div>
        )}
      </BottomSheet>
    </section>
  );
}
