# Gym Salinas

App personal de registro de gimnasio, instalada como app web (PWA) en el teléfono Android.

## Archivos
- `index.html`: la página de la app.
- `app.js`: toda la lógica (pantallas, cronómetro, gráficos, respaldo).
- `styles.css`: colores y diseño (modo claro y oscuro).
- `sw.js`: service worker (funciona sin internet y siempre busca la última versión).
- `manifest.json` e íconos: instalación como app.
- `fonts/`: letra Inter incluida en la app (licencia SIL OFL en `fonts/OFL.txt`).

## Cómo se trabaja
1. El código se diseña y se prueba en el chat con Claude, con pruebas automáticas en un navegador del tamaño de un teléfono.
2. Cuando está listo y aprobado, se sube directo a `main`. No se usan ramas.
3. `main` es lo que se ve en el teléfono.
4. Cada versión estable se publica en Releases con un nombre claro: `version-1`, `version-2`...
5. Para volver atrás se abre la versión que se necesite en Releases y se restaura su código.

## Datos
Los datos viven en el teléfono (IndexedDB), no en este repositorio. Se respaldan con "Guardar respaldo" en Configuración y, más adelante, en Google Drive al terminar cada entreno.
Este repositorio es público: nunca se suben respaldos, fotos ni datos personales.

## Seguridad
- Sin librerías ni servicios externos; una regla CSP bloquea scripts y conexiones fuera de la app.
- Todo lo que se escribe se muestra como texto, nunca como código.
- Los respaldos se revisan campo por campo antes de cargarse.
- El service worker solo borra sus propios cachés (`gym-salinas-*`).
