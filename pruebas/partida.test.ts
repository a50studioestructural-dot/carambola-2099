import { beforeAll, describe, expect, it } from 'vitest';
import { CRUCE, ESCENARIO } from '../src/config/cruce';
import { DT, Simulacion, iniciarFisica, type Evento } from '../src/sim/simulacion';

let sim: Simulacion;
beforeAll(async () => {
  await iniciarFisica();
  sim = new Simulacion();
});

/** Juega un intento a fondo tras esperar unos segundos. */
function jugar(espera: number, segundos = 90): Evento[] {
  const vistos: Evento[] = [];
  sim.reiniciar();
  for (let i = 0; i < segundos / DT && sim.fase !== 'final'; i++) {
    sim.mandos.acelerar = sim.tiempoFase >= espera || sim.fase !== 'aproximacion' ? 1 : 0;
    sim.paso();
    vistos.push(...sim.eventos.splice(0));
  }
  sim.mandos.acelerar = 0;
  return vistos;
}

describe('partida de CRUCE', () => {
  it('el tráfico circula un ciclo completo sin tocarse solo', () => {
    sim.reiniciar('vista');
    for (let i = 0; i < 16 / DT; i++) sim.paso();
    expect(sim.trafico.every((m) => m.estado === 'ruta')).toBe(true);
    expect(sim.eventos.filter((e) => e.clase === 'golpe')).toHaveLength(0);
  });

  it('el auto baja la rampa, choca, suma puntos y la partida termina', () => {
    const ev = jugar(1);
    expect(ev.filter((e) => e.clase === 'impacto')).toHaveLength(1);
    expect(ev.at(-1)?.clase).toBe('fin');
    expect(sim.marcador.vehiculos).toBeGreaterThan(3);
    const ids = ev.flatMap((e) => (e.clase === 'puntos' ? [e.id] : []));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('peso de cine: los autos vuelan, los tráileres apenas se levantan', () => {
    let auto = 0;
    let trailer = 0;
    for (const espera of [1, 2]) {
      sim.reiniciar();
      for (let i = 0; i < 20 / DT && sim.fase !== 'final'; i++) {
        sim.mandos.acelerar = sim.tiempoFase >= espera || sim.fase !== 'aproximacion' ? 1 : 0;
        sim.paso();
        for (const m of sim.trafico) {
          if (m.estado !== 'golpeado') continue;
          const h = m.pos.y - m.medio.y;
          if (m.tipo === 'auto') auto = Math.max(auto, h);
          if (m.tipo === 'trailer') trailer = Math.max(trailer, h);
        }
      }
    }
    expect(auto).toBeGreaterThan(2);
    expect(auto).toBeLessThan(14);
    expect(trailer).toBeLessThan(2);
  });

  it('sin moverse, el intento termina en cero al llegar al límite', () => {
    const ev = jugar(999);
    expect(ev.at(-1)).toMatchObject({ clase: 'fin', motivo: 'sinImpacto' });
    expect(sim.marcador.total).toBe(0);
    expect(sim.jugador.pos.z).toBeCloseTo(ESCENARIO.salida.z, 0);
  });

  it('si fallo a todos, el intento termina pronto', () => {
    const con = sim;
    sim = new Simulacion({ ...CRUCE, vehiculos: 0 });
    const ev = jugar(0);
    expect(sim.marcador.vehiculos).toBe(0);
    expect(sim.tiempoFase).toBeLessThan(1);
    sim = con;
    expect(ev.at(-1)).toMatchObject({ clase: 'fin', motivo: 'calma' });
    expect(ev.some((e) => e.clase === 'impacto')).toBe(true);
  });

  it('reiniciar es inmediato, limpia todo y repite el mismo tráfico', () => {
    jugar(1);
    const t = performance.now();
    sim.reiniciar();
    expect(performance.now() - t).toBeLessThan(30);
    expect(sim.marcador.total).toBe(0);
    expect(sim.trafico.every((m) => m.estado === 'ruta')).toBe(true);
    const antes = sim.trafico.map((m) => ({ ...m.pos }));
    jugar(1.5);
    sim.reiniciar();
    expect(sim.trafico.map((m) => ({ ...m.pos }))).toEqual(antes);
  });

  it('la prueba de carga pone a los 40 con física libre', () => {
    sim.iniciarPrueba();
    for (let i = 0; i < 2 / DT; i++) sim.paso();
    expect(sim.conFisicaLibre).toBe(40);
    expect(sim.trafico.every((m) => Number.isFinite(m.pos.x) && m.pos.y > -1)).toBe(true);
  });
});
