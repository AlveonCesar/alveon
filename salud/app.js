/* Alveon Salud – alimentación, horarios, actividad física, sueño y medicación.
   Los datos se guardan en el dispositivo y, opcionalmente, se sincronizan con Google Drive.
   Este archivo contiene: datos, cálculos, utilidades, sincronización y ajustes. */
'use strict';

const STORAGE_KEY = 'alveon-salud-v1';
const LOCAL_KEY = 'alveon-salud-local-v1'; // ajustes propios de cada dispositivo (no se sincronizan)
const LISTAS = ['comidas', 'actividades', 'suenos', 'tomas', 'pesos'];

const TIPOS_COMIDA = [
  { id: 'desayuno', nombre: 'Desayuno', hora: '08:00' },
  { id: 'almuerzo', nombre: 'Almuerzo', hora: '13:00' },
  { id: 'merienda', nombre: 'Merienda', hora: '17:30' },
  { id: 'cena', nombre: 'Cena', hora: '21:00' },
  { id: 'colacion', nombre: 'Colación', hora: '' }
];
const nombreComida = id => (TIPOS_COMIDA.find(t => t.id === id) || { nombre: 'Comida' }).nombre;

/* Actividades con su gasto en MET (Compendio de Actividades Físicas, valores de referencia).
   Gasto adicional al reposo = (MET − 1) × peso (kg) × horas. */
const ACTIVIDADES = [
  { id: 'caminar', nombre: 'Caminar', met: 3.5 },
  { id: 'caminata-rapida', nombre: 'Caminata rápida', met: 4.8 },
  { id: 'correr', nombre: 'Correr', met: 8.5 },
  { id: 'bici', nombre: 'Bicicleta', met: 7 },
  { id: 'bici-fija', nombre: 'Bicicleta fija', met: 6 },
  { id: 'natacion', nombre: 'Natación', met: 6 },
  { id: 'gimnasio', nombre: 'Gimnasio / pesas', met: 5 },
  { id: 'funcional', nombre: 'Entrenamiento funcional', met: 6.5 },
  { id: 'yoga', nombre: 'Yoga / estiramiento', met: 2.5 },
  { id: 'padel', nombre: 'Pádel / tenis', met: 7 },
  { id: 'futbol', nombre: 'Fútbol', met: 7 },
  { id: 'baile', nombre: 'Baile', met: 5 },
  { id: 'casa', nombre: 'Tareas de la casa / jardín', met: 3.3 },
  { id: 'otra', nombre: 'Otra', met: 4 }
];
const INTENSIDADES = [
  { id: 'suave', nombre: 'Suave', factor: 0.8 },
  { id: 'moderada', nombre: 'Moderada', factor: 1 },
  { id: 'intensa', nombre: 'Intensa', factor: 1.25 }
];

/* Alimentos frecuentes con calorías aproximadas por porción (valores orientativos: ajustar a la porción real). */
const ALIMENTOS_BASE = [
  ['Café con leche (taza)', 90], ['Café o té solo', 2], ['Mate sin azúcar', 5], ['Medialuna', 120], ['Factura', 200],
  ['Tostada de pan blanco', 70], ['Tostada integral', 65], ['Queso crema (cucharada)', 50], ['Mermelada (cucharada)', 40],
  ['Dulce de leche (cucharada)', 60], ['Huevo', 75], ['Yogur entero (pote)', 150], ['Yogur descremado (pote)', 90],
  ['Galletitas de agua (3)', 90], ['Banana', 105], ['Manzana', 80], ['Naranja', 60], ['Frutos secos (30 g)', 180],
  ['Ensalada mixta', 80], ['Sopa de verduras (plato)', 100], ['Pechuga de pollo (150 g)', 250], ['Bife de carne (200 g)', 450],
  ['Milanesa de carne', 350], ['Milanesa de pollo', 300], ['Asado (200 g)', 550], ['Pescado a la plancha (150 g)', 200],
  ['Fideos con salsa (plato)', 450], ['Arroz blanco (plato)', 340], ['Puré de papas (plato)', 230], ['Papas fritas (porción)', 360],
  ['Tarta de verdura (porción)', 300], ['Empanada de carne', 290], ['Pizza muzzarella (porción)', 280],
  ['Sándwich de jamón y queso', 350], ['Hamburguesa con pan', 500], ['Alfajor', 250], ['Helado (1/4 kg)', 500],
  ['Gaseosa común (vaso 250 ml)', 105], ['Gaseosa sin azúcar', 1], ['Jugo de naranja (vaso)', 110],
  ['Vino (copa)', 125], ['Cerveza (vaso 350 ml)', 150]
];

