/** Operaciones mínimas de vectores, sin depender del motor gráfico. */
export interface V3 { x: number; y: number; z: number }
export interface Q4 { x: number; y: number; z: number; w: number }

export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const punto = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const largo = (a: V3): number => Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
export const copiar = (d: V3, o: V3): void => { d.x = o.x; d.y = o.y; d.z = o.z; };
export const copiarQ = (d: Q4, o: Q4): void => { d.x = o.x; d.y = o.y; d.z = o.z; d.w = o.w; };

export function rotar(q: Q4, v: V3): V3 {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + q.y * tz - q.z * ty,
    y: v.y + q.w * ty + q.z * tx - q.x * tz,
    z: v.z + q.w * tz + q.x * ty - q.y * tx,
  };
}

/** Giro alrededor del eje vertical. Ángulo 0 mira hacia -z. */
export const giroY = (a: number): Q4 => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });
