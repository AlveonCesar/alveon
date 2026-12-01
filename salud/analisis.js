/* Análisis: balance calórico, horarios de comida, actividad, sueño, medicación y peso. */
'use strict';

let periodoAnalisis = 7;

/* Gráfico de columnas de una serie, con una marca de referencia opcional por día (meta o mínimo recomendado).
   datos: [{ f, v, ref }]. Al tocar o pasar el cursor sobre una columna se muestra su valor. */
function graficoColumnas(id, datos, { unidad = '', fmt = miles, refNombre = '' } = {}) {
  const W = 340, H = 150, izq = 36, der = 6, arr = 10, abj = 22;
  const vals = datos.flatMap(d => [d.v || 0, d.ref || 0]);
  const tope = Math.max(1, ...vals);
  const paso = Math.pow(10, Math.floor(Math.log10(tope)));
  const max = Math.ceil(tope / paso) * paso;
  const ancho = (W - izq - der) / datos.length;
  const grosor = Math.min(24, ancho * 0.62);
  const y = v => arr + (H - arr - abj) * (1 - v / max);
  const ticks = [0, max / 2, max];
  const cada = datos.length > 14 ? 7 : datos.length > 7 ? 2 : 1;
  const columnas = datos.map((d, i) => {
    const cx = izq + ancho * i + ancho / 2, x = cx - grosor / 2;
    const v = d.v || 0, top = y(v), base = y(0), r = Math.min(4, (base - top) / 2, grosor / 2);
    const forma = v > 0 ? `<path class="col" d="M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + grosor - r} Q${x + grosor},${top} ${x + grosor},${top + r} V${base} Z"/>` : '';
    const ref = d.ref ? `<line class="ref" x1="${cx - grosor / 2 - 3}" x2="${cx + grosor / 2 + 3}" y1="${y(d.ref)}" y2="${y(d.ref)}"/>` : '';
    const etiqueta = i % cada === 0 || i === datos.length - 1
      ? `<text class="eje" x="${cx}" y="${H - 6}" text-anchor="middle">${datos.length <= 7 ? DIAS_SEM[new Date(d.f + 'T12:00').getDay()].slice(0, 2) : d.f.slice(8)}</text>` : '';
    const texto = `${fmtDia(d.f)}: ${d.v == null ? 'sin datos' : fmt(d.v) + ' ' + unidad}${d.ref ? ` · ${refNombre} ${fmt(d.ref)} ${unidad}` : ''}`;
    return `<g class="barra" data-t="${esc(texto)}" tabindex="0"><rect class="hit" x="${izq + ancho * i}" y="0" width="${ancho}" height="${H - abj}"/>${forma}${ref}${etiqueta}</g>`;
  }).join('');
  setTimeout(() => {
    const g = document.getElementById(id); if (!g) return;
    const tip = g.parentNode.querySelector('.tip');
    g.querySelectorAll('.barra').forEach(b => {
      const ver = () => { tip.textContent = b.dataset.t; g.querySelectorAll('.barra').forEach(o => o.classList.toggle('activa', o === b)); };
      b.onmouseenter = ver; b.onclick = ver; b.onfocus = ver;
    });
  });
  return `<div class="grafico"><svg id="${id}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico por día; toque una columna para ver su valor">
    ${ticks.map(t => `<line class="grid" x1="${izq}" x2="${W - der}" y1="${y(t)}" y2="${y(t)}"/><text class="eje" x="${izq - 5}" y="${y(t) + 4}" text-anchor="end">${t >= 10000 ? Math.round(t / 1000) + 'K' : miles(t)}</text>`).join('')}
    ${columnas}</svg>
    <p class="tip hint">Toque una columna para ver el valor del día.</p></div>`;
}

function diasPeriodo(n) {
  const res = [];
  for (let i = n - 1; i >= 0; i--) res.push(sumarDias(hoy(), -i));
  return res;
}