/* ---------- Almacenamiento ---------- */
const ahora = () => new Date().toISOString();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function leer(clave) {
  try { return JSON.parse(localStorage.getItem(clave)); } catch (_) { return null; }
}
function escribir(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); return true; } catch (_) { return false; }
}

const PERFIL_BASE = {
  nombre: '', sexo: '', nacimiento: '', altura: '', peso: '',
  actividadBase: 1.2,      // factor de la vida diaria sin contar ejercicio (1,2 = sedentaria)
  objetivo: 'mantener',    // mantener | bajar | subir
  ajusteKcal: 500,         // déficit o superávit diario para el objetivo
  horarios: Object.fromEntries(TIPOS_COMIDA.filter(t => t.hora).map(t => [t.id, t.hora])),
  med: { nombre: 'Sertralina', dosis: '50 mg', hora: '09:00', activo: true },
  actualizado: ''
};

function normalizar(d) {
  const base = { perfil: JSON.parse(JSON.stringify(PERFIL_BASE)) };
  LISTAS.forEach(l => (base[l] = []));
  if (!d || typeof d !== 'object' || !Array.isArray(d.comidas)) return base;
  d.perfil = { ...base.perfil, ...(d.perfil || {}) };
  d.perfil.horarios = { ...base.perfil.horarios, ...(d.perfil.horarios || {}) };
  d.perfil.med = { ...base.perfil.med, ...(d.perfil.med || {}) };
  LISTAS.forEach(l => (d[l] = (Array.isArray(d[l]) ? d[l] : []).filter(r => r && r.id)));
  return d;
}

let db = normalizar(leer(STORAGE_KEY));
let local = { clientId: '', driveConectado: false, ultimaSync: '', ultimoRespaldo: '', pendiente: false, avisoNotif: '', ...(leer(LOCAL_KEY) || {}) };
const guardarLocal = () => escribir(LOCAL_KEY, local);

function save() {
  if (!escribir(STORAGE_KEY, db)) toast('No se pudo guardar en este dispositivo.');
  if (local.driveConectado) { local.pendiente = true; guardarLocal(); programarSync(); }
  pintarNube();
}

const vivos = lista => db[lista].filter(r => !r.borrado);
const delDia = (lista, f) => vivos(lista).filter(r => r.fecha === f).sort((a, b) => String(a.hora || '').localeCompare(String(b.hora || '')));

// Agrega o reemplaza un registro (por id) con la fecha de modificación.
function guardarRegistro(lista, reg) {
  reg.actualizado = ahora();
  const i = db[lista].findIndex(r => r.id === reg.id);
  if (i >= 0) db[lista][i] = reg; else db[lista].push(reg);
  save();
}
// El borrado deja una marca que llega a los demás dispositivos.
function borrarRegistro(lista, id) {
  const i = db[lista].findIndex(r => r.id === id);
  if (i >= 0) db[lista][i] = { id, borrado: true, actualizado: ahora() };
  save();
}

/* Combina dos copias de los datos (de distintos dispositivos): por cada registro gana su versión más reciente. */
function combinar(a, b) {
  a = normalizar(JSON.parse(JSON.stringify(a)));
  b = normalizar(JSON.parse(JSON.stringify(b)));
  const res = { perfil: (a.perfil.actualizado || '') >= (b.perfil.actualizado || '') ? a.perfil : b.perfil };
  for (const l of LISTAS) {
    const m = new Map();
    [...a[l], ...b[l]].forEach(r => {
      const ya = m.get(r.id);
      if (!ya || (r.actualizado || '') > (ya.actualizado || '')) m.set(r.id, r);
    });
    res[l] = [...m.values()];
  }
  return res;
}

/* ---------- Utilidades ---------- */
const $ = sel => document.querySelector(sel);
const view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoy = () => iso(new Date());
const horaActual = () => new Date().toTimeString().slice(0, 5);
function sumarDias(f, n) {
  const [y, m, d] = f.split('-').map(Number);
  return iso(new Date(y, m - 1, d + n));
}
const fmtFecha = f => (f ? f.split('-').reverse().join('/') : '—');
const DIAS_SEM = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
function fmtDia(f) {
  if (f === hoy()) return 'Hoy';
  if (f === sumarDias(hoy(), -1)) return 'Ayer';
  const [y, m, d] = f.split('-').map(Number);
  const dia = DIAS_SEM[new Date(y, m - 1, d).getDay()];
  return dia[0].toUpperCase() + dia.slice(1) + ' ' + fmtFecha(f).slice(0, 5);
}
const minutos = h => (h && /^\d{1,2}:\d{2}/.test(h) ? Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)) : null);
const fmtMin = m => `${String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, '0')}:${String(((m % 60) + 60) % 60).padStart(2, '0')}`;
function fmtHoras(h) {
  if (h == null || isNaN(h)) return '—';
  const t = Math.round(h * 60);
  return `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, '0')} min`;
}
const num = v => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
const redondo = n => Math.round(n || 0);
const miles = n => redondo(n).toLocaleString('es-AR');
const promedio = arr => (arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : null);

