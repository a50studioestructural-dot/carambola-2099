# Progreso

## Estado

- Fase 1 (Choque): aprobada por el usuario en la versión 0.2.0.
- **Fase 2 (Mecánicas): el usuario jugó la 0.3.0 y le gustó; pidió menos texto en pantalla, corregido en la 0.3.1.**
- Siguiente: Fase 3 (Progreso). No empieza sin su visto bueno.

## Qué agrega la Fase 2

- Nitro con barra (Shift o clic derecho), antes y después del impacto.
- Barra de EXPLOSIÓN que se detona con clic y se recarga.
- Pipas de combustible, siempre al menos dos en el cruce.
- Carambolas, multiplicador hasta x10 y puntos por vuelo, con desglose final.
- Muchos más pedazos: láminas, puertas, llantas, vidrio y piezas en llamas.
- Ajustes del reporte 0.2.0 del usuario como valores base, y volumen al 80 %.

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
- Puntos, combos, nitro y explosión se configuran en `src/config/puntuacion.ts`; la fuerza se ajusta en F3.
- `Combo` ya trae la regla de LIBRE (el combo se corta), probada pero sin usar todavía.
- Un vuelo se mide como caída libre: descansar sobre un tráiler no da puntos.
- La Fase 2 se hizo en un solo hilo, sin `src/contratos/`: todo tocaba el mismo auto y las mismas reglas.
- La física no repite un intento al detalle; las pruebas deben tolerarlo.
- Los ajustes del panel F3 no se guardan al cerrar; los que gusten se pasan a `src/config/ajustes.ts`.

## Pendientes

- Reporte F3 de la 0.3.0: 60 fps en una GTX 1060 con 60 vehículos (tarjeta: 5.29 ms).
- Balance de puntos: en intentos automáticos, jugar activo da cerca del doble que soltar el control.
- Medallas y ranking llegan en la Fase 3.

## Bitácora

- Ronda 1 de preguntas cerrada; respuestas en `ESPECIFICACION.md`, sección 2.
- El proyecto se movió a su propio repositorio público.
- Fase 1 programada y publicada (0.1.0).
- El usuario la jugó: golpes y sonido flojos, rozar contaba como choque, siempre el mismo tráiler. Corregido en 0.2.0.
- Jugó la 0.2.0 y la aprobó; pidió más pedazos volando y menos volumen.
- Fase 2 programada (0.3.0).
- La jugó: explosión, pedazos y control aéreo bien; demasiado texto en pantalla. Corregido en 0.3.1.

## Ideas del usuario para el modo LIBRE

- (Aún ninguna; se anotan aquí conforme lleguen.)
