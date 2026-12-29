import { beforeAll, describe, expect, test } from 'vitest';
import { ACCIONES } from '../src/config/acciones';
import { AUTOS, IDS_AUTO, type IdAuto } from '../src/config/autos';
import { DT, Simulacion, iniciarFisica, type Evento } from '../src/sim/simulacion';

beforeAll(iniciarFisica);

/** Lleva el auto al centro del cruce recién chocado y lo detona. */
function detonar(id: IdAuto): Simulacion {
  const s = new Simulacion();
  s.elegirAuto(id);
  s.reiniciar();
  s.mandos.acelerar = 1;
  for (let i = 0; i < 120 * 20 && s.fase === 'aproximacion'; i++) s.paso();
  s.mandos.acelerar = 0;
  s.jugador.cuerpo.setTranslation({ x: 0, y: 1.6, z: 14 }, true);
  s.jugador.cuerpo.setLinvel({ x: 0, y: 0, z: -5 }, true);
  s.paso();
  s.eventos.length = 0;
  s.carga = 1;
  expect(s.detonar()).toBe(true);
  return s;
}

const correr = (s: Simulacion, segundos: number, cada?: () => void) => {
  for (let i = 0; i < segundos / DT; i++) {
    s.paso();
    cada?.();
  }
};
const de = <C extends Evento['clase']>(s: Simulacion, clase: C) => s.eventos.filter((e): e is Extract<Evento, { clase: C }> => e.clase === clase);

describe('acción de cada auto', () => {
  test.each(IDS_AUTO)('%s: anuncia su acción, termina sola y devuelve el control', (id) => {
    const s = detonar(id);
    expect(de(s, 'accionAuto').map((e) => e.cual)).toEqual([id]);
    expect(AUTOS[id].accion.length).toBeGreaterThan(2);
    correr(s, 6);
    expect(s.acciones.activa).toBe(false);
    const { x, y, z } = s.jugador.pos;
    expect([x, y, z].every(Number.isFinite)).toBe(true);
    expect(y).toBeGreaterThan(-1);
    s.mundo.free();
  });

  test.each(IDS_AUTO)('%s: reiniciar a media acción la apaga', (id) => {
    const s = detonar(id);
    correr(s, 0.2);
    s.reiniciar();
    expect(s.acciones.activa).toBe(false);
    correr(s, 0.5);
    expect(de(s, 'explosion')).toHaveLength(0);
    s.mundo.free();
  });

  test('el rayo salta entre vehículos distintos y los explota', () => {
    const s = detonar('relampago');
    correr(s, 1.2);
    const n = de(s, 'rayo').length;
    expect(n).toBeGreaterThan(2);
    expect(n).toBeLessThanOrEqual(ACCIONES.relampago.saltos);
    expect(s.trafico.filter((m) => m.explotado).length).toBeGreaterThanOrEqual(n);
    s.mundo.free();
  });

  test('el arado mantiene velocidad entre el tráfico y sigue el mando', () => {
    const s = detonar('tractor');
    s.mandos.girar = 1;
    correr(s, 0.3);
    let minima = Infinity;
    correr(s, 1, () => { minima = Math.min(minima, Math.hypot(s.jugador.cuerpo.linvel().x, s.jugador.cuerpo.linvel().z)); });
    expect(minima).toBeGreaterThan(ACCIONES.tractor.velocidad * 0.9);
    expect(s.jugador.cuerpo.linvel().x).toBeGreaterThan(ACCIONES.tractor.velocidad * 0.7);
    s.mundo.free();
  });

  test('el hackeo acerca los autos a mí y los explota', () => {
    const s = detonar('ejecutivo');
    const suyos = [...s.acciones.hackeados];
    expect(suyos.length).toBeGreaterThan(3);
    correr(s, 2.2);
    expect(suyos.every((m) => m.explotado || m.estado === 'fuera')).toBe(true);
    s.mundo.free();
  });

  test('la bala atraviesa y no se sale de la ciudad', () => {
    const s = detonar('bravio');
    correr(s, 0.5);
    expect(s.jugador.pos.z).toBeLessThan(-8);
    correr(s, 3);
    expect(Math.abs(s.jugador.pos.x)).toBeLessThan(200);
    expect(Math.abs(s.jugador.pos.z)).toBeLessThan(240);
    s.mundo.free();
  });

  test('la cornada explota donde cae', () => {
    const s = detonar('rino');
    correr(s, 3);
    expect(de(s, 'explosion').some((e) => e.id === -2 && e.tamano === ACCIONES.rino.tamano)).toBe(true);
    s.mundo.free();
  });

  test('el meteoro sube y luego estalla abajo', () => {
    const s = detonar('centella');
    let max = 0;
    correr(s, 3, () => { max = Math.max(max, s.jugador.pos.y); });
    expect(max).toBeGreaterThan(9);
    expect(max).toBeLessThan(35);
    const e = de(s, 'explosion').find((x) => x.id === -2 && x.tamano === ACCIONES.centella.tamano);
    expect(e!.pos.y).toBeLessThan(6);
    s.mundo.free();
  });

  test('la erupción lanza todas sus rocas', () => {
    const s = detonar('volcan');
    expect(de(s, 'roca')).toHaveLength(ACCIONES.volcan.rocas);
    correr(s, 2.5);
    expect(de(s, 'explosion').filter((e) => e.id === -2 && e.tamano === ACCIONES.volcan.tamano)).toHaveLength(ACCIONES.volcan.rocas);
    s.mundo.free();
  });

  test('el terremoto saca de su carril a lo que alcanza, y nada más', () => {
    const s = detonar('titan');
    const { alcance } = ACCIONES.titan;
    const cerca = s.trafico.filter((m) => m.estado === 'ruta' && Math.hypot(m.pos.x, m.pos.z - 14) < alcance * 0.5);
    correr(s, 1.2);
    expect(cerca.every((m) => m.estado !== 'ruta')).toBe(true);
    s.mundo.free();
  });
});
