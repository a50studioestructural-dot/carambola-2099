import { expect, it } from 'vitest';
import { sintetizarAviso, sintetizarEco, sintetizarExplosion, sintetizarMetal, sintetizarRayo, sintetizarRetumbo, sintetizarTurbo, sintetizarVidrio } from '../src/audio/sintesis';

it('los sonidos generados son señales válidas, fuertes y terminan en silencio', () => {
  for (const s of [
    sintetizarMetal(48000, 11), sintetizarExplosion(48000, 5), sintetizarVidrio(48000), sintetizarTurbo(48000), sintetizarEco(48000, 0), sintetizarAviso(48000),
    sintetizarRayo(48000), sintetizarRetumbo(48000),
  ]) {
    let max = 0;
    for (const x of s) max = Math.max(max, Math.abs(x));
    expect(s.every((x) => Number.isFinite(x))).toBe(true);
    expect(max).toBeGreaterThan(0.9);
    expect(max).toBeLessThanOrEqual(1);
    expect(Math.abs(s.at(-1)!)).toBeLessThan(0.01);
  }
});
