/* Pantallas de registro: Hoy, Comidas, Actividad y Sueño; datos del iPhone y toma de medicación. */
'use strict';

function irInicio() {
  refrescarVista = irInicio;
  return ({ hoy: renderHoy, comidas: renderComidas, actividad: renderActividad, sueno: renderSueno, analisis: renderAnalisis }[seccion] || renderHoy)();
}

/* ---------- Componentes ---------- */
function barra(valor, total, clase = '') {
  const p = total > 0 ? Math.min(100, Math.round(valor / total * 100)) : 0;
  return `<div class="progress ${clase}" role="img" aria-label="${p} %"><span style="width:${p}%"></span></div>`;
}
// Selector de día: ← Hoy →
function selectorDia(f, onCambio) {
  setTimeout(() => {
    $('#dia-ant').onclick = () => onCambio(sumarDias(f, -1));
    $('#dia-sig').onclick = () => onCambio(sumarDias(f, 1));
    $('#dia-sel').onchange = e => e.target.value && onCambio(e.target.value);
  });
  return `<div class="dia-nav">
    <button class="btn" id="dia-ant" aria-label="Día anterior">&larr;</button>
    <label class="dia-actual"><span>${esc(fmtDia(f))}</span><input type="date" id="dia-sel" value="${f}" max="${hoy()}" aria-label="Elegir fecha"></label>
    <button class="btn" id="dia-sig" aria-label="Día siguiente"${f >= hoy() ? ' disabled' : ''}>&rarr;</button>
  </div>`;
}
const opciones = (lista, sel) => lista.map(o => `<option value="${esc(o.id)}"${o.id === sel ? ' selected' : ''}>${esc(o.nombre)}</option>`).join('');
function tipoPorHora(h) {
  const m = minutos(h) ?? 0;
  if (m >= 300 && m < 660) return 'desayuno';
  if (m >= 660 && m < 960) return 'almuerzo';
  if (m >= 960 && m < 1170) return 'merienda';
  if (m >= 1170 || m < 60) return 'cena';
  return 'colacion';
}

/* ---------- Hoy ---------- */
function tarjetaMedicacion() {
  const med = db.perfil.med, st = estadoMedicacion();
  if (st.estado === 'inactivo') return '';
  const nombre = esc(`${med.nombre}${med.dosis ? ' ' + med.dosis : ''}`);
  if (st.estado === 'tomada') {
    return `<div class="card med med-ok"><div class="row-between">
      <div><div class="label">Medicación</div><b>${nombre}</b><div class="hint" style="margin:0">Tomada hoy a las ${esc(st.toma.hora)}</div></div>
      <button class="btn" id="med-deshacer" style="width:auto">Deshacer</button></div></div>`;
  }
  const tarde = st.estado === 'pendiente';
  return `<div class="card med ${tarde ? 'med-pend' : ''}">
    <div class="label">Medicación · ${esc(med.hora)} h</div>
    <p style="margin:2px 0 10px"><b>${nombre}</b> — ${tarde ? `<span class="txt-late">pendiente${st.atraso >= 30 ? ` (hace ${fmtHoras(st.atraso / 60)})` : ''}</span>` : 'todavía no es la hora'}</p>
    <button class="btn primary" id="med-tomar">Registrar toma ahora</button>
    <button class="btn link-btn" id="med-otra">Registrar con otra hora</button>
  </div>`;
}
function conectarMedicacion() {
  const tomar = hora => {
    guardarRegistro('tomas', { id: uid(), fecha: hoy(), hora, dosis: db.perfil.med.dosis, med: db.perfil.med.nombre });
    toast('Toma registrada.'); refrescarVista();
  };
  if ($('#med-tomar')) $('#med-tomar').onclick = () => tomar(horaActual());
  if ($('#med-otra')) $('#med-otra').onclick = () => {
    const h = prompt('Hora de la toma (HH:MM):', db.perfil.med.hora);
    if (h && /^\d{1,2}:\d{2}$/.test(h.trim())) tomar(h.trim().padStart(5, '0')); else if (h) toast('Hora no válida. Use el formato 09:00.');
  };
  if ($('#med-deshacer')) $('#med-deshacer').onclick = () => {
    if (!confirm('¿Quitar el registro de la toma de hoy?')) return;
    borrarRegistro('tomas', tomaDelDia(hoy()).id); refrescarVista();
  };
}

