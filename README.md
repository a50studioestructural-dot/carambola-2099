# CARAMBOLA 2099

Juego 3D de navegador para estrellar autos y provocar reacciones en cadena en una megaciudad futurista. No hay que instalar nada.

**Jugar:** https://a50studioestructural-dot.github.io/carambola-2099/

## Controles

| Tecla | Acción |
|---|---|
| W A S D o flechas | Manejar, también después de chocar |
| Shift o clic derecho | Nitro |
| Clic izquierdo | Explosión, con la barra llena |
| Espacio | Freno de mano |
| Mouse | Mover la cámara |
| R | Reiniciar |
| Esc | Pausa |
| F3 | Rendimiento y ajustes del choque |

## Documentos

- [ESPECIFICACION.md](ESPECIFICACION.md): qué es el juego y qué se decidió.
- [PROGRESO.md](PROGRESO.md): en qué fase va y qué sigue.

## Para desarrollar

| Comando | Qué hace |
|---|---|
| `npm install` | Instala las herramientas |
| `npm run dev` | Abre el juego en modo desarrollo |
| `npm test` | Corre las pruebas |
| `npm run build` | Revisa tipos y compila en `dist/` |
| `npx vitest run --config herramientas/medir.config.js` | Mide choques automáticos: altura, puntos y tiempo de física |
| `node herramientas/galeria.mjs salida.png autos` | Guarda una imagen con todos los modelos (`autos` o `trafico`) |

| Carpeta | Contenido |
|---|---|
| `src/config` | Puntos, pesos, manejo, cruce y tiempos |
| `src/sim` | Física, tráfico y reglas, sin gráficos |
| `src/render` | Dibujo, cámara y partículas |
| `src/guardado` | Partida guardada, créditos y medallas |
| `src/audio` | Sonidos generados por código |
| `src/ui` | Teclado, marcador y panel F3 |
| `pruebas` | Pruebas automáticas |
| `herramientas` | Medición y revisión en navegador |
