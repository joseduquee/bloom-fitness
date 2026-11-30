# Prueba de usabilidad con entrenadores (SC-005-4)

Objetivo: **SUS ≥ 68** con los entrenadores, completado con una entrevista breve. El 68 es la media
de referencia del cuestionario SUS: por encima, la usabilidad percibida está por encima de la media.

## Participantes

- De 3 a 5 entrenadores. Con cinco personas ya aparecen la mayoría de los problemas de uso.
- Cada participante se identifica con un código (`E1`, `E2`…). No se guarda ningún dato personal.
- Todos los datos que se ven en la aplicación son de prueba (socios simulados, sin datos de TIMP).
- Antes de empezar se explica en voz alta para qué es la prueba, que se evalúa la aplicación y no a la
  persona, y que puede dejarla cuando quiera. Se pide su consentimiento verbal.

## Preparación (10 min antes)

1. Base de datos recién sembrada: `pnpm --filter @bloom/api exec prisma migrate reset`.
2. API y web arrancadas (`pnpm dev`) y una segunda ventana o la tele con `/tv` emparejada.
3. Planificar una sesión para hoy con dos o tres clientes (la de la tarea 3).
4. Cronómetro y una copia impresa de [cuestionario.md](cuestionario.md) por participante.

## Tareas

Se leen de una en una. El participante piensa en voz alta. Solo se ayuda si lleva más de dos
minutos atascado; en ese caso la tarea cuenta como no completada.

| Nº  | Tarea                                                                                         | Se completa cuando…                                        |
| --- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| T1  | Entra como entrenador y busca en la agenda las sesiones de esta semana.                       | Ve la semana con la sesión de hoy.                         |
| T2  | Planifica una sesión para mañana a las 18:00 con dos clientes.                                | La sesión aparece en la agenda.                            |
| T3  | Empieza la sesión de hoy con la plantilla que propone la aplicación a cada cliente.           | El panel está «En directo».                                |
| T4  | Registra la primera serie de un cliente (por ejemplo, 40 kg × 10) y mira la pantalla de sala. | La serie se ve en el panel y en la tele.                   |
| T5  | A otro cliente, cámbiale la carga del ejercicio actual y pasa al siguiente ejercicio.         | La carga nueva y el ejercicio siguiente se ven en la tele. |
| T6  | Marca como ausente a un cliente y termina la sesión.                                          | Aparece el resumen de la sesión.                           |
| T7  | Consulta la evolución de la carga máxima de un cliente en un ejercicio.                       | Ve la gráfica de ese ejercicio.                            |

Por cada tarea se anota en [plantilla-tareas.csv](plantilla-tareas.csv): si la completa, el tiempo en
segundos, los errores (clics en un sitio equivocado, vueltas atrás) y lo que comente.

## Cuestionario SUS

Al terminar las tareas, el participante rellena solo el [cuestionario](cuestionario.md): diez frases
con una escala de 1 (totalmente en desacuerdo) a 5 (totalmente de acuerdo). Las respuestas se pasan a
[plantilla-sus.csv](plantilla-sus.csv) (columnas `p1` a `p10`).

Cálculo de cada participante:

- Frases impares (1, 3, 5, 7, 9): respuesta − 1.
- Frases pares (2, 4, 6, 8, 10): 5 − respuesta.
- Suma de las diez × 2,5 → puntuación de 0 a 100.

El resultado del grupo es la media de los participantes.

## Entrevista (5 min)

1. ¿Qué es lo que más te ha costado?
2. ¿Hay algo que harías de otra forma en el panel de la sesión?
3. ¿La tele se entiende desde lejos? ¿Le falta o le sobra algo?
4. ¿Usarías la aplicación en una sesión real? ¿Qué te lo impediría?
5. ¿Algo más que quieras comentar?

Las respuestas se resumen en una línea por participante en la columna `comentario` de
`plantilla-sus.csv`.

## Cálculo automático

Se copian las plantillas a `respuestas-sus.csv` y `respuestas-tareas.csv`, se rellenan y:

```bash
pnpm --filter @bloom/web sus
# o con otros ficheros:
pnpm --filter @bloom/web sus --sus ruta/a/sus.csv --tareas ruta/a/tareas.csv
```

Muestra el SUS de cada participante, la media, la desviación típica, el mínimo y el máximo, si se
cumple el objetivo (≥ 68) y el porcentaje de éxito y el tiempo medio de cada tarea. Guarda el
resultado en `docs/metricas/sus-<fecha>.json` y `.md`.
