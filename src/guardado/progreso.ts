import { AUTOS, IDS_AUTO, type IdAuto, type Medalla } from '../config/autos';
import { CREDITOS, CRUCES, MEDALLAS, type IdCruce } from '../config/progreso';
import type { Partida } from './guardado';

export interface Resultado {
  creditos: number;
  record: boolean;
  /** Medalla que alcanza este puntaje, aunque ya se tuviera. */
  medalla: Medalla | null;
  /** Solo si es mejor que la que ya tenía. */
  medallaNueva: Medalla | null;
  autosNuevos: IdAuto[];
  /** La siguiente medalla por ganar en este cruce. */
  meta: { medalla: Medalla; puntos: number } | null;
}

export function medallaDe(cruce: IdCruce, puntos: number): Medalla | null {
  const m = CRUCES[cruce].medallas;
  return MEDALLAS.filter((x) => puntos >= m[x]).at(-1) ?? null;
}

const rango = (m: Medalla | null): number => (m ? MEDALLAS.indexOf(m) + 1 : 0);

/** Mejor medalla ganada en cualquier cruce. */
export function mejorMedalla(p: Partida): Medalla | null {
  return Object.values(p.cruces).reduce<Medalla | null>((a, c) => (rango(c.medalla) > rango(a) ? c.medalla : a), null);
}

/** Anota un intento terminado: récord, medallas, créditos y autos de premio. */
export function registrar(p: Partida, cruce: IdCruce, puntos: number, creditosExtra: number): Resultado {
  const c = (p.cruces[cruce] ??= { mejor: 0, medalla: null, intentos: 0 });
  c.intentos++;
  const record = puntos > c.mejor;
  if (record) c.mejor = puntos;
  const medalla = medallaDe(cruce, puntos);
  const antes = rango(c.medalla);
  const nueva = rango(medalla) > antes;
  let creditos = Math.floor(puntos / CREDITOS.puntosPorCredito) + creditosExtra;
  // Ganar plata de golpe también paga el premio del bronce que se saltó.
  if (nueva) for (const m of MEDALLAS.slice(antes, rango(medalla))) creditos += CREDITOS.medalla[m];
  if (nueva) c.medalla = medalla;
  p.creditos += creditos;
  const tengo = rango(mejorMedalla(p));
  const autosNuevos = IDS_AUTO.filter((a) => AUTOS[a].medalla && rango(AUTOS[a].medalla) <= tengo && !p.autos.includes(a));
  p.autos.push(...autosNuevos);
  const falta = MEDALLAS[rango(c.medalla)];
  return {
    creditos, record, medalla, medallaNueva: nueva ? medalla : null, autosNuevos,
    meta: falta ? { medalla: falta, puntos: CRUCES[cruce].medallas[falta] } : null,
  };
}

/** Compra un auto si alcanza y está a la venta. */
export function comprar(p: Partida, id: IdAuto): boolean {
  const { precio } = AUTOS[id];
  if (precio === undefined || p.autos.includes(id) || p.creditos < precio) return false;
  p.creditos -= precio;
  p.autos.push(id);
  return true;
}
