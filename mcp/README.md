# Servidor MCP de Fuerza (solo lectura)

Permite que una app de IA de tu computador (por ejemplo **Claude Desktop**) lea tu historial de Fuerza y responda cosas como *“¿cómo me fue en banca este mes?”* o *“¿estoy entrenando suficiente espalda?”*. **Nunca modifica tus datos**: solo lee la copia de seguridad.

## 1. Que la copia llegue a tu computador

En la app (APK): **Ajustes → Obsidian y copia automática** → elige una carpeta y deja activada **Copia de seguridad**. Cada vez que terminas un entrenamiento se actualiza `Fuerza/fuerza-respaldo.json` dentro de esa carpeta.

Esa carpeta tiene que sincronizarse con el computador (Syncthing, Google Drive, Obsidian Sync, etc.). Si usas tu bóveda de Obsidian, el archivo queda dentro de ella.

También sirve un respaldo exportado a mano desde **Ajustes → Exportar JSON**.

## 2. Instalar

Necesitas [Node.js](https://nodejs.org) 20 o superior.

```sh
git clone https://github.com/ASteriks7/Fuerza.git
cd Fuerza/mcp
npm install
```

## 3. Configurar tu app de IA

En Claude Desktop: **Ajustes → Desarrollador → Editar configuración** y agrega (con tus rutas):

```json
{
  "mcpServers": {
    "fuerza": {
      "command": "node",
      "args": ["/ruta/a/Fuerza/mcp/server.mjs", "--folder", "/ruta/a/tu/carpeta/sincronizada"]
    }
  }
}
```

`--folder` busca `Fuerza/fuerza-respaldo.json` (o el respaldo más reciente) dentro de la carpeta. También puedes usar `--backup /ruta/fuerza-respaldo.json`.

## Herramientas

| Herramienta | Qué devuelve |
|---|---|
| `resumen` | Entrenamientos, último entrenamiento, e1RM SBD, total y peso corporal |
| `entrenamientos` | Entrenamientos con ejercicios y series (filtrable por fechas) |
| `progreso_ejercicio` | Evolución de un ejercicio y récords de 1 a 10 reps |
| `volumen_semanal` | Series, tonelaje y series por músculo por semana |
| `cuerpo` | Peso, % de grasa y medidas |
| `buscar_ejercicios` | Ejercicios por nombre y cuántas series tienes de cada uno |

Las respuestas son tan recientes como la última copia que escribió el teléfono. Las fotos de progreso no se incluyen.