function renderHoy() {
  seccion = 'hoy';
  setHeader('Hoy');
  const f = hoy(), b = balanceDia(f), s = vivos('suenos').find(x => x.fecha === f);
  const comidas = delDia('comidas', f);
  const ahoraMin = minutos(horaActual());
  const franjas = TIPOS_COMIDA.filter(t => t.hora).map(t => {
    const hecha = comidas.filter(c => c.tipo === t.id);
    const objetivo = db.perfil.horarios[t.id];
    let estado;
    if (hecha.length) {
      const dif = minutos(hecha[0].hora) - minutos(objetivo);
      estado = `<span class="pill">${esc(hecha[0].hora)} · ${miles(hecha.reduce((x, c) => x + (Number(c.kcal) || 0), 0))} kcal</span>` +
        (objetivo && Math.abs(dif) > 60 ? ` <span class="pill warn">${dif > 0 ? '+' : '−'}${fmtHoras(Math.abs(dif) / 60)}</span>` : '');
    } else if (objetivo && ahoraMin > minutos(objetivo) + 60) estado = '<span class="pill neutral">sin registrar</span>';
    else estado = `<span class="hint" style="margin:0">${objetivo ? esc(objetivo) + ' h' : ''}</span>`;
    return `<button class="franja" data-tipo="${t.id}"><span>${t.nombre}</span><span>${estado}</span></button>`;
  }).join('');
  const colaciones = comidas.filter(c => c.tipo === 'colacion');

  view.innerHTML = `
    ${perfilCompleto() ? '' : `<div class="card banner"><span>Complete su perfil (sexo, edad, altura y peso) para calcular las calorías del día.</span>
      <button class="btn primary" id="ir-perfil">Completar</button></div>`}
    ${tarjetaMedicacion()}
    <div class="card">
      <div class="row-between"><h2 style="margin:0">Calorías</h2><span class="hint" style="margin:0">${b.meta != null ? 'meta ' + miles(b.meta) + ' kcal' : ''}</span></div>
      <div class="cifras">
        <div><b>${miles(b.comido)}</b><small>consumidas</small></div>
        <div><b>${miles(b.act.kcal)}</b><small>en actividad</small></div>
        <div><b class="${b.meta != null && b.comido > b.meta ? 'txt-late' : 'txt-ok'}">${b.meta != null ? miles(Math.abs(b.meta - b.comido)) : '—'}</b>
          <small>${b.meta != null && b.comido > b.meta ? 'por encima de la meta' : 'disponibles'}</small></div>
      </div>
      ${b.meta != null ? barra(b.comido, b.meta, b.comido > b.meta ? 'excedido' : '') : ''}
      ${b.gasto != null ? `<p class="hint" style="margin:8px 0 0">Gasto estimado: ${miles(b.base)} (base) + ${miles(b.act.kcal)} (actividad) = ${miles(b.gasto)} kcal.
        ${ajusteObjetivo() ? `Meta con ${ajusteObjetivo() < 0 ? 'déficit' : 'superávit'} de ${miles(Math.abs(ajusteObjetivo()))} kcal.` : ''}</p>` : ''}
    </div>

    <div class="actions">
      <button class="btn primary" id="n-comida">+ Comida</button>
      <button class="btn primary" id="n-act">+ Actividad</button>
    </div>

    <div class="card">
      <h2>Comidas y horarios</h2>
      ${franjas}
      ${colaciones.length ? `<button class="franja" data-tipo="colacion"><span>Colaciones (${colaciones.length})</span>
        <span class="pill">${miles(colaciones.reduce((x, c) => x + (Number(c.kcal) || 0), 0))} kcal</span></button>` : ''}
    </div>

    <div class="card">
      <div class="row-between"><h2 style="margin:0">Sueño de anoche</h2><button class="btn link-btn" id="ir-sueno" style="width:auto">${s ? 'Editar' : 'Registrar'}</button></div>
      ${s ? `<div class="cifras"><div><b>${fmtHoras(Number(s.horas))}</b><small>dormidas</small></div>
        <div><b>${s.puntaje != null && s.puntaje !== '' ? esc(s.puntaje) : '—'}</b><small>puntaje</small></div>
        <div><b>${miles(b.act.pasos) || '—'}</b><small>pasos</small></div></div>` : '<p class="hint" style="margin:8px 0 0">Sin datos todavía.</p>'}
    </div>

    <div class="card">
      <h2>Datos del iPhone</h2>
      <p class="hint">Después de ejecutar el atajo <b>Datos para Alveon</b>, toque el botón para cargar sueño, pasos y energía activa.</p>
      <button class="btn${location.hash === '#pegar' ? ' primary' : ''}" id="pegar">Pegar datos del iPhone</button>
    </div>`;

  conectarMedicacion();
  if ($('#ir-perfil')) $('#ir-perfil').onclick = renderAjustes;
  $('#n-comida').onclick = () => formComida(null, f);
  $('#n-act').onclick = () => formActividad(null, f);
  $('#ir-sueno').onclick = () => formSueno(s, f);
  $('#pegar').onclick = pegarDatosIphone;
  view.querySelectorAll('.franja').forEach(x => (x.onclick = () => {
    const hecha = comidas.filter(c => c.tipo === x.dataset.tipo);
    if (hecha.length && x.dataset.tipo !== 'colacion') { estadoDias.comidas = f; seccion = 'comidas'; irInicio(); }
    else formComida(null, f, x.dataset.tipo);
  }));
}

