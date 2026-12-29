/** Autos del jugador. Diseños y nombres originales. */
export type IdAuto = 'relampago' | 'ejecutivo' | 'bravio' | 'centella' | 'tractor' | 'rino' | 'titan' | 'volcan';
export type Medalla = 'bronce' | 'plata' | 'oro';

export interface DatosAuto {
  nombre: string;
  clase: string;
  descripcion: string;
  /** Lo que suma a la explosión del clic. */
  accion: string;
  accionTexto: string;
  largo: number;
  ancho: number;
  alto: number;
  color: number;
  /** Cómo se consigue. Sin precio ni medalla, ya viene incluido. */
  precio?: number;
  medalla?: Medalla;
  /** Multiplican a los valores base de ajustes.ts. */
  masa: number;
  velocidad: number;
  aceleracion: number;
  /** Agarre y giro. */
  manejo: number;
  /** Qué tanto sube y se mueve después de chocar. */
  vuelo: number;
  /** Fuerza y alcance de su detonación. */
  explosion: number;
}

export const AUTOS: Record<IdAuto, DatosAuto> = {
  relampago: {
    nombre: 'Relámpago', clase: 'Deportivo', descripcion: 'Hace todo bien. Con él aprendes.',
    accion: 'Rayo', accionTexto: 'Salta entre 5 vehículos cercanos y los explota.',
    largo: 4.7, ancho: 2.05, alto: 1.25, color: 0xff2e63,
    masa: 1, velocidad: 1, aceleracion: 1, manejo: 1, vuelo: 1, explosion: 1,
  },
  tractor: {
    nombre: 'Don Tractor', clase: 'Tractor', descripcion: 'Lento y terco. Empuja lo que sea.',
    accion: 'Arado', accionTexto: 'Por 3 segundos nada lo frena y avienta todo a los lados.',
    largo: 4.6, ancho: 2.5, alto: 2.7, color: 0x3fae49, medalla: 'bronce',
    masa: 2, velocidad: 0.72, aceleracion: 0.95, manejo: 1.1, vuelo: 0.65, explosion: 1.15,
  },
  ejecutivo: {
    nombre: 'Ejecutivo', clase: 'Sedán', descripcion: 'Dócil al volante y muy obediente en el aire.',
    accion: 'Hackeo', accionTexto: 'Toma el control de 6 autos y los estrella donde estás.',
    largo: 4.95, ancho: 1.98, alto: 1.42, color: 0x2b3a55, precio: 8000,
    masa: 1.05, velocidad: 0.95, aceleracion: 1.05, manejo: 1.3, vuelo: 1.2, explosion: 1.05,
  },
  bravio: {
    nombre: 'Bravío', clase: 'Gran turismo', descripcion: 'Cofre largo, motor enorme. El que más acelera.',
    accion: 'Bala', accionTexto: 'Sale disparado y atraviesa todo. Apunta con WASD.',
    largo: 4.75, ancho: 2.05, alto: 1.26, color: 0xffb703, precio: 20000,
    masa: 1.12, velocidad: 1.1, aceleracion: 1.4, manejo: 0.95, vuelo: 1, explosion: 1.1,
  },
  rino: {
    nombre: 'Rinoceronte', clase: 'Camioneta', descripcion: 'Pesa casi el doble. No la frena un autobús.',
    accion: 'Cornada', accionTexto: 'Lanza al más pesado que tenga cerca contra los demás.',
    largo: 5.6, ancho: 2.25, alto: 2, color: 0xe85d04, medalla: 'plata',
    masa: 1.8, velocidad: 0.93, aceleracion: 0.95, manejo: 0.9, vuelo: 0.8, explosion: 1.2,
  },
  centella: {
    nombre: 'Centella', clase: 'Superdeportivo', descripcion: 'Ligerísimo. Vuela más lejos que nadie.',
    accion: 'Meteoro', accionTexto: 'Planea con WASD y cae como bomba.',
    largo: 4.6, ancho: 2.05, alto: 1.16, color: 0x12b5cb, precio: 45000,
    masa: 0.7, velocidad: 1.25, aceleracion: 1.3, manejo: 1.2, vuelo: 1.6, explosion: 1,
  },
  volcan: {
    nombre: 'Volcán', clase: 'Experimental', descripcion: 'Un reactor con ruedas. Su explosión es otra cosa.',
    accion: 'Erupción', accionTexto: 'Arroja 8 rocas de lava que explotan al caer.',
    largo: 4.8, ancho: 2.1, alto: 1.3, color: 0x2a2d34, medalla: 'oro',
    masa: 1, velocidad: 1.08, aceleracion: 1.15, manejo: 1, vuelo: 1.2, explosion: 1.7,
  },
  titan: {
    nombre: 'Titán', clase: 'Camión', descripcion: 'Doce toneladas de malas intenciones.',
    accion: 'Terremoto', accionTexto: 'Una onda levanta todo lo que hay en el cruce.',
    largo: 6.6, ancho: 2.5, alto: 3, color: 0xd00000, precio: 90000,
    masa: 2.7, velocidad: 0.88, aceleracion: 0.85, manejo: 0.85, vuelo: 0.55, explosion: 1.35,
  },
};

export const IDS_AUTO = Object.keys(AUTOS) as IdAuto[];
