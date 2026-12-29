import { AUTOS, IDS_AUTO, type IdAuto, type Medalla } from '../config/autos';
import { CRUCES, MEDALLAS, type IdCruce } from '../config/progreso';

export const VERSION = 1;
const CLAVE = 'carambola2099:partida';
const CLAVE_RESPALDO = 'carambola2099:partida-respaldo';

export interface AvanceCruce {
  mejor: number;
  medalla: Medalla | null;
  intentos: number;
}

export interface Partida {
  version: number;
  creditos: number;
  autos: IdAuto[];
  auto: IdAuto;
  cruces: Partial<Record<IdCruce, AvanceCruce>>;
}

type Almacen = Pick<Storage, 'getItem' | 'setItem'>;
type Datos = Record<string, unknown>;

/** Paso n: convierte una partida de la versión n a la n + 1. Nunca se borran, solo se agregan. */
export type Migracion = (d: Datos) => Datos;
export const MIGRACIONES: Record<number, Migracion> = {};

export function partidaNueva(): Partida {
  return { version: VERSION, creditos: 0, autos: ['relampago'], auto: 'relampago', cruces: {} };
}

const entero = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
const esAuto = (x: unknown): x is IdAuto => typeof x === 'string' && Object.hasOwn(AUTOS, x);

/** Lleva los datos a la versión actual y descarta lo que no se entienda. null si no son una partida. */
export function interpretar(x: unknown, migraciones = MIGRACIONES, version = VERSION): Partida | null {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return null;
  let d = x as Datos;
  if (typeof d.version !== 'number' || !Number.isInteger(d.version) || d.version < 0 || d.version > version) return null;
  for (let v = d.version; v < version; v++) {
    const paso = migraciones[v];
    if (!paso) return null;
    d = { ...paso(d), version: v + 1 };
  }
  const p = partidaNueva();
  p.version = version;
  p.creditos = entero(d.creditos);
  const tiene = new Set<unknown>(Array.isArray(d.autos) ? d.autos : []);
  p.autos = IDS_AUTO.filter((a) => a === 'relampago' || tiene.has(a));
  if (esAuto(d.auto) && p.autos.includes(d.auto)) p.auto = d.auto;
  const cruces = typeof d.cruces === 'object' && d.cruces !== null ? (d.cruces as Datos) : {};
  for (const id of Object.keys(CRUCES) as IdCruce[]) {
    const c = cruces[id];
    if (typeof c !== 'object' || c === null) continue;
    const { mejor, medalla, intentos } = c as Datos;
    p.cruces[id] = { mejor: entero(mejor), medalla: MEDALLAS.find((m) => m === medalla) ?? null, intentos: entero(intentos) };
  }
  return p;
}

/** Lee la partida. Si no se entiende, la aparta en un respaldo en lugar de pisarla. */
export function cargar(almacen: Almacen | null): Partida {
  let texto: string | null = null;
  try {
    texto = almacen?.getItem(CLAVE) ?? null;
    if (texto === null) return partidaNueva();
    const p = interpretar(JSON.parse(texto));
    if (p) return p;
  } catch { /* se aparta abajo */ }
  try {
    if (texto !== null) almacen?.setItem(CLAVE_RESPALDO, texto);
  } catch { /* sin espacio o bloqueado */ }
  return partidaNueva();
}

export function guardar(almacen: Almacen | null, p: Partida): boolean {
  try {
    almacen?.setItem(CLAVE, JSON.stringify(p));
    return almacen !== null;
  } catch {
    return false;
  }
}