/* ---------- Comidas ---------- */
const estadoDias = { comidas: hoy(), actividad: hoy() };

function renderComidas() {
  seccion = 'comidas';
  setHeader('Comidas');
  const f = estadoDias.comidas, lista = delDia('comidas', f), b = balanceDia(f);
  const grupos = TIPOS_COMIDA.map(t => ({ t, items: lista.filter(c => c.tipo === t.id) })).filter(g => g.items.length);
  view.innerHTML = `
    ${selectorDia(f, d => { estadoDias.comidas = d; renderComidas(); })}
    <div class="summary"><span>${lista.length} registro(s)</span><span><b>${miles(b.comido)}</b> kcal${b.meta != null ? ' de ' + miles(b.meta) : ''}</span></div>
    <button class="btn primary" id="n-comida" style="margin-bottom:12px">+ Agregar comida</button>
    ${grupos.length ? grupos.map(g => `
      <div class="card"><div class="row-between"><h2 style="margin:0">${g.t.nombre}</h2>
        <span class="hint" style="margin:0">${miles(g.items.reduce((x, c) => x + (Number(c.kcal) || 0), 0))} kcal</span></div>
        ${g.items.map(c => `<button class="item" data-id="${c.id}"><span class="hora">${esc(c.hora)}</span>
          <span class="info">${esc(c.descripcion || 'Sin descripción')}${c.nota ? `<small>${esc(c.nota)}</small>` : ''}</span>
          <b>${miles(c.kcal)}</b></button>`).join('')}
      </div>`).join('') : '<p class="empty">No hay comidas registradas este día.</p>'}`;
  $('#n-comida').onclick = () => formComida(null, f);
  view.querySelectorAll('.item').forEach(x => (x.onclick = () => formComida(db.comidas.find(c => c.id === x.dataset.id), f)));
}

// Alimentos propios (de registros anteriores) primero y luego los de referencia.
function alimentosSugeridos() {
  const propios = new Map();
  vivos('comidas').sort((a, b) => (a.actualizado || '').localeCompare(b.actualizado || '')).forEach(c => {
    if (c.descripcion && num(c.kcal) != null) propios.set(c.descripcion.trim().toLowerCase(), [c.descripcion.trim(), Number(c.kcal)]);
  });
  const res = [...propios.values()];
  ALIMENTOS_BASE.forEach(a => { if (!propios.has(a[0].toLowerCase())) res.push(a); });
  return res;
}

