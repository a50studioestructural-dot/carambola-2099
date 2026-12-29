import { describe, expect, it } from 'vitest';
import { PUNTUACION } from '../src/config/puntuacion';
import { VEHICULOS } from '../src/config/vehiculos';
import { Combo } from '../src/sim/combo';
import { Marcador, valorCarambola } from '../src/sim/puntos';

const { sube, ventana, max } = PUNTUACION.combo;

describe('combo', () => {
  it('la primera acción abre la cadena y las siguientes suben el multiplicador', () => {
    const c = new Combo();
    c.accion('directo');
    expect(c.multiplicador).toBe(1);
    c.accion('directo');
    expect(c.multiplicador).toBeCloseTo(1 + sube.directo);
    c.accion('pipa');
    expect(c.multiplicador).toBeCloseTo(1 + sube.directo + sube.pipa);
  });

  it('nunca pasa del máximo', () => {
    const c = new Combo();
    for (let i = 0; i < 200; i++) c.accion('pipa');
    expect(c.multiplicador).toBe(max);
  });

  it('en CRUCE, dejar pasar la ventana corta la cadena pero conserva el multiplicador', () => {
    const c = new Combo();
    c.accion('directo');
    c.accion('directo');
    const antes = c.multiplicador;
    expect(c.avanzar(ventana - 0.1)).toBe(false);
    expect(c.avanzar(0.2)).toBe(true);
    expect(c.avanzar(1)).toBe(false);
    expect(c.multiplicador).toBe(antes);
    c.accion('directo');
    expect(c.multiplicador).toBe(antes);
  });

  it('en LIBRE, dejar pasar la ventana regresa a x1', () => {
    const c = new Combo(true);
    c.accion('directo');
    c.accion('directo');
    c.avanzar(ventana);
    expect(c.multiplicador).toBe(1);
    expect(c.cadena).toBe(0);
  });
});

describe('carambolas', () => {
  it('cada eslabón vale 25 % más, hasta el tope', () => {
    expect(valorCarambola(1)).toBe(1);
    expect(valorCarambola(2)).toBe(1.25);
    expect(valorCarambola(5)).toBe(2);
    expect(valorCarambola(999)).toBe(valorCarambola(PUNTUACION.carambolaMax));
  });

  it('el marcador suma base, carambola, impulso y acciones, y después multiplica', () => {
    const m = new Marcador();
    const a = VEHICULOS.auto.puntos;
    expect(m.golpear(1, 'auto', 1, true)).toBe(a * 1.5);
    expect(m.golpear(2, 'auto', 3)).toBe(a * 1.5);
    m.sumarAccion(1000);
    expect(m.subtotal).toBe(a * 3 + 1000);
    expect(m.base + m.bonos + m.acciones).toBe(m.subtotal);
    m.combo.accion('directo');
    m.combo.accion('directo');
    expect(m.total).toBe(Math.round(m.subtotal * (1 + sube.directo)));
    expect(m.carambolaMayor).toBe(3);
  });
});
