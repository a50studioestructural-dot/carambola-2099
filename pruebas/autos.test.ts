import { beforeAll, describe, expect, test } from 'vitest';
import { AUTOS, IDS_AUTO } from '../src/config/autos';
import { BONUS } from '../src/config/bonus';
import { ESCENARIO } from '../src/config/cruce';
import { OBJETOS } from '../src/config/objetos';
import type { Bonus } from '../src/config/vehiculos';
import { colocarObjetos } from '../src/sim/objetos';
import { Simulacion, iniciarFisica } from '../src/sim/simulacion';

beforeAll(iniciarFisica);

function llegar(s: Simulacion): number {
  s.reiniciar();
  s.mandos.acelerar = 1;
  let max = 0;
  for (let i = 0; i < 120 * 20 && s.fase === 'aproximacion'; i++) {
    s.paso();
    max = Math.max(max, s.velocidadJugador);
  }
  return max;
}

/** Lleva el juego al choque y pone mi auto junto al bonus pedido, a toda velocidad. */
function chocarBonus(cual: Bonus): Simulacion {
  const s = new Simulacion();
  llegar(s);
  const b = s.trafico.find((v) => v.tipo === cual)!;
  // Un poco antes, para que el golpe ocurra en movimiento.
  for (let k = 0; k < 40 && !s.bonusUsados.has(b.id); k++) {
    const lado = b.pos.x > 0 ? -1 : 1;
    s.jugador.cuerpo.setTranslation({ x: b.pos.x + lado * (b.medio.x + b.medio.z + 1), y: b.pos.y + 0.3, z: b.pos.z }, true);
    s.jugador.cuerpo.setLinvel({ x: -lado * 45, y: 0, z: 0 }, true);
    for (let i = 0; i < 24 && !s.bonusUsados.has(b.id); i++) s.paso();
  }
  expect(s.bonusUsados.has(b.id)).toBe(true);
  return s;
}

describe('autos', () => {
  test.each(IDS_AUTO)('%s arranca apoyado y llega al cruce', (id) => {
    const s = new Simulacion();
    s.elegirAuto(id);
    expect(s.jugador.medio.z * 2).toBeCloseTo(AUTOS[id].largo);
    const max = llegar(s);
    expect(s.fase).toBe('choque');
    expect(s.jugador.pos.z).toBeLessThan(60);
    expect(max).toBeGreaterThan(30);
    // Los pads empujan por encima del tope, pero no sin límite.
    expect(max).toBeLessThan(s.velocidadAuto * 1.6);
    s.mundo.free();
  });

  test('cambiar de auto muchas veces no deja piezas sueltas', () => {
    const s = new Simulacion();
    const n = s.mundo.colliders.len();
    for (let i = 0; i < 3; i++) for (const id of IDS_AUTO) s.elegirAuto(id);
    expect(s.mundo.colliders.len()).toBe(n);
    s.mundo.free();
  });
});

describe('vehículos bonus', () => {
  test('hay uno de cada uno y la cadena no los activa sola', () => {
    const s = new Simulacion();
    for (const b of ['cohetes', 'iman', 'valores', 'energia']) expect(s.trafico.filter((v) => v.tipo === b)).toHaveLength(1);
    llegar(s);
    const v = s.trafico.find((x) => x.tipo === 'valores')!;
    (s as unknown as { contar(m: typeof v, eslabon: number, como: null): void }).contar(v, 2, null);
    expect(s.creditosExtra).toBe(0);
    s.mundo.free();
  });

  test('el blindado da créditos una sola vez', () => {
    const s = chocarBonus('valores');
    for (let i = 0; i < 240; i++) s.paso();
    expect(s.creditosExtra).toBe(BONUS.valores.creditos);
    s.reiniciar();
    expect(s.creditosExtra).toBe(0);
    expect(s.bonusUsados.size).toBe(0);
    s.mundo.free();
  });

  test('la batería llena nitro y explosión', () => {
    const s = chocarBonus('energia');
    expect(s.nitro).toBe(1);
    expect(s.carga).toBe(1);
    s.mundo.free();
  });

  test('los cohetes explotan a sus blancos', () => {
    const s = chocarBonus('cohetes');
    const blancos = s.eventos.filter((e) => e.clase === 'cohete').map((e) => e.objetivo);
    expect(blancos.length).toBeGreaterThan(2);
    for (let i = 0; i < 120 * 3; i++) s.paso();
    expect(blancos.every((b) => b.explotado || b.estado === 'fuera')).toBe(true);
    s.mundo.free();
  });

  test('el imán junta lo cercano y luego explota', () => {
    const s = chocarBonus('iman');
    const iman = s.trafico.find((v) => v.tipo === 'iman')!;
    expect(s.eventos.some((e) => e.clase === 'explosion' && e.id === iman.id && e.tamano === BONUS.iman.explosion)).toBe(false);
    for (let i = 0; i < 120 * 2; i++) s.paso();
    expect(s.eventos.some((e) => e.clase === 'explosion' && e.id === iman.id && e.tamano === BONUS.iman.explosion)).toBe(true);
    s.mundo.free();
  });
});

describe('objetos', () => {
  test('ninguno estorba en los carriles', () => {
    for (const { clase, base } of colocarObjetos()) {
      const enAvenida = Math.abs(base.x) < ESCENARIO.mediaCalle.x && Math.abs(base.x) > ESCENARIO.camellon / 2 + OBJETOS[clase].ancho;
      const enCruzada = Math.abs(base.z) < ESCENARIO.mediaCalle.z;
      if (clase !== 'barril') expect(enAvenida || enCruzada, `${clase} ${base.x},${base.z}`).toBe(false);
    }
  });

  test('se rompen una vez, dan puntos y no inician el choque', () => {
    const s = new Simulacion();
    s.reiniciar();
    const poste = s.objetos.lista.find((o) => o.clase === 'poste')!;
    s.jugador.cuerpo.setTranslation({ x: poste.pos.x, y: 0.8, z: poste.pos.z + 4 }, true);
    s.jugador.cuerpo.setLinvel({ x: 0, y: 0, z: -30 }, true);
    for (let i = 0; i < 30; i++) s.paso();
    expect(poste.estado).toBe(1);
    expect(s.marcador.objetos).toBeGreaterThan(0);
    expect(s.marcador.total).toBeGreaterThanOrEqual(OBJETOS.poste.puntos);
    const n = s.marcador.objetos;
    const rotos = s.objetos.lista.filter((o) => o.estado === 1).length;
    expect(rotos).toBe(n);
    s.reiniciar();
    expect(s.objetos.lista.every((o) => o.estado === 0)).toBe(true);
    s.mundo.free();
  });

  test('un barril explosivo prende a los de junto', () => {
    const s = new Simulacion();
    llegar(s);
    const e = s.objetos.lista.filter((o) => o.clase === 'explosivo');
    for (let i = 0; i < 120 * 12 && s.fase === 'choque'; i++) s.paso();
    const rotos = e.filter((o) => o.estado === 1);
    for (const o of rotos) expect(e.filter((x) => Math.hypot(x.base.x - o.base.x, x.base.z - o.base.z) < 3).every((x) => x.estado !== 0)).toBe(true);
    s.mundo.free();
  });
});
