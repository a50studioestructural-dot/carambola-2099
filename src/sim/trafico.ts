import type { Carril, DatosCruce } from '../config/cruce';
import { TIPOS, VEHICULOS, type TipoVehiculo } from '../config/vehiculos';
import { crearAzar, type Azar } from './azar';

export interface PlanVehiculo {
  tipo: TipoVehiculo;
  carril: number;
  /** Segundo (dentro del periodo) en que pasa por el centro del cruce. */
  paso: number;
  color: number;
}

/** Distancia más corta entre dos momentos de un ciclo que se repite. */
export function distanciaCiclica(a: number, b: number, periodo: number): number {
  const d = Math.abs(a - b) % periodo;
  return Math.min(d, periodo - d);
}

/** ¿Se tocarían estos dos vehículos si nadie interviene? */
export function seEstorban(a: PlanVehiculo, b: PlanVehiculo, cruce: DatosCruce): boolean {
  const ca = cruce.carriles[a.carril]!;
  const cb = cruce.carriles[b.carril]!;
  const da = VEHICULOS[a.tipo];
  const db = VEHICULOS[b.tipo];
  const va = cruce.velocidad[ca.eje];
  const vb = cruce.velocidad[cb.eje];

  if (a.carril === b.carril) {
    const minimo = ((da.largo + db.largo) / 2 + cruce.separacion) / va;
    return distanciaCiclica(a.paso, b.paso, cruce.periodo) < minimo;
  }
  if (ca.eje === cb.eje) return false;

  // Carriles que se cruzan: momento en que cada uno pasa por el punto común.
  const ta = a.paso + (cb.lado * ca.sentido) / va;
  const tb = b.paso + (ca.lado * cb.sentido) / vb;
  const ocupaA = ((da.largo + db.ancho) / 2 + cruce.margenCruce) / va;
  const ocupaB = ((db.largo + da.ancho) / 2 + cruce.margenCruce) / vb;
  return distanciaCiclica(ta, tb, cruce.periodo) < ocupaA + ocupaB;
}

function elegirTipo(azar: Azar): TipoVehiculo {
  let r = azar() * TIPOS.reduce((s, t) => s + VEHICULOS[t].frecuencia, 0);
  for (const t of TIPOS) {
    r -= VEHICULOS[t].frecuencia;
    if (r <= 0) return t;
  }
  return 'auto';
}

/** Reparte el tráfico sin que se toque solo. Misma semilla, mismo resultado. */
export function generarTrafico(cruce: DatosCruce): PlanVehiculo[] {
  const azar = crearAzar(cruce.semilla);
  const plan: PlanVehiculo[] = [];
  const intentos = cruce.vehiculos * 400;
  const porCarril = cruce.carriles.map(() => 0);
  let fallos = 0;
  // Primero los obligatorios (las pipas), mientras hay lugar de sobra.
  const pendientes = TIPOS.flatMap((t) => Array.from({ length: cruce.vehiculos > 0 ? (VEHICULOS[t].minimo ?? 0) : 0 }, () => t));
  const siguiente = (): TipoVehiculo => pendientes.pop() ?? elegirTipo(azar);
  let tipo = siguiente();
  for (let i = 0; i < intentos && plan.length < cruce.vehiculos; i++) {
    const colores = VEHICULOS[tipo].colores;
    // Primero el carril más vacío; si ahí no cabe tras varios intentos, el siguiente.
    const orden = porCarril.map((_, c) => c).sort((a, b) => porCarril[a]! - porCarril[b]! || a - b);
    const candidato: PlanVehiculo = {
      tipo,
      carril: orden[Math.floor(fallos / 25) % orden.length]!,
      paso: azar() * cruce.periodo,
      color: colores[Math.floor(azar() * colores.length)]!,
    };
    if (plan.some((p) => seEstorban(p, candidato, cruce))) {
      fallos++;
      // Si un vehículo largo ya no cabe, se cambia por un auto.
      if (fallos % 60 === 0) tipo = 'auto';
      continue;
    }
    plan.push(candidato);
    porCarril[candidato.carril]!++;
    fallos = 0;
    tipo = siguiente();
  }
  return plan;
}

/** Largo del recorrido de un carril: lo que avanza en un periodo. */
export function largoRecorrido(carril: Carril, cruce: DatosCruce): number {
  return cruce.velocidad[carril.eje] * cruce.periodo;
}

/** Avance sobre el carril en el segundo t; 0 es el centro del cruce. */
export function avance(p: PlanVehiculo, cruce: DatosCruce, t: number): number {
  const c = cruce.carriles[p.carril]!;
  const largo = largoRecorrido(c, cruce);
  const s = cruce.velocidad[c.eje] * (t - p.paso) + largo / 2;
  return ((s % largo) + largo) % largo - largo / 2;
}