function toast(msg, ms = 2000) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), ms);
}

/* ---------- Cálculos de energía ---------- */
function edad(f = hoy()) {
  const n = db.perfil.nacimiento;
  if (!n) return null;
  const [y, m, d] = n.split('-').map(Number), [fy, fm, fd] = f.split('-').map(Number);
  return fy - y - (fm < m || (fm === m && fd < d) ? 1 : 0);
}
// Último peso registrado hasta esa fecha; si no hay, el del perfil.
function pesoEn(f = hoy()) {
  const p = vivos('pesos').filter(r => r.fecha <= f).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  return p ? Number(p.kg) : num(db.perfil.peso);
}
const perfilCompleto = () => !!(db.perfil.sexo && db.perfil.nacimiento && num(db.perfil.altura) && pesoEn());

// Metabolismo basal (fórmula de Mifflin-St Jeor).
function metabolismoBasal(f = hoy()) {
  if (!perfilCompleto()) return null;
  const s = db.perfil.sexo === 'm' ? 5 : -161;
  return 10 * pesoEn(f) + 6.25 * num(db.perfil.altura) - 5 * edad(f) + s;
}
// Gasto de un día sin ejercicio: basal × factor de la vida diaria.
const gastoBase = f => { const b = metabolismoBasal(f); return b == null ? null : b * (Number(db.perfil.actividadBase) || 1.2); };

function kcalActividad(a, f) {
  if (num(a.kcal) != null) return Number(a.kcal);
  const t = ACTIVIDADES.find(x => x.id === a.tipo) || ACTIVIDADES[ACTIVIDADES.length - 1];
  const i = INTENSIDADES.find(x => x.id === a.intensidad) || INTENSIDADES[1];
  const kg = pesoEn(f) || 70;
  return Math.max(0, (t.met * i.factor - 1) * kg * (Number(a.minutos) || 0) / 60);
}
/* Gasto por actividad del día. Si se importó la energía activa del iPhone, se toma el mayor valor entre
   ese dato y la suma de lo registrado a mano, para no contar dos veces el mismo ejercicio. */
function actividadDelDia(f) {
  const lista = delDia('actividades', f);
  const iphone = lista.filter(a => a.origen === 'iphone');
  const manual = lista.filter(a => a.origen !== 'iphone');
  const kManual = manual.reduce((s, a) => s + kcalActividad(a, f), 0);
  const kIphone = iphone.reduce((s, a) => s + (Number(a.kcal) || 0), 0);
  const pasos = iphone.reduce((s, a) => s + (Number(a.pasos) || 0), 0);
  return { kcal: Math.max(kManual, kIphone), kManual, kIphone, pasos, minutos: manual.reduce((s, a) => s + (Number(a.minutos) || 0), 0), lista };
}
const consumido = f => delDia('comidas', f).reduce((s, c) => s + (Number(c.kcal) || 0), 0);
const ajusteObjetivo = () => (db.perfil.objetivo === 'bajar' ? -1 : db.perfil.objetivo === 'subir' ? 1 : 0) * (Number(db.perfil.ajusteKcal) || 0);

function balanceDia(f) {
  const base = gastoBase(f), act = actividadDelDia(f), comido = consumido(f);
  const gasto = base == null ? null : base + act.kcal;
  return {
    comido, base, act, gasto,
    meta: gasto == null ? null : gasto + ajusteObjetivo(),
    balance: gasto == null ? null : comido - gasto // positivo: se comió más de lo gastado
  };
}

/* ---------- Medicación ---------- */
const tomaDelDia = f => delDia('tomas', f)[0];
function estadoMedicacion() {
  const med = db.perfil.med;
  if (!med.activo) return { estado: 'inactivo' };
  const t = tomaDelDia(hoy());
  if (t) return { estado: 'tomada', toma: t };
  const atraso = minutos(horaActual()) - minutos(med.hora || '09:00');
  return { estado: atraso >= 0 ? 'pendiente' : 'proxima', atraso };
}