function formComida(c, fecha, tipo) {
  const nuevo = !c;
  const hora = c ? c.hora : (fecha === hoy() ? horaActual() : (db.perfil.horarios[tipo] || '13:00'));
  c = c ? { ...c } : { id: uid(), fecha, hora, tipo: tipo || tipoPorHora(hora), descripcion: '', kcal: '', nota: '' };
  const volver = () => irInicio();
  setHeader(nuevo ? 'Nueva comida' : 'Editar comida', volver);
  const sug = alimentosSugeridos();
  view.innerHTML = `
    <form class="card editando" id="fcomida">
      <div class="form-row"><label>Comida</label>
        <div class="choice" id="c-tipo">${TIPOS_COMIDA.map(t => `<button type="button" data-v="${t.id}" class="${t.id === c.tipo ? 'on' : ''}">${t.nombre}</button>`).join('')}</div></div>
      <div class="grid2">
        <div class="form-row"><label for="c-fecha">Fecha</label><input class="field" id="c-fecha" type="date" max="${hoy()}" value="${esc(c.fecha)}" required></div>
        <div class="form-row"><label for="c-hora">Hora</label><input class="field" id="c-hora" type="time" value="${esc(c.hora)}" required></div>
      </div>
      <div class="form-row"><label for="c-desc">Qué comió</label>
        <input class="field" id="c-desc" list="l-alimentos" value="${esc(c.descripcion)}" placeholder="Ej.: Milanesa con ensalada" autocomplete="off" required>
        <datalist id="l-alimentos">${sug.map(a => `<option value="${esc(a[0])}">${a[1]} kcal</option>`).join('')}</datalist></div>
      <div class="grid2">
        <div class="form-row"><label for="c-cant">Porciones</label><input class="field" id="c-cant" type="number" inputmode="decimal" min="0.25" step="0.25" value="1"></div>
        <div class="form-row"><label for="c-kcal">Calorías (kcal)</label><input class="field" id="c-kcal" type="number" inputmode="numeric" min="0" max="5000" value="${esc(c.kcal)}" required></div>
      </div>
      <p class="hint" id="c-ref">${nuevo ? 'Al elegir un alimento de la lista se completan las calorías (valores aproximados; ajústelos a su porción).' : ''}</p>
      <div class="chips" id="c-chips"></div>
      <div class="form-row" style="margin-top:14px"><label for="c-nota">Nota (opcional)</label><input class="field" id="c-nota" value="${esc(c.nota)}" placeholder="Ej.: con hambre, ansiedad, fuera de casa"></div>
      <button class="btn primary" type="submit">Guardar</button>
      ${nuevo ? '' : '<button class="btn danger" type="button" id="c-borrar" style="margin-top:10px">Eliminar</button>'}
    </form>`;

  let base = null; // calorías de una porción del alimento elegido
  const aplicar = () => { if (base != null) $('#c-kcal').value = Math.round(base * (Number($('#c-cant').value) || 1)); };
  const elegir = nombre => {
    const a = sug.find(x => x[0].toLowerCase() === nombre.trim().toLowerCase());
    if (a) { base = a[1]; $('#c-desc').value = a[0]; aplicar(); $('#c-ref').textContent = `${a[0]}: ${a[1]} kcal por porción (aproximado).`; }
  };
  const chips = () => {
    const q = $('#c-desc').value.trim().toLowerCase();
    const l = (q ? sug.filter(a => a[0].toLowerCase().includes(q)) : sug).slice(0, 8);
    $('#c-chips').innerHTML = l.map(a => `<button type="button" class="chip" data-n="${esc(a[0])}">${esc(a[0])} · ${a[1]}</button>`).join('');
    $('#c-chips').querySelectorAll('.chip').forEach(x => (x.onclick = () => { elegir(x.dataset.n); chips(); }));
  };
  $('#c-desc').oninput = () => { base = null; elegir($('#c-desc').value); chips(); };
  $('#c-cant').oninput = aplicar;
  $('#c-kcal').oninput = () => { base = null; };
  $('#c-hora').onchange = () => { if (nuevo && !tipo) pintarTipo(tipoPorHora($('#c-hora').value)); };
  const pintarTipo = v => { c.tipo = v; $('#c-tipo').querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.v === v)); };
  $('#c-tipo').querySelectorAll('button').forEach(x => (x.onclick = () => { tipo = x.dataset.v; pintarTipo(x.dataset.v); }));
  chips();
  $('#fcomida').onsubmit = e => {
    e.preventDefault();
    const cant = Number($('#c-cant').value) || 1;
    const desc = $('#c-desc').value.trim();
    Object.assign(c, {
      fecha: $('#c-fecha').value, hora: $('#c-hora').value, kcal: Math.round(Number($('#c-kcal').value) || 0),
      descripcion: cant !== 1 && base != null ? `${desc} ×${cant}` : desc, nota: $('#c-nota').value.trim()
    });
    guardarRegistro('comidas', c);
    toast('Comida guardada.'); estadoDias.comidas = c.fecha; volver();
  };
  if ($('#c-borrar')) $('#c-borrar').onclick = () => { if (confirm('¿Eliminar esta comida?')) { borrarRegistro('comidas', c.id); volver(); } };
}

