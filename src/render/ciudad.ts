import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CRUCE, ESCENARIO, alturaRampa } from '../config/cruce';
import { crearAzar } from '../sim/azar';
import type { Bloque } from '../sim/escenario';

const CIAN = 0x35e0ff;
const MAGENTA = 0xff3d8f;

function texturaVentanas(): THREE.CanvasTexture {
  const lado = 256;
  const celdas = 8;
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = lado;
  const c = lienzo.getContext('2d')!;
  c.fillStyle = '#05070c';
  c.fillRect(0, 0, lado, lado);
  const azar = crearAzar(5);
  const t = lado / celdas;
  const tonos = ['#ffd9a0', '#9fd8ff', '#ffb36b', '#c9b8ff'];
  for (let x = 0; x < celdas; x++) {
    for (let y = 0; y < celdas; y++) {
      const encendida = azar() < 0.34;
      c.fillStyle = encendida ? tonos[Math.floor(azar() * tonos.length)]! : '#0c121c';
      c.globalAlpha = encendida ? 0.35 + azar() * 0.6 : 1;
      c.fillRect(x * t + 4, y * t + 7, t - 8, t - 15);
      c.globalAlpha = 1;
    }
  }
  const tex = new THREE.CanvasTexture(lienzo);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function geometriaBloque(b: Bloque, metrosPorTextura: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(b.hx * 2, b.hy * 2, b.hz * 2);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const desfase = Math.floor(Math.abs(b.x * 3 + b.z)) / 8;
  for (let i = 0; i < uv.count; i++) {
    const cara = Math.floor(i / 4);
    const ancho = cara < 2 ? b.hz * 2 : b.hx * 2;
    if (cara === 2 || cara === 3) uv.setXY(i, 0, 0);
    else uv.setXY(i, (uv.getX(i) * ancho) / metrosPorTextura + desfase, (uv.getY(i) * b.hy * 2) / metrosPorTextura);
  }
  return g.translate(b.x, b.y, b.z);
}

function franja(x: number, z: number, ancho: number, largo: number): THREE.BufferGeometry {
  return new THREE.PlaneGeometry(ancho, largo).rotateX(-Math.PI / 2).translate(x, 0, z);
}

function plano(geos: THREE.BufferGeometry[], material: THREE.Material, y: number): THREE.Mesh {
  const m = new THREE.Mesh(mergeGeometries(geos), material);
  m.position.y = y;
  m.receiveShadow = true;
  return m;
}

export function crearCiudad(bloques: Bloque[]): THREE.Group {
  const grupo = new THREE.Group();
  const { mediaCalle, camellon, tunel, finNorte, rampa } = ESCENARIO;
  const mx = mediaCalle.x;
  const mz = mediaCalle.z;

  // Pisos
  const banqueta = new THREE.MeshStandardMaterial({ color: 0x3a4356, roughness: 0.95 });
  const asfalto = new THREE.MeshStandardMaterial({ color: 0x262c38, roughness: 0.6, metalness: 0.1 });
  grupo.add(plano([franja(0, 0, 600, 600)], banqueta, 0));
  const finX = tunel.x + tunel.fondo;
  grupo.add(plano([
    franja(0, 0, finX * 2, mz * 2),
    franja(0, (finNorte - mz) / 2, mx * 2, -finNorte - mz),
    franja(0, (rampa.zFin + mz) / 2, mx * 2, rampa.zFin - mz),
  ], asfalto, 0.02));

  // Líneas
  const blancas: THREE.BufferGeometry[] = [];
  const neones: THREE.BufferGeometry[] = [];
  for (let d = mx + 7; d < finX; d += 7) {
    for (const s of [-1, 1]) for (const l of [-7.4, -3.8, 3.8, 7.4]) blancas.push(franja(s * d, l, 3, 0.14));
  }
  for (let d = mz + 7; d < tunel.z + tunel.fondo; d += 7) {
    for (const s of [-1, 1]) for (const l of [-11.4, -7.8, 7.8, 11.4]) blancas.push(franja(l, s * d, 0.14, 3));
  }
  // Pasos peatonales
  for (const s of [-1, 1]) {
    for (let x = -mx + 1; x <= mx - 1; x += 1.2) blancas.push(franja(x, s * (mz + 2.4), 0.6, 2.8));
    for (let z = -mz + 1; z <= mz - 1; z += 1.2) blancas.push(franja(s * (mx + 2.4), z, 2.8, 0.6));
  }
  const brazoX = finX - mx;
  const norte = -finNorte - mz;
  const sur = rampa.zBaja - mz;
  for (const s of [-1, 1]) {
    for (const l of [-mz, 0, mz]) neones.push(franja(s * (mx + brazoX / 2), l, brazoX, l === 0 ? 0.22 : 0.12));
    for (const x of [camellon, mx]) {
      neones.push(franja(s * x, (finNorte - mz) / 2, 0.14, norte));
      neones.push(franja(s * x, mz + sur / 2, 0.14, sur));
    }
  }
  grupo.add(plano(blancas, new THREE.MeshBasicMaterial({ color: 0x8d99ab }), 0.04));
  grupo.add(plano(neones, new THREE.MeshBasicMaterial({ color: 0x1f9fbd }), 0.05));

  // Edificios, túneles y muros
  const ventanas = texturaVentanas();
  const edificios = new THREE.Mesh(
    mergeGeometries(bloques.filter((b) => b.clase === 'edificio').map((b) => geometriaBloque(b, 26))),
    new THREE.MeshStandardMaterial({ color: 0x3a4560, roughness: 0.8, emissive: 0xffffff, emissiveMap: ventanas, emissiveIntensity: 0.75 }),
  );
  edificios.castShadow = true;
  edificios.receiveShadow = true;
  grupo.add(edificios);
  const solidos = new THREE.Mesh(
    mergeGeometries(bloques.filter((b) => b.clase !== 'edificio').map((b) => geometriaBloque(b, 26))),
    new THREE.MeshStandardMaterial({ color: 0x39435a, roughness: 0.7 }),
  );
  solidos.castShadow = true;
  solidos.receiveShadow = true;
  grupo.add(solidos);

  // Marco luminoso en las bocas de los túneles
  const marcos: THREE.BufferGeometry[] = [];
  const barra = (x: number, y: number, z: number, dx: number, dy: number, dz: number) =>
    marcos.push(new THREE.BoxGeometry(dx, dy, dz).translate(x, y, z));
  for (const s of [-1, 1]) {
    const x = s * (tunel.x - 0.1);
    barra(x, tunel.alto + 0.1, 0, 0.2, 0.25, mz * 2 + 1);
    for (const l of [-1, 1]) barra(x, tunel.alto / 2, l * (mz + 0.55), 0.2, tunel.alto, 0.25);
    const z = s * (tunel.z - 0.1);
    for (const l of [-1, 1]) {
      barra((l * (mx + camellon)) / 2, tunel.alto + 0.1, z, mx - camellon + 0.8, 0.25, 0.2);
      barra(l * (mx + 0.55), tunel.alto / 2, z, 0.25, tunel.alto, 0.2);
      barra(l * (camellon - 0.15), tunel.alto / 2, z, 0.25, tunel.alto, 0.2);
    }
  }
  barra(0, 4.1, finNorte + 0.1, ESCENARIO.fachada.x * 2, 0.3, 0.2);
  grupo.add(new THREE.Mesh(mergeGeometries(marcos), new THREE.MeshBasicMaterial({ color: MAGENTA })));

  grupo.add(crearRampa(), crearPads());

  // Resplandor de los carriles que cruzan, para leer de dónde viene el tráfico
  const flechas: THREE.BufferGeometry[] = [];
  for (const c of CRUCE.carriles) {
    const forma = new THREE.Shape([new THREE.Vector2(-0.6, -1), new THREE.Vector2(0, 1), new THREE.Vector2(0.6, -1), new THREE.Vector2(0, -0.5)]);
    for (const d of [-28, -48]) {
      const g = new THREE.ShapeGeometry(forma).rotateX(-Math.PI / 2);
      // La forma apunta hacia -z antes de girarla.
      g.rotateY(c.eje === 'x' ? -c.sentido * (Math.PI / 2) : c.sentido === 1 ? Math.PI : 0);
      flechas.push(c.eje === 'x' ? g.translate(d * c.sentido, 0, c.lado) : g.translate(c.lado, 0, d * c.sentido));
    }
  }
  grupo.add(plano(flechas, new THREE.MeshBasicMaterial({ color: 0x5b6a80 }), 0.045));
  return grupo;
}

/** Flechas de turbo pegadas al piso, siguiendo la pendiente de la rampa. */
function crearPads(): THREE.Group {
  const grupo = new THREE.Group();
  const { ancho, largo } = ESCENARIO.pad;
  const base: number[] = [];
  const flechas: number[] = [];
  for (const p of ESCENARIO.pads) {
    const pt = (dx: number, dz: number, h: number) => [p.x + dx, alturaRampa(p.z + dz) + h, p.z + dz];
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = -largo / 2 + (largo * i) / n;
      const b = a + largo / n;
      base.push(...pt(-ancho / 2, b, 0.07), ...pt(ancho / 2, b, 0.07), ...pt(-ancho / 2, a, 0.07));
      base.push(...pt(ancho / 2, b, 0.07), ...pt(ancho / 2, a, 0.07), ...pt(-ancho / 2, a, 0.07));
    }
    for (let k = 0; k < 3; k++) {
      const punta = -largo / 2 + 0.4 + k * 2.2;
      for (const s of [-1, 1]) {
        const i0 = pt(0, punta, 0.12);
        const i1 = pt(0, punta + 0.9, 0.12);
        const o0 = pt(s * 1.1, punta + 1.1, 0.12);
        const o1 = pt(s * 1.1, punta + 2, 0.12);
        flechas.push(...i0, ...i1, ...o0, ...i1, ...o1, ...o0);
      }
    }
  }
  const malla = (p: number[], color: number, opacidad: number, nombre: string) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: opacidad }));
    m.name = nombre;
    grupo.add(m);
  };
  malla(base, 0x7a3a00, 0.75, 'pad-base');
  malla(flechas, 0xffc21a, 1, 'pads');
  return grupo;
}

