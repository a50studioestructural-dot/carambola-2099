# Progreso

## Estado

- Fase 1 (Choque): aprobada por el usuario en la versión 0.2.0.
- Fase 2 (Mecánicas): aprobada en la 0.3.1.
- Fase 3a (Autos): el usuario jugó la 0.4.0 y le gustó. Pidió una acción propia por auto.
- **0.4.1: acciones programadas y medallas más difíciles. Falta que la juegue.**
- Siguiente: Fase 3b (cruces nuevos, Top 10, pintura, mejoras, teclas y exportar). No empieza sin su visto bueno.

## Qué agrega la Fase 3a

- Garaje con 8 autos de peso, velocidad, vuelo y explosión distintos.
- Créditos, medallas, récord y guardado automático en el navegador.
- Todos los vehículos redibujados con carrocería curva, pintura con reflejos y rines.
- Tráfico nuevo: deportivos, volteos, tractores y cuatro vehículos bonus.
- 140 objetos que se rompen, con barriles que explotan en cadena.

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
- Las acciones están en `src/sim/acciones.ts` y sus valores en `src/config/acciones.ts`. Se compararon con `AUTO=... medir`: en promedio dan de 650 a 860 mil puntos, sin un auto que domine.
- En el arado y la bala, mi auto atraviesa a los vehículos y una regla los avienta; así nada lo frena.
- El fuego se encoge cerca de la cámara para no tapar la pantalla.
- Los bonus solo se activan con mi golpe o mi explosión: cuando la cadena los activaba sola, no hacer nada daba casi los mismos puntos que jugar.
- Los objetos no chocan con los vehículos; se detectan por cercanía, para no frenar la carambola.
- Las carrocerías se arman con `casco` (`src/render/piezas.ts`), una superficie curva entre cortes. `herramientas/galeria.mjs` las fotografía.
- Si el guardado no se entiende, se aparta en un respaldo en lugar de borrarse.
- La física no repite un intento al detalle; las pruebas deben tolerarlo.
- Los ajustes del panel F3 no se guardan al cerrar; los que gusten se pasan a `src/config/ajustes.ts`.

## Pendientes

- Reporte F3 de la 0.3.0: 60 fps en una GTX 1060 con 60 vehículos (tarjeta: 5.29 ms).
- Reporte F3 de la 0.4.0: 60 fps, peores 59.5, tarjeta 3.47 ms.
- Puntajes del usuario en la 0.4.0: unos 600 mil en cuatro intentos y 726 mil en uno. Faltan los de la 0.4.1, para fijar el puntaje que abre cada cruce.

## Bitácora

- Ronda 1 de preguntas cerrada; respuestas en `ESPECIFICACION.md`, sección 2.
- El proyecto se movió a su propio repositorio público.
- Fase 1 programada y publicada (0.1.0).
- El usuario la jugó: golpes y sonido flojos, rozar contaba como choque, siempre el mismo tráiler. Corregido en 0.2.0.
- Jugó la 0.2.0 y la aprobó; pidió más pedazos volando y menos volumen.
- Fase 2 programada (0.3.0).
- La jugó: explosión, pedazos y control aéreo bien; demasiado texto en pantalla. Corregido en 0.3.1.
- Aprobó la 0.3.1 y pidió autos variados, vehículos bonus y más cosas que se rompan. Fase 3 partida en dos.
- Fase 3a programada (0.4.0).
- La jugó: autos y bonus aprobados; el bronce salía a la primera. Acciones y medallas nuevas en 0.4.1.

## Ideas del usuario para el modo LIBRE

- (Aún ninguna; se anotan aquí conforme lleguen.)
