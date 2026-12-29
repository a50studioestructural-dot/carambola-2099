import { describe, expect, it } from 'vitest';
import { CRUCE } from '../src/config/cruce';
import { avance, generarTrafico, seEstorban } from '../src/sim/trafico';

describe('tráfico', () => {
  it('misma semilla, mismo tráfico; otra semilla, otro tráfico', () => {
    expect(generarTrafico(CRUCE)).toEqual(generarTrafico(CRUCE));
    expect(generarTrafico({ ...CRUCE, semilla: 1 })).not.toEqual(generarTrafico(CRUCE));
  });

  it('el cruce tiene todos sus vehículos y ninguna pareja se estorba', () => {
    const plan = generarTrafico(CRUCE);
    expect(plan).toHaveLength(CRUCE.vehiculos);
    for (let i = 0; i < plan.length; i++) {
      for (let j = i + 1; j < plan.length; j++) expect(seEstorban(plan[i]!, plan[j]!, CRUCE)).toBe(false);
    }
  });

  it('hay tres carriles por sentido en cada avenida, todos con tráfico', () => {
    for (const eje of ['x', 'z'] as const) {
      for (const sentido of [1, -1]) expect(CRUCE.carriles.filter((c) => c.eje === eje && c.sentido === sentido)).toHaveLength(3);
    }
    expect(new Set(generarTrafico(CRUCE).map((p) => p.carril)).size).toBe(12);
  });

  it('el recorrido se repite cada periodo', () => {
    const p = generarTrafico(CRUCE)[0]!;
    expect(avance(p, CRUCE, 3)).toBeCloseTo(avance(p, CRUCE, 3 + CRUCE.periodo), 6);
    expect(avance(p, CRUCE, p.paso)).toBeCloseTo(0, 6);
  });
});
