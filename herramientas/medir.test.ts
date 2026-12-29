/**
 * Mide partidas automáticas: npx vitest run --config herramientas/medir.config.js
 * SEMILLAS=1,2,3 compara tráficos. DETALLE=1 imprime cada intento.
 */
import { test } from 'vitest';
import { CRUCE } from '../src/config/cruce';
import { Simulacion, iniciarFisica } from '../src/sim/simulacion';

const semillas = (process.env.SEMILLAS ?? String(CRUCE.semilla)).split(',').map(Number);
/** Lado que busca el conductor en cada tramo: centro, todos los pads o solo algunos. */
const ESTILOS: Record<string, (z: number) => number> = {
  recto: () => 0,
  pads: (z) => (z > 142 ? 1.7 : z > 98 ? -1.7 : z > 50 ? 1.7 : 0),
  unPad: (z) => (z > 142 ? 1.7 : 1.5),
};

test('medición', async () => {
  await iniciarFisica();
  for (const semilla of semillas) {
    const s = new Simulacion({ ...CRUCE, semilla });
    const res: { v: number; p: number; ex: number; t: string }[] = [];
    let ms = 0, pasos = 0;
    for (const espera of [0, 0.5, 1.2, 2]) {
      for (const [estilo, lado] of Object.entries(ESTILOS)) {
        s.reiniciar();
        let primero = '-', fin = 0, alto = 0, pads = 0, vImp = 0, ultimoZ = 0, sube = 0;
        while (s.fase !== 'final' && fin < 120 * 60) {
          const z = s.jugador.pos.z;
          const m = s.mandos;
          m.acelerar = s.fase !== 'aproximacion' || s.tiempoFase >= espera ? 1 : 0;
          const falta = lado(z) - s.jugador.pos.x;
          const rumbo = s.jugador.velPrevia.x / Math.max(8, -s.jugador.velPrevia.z);
          m.girar = s.fase === 'aproximacion' ? Math.max(-1, Math.min(1, falta * 0.25 - rumbo * 4)) : 0;
          if (s.fase === 'choque') { m.acelerar = z > -5 ? 1 : 0; m.frenar = z < -12 ? 1 : 0; } else m.frenar = 0;
          const t = performance.now();
          s.paso();
          ms += performance.now() - t; pasos++; fin++;
          for (const e of s.eventos.splice(0)) {
            if (e.clase === 'puntos' && primero === '-') primero = e.tipo;
            if (e.clase === 'turbo') pads++;
            if (e.clase === 'impacto') vImp = e.velocidad;
          }
          if (s.fase === 'choque') { sube = Math.max(sube, s.jugador.pos.y); ultimoZ = Math.min(ultimoZ, z); }
          for (const x of s.trafico) if (x.tipo === 'auto' && x.estado === 'golpeado') alto = Math.max(alto, x.pos.y);
        }
        res.push({ v: s.marcador.vehiculos, p: s.marcador.total, ex: s.explosiones, t: primero });
        if (process.env.DETALLE) console.log(`#${semilla} e=${espera} ${estilo} pads=${pads} v=${vImp.toFixed(0)} 1o=${primero} | veh=${s.marcador.vehiculos} pts=${s.marcador.total} expl=${s.explosiones} | dura=${(fin / 120).toFixed(0)}s | alto auto=${alto.toFixed(1)} yo=${sube.toFixed(1)} zmin=${ultimoZ.toFixed(0)}`);
      }
    }
    const media = (f: (r: (typeof res)[0]) => number) => (res.reduce((a, r) => a + f(r), 0) / res.length).toFixed(1);
    console.log(`S${semilla} n=${s.trafico.length} minCarril=${Math.min(...CRUCE.carriles.map((_, c) => s.trafico.filter((v) => v.plan!.carril === c).length))} fallas=${res.filter((r) => r.t === '-').length} trailer1o=${res.filter((r) => r.t === 'trailer').length} recto0=${res[0]!.t} veh=${media((r) => r.v)} pts=${media((r) => r.p)} expl=${media((r) => r.ex)} ms=${(ms / pasos).toFixed(2)}`);
    s.mundo.free();
  }
}, 300000);
