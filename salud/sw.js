// Permite usar la aplicación sin conexión una vez abierta por primera vez.
importScripts('version.js');
const PREFIJO = 'alveon-salud-';
const CACHE = PREFIJO + self.ALVEON_VERSION;
const FILES = [
  './', './index.html', './instalar.html', './styles.css', './config.js', './version.js', './drive.js',
  './app.js', './registros.js', './analisis.js', './main.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './lib/qrcode.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

// Sólo borra las cachés propias (no las de otras aplicaciones del mismo sitio).
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIJO) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Red primero, caché como respaldo: así las actualizaciones llegan apenas hay conexión.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});

// Al tocar la notificación del recordatorio, abre la aplicación.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => (cs[0] ? cs[0].focus() : self.clients.openWindow('./index.html'))));
});
