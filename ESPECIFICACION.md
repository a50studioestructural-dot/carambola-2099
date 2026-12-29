# CARAMBOLA 2099 (nombre provisional): especificación

Documento de referencia del proyecto. Si algo cambia, se corrige aquí primero.
Las marcas **[S]** son supuestos que tomó el desarrollador y se pueden cambiar.

## 1. Objetivo

Juego 3D de navegador para estrellar autos y provocar reacciones en cadena. Exagerado y espectacular, no realista. Debe aguantar muchas horas.

- **CRUCE:** partidas de 30 a 60 s con reinicio inmediato.
- **LIBRE:** manejo por la ciudad sin límite de tiempo.

Ambos usan la misma ciudad y la misma física.

**Ambientación:** megaciudad china futurista ficticia, con vialidades elevadas, neón, lluvia, rascacielos, hologramas y letreros en chino. Autos autónomos y vacíos: no hay personas. Marcas, autos, nombres e interfaz originales.

## 2. Decisiones del usuario

| Tema | Decisión |
|---|---|
| Juego anterior | Se borra; se empieza de cero |
| Sensación de choque | Peso de cine: autos pesados que vuelan mucho solo con velocidad o explosiones |
| Fase 1 | Incluye sonido básico de impacto, sacudida de cámara y cámara lenta |
| Tráfico | Nunca frena ante un choque, en ningún modo |
| Sensación, tras jugar la Fase 1 | Más fuerza: mi auto embiste y sigue, no se queda clavado |
| Embestida | El vehículo que recibe un golpe fuerte explota, y la explosión puede encender a otros |
| Pads de turbo | Flechas en el piso que dan velocidad y más daño |
| Rozar un muro | No cuenta como choque |
| Tamaño del cruce | Dos avenidas de seis carriles, tres por sentido |
| Cámara lenta | Aprobada como está |
| Tras jugar la 0.2.0 | Golpes, explosiones y control aprobados; más pedazos volando y volumen al 80 % |
| Pantalla | Poco texto: cada instrucción sale al centro una sola vez; las barras no llevan letrero |
| Autos | Deportivos, sedanes, camionetas, camiones y tractores, que se vean bien. Diseños y nombres propios: sin marcas reales |
| Vehículos bonus | En el tráfico; al chocarlos hacen algo extra que provoca más caos |
| Cómo se consiguen los autos | Unos con créditos y otros con medallas |
| Cruces nuevos | Se abren al superar cierta cantidad de puntos: alcanzable, pero no a la primera |
| Cosas que se rompen | Postes, barriles, casetas, paraderos y peatones. **[S]** Los peatones son robots, porque no hay personas en escena |
| Acción por auto | Cada modelo suma algo propio a la explosión del clic, sin otra tecla ni otra barra |
| Modo LIBRE | El usuario irá mandando ideas; se anotan en `PROGRESO.md` y se deciden al llegar a la Fase 4 |
| Cruces fijos | 9, tres por zona, además de los generados por semilla |

## 3. Tráfico

- Sigue carriles y pasa a física completa al ser golpeado.
- Nunca frena ni esquiva un choque.
- **[S]** No hay semáforos: los autos están sincronizados y se cruzan sin tocarse hasta que yo intervengo.
- **[S]** Cada intento de CRUCE tiene un número limitado de vehículos.
- **[S]** Como nadie frena, en LIBRE una calle bloqueada daría choques y puntos infinitos. Para evitarlo:
  - solo puntúan los choques que vienen de mi impacto, mientras su evento siga abierto;
  - el evento se cierra 3 s después de la última acción que puntúa, con tope de 60 s;
  - al cerrarse, los restos desaparecen cuando no los veo, o a los 10 s.

## 4. Modo CRUCE

1. Vista previa del cruce y su tráfico.
2. Aceleración por la rampa de aproximación.
3. Primer impacto: cámara lenta breve y control aéreo del auto destrozado.
4. Cada auto chocado carga la barra de EXPLOSIÓN. Llena, se detona: lanza lo cercano y da otro impulso. Es recargable.
5. Final: desglose de puntos, medalla, lugar en el ranking y reintentar.

- **[S]** Termina tras 2 s de calma o a los 60 s del primer impacto.
- **[S]** Empieza con media barra de nitro, porque antes del impacto no hay forma de cargarla.
- **[S]** Cuando mi auto se detiene, la cámara voltea a ver la carambola.
- **[S]** Después del primer impacto sigue entrando tráfico durante 5 s.
- **[S]** Cada vehículo acumula daño y explota al llegar a su límite; los grandes aguantan más.
- **[S]** El control tras el impacto dura 4 s de uso y se recupera un poco con cada vehículo que golpeo yo.
- **[S]** La barra de EXPLOSIÓN se llena con 8 vehículos; cada uso pide 5 más. Con la barra llena, el intento espera 4 s de calma en lugar de 2.
- **[S]** Los vehículos que lanza mi explosión dan puntos, pero no recargan su propia barra.
- **[S]** Si pasan 20 s sin impacto, el intento termina con cero puntos.