/* ---------- Actividad ---------- */
function renderActividad() {
  seccion = 'actividad';
  setHeader('Actividad física');
  const f = estadoDias.actividad, a = actividadDelDia(f);
  view.innerHTML = `
    ${selectorDia(f, d => { estadoDias.actividad = d; renderActividad(); })}
    <div class="card"><div class="cifras">
      <div><b>${miles(a.kcal)}</b><small>kcal de actividad</small></div>
      <div><b>${a.minutos}</b><small>minutos de ejercicio</small></div>
      <div><b>${a.pasos ? miles(a.pasos) : '—'}</b><small>pasos</small></div>
    </div>
    ${a.kIphone && a.kManual ? `<p class="hint" style="margin:8px 0 0">Energía activa del iPhone: ${miles(a.kIphone)} kcal · ejercicios registrados: ${miles(a.kManual)} kcal. Se toma el mayor para no contar dos veces.</p>` : ''}
    </div>
    <button class="btn primary" id="n-act" style="margin-bottom:12px">+ Agregar actividad</button>
    ${a.lista.length ? `<div class="card">${a.lista.map(x => `<button class="item" data-id="${x.id}">
        <span class="hora">${esc(x.hora || '')}</span>
        <span class="info">${x.origen === 'iphone' ? 'Datos del iPhone' : esc((ACTIVIDADES.find(t => t.id === x.tipo) || {}).nombre || 'Actividad')}
          <small>${x.origen === 'iphone' ? `${miles(x.pasos || 0)} pasos · energía activa` : `${esc(x.minutos)} min · ${esc((INTENSIDADES.find(i => i.id === x.intensidad) || {}).nombre || '')}`}</small></span>
        <b>${miles(x.origen === 'iphone' ? x.kcal : kcalActividad(x, f))}</b></button>`).join('')}</div>`
      : '<p class="empty">No hay actividad registrada este día.</p>'}
    <p class="hint">Las calorías se estiman con valores MET de referencia según su peso. Si su reloj o el iPhone informan las calorías del ejercicio, puede escribirlas en el campo "Calorías" para usar ese valor.</p>`;
  $('#n-act').onclick = () => formActividad(null, f);
  view.querySelectorAll('.item').forEach(x => (x.onclick = () => {
    const r = db.actividades.find(y => y.id === x.dataset.id);
    if (r.origen === 'iphone') { if (confirm('Dato importado del iPhone. ¿Eliminarlo?')) { borrarRegistro('actividades', r.id); renderActividad(); } }
    else formActividad(r, f);
  }));
}

