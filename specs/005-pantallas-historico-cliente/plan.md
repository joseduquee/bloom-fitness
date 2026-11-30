# 005 · Plan técnico

| PR | Contenido | Requisitos | Criterios |
|----|-----------|------------|-----------|
| A  | Pantallas de sala: emparejamiento, `/tv`, revocación | RF-12, RF-13, RNF-02, RNF-04 | AC-005-01 a AC-005-09 |
| B  | Histórico y área del cliente | RF-14, RF-15 | AC-005-10 a AC-005-14 |
| C  | Métricas de calidad y usabilidad | RNF-03, RNF-05 | SC-005-1 a SC-005-4 |

Las métricas de calidad (Lighthouse, Core Web Vitals, axe y SUS) se miden al final sobre la aplicación completa
(PR C).

## PR A · Pantallas de sala

### Modelo

```prisma
model Screen {
  id, centerId, name
  tokenHash  String?  @unique   // hash del token del dispositivo; null si no está emparejada o se revocó
  pairedAt, revokedAt, lastSeenAt, createdAt
}

model ScreenPairingCode {
  id, screenId
  codeHash  String  @unique     // nunca se guarda el código en claro
  expiresAt DateTime            // 10 minutos
  usedAt    DateTime?           // un solo uso
}
```

Estado de la pantalla: `REVOKED` si tiene `revokedAt`, `PAIRED` si tiene token y `PENDING` en otro caso.

### Emparejamiento (AC-005-01 a AC-005-04)

1. El administrador da de alta la pantalla y recibe un código de 6 caracteres de un alfabeto sin símbolos
   ambiguos a distancia (sin 0/O ni 1/I/L), generado con `crypto.randomInt`. Pedir un código nuevo anula los
   anteriores sin usar.
2. En el televisor, `/tv` pide el código. `POST /screens/pair` es público (constitución §3.1), lo canjea por un
   token opaco de 32 bytes y guarda solo su hash. El código se marca como usado con una actualización condicional,
   así dos televisores no pueden canjear el mismo a la vez.
3. Los códigos incorrectos se cuentan por IP con el mismo limitador que el inicio de sesión (5 en 15 minutos, 429).
   Con 30⁶ combinaciones, 10 minutos de vida y ese límite, adivinar uno no es viable.
4. El televisor guarda el token en `localStorage` y lo envía al conectarse al canal en tiempo real
   (`auth.screenToken`).
5. Revocar borra el hash del token y avisa a la pasarela, que cierra la conexión de esa pantalla. El televisor
   intenta reconectar, recibe «Pantalla no autorizada», borra su token y vuelve a pedir código. Emparejar de nuevo
   una pantalla también cierra la conexión del televisor anterior.

### Tiempo real

- El middleware de la pasarela acepta un JWT del personal **o** un token de pantalla (constitución §3.3).
- Al conectar, la pantalla entra en la sala `screens:{centro}` y recibe `screen:state` con el nombre del centro,
  su zona horaria y las sesiones en curso. Después recibe `screen:session` con cada cambio de cualquier sesión del
  centro, sin suscribirse a nada. Una pantalla no puede usar `session:subscribe` ni `screen:subscribe`.
- Solo recibe la proyección sin datos personales de la spec 004 (AC-004-18).

### Vista `/tv`

- Fuera del área con inicio de sesión. Sin token: formulario de emparejamiento a pantalla completa.
- Sin sesiones en curso (AC-005-05): hora grande, fecha, nombre del centro y «No hay ninguna sesión en curso».
- Con sesiones (AC-005-06): una tarjeta por asistente presente de todas las sesiones en curso, con alias,
  plantilla, GIF, ejercicio, «Serie 2 de 4», repeticiones, carga, última serie y progreso.
- Rejilla según el número de tarjetas (AC-005-07): 1 → 1×1, 2 → 2×1, 3 → 3×1, 4 → 2×2. Las tarjetas usan
  `min-h-0` y el GIF ocupa el espacio que sobra, así nada desborda en 1920×1080.
- Legibilidad a 4 m (AC-005-08): fondo `slate-950` con texto blanco (contraste superior a 15:1), alias a 60 px y
  datos principales a 48 px como mínimo.
- Conexión (AC-005-09): Socket.IO reconecta solo; mientras tanto se muestra «Reconectando…» en la cabecera,
  sin tapar el contenido. Los eventos con una revisión anterior a la que ya se tiene se descartan.

### Administración (`/pantallas`, solo administrador)

Listado con estado y última conexión, alta con código, «Volver a emparejar» (código nuevo) y «Revocar» con
confirmación. El código se muestra una sola vez junto a la dirección `/tv` y la hora de caducidad.

## PR B · Histórico y área del cliente

### Qué cuenta como realizado

Solo las sesiones **finalizadas** en las que el cliente estuvo **presente**. Las series vienen de la copia de la
sesión (spec 004), así que el histórico no cambia aunque después se editen las plantillas. Si un ejercicio se
sustituyó durante la sesión, cuenta como el ejercicio que se hizo de verdad.

### API

