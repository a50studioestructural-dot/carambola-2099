import { describe, expect, it } from 'vitest';
import { CRUCE } from '../src/config/cruce';
import { avance, generarTrafico, seEstorban } from '../src/sim/trafico';

describe('tráfico', () => {
  it('misma semilla, mismo tráfico; otra semilla, otro tráfico', () => {
    expect(generarTrafico(CRUCE)).toEqual(generarTrafico(CRUCE));
    expect(generarTrafico({ ...CRUCE, semilla: 1 })).not.toEqual(generarTrafico(CRUCE));
  });

  it('el cruce tiene sus 40 vehículos y ninguna pareja se estorba', () => {
    const plan = generarTrafico(CRUCE);
    expect(plan).toHaveLength(40);
    for (let i = 0; i < plan.length; i++) {
      for (let j = i + 1; j < plan.length; j++) expect(seEstorban(plan[i]!, plan[j]!, CRUCE)).toBe(false);
    }
  });

  it('el recorrido se repite cada periodo', () => {
    const p = generarTrafico(CRUCE)[0]!;
    expect(avance(p, CRUCE, 3)).toBeCloseTo(avance(p, CRUCE, 3 + CRUCE.periodo), 6);
    expect(avance(p, CRUCE, p.paso)).toBeCloseTo(0, 6);
  });
});
