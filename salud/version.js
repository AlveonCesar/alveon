/* Versión de la aplicación: único lugar donde se define.
   Formato MAYOR.MENOR.CORRECCIÓN. Al publicar cambios: aumentar el número y agregar la entrada al principio de NOVEDADES.
   También lo usa sw.js para que cada dispositivo descargue la versión nueva. */
self.ALVEON_VERSION = '1.0.1';
self.ALVEON_NOVEDADES = [
  { v: '1.0.1', fecha: '2026-12-01', cambios: ['Instrucciones de instalación en el iPhone con Chrome.'] },
  { v: '1.0.0', fecha: '2026-12-01', cambios: [
    'Primera versión: comidas con horarios, actividad física, sueño, recordatorio de sertralina y análisis.',
    'Datos del iPhone (sueño, pasos y energía activa) mediante un atajo de la app Atajos.',
    'Sincronización y respaldo diario en Google Drive (carpeta Alveon Salud).'] }
];
