/**
 * Abre el juego compilado en Chromium, juega un intento y falla si hay errores en consola.
 * Uso: npx vite build --base=/carambola-2099/ && node herramientas/probar-navegador.mjs
 * Necesita Playwright instalado en la máquina; no es parte del juego.
 */
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');

const servidor = await preview({ base: '/carambola-2099/', preview: { port: 4179, strictPort: true } });
const navegador = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const pagina = await navegador.newPage({ viewport: { width: 480, height: 270 } });
const errores = [];
pagina.on('pageerror', (e) => errores.push(`error: ${e.message}`));
pagina.on('console', (m) => m.type() === 'error' && errores.push(`consola: ${m.text()}`));
pagina.on('requestfailed', (r) => errores.push(`petición: ${r.url()}`));
pagina.on('request', (r) => { if (!/^(http:\/\/localhost:4179|data:|blob:)/.test(r.url())) errores.push(`externa: ${r.url()}`); });

const leer = () => pagina.evaluate(() => {
  const { sim } = window.carambola;
  return { fase: sim.fase, t: sim.tiempoFase, z: sim.jugador.pos.z, puntos: sim.marcador.total, vehiculos: sim.marcador.vehiculos };
});
const exigir = (ok, texto) => { if (!ok) errores.push(`falló: ${texto}`); else console.log('bien:', texto); };

try {
  await pagina.goto('http://localhost:4179/carambola-2099/?prueba');
  await pagina.waitForSelector('#jugar', { state: 'visible', timeout: 60000 });
  await pagina.waitForTimeout(300);
  await pagina.click('#jugar');
  await pagina.waitForTimeout(800);
  exigir((await leer()).fase === 'vista', 'empieza con la vista previa');
  await pagina.keyboard.press('KeyW');
  exigir((await leer()).fase === 'aproximacion', 'W arranca la aproximación');
  await pagina.keyboard.down('KeyW');
  await pagina.waitForTimeout(1500);
  const rodando = await leer();
  exigir(rodando.z < 197, 'el auto avanza en tiempo real');
  await pagina.keyboard.down('ShiftLeft');
  await pagina.waitForTimeout(700);
  await pagina.keyboard.up('ShiftLeft');
  exigir((await pagina.evaluate(() => window.carambola.sim.nitro)) < 0.5, 'Shift gasta nitro');
  // El resto del intento se adelanta por pasos: sin tarjeta gráfica, en tiempo real tardaría minutos.
  let fin = rodando;
  let detono = false;
  for (let i = 0; i < 90 && fin.fase !== 'final'; i++) {
    await pagina.evaluate(() => window.carambola.avanzar(1));
    fin = await leer();
    if (!detono && await pagina.evaluate(() => window.carambola.sim.carga >= 1 && window.carambola.sim.fase === 'choque')) {
      await pagina.mouse.click(300, 60);
      detono = await pagina.evaluate(() => window.carambola.sim.detonaciones === 1);
    }
  }
  exigir(detono, 'clic detona la explosión');
  exigir(fin.fase === 'final', 'el intento termina');
  await pagina.keyboard.up('KeyW');
  await pagina.evaluate(() => window.carambola.reanudar());
  await pagina.waitForTimeout(300);
  console.log('resultado', fin);
  exigir(await pagina.isVisible('#reintentar'), 'aparece el resultado');

  await pagina.keyboard.press('KeyR');
  const r = await leer();
  exigir(r.fase === 'aproximacion' && r.puntos === 0, 'R reinicia');
  await pagina.keyboard.press('F3');
  exigir(await pagina.isVisible('#panel'), 'F3 abre el panel');
  await pagina.keyboard.press('Escape');
  await pagina.waitForTimeout(300);
  exigir(await pagina.isVisible('#pausa'), 'Esc pausa');
  await pagina.click('#copiar');
  exigir(/copiado/.test(await pagina.textContent('#panel-estado')), 'copiar reporte');
  await pagina.click('#probar');
  await pagina.waitForTimeout(2500);
  await pagina.waitForFunction(() => /Prueba de carga:/.test(document.getElementById('panel-estado').textContent), null, { timeout: 120000 });
  exigir(await pagina.isVisible('#inicio'), 'la prueba de carga termina y vuelve al inicio');
} catch (e) {
  errores.push(String(e));
} finally {
  await navegador.close();
  await servidor.close();
}
if (errores.length) { console.error(errores.join('\n')); process.exit(1); }
console.log('Sin errores en consola.');
process.exit(0);
