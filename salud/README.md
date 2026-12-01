# Alveon Salud

Aplicación web instalable en el celular (como "Alveon Visitas a Médicos") para controlar:

- **Comidas y horarios**: qué se comió, a qué hora y cuántas calorías. Lista de alimentos frecuentes con calorías aproximadas y memoria de los alimentos propios.
- **Actividad física**: ejercicios con duración e intensidad (calorías estimadas con valores MET según el peso) y energía activa y pasos del iPhone.
- **Sueño**: horas y puntaje del dispositivo, a mano o desde el iPhone.
- **Medicación** (sertralina): registro diario de la toma, aviso en la aplicación y recordatorio diario en el Calendario del iPhone (archivo .ics).
- **Análisis** (7, 14 o 30 días): balance calórico (consumo frente a gasto basal + actividad), cuánto compensar, regularidad de horarios, ventana de alimentación, relación entre sueño y alimentación, cumplimiento de la medicación y peso.

- Aplicación: https://alveoncesar.github.io/alveon/salud/
- Instalación (enlace, QR e instrucciones): https://alveoncesar.github.io/alveon/salud/instalar.html

## Cálculos
- Metabolismo basal: Mifflin-St Jeor. Gasto base = basal × factor de actividad diaria (1,2 sedentaria).
- Actividad: (MET × intensidad − 1) × peso × horas, o las calorías informadas. Si hay energía activa del iPhone, se toma el mayor valor entre ese dato y la suma manual.
- Meta del día = gasto base + actividad ± diferencia según el objetivo (mantener, bajar o subir).

## Datos del iPhone
La app Salud no comparte datos con páginas web. Un atajo de la app **Atajos** lee sueño, pasos y energía activa, pide el puntaje
de sueño y copia un texto con este formato; en la aplicación se toca **Hoy → Pegar datos del iPhone**. Instrucciones paso a paso
en **Ajustes → Datos del iPhone**.

```
ALVEON-SALUD
fecha=2026-12-01
sueno=7.5
puntaje=82
pasos=8500
kcal=420
```

## Google Drive
Usa el mismo ID de cliente de Google que la aplicación de visitas (`config.js`). Los datos se guardan en la carpeta
**Alveon Salud** del Drive de la cuenta conectada (`alveon-salud.json` y respaldos diarios). La cuenta de Google que se conecte
debe figurar en **Usuarios de prueba** de la pantalla de consentimiento del proyecto de Google Cloud.

## Versiones
`version.js` (formato MAYOR.MENOR.CORRECCIÓN). Al publicar cambios: aumentar el número y agregar la entrada en `ALVEON_NOVEDADES`.
