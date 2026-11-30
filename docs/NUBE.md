# Nube opcional con Firebase

Fuerza sigue siendo una app **sin conexión**: la base local (IndexedDB) es siempre la fuente de verdad. La nube es un extra que **tú enciendes o apagas** en *Ajustes → Nube (Firebase)*.

- **Apagada** (por defecto): no se carga Firebase ni sale ningún dato del dispositivo.
- **Encendida**: inicias sesión con Google y la app sincroniza sola.

## Cómo sincroniza

- Cada cambio local marca "pendiente" y se sube a los ~30 s (agrupa cambios; también al salir de la app y al volver internet).
- Al abrir la app o recuperar conexión se revisa la nube: si hay una copia más nueva y no tienes cambios pendientes, se descarga.
- **Nunca se pisan datos sin preguntar.** Si cambiaron los dos lados (por ejemplo, entrenaste en el teléfono sin internet y en el PC), aparece un aviso para elegir *conservar este dispositivo* o *conservar la nube*.
- La copia es el mismo JSON de *Ajustes → Respaldo*, partido en trozos de Firestore: `users/{uid}/backup/meta` y `users/{uid}/backup/c0…cN`. Cada persona solo accede a lo suyo (`firestore.rules`).
- Es una sincronización por **copia completa**, no por registro: pensada para una persona con 1-2 dispositivos. Si entrenas en dos dispositivos a la vez sin internet, tendrás que elegir cuál conservar.
- Los ajustes de la nube (interruptor, versión sincronizada) se guardan en `localStorage` de cada dispositivo y **no** viajan dentro de los respaldos.

## Lo que necesitas (≈ 20 min, una sola vez)

El plan gratuito *Spark* de Firebase alcanza de sobra (la copia pesa unos cientos de KB y se sube pocas veces al día).

### 1. Crear el proyecto

1. Entra a <https://console.firebase.google.com> con tu cuenta de Google y pulsa **Agregar proyecto** (puedes desactivar Google Analytics).
2. En **Compilación → Authentication → Comenzar → Método de acceso**, habilita **Google** (elige tu correo como correo de asistencia).
3. En **Authentication → Configuración → Dominios autorizados** agrega `asteriks7.github.io` (para la versión web/PWA).
4. En **Compilación → Firestore Database → Crear base de datos**:
   - **Edición: Standard** (no Enterprise: esa es para consultas avanzadas y compatibilidad con MongoDB, y la app no lo necesita).
   - **ID de la base de datos: `(default)`**. La app usa la base por defecto; una base con otro nombre exige activar facturación y no la encontraría.
   - **Ubicación:** la más cercana a ti (por ejemplo `southamerica-west1`, Santiago, si aparece; si no, `southamerica-east1`, São Paulo). **No se puede cambiar después.**
   - **Reglas:** modo **producción** (en el paso 5 las reemplazas).
5. En la pestaña **Reglas** de Firestore pega el contenido de [`firestore.rules`](../firestore.rules) y pulsa **Publicar**.

### 2. App web (PWA y también la APK)

1. En **Configuración del proyecto → Tus apps → Agregar app → Web** (`</>`). Ponle un nombre y no actives Hosting.
2. Copia los valores de `firebaseConfig`.
3. En GitHub: **Settings → Secrets and variables → Actions → pestaña Variables → New repository variable**. Crea una por cada valor:

| Variable | Valor |
|---|---|
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_APP_ID` | `appId` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `storageBucket` (opcional) |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` (opcional) |

> Estos valores **no son secretos**: identifican el proyecto. La protección real es el inicio de sesión y las reglas de Firestore.

### 3. App Android (APK)

El inicio de sesión de Google en la APK es nativo y necesita que Firebase conozca la **firma** de tu APK.

1. Saca las huellas del keystore con el que firma el CI (el mismo de `FUERZA_KEYSTORE_BASE64`):

   ```bash
   keytool -list -v -keystore fuerza.p12 -alias fuerza -storetype PKCS12
   ```

   Copia **SHA-1** y **SHA-256**.

   > ¿No tienes el archivo `.p12` a mano? No hace falta: ejecuta el workflow **Compilar APK Android** y abre la ejecución en *Actions*. El resumen de la ejecución (y el paso «Mostrar huellas de la firma») muestra **SHA1** y **SHA256**.
2. En Firebase: **Configuración del proyecto → Tus apps → Agregar app → Android**.
   - Nombre del paquete: `io.github.asteriks7.fuerza`
   - Pega las huellas SHA-1 y SHA-256 (se pueden añadir después en *Huellas digitales del certificado*).
3. Descarga **`google-services.json`** (hazlo *después* de añadir las huellas, para que incluya el cliente OAuth).
4. Conviértelo a base64 y guárdalo como **secreto** de GitHub llamado `FUERZA_GOOGLE_SERVICES_BASE64`:

   ```bash
   base64 -w0 google-services.json        # Linux / Git Bash
   ```
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("google-services.json"))   # PowerShell
   ```

   (*Settings → Secrets and variables → Actions → Secrets → New repository secret*).
5. Lanza de nuevo el workflow **Compilar APK Android** y actualiza la APK en el teléfono.

### 4. Probar en tu computador (opcional)

```bash
cp .env.example .env.local   # y pega los valores de la sección 2
npm run dev
```

Abre la app, ve a *Ajustes → Nube* y enciende la sincronización.

## Problemas frecuentes

| Mensaje o síntoma | Causa y solución |
|---|---|
| "Esta versión no tiene Firebase configurado" | Faltan las variables `VITE_FIREBASE_*` en la compilación (sección 2). |
| `auth/unauthorized-domain` | Falta agregar `asteriks7.github.io` (o `localhost` en desarrollo) en *Authentication → Configuración → Dominios autorizados*. |
| `auth/operation-not-allowed` | El método Google no está habilitado (sección 1, paso 2). |
| En la APK: el login de Google falla o dice código `10` / `12500` | Faltan las huellas SHA-1/SHA-256 en Firebase, o `google-services.json` es anterior a haberlas añadido (sección 3). |
| "Firebase rechazó el acceso" (`permission-denied`) | Las reglas de Firestore no están publicadas (sección 1, paso 5). |
| "Sin conexión" aunque hay internet | La escritura tardó más de 30 s; se reintenta sola al minuto. |

## Desarrollo

- Lógica pura y probada: `src/cloud/snapshot.ts` (decisión de qué hacer, trozos) y `src/cloud/engine.ts` (motor con la nube y la base inyectadas). Pruebas en `src/cloud/*.test.ts`.
- Piezas con Firebase: `firebase.ts` (carga bajo demanda), `auth.ts`, `firestoreStore.ts`.
- Control y estado: `controller.ts` (cambios, reintentos, conflictos) y `state.ts`.
- Interfaz: `src/features/settings/CloudSection.tsx`.
