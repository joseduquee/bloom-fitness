# 005 · Tareas

## PR A · Pantallas de sala

Rama: `feature/RF-12-pantallas-sala`

- [x] T501 Esquemas zod de pantallas y del estado inicial en `packages/shared`.
- [x] T502 Modelos `Screen` y `ScreenPairingCode` y migración.
- [x] T503 `ScreensService`: alta, código, canje con límite de intentos, revocación (AC-005-01 a AC-005-04).
- [x] T504 Pasarela: autenticación con token de pantalla, sala por centro, estado inicial y cierre al revocar.
- [x] T505 Vista `/tv`: emparejamiento, modo de espera, tarjetas y aviso de reconexión (AC-005-05 a AC-005-09).
- [x] T506 Página `/pantallas` para el administrador.
- [x] T507 Pruebas de integración (REST y WebSocket) y de componentes.

## PR B · Histórico y área del cliente

Rama: `feature/RF-14-historico-cliente`

- [x] T510 Histórico de sesiones de un cliente con ejercicios y series (AC-005-10, AC-005-12).
- [x] T511 Evolución por ejercicio: carga máxima y volumen por sesión (AC-005-11).
- [x] T512 Área del cliente: rutina activa, próxima plantilla y próximas sesiones (AC-005-13, AC-005-14).
- [x] T513 Pruebas.
- [x] T514 Inicio del personal con las sesiones de hoy y acceso directo al panel.
- [x] T515 Ajuste de la pantalla: en modo de espera la cabecera no repite la hora ni el centro.
- [x] T516 El script de latencia marca ausentes a los clientes de su sesión de prueba para no ensuciar su histórico.

## PR C · Métricas de calidad y usabilidad

Rama: `feature/SC-005-calidad`

- [x] T520 Script `quality`: Lighthouse, Core Web Vitals, INP aproximado y axe en las vistas principales, en
      escritorio y móvil (SC-005-1 a SC-005-3).
- [x] T521 CLS: barra lateral fija, hueco reservado para las gráficas y cabecera del panel estable.
- [x] T522 Tarjetas del panel memorizadas.
- [x] T523 Protocolo, cuestionario SUS, plantillas y script `sus` con pruebas (SC-005-4).
- [x] T524 Los scripts aceptan las opciones con o sin `--` tras el nombre.
- [x] T526 Histórico sin saltos con un cliente sin sesiones: no se reserva un hueco que pueda sobrar.
- [x] T527 El script de calidad dejaba sin sesión al entrenador: al acabar cada auditoría, Lighthouse cortaba una
      renovación del token. Corregido en el API (spec 001, T116).
- [ ] T525 Prueba con entrenadores y resultados en `docs/metricas`.
