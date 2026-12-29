import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DETONACION, NITRO } from '../src/config/puntuacion';
import { alturaRampa } from '../src/config/cruce';
import { DT, Simulacion, iniciarFisica, type Evento } from '../src/sim/simulacion';

let sim: Simulacion;
beforeAll(async () => {
  await iniciarFisica();
  sim = new Simulacion();
});
beforeEach(() => {
  Object.assign(sim.mandos, { acelerar: 0, frenar: 0, girar: 0, frenoMano: false, nitro: false });
  sim.rumboCamara = 0;
  sim.reiniciar();
});

function correr(segundos: number, antes?: () => void): Evento[] {
  const vistos: Evento[] = [];
  for (let i = 0; i < segundos / DT; i++) {
    antes?.();
    sim.paso();
    vistos.push(...sim.eventos.splice(0));
  }
  return vistos;
}

function chocar(): void {
  sim.mandos.acelerar = 1;
  while (sim.fase === 'aproximacion') sim.paso();
  sim.mandos.acelerar = 0;
  sim.eventos.length = 0;
}

describe('nitro', () => {
  it('acelera más, gasta la barra y se acaba', () => {
    sim.mandos.acelerar = 1;
    correr(1.2);
    const normal = sim.velocidadJugador;
    sim.reiniciar();
    sim.mandos.nitro = true;
    correr(1.2);
    expect(sim.velocidadJugador).toBeGreaterThan(normal * 1.4);
    expect(sim.nitro).toBeCloseTo(NITRO.inicial - 1.2 / NITRO.duracion, 1);
    correr(0.6);
    expect(sim.nitro).toBe(0);
    expect(sim.nitroActivo).toBe(false);
  });

  it('después del impacto empuja como cohete, aun sin control', () => {
    const final = (nitro: boolean) => {
      sim.reiniciar();
      chocar();
      sim.control = 0;
      sim.nitro = 1;
      sim.mandos.nitro = nitro;
      sim.mandos.girar = 1;
      correr(1);
      sim.mandos.nitro = false;
      sim.mandos.girar = 0;
      return sim.jugador.pos.x;
    };
    expect(final(true) - final(false)).toBeGreaterThan(8);
  });

  it('chocar carga la barra', () => {
    chocar();
    const antes = sim.nitro;
    correr(1.5);
    expect(sim.nitro).toBeGreaterThan(antes);
  });
});

describe('barra de EXPLOSIÓN', () => {
  it('no detona vacía ni antes del impacto', () => {
    sim.carga = 1;
    expect(sim.detonar()).toBe(false);
    sim.carga = 0.9;
    chocar();
    sim.carga = 0.9;
    expect(sim.detonar()).toBe(false);
  });

  it('se llena con vehículos chocados y avisa una sola vez', () => {
    chocar();
    const ev = correr(6);
    expect(sim.marcador.vehiculos).toBeGreaterThan(DETONACION.primera);
    expect(sim.carga).toBe(1);
    expect(ev.filter((e) => e.clase === 'barraLlena')).toHaveLength(1);
  });

  it('al detonar me lanza, golpea a los cercanos y se puede volver a llenar', () => {
    chocar();
    const cercanos = () => sim.trafico.filter((m) => m.estado === 'ruta' && Math.hypot(m.pos.x - sim.jugador.pos.x, m.pos.y - sim.jugador.pos.y, m.pos.z - sim.jugador.pos.z) < DETONACION.radio);
    for (let i = 0; i < 40 && cercanos().length === 0; i++) correr(0.1);
    const cerca = cercanos();
    const antes = sim.marcador.vehiculos;
    sim.carga = 1;
    expect(cerca.length).toBeGreaterThan(0);
    expect(sim.detonar()).toBe(true);
    expect(sim.carga).toBe(0);
    expect(sim.jugador.cuerpo.linvel().y).toBeGreaterThan(10);
    expect(cerca.every((m) => m.estado !== 'ruta')).toBe(true);
    expect(sim.marcador.vehiculos).toBeGreaterThanOrEqual(antes + cerca.length);
    expect(sim.detonar()).toBe(false);
  });

  it('con la barra llena el intento espera a que la use', () => {
    const duracion = (carga: number) => {
      sim.reiniciar();
      chocar();
      correr(0.5);
      // Sin tráfico alrededor, lo único que decide el final es la espera.
      for (const m of sim.trafico) { m.estado = 'fuera'; m.mecha = -1; m.cuerpo.setEnabled(false); }
      let n = 0;
      while (sim.fase !== 'final' && n < 70 / DT) { sim.carga = carga; sim.paso(); n++; }
      return n * DT;
    };
    expect(duracion(1)).toBeGreaterThan(duracion(0) + 1);
  });
});

describe('pipa y vuelo', () => {
  it('siempre hay pipas en el cruce', () => {
    expect(sim.trafico.filter((m) => m.tipo === 'pipa').length).toBeGreaterThanOrEqual(2);
  });

  it('una pipa que explota da puntos y arrasa más lejos que un auto', () => {
    const alcance = (tipo: 'pipa' | 'auto') => {
      sim.reiniciar();
      chocar();
      const m = sim.trafico.find((v) => v.tipo === tipo && v.estado === 'ruta')!;
      m.dano = 1e6;
      m.mecha = DT;
      const ev = correr(0.05);
      return ev.flatMap((e) => (e.clase === 'explosion' && e.id === m.id ? [e.tamano] : e.clase === 'accion' ? [e.puntos] : []));
    };
    const pipa = alcance('pipa');
    const auto = alcance('auto');
    expect(pipa).toHaveLength(2);
    expect(auto).toHaveLength(1);
    expect(pipa[0]!).toBeGreaterThan(auto[0]! * 1.8);
  });

  it('un vuelo largo da puntos; quedarse quieto sobre el piso no', () => {
    chocar();
    sim.jugador.cuerpo.setTranslation({ x: 0, y: alturaRampa(150) + 2, z: 150 }, true);
    sim.jugador.cuerpo.setLinvel({ x: 0, y: 14, z: 0 }, true);
    const ev = correr(4.5).filter((e) => e.clase === 'accion' && e.cual === 'vuelo');
    expect(ev).toHaveLength(1);
    const [v] = ev;
    expect(v?.clase === 'accion' && v.segundos).toBeGreaterThan(1.5);
    expect(v?.clase === 'accion' && v.segundos).toBeLessThan(3.4);
  });
});

it('lo que golpeo yo es eslabón 1 y la cadena sigue contando', () => {
  chocar();
  const ev = correr(8).flatMap((e) => (e.clase === 'puntos' ? [e.eslabon] : []));
  expect(sim.trafico.some((m) => m.eslabon === 1)).toBe(true);
  expect(Math.max(...ev)).toBeGreaterThan(2);
  expect(ev.every((n) => n >= 1)).toBe(true);
});