/* ---------- Encabezado y navegación ---------- */
let seccion = 'hoy';
let refrescarVista = () => irInicio();
function setHeader(title, back) {
  $('#title').textContent = title;
  const b = $('#btn-back');
  b.hidden = !back;
  b.onclick = back || null;
  document.body.classList.toggle('con-nav', !back);
  $('#bottom-nav').hidden = !!back;
  document.querySelectorAll('#bottom-nav [data-sec]').forEach(x => x.classList.toggle('on', x.dataset.sec === seccion));
  window.scrollTo(0, 0);
}

/* ---------- Sincronización con Google Drive ---------- */
const clientId = () => (window.ALVEON_CONFIG || {}).googleClientId || local.clientId;
let syncTimer = null, sincronizando = false;

function programarSync() {
  clearTimeout(syncTimer);
  if (Drive.tieneToken()) syncTimer = setTimeout(() => sincronizar(false), 2000);
}

async function sincronizar(interactivo, opciones = {}) {
  if (sincronizando) return;
  if (!navigator.onLine) { if (interactivo) toast('Sin conexión. Se sincronizará más tarde.'); return; }
  sincronizando = true; pintarNube();
  try {
    if (!Drive.tieneToken()) {
      if (!interactivo) return;
      estadoSync('Esperando la autorización en la ventana de Google…');
      await Drive.autorizar(clientId(), { consentimiento: !local.driveConectado && !local.cuenta, cuenta: local.cuenta, elegirCuenta: !!opciones.elegirCuenta });
      estadoSync('Autorización recibida.');
    }
    const respaldo = local.ultimoRespaldo !== hoy() ? hoy() : null;
    const inicio = ahora();
    const datos = await Drive.sincronizar(db, async (a, b) => combinar(a, b), respaldo, estadoSync);
    db = normalizar(datos);
    escribir(STORAGE_KEY, db);
    Object.assign(local, { driveConectado: true, ultimaSync: inicio, pendiente: false });
    if (!local.cuenta || opciones.elegirCuenta) { try { local.cuenta = await Drive.cuenta(); } catch (_) { /* se intentará la próxima vez */ } }
    if (respaldo) local.ultimoRespaldo = respaldo;
    guardarLocal();
    estadoSync('');
    if (interactivo) toast('Datos sincronizados con Google Drive.');
    // No se redibuja la pantalla si el usuario está completando un formulario.
    if (!document.querySelector('form.editando')) refrescarVista();
  } catch (e) {
    const msg = e.message || 'No se pudo sincronizar.';
    estadoSync(msg, true);
    if (interactivo) toast(msg, 8000);
  } finally {
    sincronizando = false; pintarNube();
  }
}

/* Conexión alternativa (sin ventana emergente): la página va a Google y vuelve con el permiso. */
const direccionRetorno = () => new URL('index.html', location.href.split('#')[0].split('?')[0]).href;
function conectarPorRedireccion() {
  if (!clientId()) { toast('Primero ingrese el ID de cliente de Google.'); return; }
  const estado = uid();
  try { sessionStorage.setItem('alveon-salud-oauth', estado); } catch (_) { /* sin almacenamiento */ }
  location.href = Drive.urlRedireccion(clientId(), direccionRetorno(), estado, local.cuenta);
}
function procesarRetornoGoogle() {
  let estado = '';
  try { estado = sessionStorage.getItem('alveon-salud-oauth') || ''; } catch (_) { /* sin almacenamiento */ }
  const r = Drive.leerRedireccion(location.hash, estado);
  if (!r) return false;
  try { sessionStorage.removeItem('alveon-salud-oauth'); } catch (_) { /* sin almacenamiento */ }
  history.replaceState(null, '', location.pathname + location.search);
  renderAjustes();
  if (r.error) { estadoSync(r.error, true); toast(r.error, 8000); return true; }
  refrescarVista = renderAjustes;
  sincronizar(true).then(() => { refrescarVista = irInicio; renderAjustes(); });
  return true;
}
window.addEventListener('drive-token', () => {
  refrescarVista = $('#sync-estado') ? renderAjustes : irInicio;
  sincronizar(true).then(() => { refrescarVista = irInicio; });
});
window.addEventListener('drive-error', e => { estadoSync(e.detail, true); toast(e.detail, 8000); });

let ultimoEstadoSync = { texto: '', error: false };
function estadoSync(texto, error = false) {
  ultimoEstadoSync = { texto, error };
  const el = $('#sync-estado');
  if (el) { el.textContent = texto; el.className = 'sync-estado' + (error ? ' error' : '') + (texto ? '' : ' vacio'); }
}
function pintarNube() {
  const b = $('#btn-sync');
  if (!local.driveConectado) { b.hidden = true; return; }
  b.hidden = false;
  b.classList.toggle('girando', sincronizando);
  b.dataset.estado = local.pendiente ? 'pendiente' : Drive.tieneToken() ? 'ok' : 'inactivo';
  b.title = local.pendiente ? 'Hay cambios sin sincronizar. Toque para sincronizar.' :
    `Última sincronización: ${local.ultimaSync ? new Date(local.ultimaSync).toLocaleString('es-AR') : '—'}`;
}

