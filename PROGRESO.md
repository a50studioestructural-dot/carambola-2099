# Progreso

## Estado

- **Fase 1 (Choque): versión 0.2.0 con los cambios que pidió el usuario, en espera de que la vuelva a jugar.**
- Siguiente: Fase 2 (Mecánicas). No empieza sin su visto bueno.

## Qué tiene la Fase 1

- Un cruce con rampa de aproximación y 60 vehículos en 12 carriles: autos, camionetas, autobuses y tráileres.
- Tráfico sincronizado, siempre igual, que nunca frena.
- Choque con física completa, piezas sueltas, chispas, sonido, sacudida y cámara lenta en el primer impacto.
- Embestida que empuja, explosiones en cadena, pads de turbo y control con WASD tras el impacto.
- Sonido con motor, turbo, golpes, explosiones y eco de ciudad.
- Puntos por vehículo, desglose final y reinicio con R.
- Panel F3: mediciones, "Copiar reporte", prueba de carga y ajustes en vivo.
- Pruebas automáticas y publicación en GitHub Pages.

## Decisiones técnicas

- La simulación (`src/sim`) no depende de los gráficos, así se puede probar y medir sola.
- La física corre a 120 pasos por segundo para que los choques rápidos no se atraviesen.
- El tráfico sigue una fórmula según el tiempo; al ser golpeado pasa a física libre.
- Al impulso real del choque se suma un vuelo exagerado que depende de velocidad y peso (`impulsoVuelo`, `volteo`).
- `embestir` en `src/sim/simulacion.ts` rompe la física real a propósito: conservo velocidad y el otro sale empujado.
- Los muros de la rampa no chocan con mi auto; una regla lo guía y lo endereza.
- La semilla del cruce se eligió midiendo, con `herramientas/medir.test.ts`.
- Las piezas sueltas son solo visuales.
- Los ajustes del panel F3 no se guardan al cerrar; los que gusten se pasan a `src/config/ajustes.ts`.

## Pendientes

- Reporte F3 con la versión 0.2.0. El de la 0.1.0 dio 60 fps en una GTX 1060 con 40 vehículos.
- Los puntajes se parecen entre intentos (casi siempre 40 a 50 vehículos); el multiplicador y los combos de la Fase 2 deben separarlos.
- Medallas y ranking llegan en la Fase 3.

## Bitácora

- Ronda 1 de preguntas cerrada; respuestas en `ESPECIFICACION.md`, sección 2.
- El proyecto se movió a su propio repositorio público.
- Fase 1 programada y publicada (0.1.0).
- El usuario la jugó: golpes y sonido flojos, rozar contaba como choque, siempre el mismo tráiler. Corregido en 0.2.0.
