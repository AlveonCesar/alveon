/* Inicio de la aplicación, navegación y recordatorio de medicación con la aplicación abierta. */
'use strict';

$('#btn-settings').onclick = renderAjustes;
$('#btn-sync').onclick = () => sincronizar(true);
document.querySelectorAll('#bottom-nav [data-sec]').forEach(b => (b.onclick = () => {
  seccion = b.dataset.sec;
  try { localStorage.setItem('alveon-salud-seccion', seccion); } catch (_) { /* sin almacenamiento */ }
  irInicio();
}));
window.addEventListener('online', programarSync);
escribir(STORAGE_KEY, db);
try { seccion = localStorage.getItem('alveon-salud-seccion') || 'hoy'; } catch (_) { /* sin almacenamiento */ }
if (location.hash === '#pegar') seccion = 'hoy';
procesarImportacionUrl();
if (!procesarRetornoGoogle()) irInicio();
if (!perfilCompleto() && !vivos('comidas').length) renderAjustes();
pintarNube();
Drive.precargar(clientId()).catch(() => { /* sin conexión: se reintenta al tocar Conectar */ });
if (local.driveConectado && Drive.tieneToken()) setTimeout(() => sincronizar(false), 800);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

/* Recordatorio: si la aplicación está abierta a la hora de la toma, muestra un aviso (una vez por día). */
async function revisarRecordatorio() {
  const st = estadoMedicacion();
  if (st.estado !== 'pendiente' || local.avisoNotif === hoy()) return;
  local.avisoNotif = hoy(); guardarLocal();
  const med = db.perfil.med, texto = `Es la hora de tomar ${med.nombre}${med.dosis ? ' ' + med.dosis : ''}.`;
  toast(texto, 8000);
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) reg.showNotification('Alveon Salud', { body: texto, icon: 'icons/icon-192.png', tag: 'medicacion' });
      else new Notification('Alveon Salud', { body: texto, icon: 'icons/icon-192.png' });
    } catch (_) { /* sin notificaciones */ }
  }
  if (seccion === 'hoy' && !document.querySelector('form.editando') && !$('#btn-back').onclick) renderHoy();
}
setInterval(revisarRecordatorio, 30000);
setTimeout(revisarRecordatorio, 1500);
// Al volver a la aplicación (por ejemplo, desde otra app), se actualiza la pantalla de Hoy.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && seccion === 'hoy' && $('#bottom-nav').hidden === false) renderHoy();
});