| Método y ruta | Acceso | Descripción |
|---|---|---|
| `GET /clients/:clientId/history` | ADMIN, TRAINER, el propio CLIENT | Últimas 50 sesiones realizadas con ejercicios y series (AC-005-10) |
| `GET /clients/:clientId/progress` | Ídem | Ejercicios con series registradas, el más reciente primero |
| `GET /clients/:clientId/progress/:exerciseId` | Ídem | Por sesión: carga máxima, volumen, series y repeticiones (AC-005-11) |
| `GET /me/overview` | CLIENT | Rutina activa con sus plantillas y la que toca, y próximas sesiones (AC-005-13, AC-005-14) |

- **Privacidad (AC-005-12)**: un cliente que pide el id de otro recibe 404, como si no existiera, para no revelar qué
  ids son válidos. El personal solo ve a los clientes de su centro.
- **Volumen** = Σ (repeticiones × carga) de las series de ese ejercicio en la sesión, en kg (`progressMetrics`, en
  `@bloom/shared`, probado de forma aislada).
- **Próxima plantilla**: la misma función de rotación que propone la plantilla al iniciar la sesión (AC-003-14), así
  lo que ve el cliente y lo que propone el panel coinciden siempre.

### Gráficas (AC-005-11)

Componente SVG propio, sin librería de gráficos, siguiendo estas reglas:

- **Dos gráficas, no un doble eje**: carga máxima y volumen tienen escalas muy distintas.
- Una serie por gráfica: sin leyenda, el título la nombra. Línea de 2 px y puntos de 8 px con anillo blanco.
  Color `#0d9488` (validado: luminosidad, croma y contraste ≥ 3:1 sobre blanco; el `#0f766e` de la marca se ve
  casi gris en una gráfica). La rejilla es tenue y el texto usa los grises de texto, nunca el color de la serie.
- Solo se rotula el último valor. El resto se consulta con el indicador que sigue al puntero o a las flechas del
  teclado, y en la **tabla de datos** que se puede mostrar debajo.
- Para lectores de pantalla, la gráfica tiene un resumen («de 60 kg el 5 oct a 65 kg el 26 oct, en 4 sesiones»).
- Se dibuja al ancho real del contenedor (`ResizeObserver`), así el texto no se encoge en pantallas estrechas.

### Web

- `/historico`: el cliente ve el suyo (menú «Mi histórico»); el personal llega desde la ficha del cliente con
  «Ver histórico y evolución».
- `/inicio`: el cliente ve su rutina, con la plantilla que le toca destacada, y sus próximas sesiones; el personal
  ve las sesiones de hoy con acceso directo a su panel.

## PR C · Métricas de calidad y usabilidad

### Medición automática (SC-005-1 a SC-005-3)

Un script propio (`pnpm --filter @bloom/web quality`) con Playwright, Lighthouse y axe-core:

- Abre el Chrome del equipo con un perfil temporal y el puerto de depuración activo. Playwright inicia sesión y
  Lighthouse audita en ese mismo perfil, así mide las vistas privadas con datos.
- Prepara los datos por el API como el script de latencia: una sesión en curso con series y una pantalla
  emparejada. Al terminar marca ausentes a los clientes, cierra la sesión y revoca la pantalla.
- Vistas: inicio de sesión, inicio, agenda, panel, ejercicios, plantillas, histórico (entrenador y cliente),
  inicio del cliente y `/tv`.
- Lighthouse da rendimiento, accesibilidad, LCP, CLS y TBT. INP no existe en laboratorio: se aproxima con la
  Event Timing API durante una interacción típica de cada vista.
- axe-core con las etiquetas `wcag2a`, `wcag2aa`, `wcag21a` y `wcag21aa`.
- Se mide la compilación de producción (`vite preview`). Escritorio es la referencia del personal; móvil
  (`--movil`) la del cliente.

Descartado:

- **Lighthouse CI o PageSpeed Insights**: necesitan una URL pública y la aplicación no está desplegada.
- **Lighthouse en la CI**: las vistas privadas necesitan API y base de datos, y en los ejecutores
  compartidos de GitHub las puntuaciones de rendimiento varían demasiado para usarlas como puerta.

### Ajustes que salieron de la medición

- **CLS de 0,44 en los históricos.** La barra lateral se estiraba con el contenido y su pie salía de la
  pantalla. Ahora es fija (`sticky`, alto de la ventana).
- **CLS de 0,22 en los históricos de un cliente sin sesiones** (móvil, base recién sembrada). El hueco
  reservado para las gráficas sobraba y la lista de sesiones subía. Ahora la vista espera a tener las dos
  listas antes de pintar las tarjetas. El hueco solo se reserva cuando va a haber gráficas, con sus títulos
  reales. El aviso de «una sola sesión» se decide con el número de sesiones que ya trae la lista.
- **CLS de 0,16 en el panel** (0,09 en móvil). La cabecera crecía al llegar la sesión. Ahora reserva la línea
  de la descripción, y el indicador de carga ya no se recicla como rejilla.
- **Panel**: las tarjetas de los asistentes están memorizadas (`memo`). Así no se repintan cuando solo cambia
  el estado de la conexión.

### Usabilidad (SC-005-4)

Prueba moderada con 3 a 5 entrenadores: siete tareas del flujo real, pensar en voz alta, cuestionario SUS y
entrevista breve. Protocolo, cuestionario y plantillas en `docs/sus`. El script `pnpm --filter @bloom/web sus`
calcula el SUS de cada participante, la media y la desviación, y el éxito y el tiempo de cada tarea.