**Vehículos bonus.** Hay uno de cada uno y llevan un rombo encima. Solo responden a mi golpe o a mi explosión, una vez por intento:

| Bonus | Qué hace |
|---|---|
| Pirotécnico | Dispara 6 cohetes que hacen explotar vehículos cercanos |
| Imán | Atrae lo que lo rodea y luego explota |
| Blindado | Da 250 créditos y 5,000 puntos |
| Batería | Llena el nitro, la explosión y el control |

**Acción de cada auto.** Empieza al detonar la barra de EXPLOSIÓN:

| Auto | Acción | Qué hace |
|---|---|---|
| Relámpago | Rayo | Salta entre 5 vehículos cercanos y los explota |
| Don Tractor | Arado | Por 3 s nada lo frena y avienta todo a los lados |
| Ejecutivo | Hackeo | Toma el control de 6 vehículos y los estrella donde estoy |
| Bravío | Bala | Sale disparado hacia donde apunto y atraviesa todo |
| Rinoceronte | Cornada | Lanza al más pesado que tenga cerca hacia donde hay más vehículos |
| Centella | Meteoro | Planea y cae como bomba |
| Volcán | Erupción | Arroja 8 rocas que explotan al caer |
| Titán | Terremoto | Una onda levanta lo que hay a 46 m |

**Objetos.** Postes, barriles, barriles explosivos, robots, botes, bancas, casetas y paradas dan puntos, no frenan a nadie y no cuentan como primer impacto.

## 5. Modo LIBRE

- Distrito de 1 x 1 km aproximadamente, mapa fijo, 3 zonas, rampas, atajos y saltos entre niveles.
- Los 9 cruces están en el mapa y se activan al llegar.
- CAOS en cualquier calle: mi auto se vuelve proyectil y suma puntos hasta quedarse sin impulso.
- Coleccionables: letreros que romper y saltos especiales.
- Reaparición inmediata tras destruir el auto.
- **[S]** El auto se destruye solo con un choque brutal o una caída fuerte. No hay barra de vida.

## 6. Puntos y combos

- Cada vehículo vale según su tipo, una sola vez por evento.
- **[S]** Un evento es un intento de CRUCE, un CAOS o, en LIBRE, un combo.
- **[S]** Fórmula: `suma de (valor base x bono de carambola) x multiplicador`.
  - Bono de carambola: +25 % por cada nivel de profundidad de la cadena.
  - Multiplicador único, de x1 a x10: lo suben las acciones encadenadas y, con más fuerza, autobuses, tráileres y pipas.
  - **[S]** Solo lo suben los golpes míos, mi explosión, mis vuelos y las pipas. Los choques entre otros dan puntos, no multiplicador.
  - **[S]** Un vuelo de 1 s o más da 600 puntos por segundo; una pipa que explota, 2,500 extra.
- También puntúan: rebase al ras, sentido contrario, derrape, salto, caer de nivel y explotar una pipa.
- Combo: menos de 3 s entre acciones. Al terminar, los puntos se guardan.
- **[S]** En CRUCE y en CAOS el multiplicador no se corta: todo el intento es un solo evento.
- En LIBRE, estrellarme de frente contra un muro pierde el combo. **[S]** No aplica en CAOS.

## 7. Nitro

- Ganar puntos carga la barra; las acciones de riesgo la cargan más rápido.
- Mantener la tecla la consume: más velocidad, campo de visión más abierto, estela y sonido.
- **[S]** Después del impacto, el nitro empuja al auto destrozado como cohete.
- Chocar con boost da más fuerza y más puntos (**[S]** +50 %).

## 8. Recompensas

- **Puntos:** solo para rankings; nunca se gastan.
- **Créditos:** según puntos, medallas y retos. Compran autos, pintura y mejoras de nitro.
- 10 autos con peso, velocidad, manejo y explosión distintos. Unos se compran, otros se desbloquean.
- **[S]** Los primeros 8 autos:

| Auto | Tipo | Cómo se consigue |
|---|---|---|
| Relámpago | Deportivo | Inicial |
| Don Tractor | Tractor | Medalla de bronce |
| Ejecutivo | Sedán | 8,000 créditos |
| Bravío | Gran turismo | 20,000 créditos |
| Rinoceronte | Camioneta | Medalla de plata |
| Centella | Superdeportivo | 45,000 créditos |
| Volcán | Experimental | Medalla de oro |
| Titán | Camión | 90,000 créditos |

