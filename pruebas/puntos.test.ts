import { describe, expect, it } from 'vitest';
import { VEHICULOS } from '../src/config/vehiculos';
import { Marcador } from '../src/sim/puntos';

describe('puntos', () => {
  it('cada vehículo vale según su tipo', () => {
    const m = new Marcador();
    expect(m.golpear(1, 'auto')).toBe(VEHICULOS.auto.puntos);
    expect(m.golpear(2, 'trailer')).toBe(VEHICULOS.trailer.puntos);
    expect(m.total).toBe(VEHICULOS.auto.puntos + VEHICULOS.trailer.puntos);
  });

  it('un vehículo cuenta una sola vez por intento', () => {
    const m = new Marcador();
    m.golpear(7, 'autobus');
    expect(m.golpear(7, 'autobus')).toBe(0);
    expect(m.vehiculos).toBe(1);
    expect(m.total).toBe(VEHICULOS.autobus.puntos);
  });

  it('el desglose suma lo mismo que el total', () => {
    const m = new Marcador();
    (['auto', 'auto', 'camioneta', 'trailer'] as const).forEach((t, i) => m.golpear(i, t));
    expect(m.desglose().reduce((s, r) => s + r.puntos, 0)).toBe(m.total);
    expect(m.desglose().find((r) => r.tipo === 'auto')?.cantidad).toBe(2);
  });

  it('reiniciar deja todo en cero', () => {
    const m = new Marcador();
    m.golpear(1, 'auto');
    m.reiniciar();
    expect(m.total).toBe(0);
    expect(m.golpear(1, 'auto')).toBeGreaterThan(0);
  });
});
