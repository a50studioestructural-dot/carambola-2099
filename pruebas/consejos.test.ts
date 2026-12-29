import { describe, expect, it } from 'vitest';
import { CONSEJOS, Consejos } from '../src/ui/consejos';

function memoria(inicial?: string) {
  const m = new Map<string, string>(inicial === undefined ? [] : [['carambola2099:consejos', inicial]]);
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('consejos', () => {
  it('cada uno aparece una vez, dura lo suyo y no regresa ni al volver a abrir el juego', () => {
    const a = memoria();
    const c = new Consejos(a);
    c.actualizar(0.1, 'nitro');
    expect(c.actual).toBe('nitro');
    c.actualizar(CONSEJOS.nitro.dura + 0.1, 'nitro');
    expect(c.actual).toBeNull();
    c.actualizar(0.1, 'nitro');
    expect(c.actual).toBeNull();
    const otra = new Consejos(a);
    otra.actualizar(0.1, 'nitro');
    expect(otra.actual).toBeNull();
    otra.actualizar(0.1, 'explosion');
    expect(otra.actual).toBe('explosion');
  });

  it('se quita si ya no viene al caso y cede el lugar al siguiente', () => {
    const c = new Consejos(memoria());
    c.actualizar(0.1, 'control');
    c.actualizar(0.1, 'explosion');
    expect(c.actual).toBe('explosion');
    c.actualizar(0.1, null);
    expect(c.actual).toBeNull();
  });

  it('funciona con el guardado dañado o bloqueado', () => {
    for (const a of [memoria('{no es json'), memoria('7'), null, { getItem: () => { throw new Error(); }, setItem: () => { throw new Error(); } }]) {
      const c = new Consejos(a);
      c.actualizar(0.1, 'nitro');
      expect(c.actual).toBe('nitro');
    }
  });
});