function formActividad(a, fecha) {
  const nuevo = !a;
  a = a ? { ...a } : { id: uid(), fecha, hora: fecha === hoy() ? horaActual() : '', tipo: 'caminar', minutos: 30, intensidad: 'moderada', kcal: '', origen: 'manual' };
  const volver = () => irInicio();
  setHeader(nuevo ? 'Nueva actividad' : 'Editar actividad', volver);
  view.innerHTML = `
    <form class="card editando" id="fact">
      <div class="form-row"><label for="a-tipo">Actividad</label><select class="field" id="a-tipo">${opciones(ACTIVIDADES, a.tipo)}</select></div>
      <div class="grid2">
        <div class="form-row"><label for="a-fecha">Fecha</label><input class="field" id="a-fecha" type="date" max="${hoy()}" value="${esc(a.fecha)}" required></div>
        <div class="form-row"><label for="a-hora">Hora</label><input class="field" id="a-hora" type="time" value="${esc(a.hora)}"></div>
        <div class="form-row"><label for="a-min">Duración (min)</label><input class="field" id="a-min" type="number" inputmode="numeric" min="1" max="600" value="${esc(a.minutos)}" required></div>
        <div class="form-row"><label for="a-int">Intensidad</label><select class="field" id="a-int">${opciones(INTENSIDADES, a.intensidad)}</select></div>
      </div>
      <div class="form-row"><label for="a-kcal">Calorías (kcal, opcional)</label>
        <input class="field" id="a-kcal" type="number" inputmode="numeric" min="0" max="5000" value="${esc(a.kcal)}" placeholder="Estimación automática">
        <p class="hint" id="a-est" style="margin-top:6px"></p></div>
      <button class="btn primary" type="submit">Guardar</button>
      ${nuevo ? '' : '<button class="btn danger" type="button" id="a-borrar" style="margin-top:10px">Eliminar</button>'}
    </form>`;
  const leerForm = () => ({ ...a, tipo: $('#a-tipo').value, fecha: $('#a-fecha').value, hora: $('#a-hora').value,
    minutos: Number($('#a-min').value) || 0, intensidad: $('#a-int').value, kcal: $('#a-kcal').value === '' ? '' : Number($('#a-kcal').value) });
  const est = () => { const r = leerForm(); $('#a-est').textContent = `Estimación: ${miles(kcalActividad({ ...r, kcal: '' }, r.fecha))} kcal${pesoEn() ? '' : ' (con 70 kg: cargue su peso en Ajustes)'}.`; };
  view.querySelectorAll('#fact select, #fact input').forEach(x => (x.oninput = est));
  est();
  $('#fact').onsubmit = e => {
    e.preventDefault();
    const r = leerForm();
    guardarRegistro('actividades', r);
    toast('Actividad guardada.'); estadoDias.actividad = r.fecha; volver();
  };
  if ($('#a-borrar')) $('#a-borrar').onclick = () => { if (confirm('¿Eliminar esta actividad?')) { borrarRegistro('actividades', a.id); volver(); } };
}

/* ---------- Sueño ---------- */
function horasEntre(desde, hasta) {
  const a = minutos(desde), b = minutos(hasta);
  if (a == null || b == null) return null;
  return ((b - a + 1440) % 1440) / 60;
}
function claseSueno(s) {
  const p = num(s.puntaje), h = num(s.horas);
  if (p != null) return p >= 80 ? '' : p >= 60 ? 'warn' : 'late';
  if (h != null) return h >= 7 ? '' : h >= 6 ? 'warn' : 'late';
  return 'neutral';
}

