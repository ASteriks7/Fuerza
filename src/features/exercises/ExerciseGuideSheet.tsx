import { ExternalLink, Image as ImageIcon, Video } from 'lucide-react';
import type { Exercise } from '../../db/types';
import { guideFor, imagesLink, videoLink } from '../../domain/exerciseGuides';
import { BottomSheet } from '../../components/ui/BottomSheet';

interface Props {
  open: boolean;
  onClose: () => void;
  exercise: Pick<Exercise, 'name' | 'howTo' | 'videoUrl'>;
}

const LINK = 'btn btn-ghost h-11 w-full justify-start text-sm';

/** Ayuda de un ejercicio: explicación breve, puntos clave, error típico y enlaces de referencia. */
export function ExerciseGuideSheet({ open, onClose, exercise }: Props) {
  const guide = guideFor(exercise);
  const own = !!exercise.videoUrl?.trim();
  return (
    <BottomSheet open={open} onClose={onClose} title={exercise.name}>
      <div className="flex flex-col gap-4 pb-2">
        {guide ? (
          <>
            <p className="leading-relaxed">{guide.how}</p>
            {guide.cues && guide.cues.length > 0 && (
              <div>
                <h3 className="mb-1 text-sm font-semibold text-muted">Puntos clave</h3>
                <ul className="list-disc space-y-1 pl-5 text-sm leading-snug">
                  {guide.cues.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
            {guide.mistake && (
              <div>
                <h3 className="mb-1 text-sm font-semibold text-muted">Error típico</h3>
                <p className="text-sm leading-snug">{guide.mistake}</p>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm leading-snug text-muted">
            Este ejercicio aún no tiene explicación. Puedes escribir la tuya en Ejercicios → editar, y mientras tanto buscar un video abajo.
          </p>
        )}

        <div className="flex flex-col gap-2">
          <a href={videoLink(exercise)} target="_blank" rel="noopener noreferrer" className={LINK}>
            <Video size={18} /> {own ? 'Abrir enlace guardado' : 'Buscar video de la técnica'}
            <ExternalLink size={14} className="ml-auto text-muted" />
          </a>
          <a href={imagesLink(exercise)} target="_blank" rel="noopener noreferrer" className={LINK}>
            <ImageIcon size={18} /> Buscar imágenes de referencia
            <ExternalLink size={14} className="ml-auto text-muted" />
          </a>
        </div>

        <p className="text-xs leading-snug text-muted">
          Orientación general. Si algo te duele de forma aguda, detente y consulta a un profesional.
        </p>
      </div>
    </BottomSheet>
  );
}
