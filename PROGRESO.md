# Progreso

## Estado

- **Fase 1 (Choque): programada, en espera de que el usuario la juegue.**
- Siguiente: Fase 2 (Mecánicas). No empieza sin su visto bueno.

## Qué tiene la Fase 1

- Un cruce con rampa de aproximación y 40 vehículos: autos, camionetas, autobuses y tráileres.
- Tráfico sincronizado, siempre igual, que nunca frena.
- Choque con física completa, piezas sueltas, chispas, sonido, sacudida y cámara lenta en el primer impacto.
- Puntos por vehículo, desglose final y reinicio con R.
- Panel F3: mediciones, "Copiar reporte", prueba de 40 vehículos y ajustes en vivo.
- Pruebas automáticas y publicación en GitHub Pages.

## Decisiones técnicas

- La simulación (`src/sim`) no depende de los gráficos, así se puede probar y medir sola.
- La física corre a 120 pasos por segundo para que los choques rápidos no se atraviesen.
- El tráfico sigue una fórmula según el tiempo; al ser golpeado pasa a física libre.
- Al impulso real del choque se suma un vuelo exagerado que depende de velocidad y peso (`impulsoVuelo`, `volteo`).
- Las piezas sueltas son solo visuales.
- Los ajustes del panel F3 no se guardan al cerrar; los que gusten se pasan a `src/config/ajustes.ts`.

## Pendientes

- Reporte F3 del equipo del usuario: fps, prueba de 40 y procesador.
- Afinar peso, vuelo y cámara lenta con sus comentarios.
- Medallas y ranking llegan en la Fase 3; el sonido de motor, en la Fase 5.

## Bitácora

- Ronda 1 de preguntas cerrada; respuestas en `ESPECIFICACION.md`, sección 2.
- El proyecto se movió a su propio repositorio público.
- Fase 1 programada.