function renderSueno() {
  seccion = 'sueno';
  setHeader('Sueño');
  const lista = vivos('suenos').sort((a, b) => b.fecha.localeCompare(a.fecha));
  const ult7 = lista.filter(s => s.fecha > sumarDias(hoy(), -7));
  const ph = promedio(ult7.map(s => num(s.horas)).filter(x => x != null));
  const pp = promedio(ult7.map(s => num(s.puntaje)).filter(x => x != null));
  view.innerHTML = `
    <div class="card"><h2>Últimos 7 días</h2><div class="cifras">
      <div><b>${fmtHoras(ph)}</b><small>promedio dormido</small></div>
      <div><b>${pp != null ? Math.round(pp) : '—'}</b><small>puntaje promedio</small></div>
      <div><b>${ult7.length}</b><small>noches registradas</small></div></div></div>
    <button class="btn primary" id="n-sueno" style="margin-bottom:12px">+ Registrar noche</button>
    ${lista.length ? `<div class="card">${lista.slice(0, 60).map(s => `<button class="item" data-id="${s.id}">
        <span class="info">${esc(fmtDia(s.fecha))}<small>${[s.acostarse && s.levantarse ? `${esc(s.acostarse)} a ${esc(s.levantarse)}` : '', s.origen === 'iphone' ? 'iPhone' : '', s.nota ? esc(s.nota) : ''].filter(Boolean).join(' · ')}</small></span>
        <span class="pill ${claseSueno(s)}">${fmtHoras(num(s.horas))}${num(s.puntaje) != null ? ` · ${esc(s.puntaje)} pts` : ''}</span></button>`).join('')}</div>`
      : '<p class="empty">Todavía no hay noches registradas.</p>'}
    <p class="hint">La fecha de cada noche es el día en que se despertó. El puntaje es el que muestra su dispositivo (0 a 100).</p>`;
  $('#n-sueno').onclick = () => formSueno(null, hoy());
  view.querySelectorAll('.item').forEach(x => (x.onclick = () => formSueno(db.suenos.find(s => s.id === x.dataset.id))));
}

function formSueno(s, fecha) {
  const nuevo = !s;
  s = s ? { ...s } : { id: uid(), fecha: fecha || hoy(), acostarse: '', levantarse: '', horas: '', puntaje: '', nota: '', origen: 'manual' };
  const volver = () => irInicio();
  setHeader(nuevo ? 'Registrar noche' : 'Editar noche', volver);
  view.innerHTML = `
    <form class="card editando" id="fsueno">
      <div class="form-row"><label for="s-fecha">Día en que se despertó</label><input class="field" id="s-fecha" type="date" max="${hoy()}" value="${esc(s.fecha)}" required></div>
      <div class="grid2">
        <div class="form-row"><label for="s-acos">Se acostó</label><input class="field" id="s-acos" type="time" value="${esc(s.acostarse)}"></div>
        <div class="form-row"><label for="s-lev">Se levantó</label><input class="field" id="s-lev" type="time" value="${esc(s.levantarse)}"></div>
        <div class="form-row"><label for="s-horas">Horas dormidas</label><input class="field" id="s-horas" type="number" inputmode="decimal" step="0.05" min="0" max="16" value="${esc(s.horas)}" required></div>
        <div class="form-row"><label for="s-punt">Puntaje (0–100)</label><input class="field" id="s-punt" type="number" inputmode="numeric" min="0" max="100" value="${esc(s.puntaje)}"></div>
      </div>
      <p class="hint">Si completa la hora de acostarse y de levantarse, las horas se calculan solas (puede corregirlas con el dato del dispositivo).</p>
      <div class="form-row"><label for="s-nota">Nota (opcional)</label><input class="field" id="s-nota" value="${esc(s.nota)}" placeholder="Ej.: me desperté varias veces"></div>
      <button class="btn primary" type="submit">Guardar</button>
      ${nuevo ? '' : '<button class="btn danger" type="button" id="s-borrar" style="margin-top:10px">Eliminar</button>'}
    </form>`;
  const calc = () => { const h = horasEntre($('#s-acos').value, $('#s-lev').value); if (h != null) $('#s-horas').value = h.toFixed(2); };
  $('#s-acos').onchange = calc; $('#s-lev').onchange = calc;
  $('#fsueno').onsubmit = e => {
    e.preventDefault();
    const f = $('#s-fecha').value;
    // Una noche por día: si ya hay otra para esa fecha, se reemplaza.
    const otra = vivos('suenos').find(x => x.fecha === f && x.id !== s.id);
    if (otra && !confirm(`Ya hay una noche registrada el ${fmtFecha(f)}. ¿Reemplazarla?`)) return;
    if (otra) borrarRegistro('suenos', otra.id);
    guardarRegistro('suenos', { ...s, fecha: f, acostarse: $('#s-acos').value, levantarse: $('#s-lev').value,
      horas: num($('#s-horas').value), puntaje: num($('#s-punt').value), nota: $('#s-nota').value.trim() });
    toast('Noche guardada.'); volver();
  };
  if ($('#s-borrar')) $('#s-borrar').onclick = () => { if (confirm('¿Eliminar esta noche?')) { borrarRegistro('suenos', s.id); volver(); } };
}

