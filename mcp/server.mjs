#!/usr/bin/env node
// Servidor MCP de solo lectura para Fuerza. Lee la copia de seguridad que la app escribe en tu carpeta
// (Ajustes → Obsidian y copia automática) y responde preguntas sobre tu entrenamiento. Nunca modifica nada.
//
//   node server.mjs --folder "/ruta/a/tu/carpeta"     (busca Fuerza/fuerza-respaldo.json)
//   node server.mjs --backup "/ruta/fuerza-respaldo.json"
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { loadBackup, resolveBackupPath } from './data.mjs';

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const input = arg('backup') ?? arg('folder') ?? process.env.FUERZA_BACKUP;

// Se relee en cada consulta si el archivo cambió (la app lo actualiza al terminar cada entrenamiento).
let cache;
function store() {
  const path = resolveBackupPath(input);
  if (!cache || cache.path !== path || cache.mtime !== statMtime(path)) cache = { path, mtime: statMtime(path), store: loadBackup(path) };
  return cache.store;
}
import { statSync } from 'node:fs';
const statMtime = (p) => statSync(p).mtimeMs;

const ok = (data) => ({ content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] });
const fail = (e) => ({ content: [{ type: 'text', text: `Error: ${e.message ?? e}` }], isError: true });
const tool = (fn) => async (args) => {
  try {
    return ok(fn(args ?? {}));
  } catch (e) {
    return fail(e);
  }
};
const ro = { readOnlyHint: true, openWorldHint: false };

const server = new McpServer({ name: 'fuerza', version: '1.0.0' });

server.registerTool(
  'resumen',
  { title: 'Resumen de entrenamiento', description: 'Resumen general: entrenamientos, último entrenamiento, e1RM de sentadilla/banca/peso muerto, total SBD y peso corporal.', annotations: ro },
  tool(() => store().summary()),
);
server.registerTool(
  'entrenamientos',
  {
    title: 'Entrenamientos',
    description: 'Lista entrenamientos (los más recientes primero) con sus ejercicios y series.',
    inputSchema: {
      desde: z.string().optional().describe('Fecha inicial AAAA-MM-DD'),
      hasta: z.string().optional().describe('Fecha final AAAA-MM-DD'),
      limite: z.number().int().min(1).max(100).optional().describe('Máximo de entrenamientos (10 por defecto)'),
    },
    annotations: ro,
  },
  tool((a) => store().listWorkouts(a)),
);
server.registerTool(
  'progreso_ejercicio',
  {
    title: 'Progreso de un ejercicio',
    description: 'Evolución de un ejercicio: mejor serie y e1RM por sesión, y récords de 1, 2, 3, 5, 8 y 10 repeticiones.',
    inputSchema: {
      ejercicio: z.string().describe('Nombre del ejercicio, p. ej. "Sentadilla" o "Press banca"'),
      dias: z.number().int().min(7).max(3650).optional().describe('Días hacia atrás (180 por defecto)'),
    },
    annotations: ro,
  },
  tool((a) => store().exerciseProgress(a)),
);
server.registerTool(
  'volumen_semanal',
  {
    title: 'Volumen semanal',
    description: 'Series, tonelaje y series por músculo de las últimas semanas (principal = 1 serie, secundario = ½).',
    inputSchema: { semanas: z.number().int().min(1).max(52).optional().describe('Semanas (8 por defecto)') },
    annotations: ro,
  },
  tool((a) => store().weeklyVolume(a)),
);
server.registerTool(
  'cuerpo',
  {
    title: 'Peso y medidas',
    description: 'Registros de peso corporal, % de grasa y medidas.',
    inputSchema: { dias: z.number().int().min(7).max(3650).optional().describe('Días hacia atrás (90 por defecto)') },
    annotations: ro,
  },
  tool((a) => store().body(a)),
);
server.registerTool(
  'buscar_ejercicios',
  {
    title: 'Buscar ejercicios',
    description: 'Busca ejercicios por nombre y dice cuántas series tienes registradas de cada uno.',
    inputSchema: { texto: z.string().optional().describe('Parte del nombre') },
    annotations: ro,
  },
  tool((a) => store().searchExercises(a)),
);

try {
  resolveBackupPath(input);
} catch (e) {
  console.error(`[fuerza-mcp] ${e.message}`);
}
await server.connect(new StdioServerTransport());