function renderAnalisis() {
  seccion = 'analisis';
  setHeader('Análisis');
  const dias = diasPeriodo(periodoAnalisis);
  const filas = dias.map(f => {
    const b = balanceDia(f), comidas = delDia('comidas', f), s = vivos('suenos').find(x => x.fecha === f);
    const horas = comidas.map(c => minutos(c.hora)).filter(x => x != null);
    return { f, b, comidas, s, conComidas: comidas.length > 0, primera: horas.length ? Math.min(...horas) : null, ultima: horas.length ? Math.max(...horas) : null };
  });
  const conDatos = filas.filter(r => r.conComidas);
  const cerrados = conDatos.filter(r => r.f < hoy()); // días completos (sin hoy) para los promedios del balance

  /* Balance */
  const conGasto = cerrados.filter(r => r.b.gasto != null);
  const pc = promedio(cerrados.map(r => r.b.comido));
  const pg = promedio(conGasto.map(r => r.b.gasto));
  const totalBal = conGasto.reduce((s, r) => s + r.b.balance, 0);
  const kg = totalBal / 7700;

  /* Horarios */
  const filasHorario = TIPOS_COMIDA.filter(t => t.hora).map(t => {
    const obj = minutos(db.perfil.horarios[t.id]);
    const reales = conDatos.map(r => r.comidas.find(c => c.tipo === t.id)).filter(Boolean).map(c => minutos(c.hora));
    const enHora = obj == null ? 0 : reales.filter(m => Math.abs(m - obj) <= 30).length;
    return { t, obj, n: reales.length, prom: promedio(reales), enHora, faltan: conDatos.length - reales.length };
  });
  const ventanas = conDatos.filter(r => r.comidas.length > 1).map(r => r.ultima - r.primera);
  const tarde = conDatos.filter(r => r.ultima != null && r.ultima >= 22 * 60).length;

  /* Actividad */
  const acts = filas.map(r => r.b.act);
  const diasEjercicio = acts.filter(a => a.minutos > 0 || a.kIphone > 0).length;
  const conPasos = acts.filter(a => a.pasos > 0);

  /* Sueño y su relación con lo que se come */
  const noches = filas.filter(r => r.s && num(r.s.horas) != null);
  const malaNoche = s => (num(s.puntaje) != null ? num(s.puntaje) < 70 : num(s.horas) < 6.5);
  const tras = { mala: [], buena: [] };
  cerrados.forEach(r => { if (r.s && num(r.s.horas) != null) tras[malaNoche(r.s) ? 'mala' : 'buena'].push(r.b.comido); });
  const pm = promedio(tras.mala), pb = promedio(tras.buena);
  // Cenar tarde y el puntaje de la noche siguiente
  const cenaTarde = { si: [], no: [] };
  filas.forEach(r => {
    const sig = vivos('suenos').find(x => x.fecha === sumarDias(r.f, 1));
    if (r.ultima == null || !sig || num(sig.puntaje) == null) return;
    cenaTarde[r.ultima >= 22 * 60 ? 'si' : 'no'].push(num(sig.puntaje));
  });

  /* Medicación */
  const med = db.perfil.med;
  const primeraToma = vivos('tomas').map(t => t.fecha).sort()[0];
  const diasMed = dias.filter(f => primeraToma && f >= primeraToma && (f < hoy() || tomaDelDia(f)));
  const tomadas = diasMed.filter(f => tomaDelDia(f));
  const omitidas = diasMed.filter(f => !tomaDelDia(f));
  const desvios = tomadas.map(f => Math.abs(minutos(tomaDelDia(f).hora) - minutos(med.hora)));
  const atrasadas = desvios.filter(d => d > 60).length;

  /* Peso */
  const pesos = vivos('pesos').sort((a, b) => b.fecha.localeCompare(a.fecha));

  view.innerHTML = `
    <div class="segmented" role="tablist">${[7, 14, 30].map(n => `<button data-n="${n}" class="${n === periodoAnalisis ? 'on' : ''}">${n} días</button>`).join('')}</div>

    <div class="card">
      <h2>Balance calórico</h2>
      ${cerrados.length ? `<div class="cifras">
        <div><b>${miles(pc)}</b><small>kcal consumidas por día</small></div>
        <div><b>${pg != null ? miles(pg) : '—'}</b><small>kcal gastadas por día</small></div>
        <div><b class="${totalBal > 0 ? 'txt-late' : 'txt-ok'}">${conGasto.length ? (totalBal > 0 ? '+' : '−') + miles(Math.abs(totalBal / conGasto.length)) : '—'}</b><small>balance por día</small></div>
      </div>
      ${conGasto.length ? `<p class="hint" style="margin:10px 0 0">Balance acumulado en ${conGasto.length} día(s) completos: <b>${totalBal > 0 ? '+' : '−'}${miles(Math.abs(totalBal))} kcal</b>,
        equivalente a ${kg > 0 ? 'aumentar' : 'bajar'} unos <b>${Math.abs(kg).toFixed(2).replace('.', ',')} kg</b> de grasa (7.700 kcal ≈ 1 kg). ${compensacion(totalBal / conGasto.length)}</p>` : '<p class="hint">Complete el perfil en Ajustes para calcular el gasto.</p>'}`
      : '<p class="hint">Registre comidas durante algunos días completos para ver el balance.</p>'}
      <h3 class="sub-graf">Calorías consumidas por día${filas.some(r => r.b.meta) ? ' (la línea gris marca la meta)' : ''}</h3>
      ${graficoColumnas('g-kcal', filas.map(r => ({ f: r.f, v: r.conComidas ? r.b.comido : null, ref: r.b.meta ? Math.round(r.b.meta) : null })), { unidad: 'kcal', refNombre: 'meta' })}
    </div>

    <div class="card">
      <h2>Horarios de comida</h2>
      ${conDatos.length ? `<table class="tabla"><thead><tr><th>Comida</th><th>Objetivo</th><th>Promedio</th><th>En horario*</th><th>Sin registrar</th></tr></thead><tbody>
        ${filasHorario.map(h => `<tr><td>${h.t.nombre}</td><td>${h.obj != null ? fmtMin(h.obj) : '—'}</td><td>${h.prom != null ? fmtMin(Math.round(h.prom)) : '—'}</td>
          <td>${h.n ? `${h.enHora} de ${h.n}` : '—'}</td><td>${h.faltan || 0}</td></tr>`).join('')}
      </tbody></table>
      <p class="hint" style="margin:8px 0 0">* Dentro de ±30 minutos del horario propuesto.
        Ventana de alimentación promedio (primera a última comida): <b>${ventanas.length ? fmtHoras(promedio(ventanas) / 60) : '—'}</b>.
        Días con la última comida después de las 22: <b>${tarde}</b> de ${conDatos.length}.</p>
      ${consejosHorario(filasHorario, tarde, conDatos.length)}`
      : '<p class="hint">Sin comidas registradas en el período.</p>'}
    </div>

    <div class="card">
      <h2>Actividad física</h2>
      <div class="cifras">
        <div><b>${miles(promedio(acts.map(a => a.kcal)))}</b><small>kcal de actividad por día</small></div>
        <div><b>${diasEjercicio}</b><small>días con actividad</small></div>
        <div><b>${conPasos.length ? miles(promedio(conPasos.map(a => a.pasos))) : '—'}</b><small>pasos por día</small></div>
      </div>
      <h3 class="sub-graf">Calorías de actividad por día</h3>
      ${graficoColumnas('g-act', filas.map(r => ({ f: r.f, v: r.b.act.kcal || null })), { unidad: 'kcal' })}
    </div>

    <div class="card">
      <h2>Sueño</h2>
      <div class="cifras">
        <div><b>${fmtHoras(promedio(noches.map(r => num(r.s.horas))))}</b><small>promedio por noche</small></div>
        <div><b>${(() => { const p = promedio(noches.map(r => num(r.s.puntaje)).filter(x => x != null)); return p != null ? Math.round(p) : '—'; })()}</b><small>puntaje promedio</small></div>
        <div><b>${noches.filter(r => num(r.s.horas) < 7).length}</b><small>noches con menos de 7 h</small></div>
      </div>
      <h3 class="sub-graf">Horas dormidas (la línea gris marca 7 h)</h3>
      ${graficoColumnas('g-sueno', filas.map(r => ({ f: r.f, v: r.s ? num(r.s.horas) : null, ref: 7 })), { unidad: 'h', fmt: v => String(Math.round(v * 10) / 10).replace('.', ','), refNombre: 'recomendado' })}
      <h3 class="sub-graf">Sueño y alimentación</h3>
      <p class="hint" style="margin:0">${pm != null && pb != null
        ? `Después de una noche mala (puntaje menor a 70 o menos de 6 h 30 min) consumió en promedio <b>${miles(pm)} kcal</b>; después de una noche buena, <b>${miles(pb)} kcal</b> (${pm > pb ? '+' : '−'}${miles(Math.abs(pm - pb))} kcal).
           ${pm - pb > 150 ? 'Dormir mal parece aumentar lo que come al día siguiente.' : 'No se observa una diferencia importante.'}`
        : 'Se necesitan noches buenas y malas con comidas registradas al día siguiente para comparar.'}
        ${cenaTarde.si.length && cenaTarde.no.length ? `<br>Puntaje de sueño tras cenar después de las 22: <b>${Math.round(promedio(cenaTarde.si))}</b>; tras cenar antes: <b>${Math.round(promedio(cenaTarde.no))}</b>.` : ''}</p>
    </div>

    <div class="card">
      <h2>${esc(med.nombre)}</h2>
      ${diasMed.length ? `<div class="cifras">
        <div><b class="${omitidas.length ? 'txt-late' : 'txt-ok'}">${Math.round(tomadas.length / diasMed.length * 100)} %</b><small>días con toma registrada</small></div>
        <div><b>${desvios.length ? Math.round(promedio(desvios)) + ' min' : '—'}</b><small>desvío promedio de ${esc(med.hora)}</small></div>
        <div><b>${atrasadas}</b><small>tomas con más de 1 h de diferencia</small></div>
      </div>
      ${omitidas.length ? `<p class="hint" style="margin:10px 0 0">Días sin registro: ${omitidas.map(fmtFecha).join(', ')}. Si las tomó, regístrelas desde Hoy el mismo día; no tome una dosis doble sin consultar a su médico.</p>` : ''}`
      : '<p class="hint">Todavía no hay tomas registradas. Se registran desde la pantalla Hoy.</p>'}
    </div>

    <div class="card">
      <div class="row-between"><h2 style="margin:0">Peso</h2><button class="btn link-btn" id="n-peso" style="width:auto">+ Registrar peso</button></div>
      ${pesos.length ? `<table class="tabla" style="margin-top:8px"><tbody>${pesos.slice(0, 8).map((p, i) => {
        const prev = pesos[i + 1];
        const dif = prev ? Number(p.kg) - Number(prev.kg) : null;
        return `<tr><td>${fmtFecha(p.fecha)}</td><td><b>${String(p.kg).replace('.', ',')} kg</b></td><td>${dif != null ? (dif > 0 ? '+' : dif < 0 ? '−' : '') + Math.abs(dif).toFixed(1).replace('.', ',') : ''}</td></tr>`;
      }).join('')}</tbody></table>` : '<p class="hint" style="margin:8px 0 0">Sin registros de peso.</p>'}
    </div>

    <details class="card novedades">
      <summary>Tabla por día</summary>
      <table class="tabla"><thead><tr><th>Día</th><th>Comido</th><th>Gasto</th><th>Balance</th><th>Sueño</th><th>Med.</th></tr></thead><tbody>
      ${[...filas].reverse().map(r => `<tr><td>${fmtFecha(r.f).slice(0, 5)}</td><td>${r.conComidas ? miles(r.b.comido) : '—'}</td><td>${r.b.gasto != null ? miles(r.b.gasto) : '—'}</td>
        <td>${r.conComidas && r.b.balance != null ? (r.b.balance > 0 ? '+' : '−') + miles(Math.abs(r.b.balance)) : '—'}</td>
        <td>${r.s ? fmtHoras(num(r.s.horas)).replace(' min', '') : '—'}</td><td>${tomaDelDia(r.f) ? '✓ ' + esc(tomaDelDia(r.f).hora) : '—'}</td></tr>`).join('')}
      </tbody></table>
    </details>
    <p class="hint">Estimaciones orientativas. Ante cambios de peso, sueño o ánimo, consulte a su médico.</p>`;

  view.querySelectorAll('.segmented button').forEach(b => (b.onclick = () => { periodoAnalisis = Number(b.dataset.n); renderAnalisis(); }));
  $('#n-peso').onclick = () => {
    const v = prompt('Peso de hoy (kg):', pesoEn() ?? '');
    const kgv = leerNumero(v);
    if (v == null) return;
    if (!kgv || kgv < 30 || kgv > 300) { toast('Peso no válido.'); return; }
    const ya = vivos('pesos').find(r => r.fecha === hoy());
    guardarRegistro('pesos', { id: ya ? ya.id : uid(), fecha: hoy(), kg: kgv });
    toast('Peso registrado.'); renderAnalisis();
  };
}