/* ---------- Instalación ---------- */
let eventoInstalar = null;
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); eventoInstalar = e; });
window.addEventListener('appinstalled', () => { eventoInstalar = null; toast('Aplicación instalada.'); });

function descargar(blob, nombre) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- Ajustes ---------- */
function renderAjustes() {
  setHeader('Ajustes', () => irInicio());
  const p = db.perfil, cidFijo = !!(window.ALVEON_CONFIG || {}).googleClientId;
  const opt = (v, t, sel) => `<option value="${esc(v)}"${String(sel) === String(v) ? ' selected' : ''}>${esc(t)}</option>`;
  view.innerHTML = `
    <form class="card editando" id="fperfil">
      <h2>Perfil</h2>
      <p class="hint">Se usa para estimar el gasto calórico diario (fórmula de Mifflin-St Jeor).</p>
      <div class="grid2">
        <div class="form-row"><label for="p-sexo">Sexo</label>
          <select class="field" id="p-sexo">${opt('', 'Elegir…', p.sexo)}${opt('m', 'Masculino', p.sexo)}${opt('f', 'Femenino', p.sexo)}</select></div>
        <div class="form-row"><label for="p-nac">Fecha de nacimiento</label>
          <input class="field" id="p-nac" type="date" value="${esc(p.nacimiento)}" max="${hoy()}"></div>
        <div class="form-row"><label for="p-alt">Altura (cm)</label>
          <input class="field" id="p-alt" type="number" inputmode="decimal" min="100" max="230" value="${esc(p.altura)}"></div>
        <div class="form-row"><label for="p-peso">Peso actual (kg)</label>
          <input class="field" id="p-peso" type="number" inputmode="decimal" step="0.1" min="30" max="300" value="${esc(pesoEn() ?? '')}"></div>
      </div>
      <div class="form-row"><label for="p-act">Actividad diaria sin contar ejercicio</label>
        <select class="field" id="p-act">
          ${opt(1.2, 'Sedentaria (oficina, poco movimiento)', p.actividadBase)}
          ${opt(1.375, 'Ligera (de pie o caminando parte del día)', p.actividadBase)}
          ${opt(1.55, 'Activa (trabajo físico)', p.actividadBase)}
        </select>
        <p class="hint" style="margin-top:6px">El ejercicio se suma aparte, desde la sección Actividad. Si importa la energía activa del iPhone, elija "Sedentaria" para no contar el movimiento dos veces.</p></div>
      <div class="grid2">
        <div class="form-row"><label for="p-obj">Objetivo</label>
          <select class="field" id="p-obj">${opt('mantener', 'Mantener el peso', p.objetivo)}${opt('bajar', 'Bajar de peso', p.objetivo)}${opt('subir', 'Subir de peso', p.objetivo)}</select></div>
        <div class="form-row"><label for="p-aj">Diferencia diaria (kcal)</label>
          <input class="field" id="p-aj" type="number" inputmode="numeric" min="0" max="1000" step="50" value="${esc(p.ajusteKcal)}"></div>
      </div>

      <h2 style="margin-top:18px">Horarios de comida</h2>
      <p class="hint">Horarios propuestos. En Análisis se compara la hora real de cada comida con estos horarios.</p>
      <div class="grid2">
        ${TIPOS_COMIDA.filter(t => t.hora).map(t => `<div class="form-row"><label for="h-${t.id}">${t.nombre}</label>
          <input class="field" id="h-${t.id}" type="time" value="${esc(p.horarios[t.id] || '')}"></div>`).join('')}
      </div>

      <h2 style="margin-top:18px">Medicación diaria</h2>
      <label class="check"><input type="checkbox" id="m-act"${p.med.activo ? ' checked' : ''}> Recordatorio activo</label>
      <div class="grid2">
        <div class="form-row"><label for="m-nom">Medicamento</label><input class="field" id="m-nom" value="${esc(p.med.nombre)}"></div>
        <div class="form-row"><label for="m-dos">Dosis</label><input class="field" id="m-dos" value="${esc(p.med.dosis)}"></div>
      </div>
      <div class="form-row"><label for="m-hora">Hora de la toma</label><input class="field" id="m-hora" type="time" value="${esc(p.med.hora)}"></div>
      <p class="hint">La dosis y el horario son los que indicó su médico; la aplicación sólo los recuerda.</p>
      <button class="btn primary" type="submit">Guardar</button>
    </form>

    <div class="card">
      <h2>Recordatorio en el iPhone</h2>
      <p class="hint">Una aplicación web no puede mostrar avisos con la pantalla bloqueada si no está abierta. Para no depender de eso, agregue el recordatorio al Calendario del iPhone: suena todos los días a la hora de la toma, aunque la aplicación esté cerrada.</p>
      <button class="btn primary" id="m-ics">Agregar recordatorio diario al Calendario</button>
      <p class="hint" style="margin-top:10px">Alternativa: en la app <b>Salud</b> del iPhone → <b>Explorar</b> → <b>Medicamentos</b> → <b>Agregar un medicamento</b>, con horario diario.
        Con la aplicación abierta, también se muestra un aviso en pantalla a la hora de la toma${'Notification' in window ? ' y, si lo autoriza, una notificación' : ''}.</p>
      ${'Notification' in window && Notification.permission !== 'granted' ? '<button class="btn" id="m-notif">Permitir notificaciones</button>' : ''}
    </div>

    <div class="card">
      <h2>Datos del iPhone (sueño, pasos y energía)</h2>
      <p class="hint">La aplicación Salud del iPhone no comparte datos directamente con páginas web. Se usa un atajo de la app <b>Atajos</b> que lee los datos del día y los copia; luego, en <b>Hoy</b>, se toca <b>Pegar datos del iPhone</b>.</p>
      <button class="btn" id="v-atajo">Ver cómo crear el atajo</button>
    </div>

    <div class="card">
      <h2>Google Drive</h2>
      <p class="hint">Sincroniza los datos entre dispositivos y guarda un respaldo diario en la carpeta <b>Alveon Salud</b> del Drive. Use la cuenta de Google de Alveon.</p>
      ${cidFijo ? '' : `<div class="form-row"><label for="c-cid">ID de cliente de Google</label>
        <input class="field" id="c-cid" value="${esc(local.clientId)}" placeholder="xxxxxxxx.apps.googleusercontent.com" autocomplete="off"></div>`}
      <p class="hint">${local.driveConectado
        ? `Conectado${local.cuenta ? ` como <b>${esc(local.cuenta)}</b>` : ''}. Última sincronización: ${local.ultimaSync ? new Date(local.ultimaSync).toLocaleString('es-AR') : '—'}.`
        : 'No conectado.'}</p>
      <p id="sync-estado" class="sync-estado${ultimoEstadoSync.error ? ' error' : ''}${ultimoEstadoSync.texto ? '' : ' vacio'}" role="status">${esc(ultimoEstadoSync.texto)}</p>
      <div class="actions">
        <button class="btn primary" id="c-sync">${local.driveConectado ? 'Sincronizar ahora' : 'Conectar Google Drive'}</button>
        ${local.driveConectado ? '<button class="btn danger" id="c-desc">Desconectar</button>' : '<button class="btn" id="c-redir">Conectar con otro método</button>'}
      </div>
      ${local.driveConectado ? '<button class="btn" id="c-cuenta">Cambiar de cuenta de Google</button>' : `<p class="hint">"Conectar con otro método" no usa ventana emergente.
        Requiere agregar <b>${esc(direccionRetorno())}</b> en "URI de redireccionamiento autorizados" del ID de cliente en Google Cloud.</p>`}
    </div>

    <div class="card">
      <h2>Instalar en otros dispositivos</h2>
      ${eventoInstalar && !instalada() ? '<button class="btn primary" id="c-inst" style="margin-bottom:10px">Instalar en este dispositivo</button>' : ''}
      <a class="btn" href="instalar.html">Página de instalación (enlace, QR e instrucciones)</a>
    </div>

    <div class="card">
      <h2>Acerca de</h2>
      <p class="value" style="margin-top:0">Alveon Salud · <b>versión ${esc(self.ALVEON_VERSION)}</b>
        <span class="hint">(${fmtFecha((self.ALVEON_NOVEDADES[0] || {}).fecha)})</span></p>
      <p class="hint">Las calorías son estimaciones orientativas y no reemplazan la indicación de un profesional de la salud.</p>
      <details class="novedades">
        <summary>Historial de versiones</summary>
        ${self.ALVEON_NOVEDADES.map(n => `<div class="visit"><div class="meta"><span>Versión ${esc(n.v)}</span><span class="hint">${fmtFecha(n.fecha)}</span></div>
          <ul>${n.cambios.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>`).join('')}
      </details>
    </div>

    <div class="card">
      <h2>Copia de seguridad manual</h2>
      <p class="hint">Archivo JSON con todos los datos, para guardar o pasar a otro equipo.</p>
      <div class="actions">
        <button class="btn" id="exp">Exportar copia</button>
        <label class="btn" for="imp">Importar copia</label>
      </div>
      <input type="file" id="imp" accept="application/json,.json" hidden>
    </div>`;

  $('#fperfil').onsubmit = e => {
    e.preventDefault();
    const peso = num($('#p-peso').value);
    Object.assign(p, {
      sexo: $('#p-sexo').value, nacimiento: $('#p-nac').value, altura: $('#p-alt').value,
      actividadBase: Number($('#p-act').value), objetivo: $('#p-obj').value,
      ajusteKcal: Math.max(0, Math.min(1000, parseInt($('#p-aj').value, 10) || 0)),
      med: { nombre: $('#m-nom').value.trim() || 'Medicamento', dosis: $('#m-dos').value.trim(), hora: $('#m-hora').value || '09:00', activo: $('#m-act').checked },
      actualizado: ahora()
    });
    TIPOS_COMIDA.filter(t => t.hora).forEach(t => (p.horarios[t.id] = $('#h-' + t.id).value));
    // Un peso distinto del último registrado se guarda como registro de peso de hoy.
    if (peso && peso !== pesoEn()) {
      p.peso = peso;
      const ya = vivos('pesos').find(r => r.fecha === hoy());
      guardarRegistro('pesos', { id: ya ? ya.id : uid(), fecha: hoy(), kg: peso });
    }
    save(); toast('Ajustes guardados.'); irInicio();
  };
  $('#m-ics').onclick = descargarRecordatorio;
  if ($('#m-notif')) $('#m-notif').onclick = async () => {
    const r = await Notification.requestPermission();
    toast(r === 'granted' ? 'Notificaciones permitidas.' : 'No se otorgó el permiso de notificaciones.');
    renderAjustes();
  };
  $('#v-atajo').onclick = renderAtajo;
  $('#c-sync').onclick = async () => {
    if ($('#c-cid')) { local.clientId = $('#c-cid').value.trim(); guardarLocal(); }
    if (!clientId()) { toast('Primero ingrese el ID de cliente de Google.'); return; }
    refrescarVista = renderAjustes;
    await sincronizar(true);
    refrescarVista = irInicio;
    renderAjustes();
  };
  if ($('#c-redir')) $('#c-redir').onclick = conectarPorRedireccion;
  if ($('#c-cuenta')) $('#c-cuenta').onclick = async () => {
    Drive.olvidarToken();
    refrescarVista = renderAjustes;
    await sincronizar(true, { elegirCuenta: true });
    refrescarVista = irInicio;
    renderAjustes();
  };
  if ($('#c-desc')) $('#c-desc').onclick = () => {
    if (!confirm('¿Desconectar Google Drive en este dispositivo? Los datos locales y los de Drive se conservan.')) return;
    Drive.desconectar(); Object.assign(local, { driveConectado: false, pendiente: false, cuenta: '' }); guardarLocal(); pintarNube(); renderAjustes();
  };
  if ($('#c-inst')) $('#c-inst').onclick = async () => { eventoInstalar.prompt(); await eventoInstalar.userChoice; eventoInstalar = null; renderAjustes(); };
  $('#exp').onclick = () => descargar(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }), `alveon-salud-respaldo-${hoy()}.json`);
  $('#imp').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const d = JSON.parse(await file.text());
      if (!d || !Array.isArray(d.comidas)) throw new Error();
      if (!confirm(`El archivo contiene ${d.comidas.filter(c => !c.borrado).length} comida(s). Se combinará con los datos actuales. ¿Continuar?`)) return;
      db = combinar(db, d);
      save(); toast('Copia importada.'); irInicio();
    } catch (_) { toast('El archivo no es una copia válida.'); }
  };
}

