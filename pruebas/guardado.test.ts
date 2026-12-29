import { describe, expect, test } from 'vitest';
import { AUTOS, IDS_AUTO } from '../src/config/autos';
import { CREDITOS, CRUCES } from '../src/config/progreso';
import { cargar, guardar, interpretar, partidaNueva } from '../src/guardado/guardado';
import { comprar, medallaDe, registrar } from '../src/guardado/progreso';

function almacen() {
  const datos = new Map<string, string>();
  return { datos, getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v) };
}
const { bronce, plata, oro } = CRUCES.avenidas.medallas;

describe('guardado', () => {
  test('guarda y recupera la partida con el prefijo propio', () => {
    const a = almacen();
    const p = partidaNueva();
    p.creditos = 777;
    registrar(p, 'avenidas', plata, 0);
    expect(guardar(a, p)).toBe(true);
    expect([...a.datos.keys()].every((k) => k.startsWith('carambola2099:'))).toBe(true);
    expect(cargar(a)).toEqual(p);
  });

  test('sin almacenamiento, o si falla, el juego sigue', () => {
    expect(cargar(null)).toEqual(partidaNueva());
    expect(guardar(null, partidaNueva())).toBe(false);
    const roto = { getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('lleno'); } };
    expect(cargar(roto)).toEqual(partidaNueva());
    expect(guardar(roto, partidaNueva())).toBe(false);
  });

  test('una partida que no se entiende se aparta en vez de borrarse', () => {
    for (const texto of ['{roto', '[]', '{"version":99,"creditos":5}']) {
      const a = almacen();
      a.datos.set('carambola2099:partida', texto);
      expect(cargar(a)).toEqual(partidaNueva());
      expect(a.datos.get('carambola2099:partida-respaldo')).toBe(texto);
    }
  });

  test('descarta valores inválidos sin perder el resto', () => {
    const p = interpretar({ version: 1, creditos: -5, autos: ['bravio', 'inventado', 'constructor'], auto: 'titan', cruces: { avenidas: { mejor: 12.7, medalla: 'platino', intentos: 'x' }, otro: {} } })!;
    expect(p.creditos).toBe(0);
    expect(p.autos).toEqual(['relampago', 'bravio']);
    expect(p.auto).toBe('relampago');
    expect(p.cruces).toEqual({ avenidas: { mejor: 12, medalla: null, intentos: 0 } });
  });

  test('aplica en orden las migraciones de versiones viejas', () => {
    const pasos = { 1: (d: Record<string, unknown>) => ({ ...d, creditos: (d.monedas as number) * 2 }), 2: (d: Record<string, unknown>) => ({ ...d, creditos: (d.creditos as number) + 1 }) };
    const p = interpretar({ version: 1, monedas: 50 }, pasos, 3)!;
    expect(p.creditos).toBe(101);
    expect(p.version).toBe(3);
    expect(interpretar({ version: 0 }, pasos, 3)).toBeNull();
  });
});

describe('medallas y créditos', () => {
  test('la medalla depende del puntaje', () => {
    expect([bronce - 1, bronce, plata, oro - 1, oro].map((x) => medallaDe('avenidas', x))).toEqual([null, 'bronce', 'plata', 'plata', 'oro']);
  });

  test('los premios se pagan una sola vez', () => {
    const p = partidaNueva();
    const uno = registrar(p, 'avenidas', bronce, 0);
    expect(uno.creditos).toBe(bronce / CREDITOS.puntosPorCredito + CREDITOS.medalla.bronce);
    expect(uno.autosNuevos).toEqual(['tractor']);
    expect(uno.meta).toEqual({ medalla: 'plata', puntos: plata });
    const dos = registrar(p, 'avenidas', bronce, 250);
    expect(dos.creditos).toBe(bronce / CREDITOS.puntosPorCredito + 250);
    expect(dos.medallaNueva).toBeNull();
    expect(dos.record).toBe(false);
    expect(dos.autosNuevos).toEqual([]);
  });

  test('ganar oro de golpe entrega todo lo anterior', () => {
    const p = partidaNueva();
    const r = registrar(p, 'avenidas', oro, 0);
    expect(r.creditos).toBe(oro / CREDITOS.puntosPorCredito + 1000 + 2500 + 5000);
    expect(r.autosNuevos.sort()).toEqual(['rino', 'tractor', 'volcan']);
    expect(r.meta).toBeNull();
    // Un mal intento posterior no quita la medalla ni el récord.
    registrar(p, 'avenidas', 10, 0);
    expect(p.cruces.avenidas).toEqual({ mejor: oro, medalla: 'oro', intentos: 2 });
  });

  test('comprar descuenta una vez y respeta el precio', () => {
    const p = partidaNueva();
    p.creditos = AUTOS.ejecutivo.precio! - 1;
    expect(comprar(p, 'ejecutivo')).toBe(false);
    p.creditos += 1;
    expect(comprar(p, 'ejecutivo')).toBe(true);
    expect(p.creditos).toBe(0);
    p.creditos = 1e6;
    expect(comprar(p, 'ejecutivo')).toBe(false);
    expect(comprar(p, 'volcan')).toBe(false);
    expect(p.creditos).toBe(1e6);
  });

  test('cada auto se consigue de una sola forma', () => {
    for (const id of IDS_AUTO) {
      const { precio, medalla } = AUTOS[id];
      expect(Number(precio !== undefined) + Number(medalla !== undefined)).toBe(id === 'relampago' ? 0 : 1);
    }
  });
});
