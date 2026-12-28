/** Mide partidas automáticas: npx vitest run --config herramientas/medir.config.js (SEMILLA=n prueba otro tráfico) */
import { test } from 'vitest';
import { CRUCE } from '../src/config/cruce';
import { DT, Simulacion, iniciarFisica } from '../src/sim/simulacion';

test('medición', async () => {
  await iniciarFisica();
  const s = new Simulacion({ ...CRUCE, semilla: Number(process.env.SEMILLA ?? CRUCE.semilla) });
  console.log('vehículos', s.trafico.length);
  for (let i = 0; i < 12; i++) {
    s.reiniciar();
    s.mandos.acelerar = 1;
    const alto: Record<string, number> = {};
    let ms = 0, pasos = 0, peor = 0, vImp = 0, motivo = '', tImp = 0, golpes = 0, maxG = 0, distJ = 0;
    const espera = (i % 6) * 0.5;
    while (s.fase !== 'final' && pasos < 120 * 90) {
      s.mandos.acelerar = s.fase === 'aproximacion' && s.tiempoFase < espera ? 0 : 1;
      s.mandos.girar = i >= 6 && s.jugador.pos.z < 60 && s.jugador.pos.z > 48 ? -1 : 0;
      const t = performance.now();
      s.paso();
      const d = performance.now() - t;
      ms += d; peor = Math.max(peor, d); pasos++;
      if (s.fase === 'choque') for (const m of [...s.trafico, s.jugador]) {
        const k = m.tipo ?? 'yo';
        if (m.estado === 'golpeado') alto[k] = Math.max(alto[k] ?? 0, m.pos.y - m.medio.y);
      }
      for (const e of s.eventos) {
        if (e.clase === 'impacto') { vImp = e.velocidad; tImp = pasos * DT; }
        if (e.clase === 'fin') motivo = e.motivo;
        if (e.clase === 'golpe') { golpes++; maxG = Math.max(maxG, e.cambio); }
      }
      s.eventos.length = 0;
      distJ = s.jugador.pos.z;
    }
    console.log(`#${i} imp t=${tImp.toFixed(1)} v=${vImp.toFixed(0)} | veh=${s.marcador.vehiculos} pts=${s.marcador.total} | dura=${(pasos * DT - tImp).toFixed(1)} ${motivo} | golpes=${golpes} max=${maxG.toFixed(0)} | altura ${Object.entries(alto).map(([k, v]) => k + ':' + v.toFixed(1)).join(' ')} | zfin=${distJ.toFixed(0)} | ms/paso=${(ms / pasos).toFixed(2)} peor=${peor.toFixed(1)}`);
  }
  s.iniciarPrueba();
  let ms = 0, peor = 0;
  for (let i = 0; i < 120 * 8; i++) { const t = performance.now(); s.paso(); const d = performance.now() - t; ms += d; peor = Math.max(peor, d); }
  console.log(`prueba40: ms/paso=${(ms / 960).toFixed(2)} peor=${peor.toFixed(1)} libres=${s.conFisicaLibre}`);
}, 300000);
