import { describe, expect, it } from 'vitest';
import { builtInGuide, guideFor, imagesLink, safeUrl, videoLink } from './exerciseGuides';
import { SEED_EXERCISES } from '../db/seed';

describe('exerciseGuides', () => {
  it('encuentra la guía sin importar tildes ni mayúsculas', () => {
    expect(builtInGuide('SENTADILLA CON PAUSA')?.how).toMatch(/pausa/i);
    expect(builtInGuide('Circulos de muneca (CARs)')).toBeDefined();
    expect(builtInGuide('Ejercicio inventado')).toBeUndefined();
  });

  it('la explicación propia manda sobre la integrada', () => {
    expect(guideFor({ name: 'Sentadilla', howTo: '  Mi nota  ' })).toEqual({ how: 'Mi nota' });
    expect(guideFor({ name: 'Sentadilla' })?.how).toBeTruthy();
    expect(guideFor({ name: 'Nada', howTo: '   ' })).toBeUndefined();
  });

  it('solo acepta enlaces http/https', () => {
    expect(safeUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeUrl('data:text/html,x')).toBeUndefined();
    expect(safeUrl('')).toBeUndefined();
    expect(safeUrl('youtu.be/abc')).toBe('https://youtu.be/abc');
    expect(safeUrl('https://example.com/v?x=1')).toBe('https://example.com/v?x=1');
  });

  it('el enlace de video usa el propio o una búsqueda con el nombre', () => {
    expect(videoLink({ name: 'Face pull', videoUrl: 'https://example.com/a' })).toBe('https://example.com/a');
    expect(videoLink({ name: 'Face pull', videoUrl: 'javascript:1' })).toContain('youtube.com/results?search_query=Face%20pull');
    expect(imagesLink({ name: 'Bird-dog' })).toContain('q=Bird-dog%20ejercicio');
  });

  it('cada ejercicio del plan SBD del catálogo tiene guía', () => {
    const names = ['Sentadilla', 'Sentadilla con pausa', 'Press banca con pausa larga', 'Peso muerto', 'Push press', 'Press banca Spoto', 'Hip thrust', 'Belt squat', 'Sentadilla hack'];
    for (const n of names) {
      expect(SEED_EXERCISES.some((e) => e.name === n)).toBe(true);
      expect(builtInGuide(n)).toBeDefined();
    }
  });

  it('los ejercicios de core, zona lumbar y habilidades del catálogo tienen guía', () => {
    const core = SEED_EXERCISES.filter((e) => e.category === 'core' || e.name.startsWith('Hiperextensión') || /pino|caminata de manos/i.test(e.name));
    expect(core.length).toBeGreaterThanOrEqual(20);
    for (const e of core) expect(builtInGuide(e.name), e.name).toBeDefined();
  });
});
