/** Toma capturas de un intento, adelantando el juego por pasos. Uso: node herramientas/capturas.mjs carpeta [segundos de espera antes de acelerar] */
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');

const carpeta = process.argv[2];
const espera = Number(process.argv[3] ?? 0);
const puerto = 4200 + Math.round(espera * 10);
const servidor = await preview({ base: '/carambola-2099/', preview: { port: puerto, strictPort: true } });
const navegador = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const pagina = await navegador.newPage({ viewport: { width: 1280, height: 720 } });
pagina.on('pageerror', (e) => console.error('error:', e.message));
await pagina.goto(`http://localhost:${puerto}/carambola-2099/?prueba`);
await pagina.waitForSelector('#jugar', { state: 'visible', timeout: 60000 });
const avanzar = (s) => pagina.evaluate((x) => {
  window.carambola.avanzar(x);
  const { sim } = window.carambola;
  return `${sim.fase} t=${sim.tiempoFase.toFixed(1)} z=${sim.jugador.pos.z.toFixed(0)} vehículos=${sim.marcador.vehiculos} puntos=${sim.marcador.total}`;
}, s);
const foto = (n) => pagina.screenshot({ path: `${carpeta}/${n}.png` });
await avanzar(0.1);
await pagina.click('#jugar');
await avanzar(1.5);
await foto('a-vista');
await pagina.keyboard.press('KeyR');
await avanzar(espera || 0.02);
await pagina.keyboard.down('KeyW');
await avanzar(1.6);
await pagina.keyboard.down('ShiftLeft');
await avanzar(0.5);
await foto('b-rampa');
await pagina.keyboard.up('ShiftLeft');
let e = '';
for (let i = 0; i < 400 && !e.startsWith('choque') && !e.startsWith('final'); i++) e = await avanzar(0.05);
console.log(e);
await avanzar(0.15);
await foto('c-impacto');
for (const [n, s, clic] of [['d', 0.7], ['e', 0.8], ['f', 1.2], ['g', 1.5, true], ['h', 0.5], ['j', 4]]) {
  if (clic) { await pagina.evaluate(() => { window.carambola.sim.carga = 1; }); await pagina.mouse.click(900, 300); await avanzar(0.35); await foto('g0-detona'); }
  console.log(n, await avanzar(s)); await foto(`${n}-choque`);
}
for (let i = 0; i < 80 && !e.startsWith('final'); i++) e = await avanzar(1);
console.log(e);
await foto('i-final');
await navegador.close();
await servidor.close();
process.exit(0);
