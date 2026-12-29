import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { isNativeApp } from './lib/alerts';
import { registerPwa } from './app/UpdateBanner';
import { initCloud } from './cloud/controller';
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/cinzel/latin-900.css';
import './index.css';

// En la APK los archivos ya van dentro de la app: no hace falta service worker.
if (!isNativeApp) registerPwa();

// Pide almacenamiento persistente para que Android no borre IndexedDB
// cuando el dispositivo se quede sin espacio.
void navigator.storage?.persist?.();

// Nube opcional (Firebase): no hace nada si no está configurada o el interruptor está apagado.
initCloud();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
