# Prueba de usabilidad con entrenadores (SC-005-4)

Objetivo: **SUS ≥ 68** con los entrenadores, completado con una entrevista breve. El 68 es la media
de referencia del cuestionario SUS: por encima, la usabilidad percibida está por encima de la media.

## Participantes

- De 3 a 5 entrenadores. Con cinco personas ya aparecen la mayoría de los problemas de uso.
- Cada participante se identifica con un código (`E1`, `E2`…). No se guarda ningún dato personal.
- Todos los datos que se ven en la aplicación son de prueba (socios simulados, sin datos de TIMP).
- Antes de empezar se explica en voz alta para qué es la prueba, que se evalúa la aplicación y no a la
  persona, y que puede dejarla cuando quiera. Se pide su consentimiento verbal.

## Preparación (5 min antes de cada participante)

El kit imprimible [kit-prueba-usabilidad.pdf](kit-prueba-usabilidad.pdf) reúne la guía del moderador, la hoja de
tareas y, para cada participante (E1 a E5), la hoja de observación, el cuestionario y la entrevista.

1. Base de datos recién sembrada: `pnpm --filter @bloom/api exec prisma migrate reset`. El seed crea para hoy
   a las 18:00 la sesión con Sergio, Carmen, Javi y Lucía que usan las tareas, así que se repite antes de cada
   participante.
2. API y web arrancadas (`pnpm dev`).
3. Pantalla emparejada: como `admin@bloom.test`, en **Pantallas** se crea una pantalla y se genera el código, que
   se introduce en `/tv` en la tele o en una segunda ventana.
4. Se cierra la sesión del administrador y se deja la pantalla de inicio de sesión.

## Tareas

Se leen de una en una. El participante piensa en voz alta. Solo se ayuda si lleva más de dos
minutos atascado; en ese caso la tarea cuenta como no completada.

| Nº  | Tarea                                                                                                                                   | Se completa cuando…                                        |
| --- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| T1  | Entra con el usuario del entrenador y busca en la agenda las sesiones de esta semana.                                                   | Ve la vista semanal con la sesión de hoy a las 18:00.      |
| T2  | Planifica una sesión para mañana de 19:00 a 20:00 con Pablo y Elena.                                                                    | La sesión aparece en la agenda de mañana.                  |
| T3  | Empieza la sesión de hoy de las 18:00. Acepta la plantilla que propone la aplicación para Sergio y elige una para Carmen, Javi y Lucía. | El panel muestra «En directo» con las cuatro tarjetas.     |
| T4  | Registra la primera serie de Sergio con 40 kg y 10 repeticiones y comprueba que aparece en la pantalla de sala.                         | La serie se ve en el panel y en la tele.                   |
| T5  | A Carmen, cámbiale la carga del ejercicio actual a 25 kg y pásala al siguiente ejercicio.                                               | La carga nueva y el ejercicio siguiente se ven en la tele. |
| T6  | Lucía no ha venido: márcala como ausente y termina la sesión.                                                                           | Aparece el resumen de la sesión.                           |
| T7  | Consulta el histórico de Sergio y la gráfica de carga máxima del ejercicio que le has registrado.                                       | Ve el histórico de Sergio con ese ejercicio seleccionado.  |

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