/* ---------- Datos del iPhone ---------- */
// Interpreta números con coma o punto decimal y separadores de miles ("8.500", "7,5 h", "420 kcal").
function leerNumero(v) {
  let t = String(v || '').trim().replace(/[\s  ]/g, '');
  const m = t.match(/-?\d[\d.,]*/);
  if (!m) return null;
  t = m[0];
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) t = t.replace(/[.,]/g, '');
  else t = t.replace(/\.(?=.*[.,])/g, '').replace(',', '.');
  const n = Number(t);
  return isNaN(n) ? null : n;
}
function interpretarTexto(texto) {
  const datos = {};
  String(texto || '').split(/[\n;&]+/).forEach(l => {
    const m = l.match(/^\s*([a-zñ_]+)\s*[=:]\s*(.+?)\s*$/i);
    if (m) datos[m[1].toLowerCase().replace('ñ', 'n')] = m[2];
  });
  if (!datos.fecha && !datos.sueno && !datos.pasos && !datos.kcal) return null;
  const f = /^\d{4}-\d{2}-\d{2}$/.test(datos.fecha || '') ? datos.fecha : hoy();
  let horas = leerNumero(datos.sueno);
  if (horas != null && horas > 24) horas = horas > 1440 ? horas / 3600 : horas / 60; // vino en segundos o minutos
  return { fecha: f, horas, puntaje: leerNumero(datos.puntaje), pasos: leerNumero(datos.pasos), kcal: leerNumero(datos.kcal) };
}
function importarDatos(d) {
  if (!d) { toast('El texto no tiene el formato del atajo (debe empezar con ALVEON-SALUD).', 5000); return false; }
  const partes = [];
  if (d.horas != null || d.puntaje != null) {
    const ya = vivos('suenos').find(s => s.fecha === d.fecha);
    guardarRegistro('suenos', { ...(ya || { id: uid(), fecha: d.fecha, acostarse: '', levantarse: '', nota: '' }),
      horas: d.horas != null ? Math.round(d.horas * 100) / 100 : ya?.horas ?? null,
      puntaje: d.puntaje != null ? Math.round(d.puntaje) : ya?.puntaje ?? null, origen: 'iphone' });
    partes.push('sueño');
  }
  if (d.pasos != null || d.kcal != null) {
    const id = 'iphone-' + d.fecha;
    guardarRegistro('actividades', { id, fecha: d.fecha, hora: '', origen: 'iphone', pasos: Math.round(d.pasos || 0), kcal: Math.round(d.kcal || 0) });
    partes.push('pasos y energía activa');
  }
  toast(partes.length ? `Datos del ${fmtFecha(d.fecha)} cargados: ${partes.join(', ')}.` : 'No se encontraron datos para cargar.', 4000);
  return partes.length > 0;
}
async function pegarDatosIphone() {
  let texto = '';
  try { texto = await navigator.clipboard.readText(); } catch (_) { /* sin permiso: se pide pegar a mano */ }
  if (!/ALVEON-SALUD|sueno\s*=|pasos\s*=/i.test(texto)) {
    texto = prompt('No se pudo leer el portapapeles. Mantenga presionado este campo, toque "Pegar" y luego "Aceptar":', '') || '';
    if (!texto) return;
  }
  if (importarDatos(interpretarTexto(texto))) {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    refrescarVista();
  }
}
// También acepta los datos en la dirección: index.html#importar?fecha=...&sueno=...
function procesarImportacionUrl() {
  const m = location.hash.match(/^#importar\?(.+)$/);
  if (!m) return false;
  history.replaceState(null, '', location.pathname + location.search);
  importarDatos(interpretarTexto(decodeURIComponent(m[1])));
  return false; // se sigue con el inicio normal
}
