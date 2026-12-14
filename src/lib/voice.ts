import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './alerts';

// Voz del entrenador: motor de texto a voz nativo en la APK (SpeechPlugin.java) y Web Speech en el navegador.

const Speech = registerPlugin<{ speak(o: { text: string }): Promise<void> }>('Speech');

export function speak(text: string) {
  if (!text) return;
  if (isNativeApp) {
    void Speech.speak({ text }).catch(() => undefined);
    return;
  }
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'es-ES';
    const es = synth.getVoices().find((v) => v.lang.startsWith('es'));
    if (es) u.voice = es;
    synth.speak(u);
  } catch {
    /* sin voz */
  }
}

/** "102,5 kilos por 5" leyendo bien los decimales. */
export function sayLoad(weight: number | undefined, reps: number | undefined, unit?: 's' | 'm'): string {
  const w = weight ? `${String(weight).replace('.', ' coma ')} kilos` : '';
  const r = reps == null ? '' : unit === 's' ? `${reps} segundos` : unit === 'm' ? `${reps} metros` : `${reps} ${reps === 1 ? 'repetición' : 'repeticiones'}`;
  return [w, r].filter(Boolean).join(w && r ? (unit ? ', ' : ' por ') : '');
}
