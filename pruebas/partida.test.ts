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

  it('peso de cine: los autos vuelan alto, los tráileres mucho menos', () => {
    let auto = 0;
    let trailer = 0;
    sim.reiniciar();
    for (let i = 0; i < 20 / DT && sim.fase !== 'final'; i++) {
      sim.mandos.acelerar = 1;
      sim.paso();
      for (const m of sim.trafico) {
        if (m.estado !== 'golpeado') continue;
        const h = m.pos.y - m.medio.y;
        if (m.tipo === 'auto') auto = Math.max(auto, h);
        if (m.tipo === 'trailer') trailer = Math.max(trailer, h);
      }
    }
    expect(auto).toBeGreaterThan(3);
    expect(auto).toBeLessThan(18);
    expect(trailer).toBeLessThan(auto / 2);
  });

  it('rozar el muro de la rampa no cuenta como choque ni frena el auto', () => {
    sim.reiniciar();
    let roces = 0;
    let antes = 0;
    while (sim.jugador.pos.z > ESCENARIO.rampa.zBaja + 12 && sim.tiempoFase < 15) {
      sim.mandos.acelerar = 1;
      sim.mandos.girar = 1;
      sim.paso();
      roces += sim.eventos.splice(0).filter((e) => e.clase === 'roce').length;
      if (sim.jugador.pos.z > 110) antes = sim.velocidadJugador;
    }
    sim.mandos.girar = 0;
    expect(roces).toBeGreaterThan(3);
    expect(sim.fase).toBe('aproximacion');
    expect(sim.velocidadJugador).toBeGreaterThan(antes);
  });

  it('pisar un pad da turbo y más velocidad', () => {
    const correr = (lado: number) => {
      sim.reiniciar();
      let turbos = 0;
      while (sim.jugador.pos.z > 125) {
        sim.mandos.acelerar = 1;
        sim.mandos.girar = Math.max(-1, Math.min(1, (lado - sim.jugador.pos.x) * 0.25 - (sim.jugador.velPrevia.x / Math.max(8, -sim.jugador.velPrevia.z)) * 4));
        sim.paso();
        turbos += sim.eventos.splice(0).filter((e) => e.clase === 'turbo').length;
      }
      sim.mandos.girar = 0;
      return { turbos, rapidez: sim.velocidadJugador };
    };
    const sin = correr(-1.9);
    const con = correr(1.9);
    expect(sin.turbos).toBe(0);
    expect(con.turbos).toBe(1);
    expect(con.rapidez).toBeGreaterThan(sin.rapidez * 1.3);
  });

  it('al embestir no quedo clavado y el golpeado explota', () => {
    sim.reiniciar();
    let antes = 0;
    while (sim.fase === 'aproximacion') {
      antes = sim.velocidadJugador;
      sim.mandos.acelerar = 1;
      sim.paso();
    }
    sim.mandos.acelerar = 0;
    for (let i = 0; i < 0.1 / DT; i++) sim.paso();
    expect(sim.velocidadJugador).toBeGreaterThan(antes * 0.4);
    for (let i = 0; i < 0.6 / DT; i++) sim.paso();
    expect(sim.explosiones).toBeGreaterThan(0);
  });

  it('después del impacto WASD todavía mueve el auto, hasta gastar el control', () => {
    const mover = (girar: number) => {
      sim.reiniciar();
      sim.mandos.acelerar = 1;
      while (sim.fase === 'aproximacion') sim.paso();
      sim.mandos.acelerar = 0;
      sim.mandos.girar = girar;
      sim.rumboCamara = 0;
      const control = sim.control;
      for (let i = 0; i < 1.5 / DT; i++) sim.paso();
      sim.mandos.girar = 0;
      return { x: sim.jugador.pos.x, gasto: control - sim.control };
    };
    const izquierda = mover(-1);
    const derecha = mover(1);
    expect(derecha.x - izquierda.x).toBeGreaterThan(8);
    expect(derecha.gasto).toBeGreaterThan(0);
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

  it('la prueba de carga pone a todos con física libre', () => {
    sim.iniciarPrueba();
    for (let i = 0; i < 2 / DT; i++) sim.paso();
    expect(sim.conFisicaLibre).toBe(CRUCE.vehiculos);
    expect(sim.trafico.every((m) => Number.isFinite(m.pos.x) && m.pos.y > -1)).toBe(true);
  });
});
