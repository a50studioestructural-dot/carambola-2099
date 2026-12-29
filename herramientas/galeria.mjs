/** Guarda la galería de modelos. Uso: node herramientas/galeria.mjs salida.png [autos|trafico] [frente|atras] */
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , salida, que = 'autos', vista = 'frente'] = process.argv;
const puerto = 4400 + Math.floor(Math.random() * 400);
const servidor = await createServer({ server: { port: puerto, strictPort: true }, logLevel: 'error' });
await servidor.listen();
const navegador = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const pagina = await navegador.newPage({ viewport: { width: 1600, height: 1100 } });
pagina.on('pageerror', (e) => console.error('error:', e.message));
await pagina.goto(`http://localhost:${puerto}/herramientas/galeria.html?que=${que}&vista=${vista}`);
await pagina.waitForFunction(() => document.title === 'listo', null, { timeout: 40000 });
await (await pagina.$('#c')).screenshot({ path: salida });
await navegador.close();
await servidor.close();
process.exit(0);
