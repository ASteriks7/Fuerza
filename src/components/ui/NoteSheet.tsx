import { useEffect, useState } from 'react';
import { BottomSheet } from './BottomSheet';

/** Editor de una nota corta (ejercicio en la rutina o en la sesión). Vacía = sin nota. */
export function NoteSheet({
  open,
  onClose,
  title,
  initial,
  placeholder = 'Ej.: agarre neutro, pausa de 2 s abajo, molestia en el codo…',
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  initial?: string;
  placeholder?: string;
  onSave: (text: string | undefined) => void;
}) {
  const [text, setText] = useState('');
  useEffect(() => {
    if (open) setText(initial ?? '');
  }, [open, initial]);
  const save = () => {
    onSave(text.trim() || undefined);
    onClose();
  };
  return (
    <BottomSheet open={open} onClose={onClose} title={title}>
      <div className="flex flex-col gap-3 px-4 pb-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          rows={4}
          maxLength={500}
          autoFocus
          className="field min-h-28 py-2 text-base"
          aria-label="Nota"
        />
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              onSave(undefined);
              onClose();
            }}
            disabled={!initial}
            className="btn btn-ghost"
          >
            Borrar
          </button>
          <button onClick={save} className="btn btn-primary">
            Guardar
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