- **[S]** Medallas del primer cruce: bronce 550,000, plata 800,000 y oro 1,100,000 puntos. Si cambian los requisitos, lo ganado se conserva.
- **[S]** Un crédito por cada 1,000 puntos. La primera vez, cada medalla paga además 1,000, 2,500 y 5,000.
- Meta: primer auto nuevo en unos 15 min; el último en unas 8 h.
- Reto diario, 3 misiones rotativas y modificadores: lluvia, baja gravedad, hora pico y solo tráileres.
- Misma semilla: mismo cruce y mismo tráfico.
- **[S]** La llovizna visual es permanente. El modificador de lluvia es una tormenta con piso resbaloso.
- **[S]** Los cruces por semilla calculan sus medallas según el valor de su tráfico y no tienen ranking propio, salvo el reto diario.
- **[S]** El reto diario usa la fecha de mi computadora.

## 9. Ranking y guardado

- Top 10 por cruce, de CAOS, de mejor combo y de reto diario, con iniciales, auto, puntos y fecha.
- Todo es personal y vive en el navegador, sin servidor ni cuentas.
- Guardado automático con número de versión y migraciones.
- Exportar e importar la partida en un archivo.
- Prefijo de claves: `carambola2099:`

## 10. Controles

| Tecla | Acción |
|---|---|
| WASD | Manejo y control aéreo |
| Shift | Nitro |
| Espacio | Freno de mano |
| Mouse | Cámara |
| Clic izquierdo | Explosión |
| E | Activar cruce o CAOS |
| R | Reiniciar |
| Esc | Pausa |
| F3 | Panel de rendimiento |

- Teclas reconfigurables. **[S]** Esc queda fija, porque el navegador la reserva para soltar el mouse.
- **[S]** La cámara sigue al auto; el mouse la gira y se recentra sola.
- **[S]** El clic derecho también es nitro, porque Shift puede activar las teclas especiales de Windows.

## 11. Técnica

- Vite, TypeScript, Three.js, Rapier y Vitest. Playwright solo para pruebas en navegador.
- **[S]** `@types/three` solo como ayuda de desarrollo; no va dentro del juego.
- Sitio 100 % estático. **[S]** Una vez cargado funciona sin internet; volver a abrirlo sí la necesita.
- Modelos y sonidos generados por código. **[S]** Los letreros en chino usan las fuentes del sistema.
- Meta: 60 fps a 1080p con 40 vehículos activos, sin trazado de rayos. **[S]** El cruce usa 60 y se diseña para el peor caso: todos con física completa. El primer reporte del usuario vino de una GTX 1060 de 6 GB, así que se toma como equipo de referencia.
- Calidad baja, media y alta.
- Física a paso fijo, objetos reutilizados y geometría instanciada.
- La ciudad se carga por sectores y solo simula lo cercano.
- Puntos, precios y manejo en archivos de configuración.
- **[S]** Daños: piezas que se desprenden y abolladuras simples.

## 12. Publicación

- GitHub Actions compila, prueba y publica `main` en GitHub Pages. La ruta base se toma del nombre del repositorio.
- Dirección: `https://a50studioestructural-dot.github.io/carambola-2099/`
- Una rama y un pull request por fase; los une el usuario.
- Sin datos personales, claves ni nombres de empresas.
- Los fps medidos en la nube no representan el equipo del usuario.

## 13. Fases

| Fase | Contenido | Trabajo |
|---|---|---|
| 1 Choque | Un cruce, un auto, tráfico, puntos, reinicio, panel F3, publicación, sonido, sacudida, cámara lenta, pads de turbo, explosiones al embestir y control básico tras el impacto | Un hilo |
| 2 Mecánicas | Hilo A: nitro, control aéreo completo, barra de EXPLOSIÓN y pipa. Hilo B: carambolas y combos con pruebas | Dos hilos |
| 3a Autos | Guardado, créditos, medallas, garaje con 8 autos, vehículos bonus y objetos que se rompen | Un hilo |
| 3b Progreso | Dos cruces nuevos que se abren con puntos, Top 10 con iniciales, pintura, mejoras de nitro, teclas reconfigurables y exportar la partida | Un hilo |
| 4a Ciudad | Una zona completa con LIBRE, CAOS, rebase, derrape, sentido contrario y caída de nivel | Hasta tres hilos |
| 4b Ciudad | Las otras dos zonas y los cruces que falten hasta 9 | Hasta tres hilos |
| 5 Espectáculo | Neón, lluvia, daños, partículas, sonido completo y niveles de calidad | Hasta tres hilos |
| 6 Contenido | 10 autos, misiones, reto diario, modificadores y semillas | Hasta tres hilos |
| 7 Cierre | Menús, balance y rendimiento | Un hilo |

Desde la Fase 2, los contratos compartidos se suben a `src/contratos/` antes de repartir. Los subagentes no los editan ni tocan archivos de otro hilo.

## 14. Una fase está terminada cuando

- Compila sin errores y pasan las pruebas existentes.
- El juego abre en un navegador sin errores en consola, o se dice claramente que no se pudo abrir.
- El pull request está listo para unir.
- Se entrega: qué se hizo, qué probar, qué contar al jugar y qué falta.

Al terminar una fase se detiene el trabajo hasta que el usuario la juegue. Si un error persiste tras 3 intentos, se detiene y se explica. Las funciones que no estén aquí solo se proponen.