/* Archivo de calendario (.ics) con un evento diario y alarma a la hora de la toma. */
function descargarRecordatorio() {
  const med = db.perfil.med, [hh, mm] = (med.hora || '09:00').split(':');
  const dia = hoy().replace(/-/g, '');
  const sello = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const titulo = `Tomar ${med.nombre}${med.dosis ? ' ' + med.dosis : ''}`;
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Alveon//Alveon Salud//ES', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', `UID:alveon-salud-med-${uid()}@alveoncesar.github.io`, `DTSTAMP:${sello}`,
    `DTSTART:${dia}T${hh}${mm}00`, `DURATION:PT10M`, 'RRULE:FREQ=DAILY',
    `SUMMARY:${titulo}`, 'DESCRIPTION:Registre la toma en Alveon Salud (Hoy → Registrar toma).',
    `URL:${new URL('index.html', location.href.split('#')[0]).href}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${titulo}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', ''
  ].join('\r\n');
  descargar(new Blob([ics], { type: 'text/calendar' }), 'recordatorio-medicacion.ics');
  toast('Abra el archivo y toque "Agregar todo" para guardarlo en el Calendario.', 5000);
}

/* ---------- Atajo del iPhone ---------- */
function renderAtajo() {
  setHeader('Atajo del iPhone', renderAjustes);
  view.innerHTML = `
    <div class="card guia">
      <h2>Qué hace</h2>
      <p>Lee de la app Salud las horas de sueño de anoche, los pasos y la energía activa del día, le pide el puntaje de sueño que muestra su dispositivo y copia todo en un texto. Después se pega en esta aplicación.</p>
      <h2>Crear el atajo (una sola vez)</h2>
      <ol>
        <li>Abra la app <b>Atajos</b> → pestaña <b>Atajos</b> → botón <b>+</b>. Nómbrelo <b>Datos para Alveon</b>.</li>
        <li>Agregue la acción <b>Buscar muestras de salud</b>: tipo <b>Análisis del sueño</b>, filtro <b>Fecha de finalización</b> está <b>en las últimas 24 horas</b>, y <b>Valor</b> es <b>Dormido</b> (en iOS reciente: Núcleo, Profundo y REM; agregue los tres con "cualquiera"). Toque la variable resultante y elija <b>Duración</b>.</li>
        <li>Agregue <b>Calcular estadísticas</b> → <b>Suma</b> de esas duraciones. Luego <b>Calcular</b>: resultado ÷ <b>3600</b> (si la duración está en segundos) para obtener horas.</li>
        <li>Agregue otra <b>Buscar muestras de salud</b>: tipo <b>Pasos</b>, <b>Fecha de inicio</b> es <b>hoy</b>, y <b>Calcular estadísticas → Suma</b>.</li>
        <li>Agregue otra <b>Buscar muestras de salud</b>: tipo <b>Energía activa</b>, <b>Fecha de inicio</b> es <b>hoy</b>, y <b>Calcular estadísticas → Suma</b>.</li>
        <li>Agregue <b>Solicitar entrada</b>: tipo <b>Número</b>, pregunta <b>Puntaje de sueño (0 a 100)</b>.</li>
        <li>Agregue <b>Texto</b> con este contenido, reemplazando cada palabra en mayúsculas por la variable correspondiente:
          <pre class="codigo">ALVEON-SALUD
fecha=FECHA ACTUAL (formato aaaa-MM-dd)
sueno=HORAS DE SUEÑO
puntaje=PUNTAJE
pasos=PASOS
kcal=ENERGÍA ACTIVA</pre>
          Para la fecha use la variable <b>Fecha actual</b>, toque sobre ella → <b>Formato de fecha: Personalizado</b> → <b>yyyy-MM-dd</b>.</li>
        <li>Agregue <b>Copiar al portapapeles</b> y, al final, <b>Mostrar notificación</b> con el texto <b>Datos copiados: abra Alveon Salud y toque Pegar datos del iPhone</b>.
          (No use "Abrir URL": abriría el navegador, que en el iPhone guarda los datos por separado del ícono instalado.)</li>
      </ol>
      <h2>Uso diario</h2>
      <ol>
        <li>Ejecute el atajo (desde la app Atajos, un widget o diciendo "Oye Siri, Datos para Alveon").</li>
        <li>Abra Alveon Salud desde su ícono y en <b>Hoy</b> toque <b>Pegar datos del iPhone</b>. Si el iPhone pregunta, toque <b>Permitir pegar</b>.</li>
      </ol>
      <p class="hint">Opcional: en Atajos → <b>Automatización</b> → <b>Hora del día</b>, ejecute el atajo cada noche antes de acostarse (por ejemplo, 22:30): así toma el sueño de la noche anterior y los pasos y la energía del día completo. Si vuelve a pegar el mismo día, los datos se actualizan (no se duplican).</p>
      <p class="hint">Los datos también pueden ingresarse a mano en las secciones Sueño y Actividad.</p>
      <button class="btn" id="copiar-plantilla">Copiar el texto de ejemplo</button>
    </div>`;
  $('#copiar-plantilla').onclick = async () => {
    try { await navigator.clipboard.writeText(`ALVEON-SALUD\nfecha=${hoy()}\nsueno=7.5\npuntaje=80\npasos=8000\nkcal=350`); toast('Texto copiado.'); }
    catch (_) { toast('No se pudo copiar.'); }
  };
}

/* El inicio de la aplicación está en main.js. */