// Sugerencia de compensación según el balance diario promedio.
function compensacion(balDia) {
  const kg = pesoEn() || 70;
  const objetivo = ajusteObjetivo();
  const exceso = balDia - objetivo; // positivo: por encima de la meta
  if (exceso <= 50) return 'Está dentro de su meta.';
  const minCaminata = Math.round(exceso / ((4.8 - 1) * kg / 60));
  return `Para compensar ${miles(exceso)} kcal por día sobre la meta: reducir esa cantidad en las comidas, o sumar unos ${minCaminata} minutos diarios de caminata rápida, o una combinación de ambas.`;
}

function consejosHorario(filas, tarde, total) {
  const c = [];
  const salteado = filas.find(h => h.faltan > total / 2);
  if (salteado) c.push(`${salteado.t.nombre}: sin registrar en ${salteado.faltan} de ${total} días.`);
  const corrido = filas.find(h => h.prom != null && h.obj != null && Math.abs(h.prom - h.obj) > 60);
  if (corrido) c.push(`${corrido.t.nombre}: en promedio ${fmtHoras(Math.abs(corrido.prom - corrido.obj) / 60)} ${corrido.prom > corrido.obj ? 'más tarde' : 'más temprano'} que lo propuesto.`);
  if (total && tarde / total > 0.4) c.push('Cena tarde con frecuencia; comer más temprano suele favorecer el descanso.');
  return c.length ? `<ul class="consejos">${c.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
}
