/**
 * Mide partidas automáticas: npx vitest run --config herramientas/medir.config.js
 * SEMILLAS=1,2,3 compara tráficos. AUTO=titan prueba otro auto. DETALLE=1 imprime cada intento.
 */
import { test } from 'vitest';
import type { IdAuto } from '../src/config/autos';
import { CRUCE } from '../src/config/cruce';
import { Simulacion, iniciarFisica } from '../src/sim/simulacion';

const semillas = (process.env.SEMILLAS ?? String(CRUCE.semilla)).split(',').map(Number);
/** Lado que busca el conductor en cada tramo: centro, todos los pads o solo algunos. */
type Movil3 = { x: number; z: number };
/**
 * pasivo: choca y suelta todo. activo: persigue vehículos sanos, detona al llenarse la barra y usa nitro.
 */
function conducir(s: Simulacion, activo: boolean): void {
  const m = s.mandos;
  m.acelerar = m.frenar = m.girar = 0;
  m.nitro = false;
  if (!activo) return;
  const j: Movil3 = s.jugador.pos;
  let mejor: Movil3 | null = null;
  let d = 70;
  for (const v of s.trafico) {
    if (v.estado !== 'ruta') continue;
    const k = Math.hypot(v.pos.x - j.x, v.pos.z - j.z);
    if (k < d) { d = k; mejor = v.pos; }
  }
  const o = mejor ?? { x: 0, z: 0 };
  const l = Math.hypot(o.x - j.x, o.z - j.z) || 1;
  m.girar = (o.x - j.x) / l;
  m.acelerar = -(o.z - j.z) / l;
  m.nitro = s.tiempoFase > 1 && s.nitro > 0.2;
  if (s.carga >= 1) s.detonar();
}
const ESTILOS: Record<string, (z: number) => number> = {
  recto: () => 0,
  pads: (z) => (z > 142 ? 1.7 : z > 98 ? -1.7 : z > 50 ? 1.7 : 0),
  nitro: () => 0,
};

test('medición', async () => {
  await iniciarFisica();
  for (const semilla of semillas) {
    const s = new Simulacion({ ...CRUCE, semilla });
    if (process.env.AUTO) s.elegirAuto(process.env.AUTO as IdAuto);
    const res: { activo: boolean; veh: number; pts: number; mult: number; ex: number; det: number; car: number; bonus: number; primero: string; dura: number }[] = [];
    let ms = 0, pasos = 0;
    for (const activo of [false, true]) {
      for (const espera of [0, 0.6, 1.5]) {
        for (const [estilo, lado] of Object.entries(ESTILOS)) {
          s.reiniciar();
          let primero = '-', n = 0;
          while (s.fase !== 'final' && n < 120 * 80) {
            const m = s.mandos;
            if (s.fase === 'aproximacion') {
              const z = s.jugador.pos.z;
              m.acelerar = s.tiempoFase >= espera ? 1 : 0;
              m.frenar = 0;
              m.nitro = estilo === 'nitro' && z < 120;
              const rumbo = s.jugador.velPrevia.x / Math.max(8, -s.jugador.velPrevia.z);
              m.girar = Math.max(-1, Math.min(1, (lado(z) - s.jugador.pos.x) * 0.25 - rumbo * 4));
            } else conducir(s, activo);
            const t = performance.now();
            s.paso();
            ms += performance.now() - t; pasos++; n++;
            for (const e of s.eventos.splice(0)) if (e.clase === 'puntos' && primero === '-') primero = e.tipo;
          }
          const k = s.marcador;
          const r = { activo, veh: k.vehiculos, pts: k.total, mult: k.combo.multiplicador, ex: s.explosiones, det: s.detonaciones, car: k.carambolaMayor, bonus: s.bonusUsados.size, primero, dura: n / 120 };
          res.push(r);
          if (process.env.DETALLE) console.log(`#${semilla} ${activo ? 'activo' : 'pasivo'} e=${espera} ${estilo} 1o=${primero} veh=${r.veh} pts=${r.pts} x${r.mult.toFixed(1)} base=${k.base} bonos=${k.bonos} acc=${k.acciones} expl=${r.ex} det=${r.det} carambola=${r.car} dura=${r.dura.toFixed(0)}`);
        }
      }
    }
    const media = (a: boolean, f: (r: (typeof res)[0]) => number) => { const l = res.filter((r) => r.activo === a); return (l.reduce((x, r) => x + f(r), 0) / l.length).toFixed(1); };
    const fila = (a: boolean) => `veh=${media(a, (r) => r.veh)} pts=${media(a, (r) => r.pts)} x${media(a, (r) => r.mult)} expl=${media(a, (r) => r.ex)} det=${media(a, (r) => r.det)} dura=${media(a, (r) => r.dura)} bonus=${media(a, (r) => r.bonus)}`;
    const orden = (a: boolean) => res.filter((r) => r.activo === a).map((r) => Math.round(r.pts / 1000)).sort((x, y) => x - y).join(' ');
    console.log(`${s.idAuto} miles: pasivo ${orden(false)} | activo ${orden(true)}`);
    console.log(`S${semilla} n=${s.trafico.length} fallas=${res.filter((r) => r.primero === '-').length} trailer1o=${res.filter((r) => r.primero === 'trailer').length} | pasivo ${fila(false)} | activo ${fila(true)} | ms=${(ms / pasos).toFixed(2)}`);
    s.mundo.free();
  }
}, 300000);
