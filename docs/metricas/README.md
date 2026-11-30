# Métricas

Resultados medidos de la aplicación. Cada script deja aquí un JSON con la fecha en el nombre.

| Qué                                         | Script                             | Criterios           |
| ------------------------------------------- | ---------------------------------- | ------------------- |
| Latencia del canal en tiempo real           | `pnpm --filter @bloom/api latency` | SC-004-1 a SC-004-3 |
| Lighthouse, Core Web Vitals y accesibilidad | `pnpm --filter @bloom/web quality` | SC-005-1 a SC-005-3 |
| Usabilidad con entrenadores (SUS)           | `pnpm --filter @bloom/web sus`     | SC-005-4            |

## Latencia del canal en tiempo real

Resultados de `apps/api/scripts/measure-latency.ts` para los criterios de éxito de la spec 004.

### Cómo se ejecuta

Con la base de datos cargada (`pnpm db:seed`) y el API arrancado (`pnpm dev`):

```bash
pnpm --filter @bloom/api latency
# Opciones: --url, --clients (20), --updates (200), --interval (250 ms), --reconnections (10)
pnpm --filter @bloom/api latency -- --url https://mi-api.ejemplo.com --clients 20 --updates 200
```

Cada ejecución guarda un `latencia-<fecha>.json` en esta carpeta y termina con código 0 si se cumplen los
tres objetivos.

### Qué mide

1. Inicia sesión como entrenador, programa una sesión en una franja libre de 2030 con los clientes de
   demostración y la inicia.
2. Abre `--clients` conexiones Socket.IO: la mitad como panel (`session:subscribe`) y la otra mitad como
   pantalla (`screen:subscribe`).
3. Envía `--updates` series por REST, una cada `--interval` ms. Para cada serie y cada conexión anota:
   - **Extremo a extremo** (SC-004-2): desde que se envía la petición hasta que la conexión recibe la
     instantánea con esa revisión. Es lo que ve el cliente en la sala.
   - **Tras la respuesta del API** (SC-004-1): desde que llega la respuesta REST hasta el evento. Suele ser 0,
     porque el evento se difunde antes de responder.
   - Eventos que no llegan en 5 s (perdidos).
4. Corta `--reconnections` veces la conexión de un cliente (como si cayera la red) y mide cuánto tarda en
   reconectar, volver a suscribirse y tener la instantánea actual (SC-004-3).
5. Marca ausentes a los clientes y finaliza la sesión de prueba, para que no aparezca en su histórico.

Todas las conexiones corren en el mismo proceso, así que comparten reloj y no hace falta sincronizarlo.

### Limitaciones

- Ejecutado en local, cliente y servidor están en la misma máquina: no hay latencia de red real. Para un
  resultado más representativo se ejecuta contra el entorno de demostración desplegado (`--url`).
- Las conexiones son clientes Node, no navegadores: no incluye el tiempo de pintado de la pantalla.

## Calidad de la web

`apps/web/scripts/quality.ts` recorre las vistas principales con Chrome y, en cada una, pasa:

- **Lighthouse** (categorías de rendimiento y accesibilidad): puntuaciones, LCP, CLS y TBT (SC-005-1 y
  SC-005-2).
- **INP aproximado**: hace una interacción típica (escribir en un buscador, cambiar la vista de la agenda,
  abrir el ajuste de un ejercicio) y anota la interacción más lenta con la Event Timing API. El INP real
  se mide con usuarios durante toda la visita; esto es una aproximación de laboratorio.
- **axe-core** con las reglas WCAG 2.1 A y AA (SC-005-3).

Vistas: inicio de sesión; inicio, agenda, panel de una sesión en curso, ejercicios, plantillas e histórico
de un cliente (como entrenador); inicio y histórico (como cliente); y la pantalla de sala con la sesión en
curso. El script crea la sesión y empareja una pantalla por el API; al terminar marca ausentes a los
clientes, cierra la sesión y revoca la pantalla.

### Cómo se ejecuta

Se mide sobre la compilación de producción, no sobre el servidor de desarrollo (que no minimiza el código y
da peores resultados):

```bash
# apps/api/.env debe permitir el origen de la vista previa:
# CORS_ORIGINS=http://localhost:5173,http://localhost:4173
pnpm dev                            # API y web en desarrollo (deja el API en :3000)
pnpm --filter @bloom/web build
pnpm --filter @bloom/web preview    # http://localhost:4173

pnpm --filter @bloom/web quality              # escritorio (1366 px)
pnpm --filter @bloom/web quality --movil      # móvil (390 px, red y CPU ralentizadas)
# Opciones: --web, --api, --informes (guarda el informe HTML de Lighthouse de cada vista en lighthouse/),
#           --browser-path (otro Chrome o Edge)
```

Usa el Chrome instalado en el equipo. Guarda `calidad-<formato>-<fecha>.json` y una tabla `.md` lista para
la memoria.

### Cómo leerlo

- El modo escritorio es el de referencia para el personal: el panel y la agenda se usan en ordenador o
  tableta y la pantalla de sala en una tele.
- El modo móvil simula un teléfono de gama media (CPU cuatro veces más lenta y red 4G lenta). Es el caso
  del cliente que consulta su histórico. La pantalla de sala no se mide en móvil.
- Las puntuaciones de rendimiento varían unos puntos entre ejecuciones; conviene repetir y quedarse con la
  mediana.

### Limitaciones

- Todo corre en local: la red apenas influye, salvo lo que simula Lighthouse en móvil.
- En móvil el coste principal es arrancar el código común (React, TanStack y los contratos de zod). Una
  mejora futura es cargar los contratos con `zod/mini` o de forma diferida.

## Usabilidad con entrenadores

Protocolo, tareas, cuestionario y plantillas en [`docs/sus`](../sus/README.md).