function crearRampa(): THREE.Group {
  const { x, ancho, zBaja, zFin, muro } = ESCENARIO.rampa;
  const grupo = new THREE.Group();
  const tramos = 60;
  const piso: number[] = [];
  const lados: number[] = [];
  const luz: number[] = [];
  const cuad = (destino: number[], a: number[], b: number[], c: number[], d: number[]) => destino.push(...a, ...b, ...c, ...b, ...d, ...c);
  const xi = x - ancho / 2;
  const xd = x + ancho / 2;
  for (let i = 0; i < tramos; i++) {
    const z0 = zBaja + ((zFin - zBaja) * i) / tramos;
    const z1 = zBaja + ((zFin - zBaja) * (i + 1)) / tramos;
    const y0 = alturaRampa(z0) + 0.03;
    const y1 = alturaRampa(z1) + 0.03;
    cuad(piso, [xi, y0, z0], [xi, y1, z1], [xd, y0, z0], [xd, y1, z1]);
    if (i % 3 === 0) cuad(luz, [x - 0.08, y0 + 0.03, z0], [x - 0.08, y1 + 0.03, z1], [x + 0.08, y0 + 0.03, z0], [x + 0.08, y1 + 0.03, z1]);
    if (z0 < zBaja + 7) continue;
    for (const s of [xi - 0.05, xd + 0.05]) {
      cuad(lados, [s, -0.1, z0], [s, -0.1, z1], [s, y0 + muro, z0], [s, y1 + muro, z1]);
      cuad(luz, [s - 0.12, y0 + muro, z0], [s - 0.12, y1 + muro, z1], [s + 0.12, y0 + muro, z0], [s + 0.12, y1 + muro, z1]);
    }
  }
  const malla = (p: number[], mat: THREE.Material) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    const o = new THREE.Mesh(g, mat);
    o.receiveShadow = true;
    grupo.add(o);
    return o;
  };
  malla(piso, new THREE.MeshStandardMaterial({ color: 0x2a3140, roughness: 0.6 }));
  malla(lados, new THREE.MeshStandardMaterial({ color: 0x39435a, roughness: 0.7, side: THREE.DoubleSide })).castShadow = true;
  malla(luz, new THREE.MeshBasicMaterial({ color: CIAN, side: THREE.DoubleSide }));
  return grupo;
}
