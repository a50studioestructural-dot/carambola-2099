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
  const { mediaCalle: m, tunel, finNorte, rampa } = ESCENARIO;

  // Pisos
  const banqueta = new THREE.MeshStandardMaterial({ color: 0x3a4356, roughness: 0.95 });
  const asfalto = new THREE.MeshStandardMaterial({ color: 0x262c38, roughness: 0.6, metalness: 0.1 });
  grupo.add(plano([franja(0, 0, 600, 600)], banqueta, 0));
  const finX = tunel.x + tunel.fondo;
  grupo.add(plano([
    franja(0, 0, finX * 2, m * 2),
    franja(0, (finNorte - m) / 2, m * 2, -finNorte - m),
    franja(0, (rampa.zFin + m) / 2, m * 2, rampa.zFin - m),
  ], asfalto, 0.02));

  // Líneas
  const blancas: THREE.BufferGeometry[] = [];
  const neones: THREE.BufferGeometry[] = [];
  for (let d = m + 6; d < finX; d += 7) {
    for (const s of [-1, 1]) {
      for (const l of [-3.65, 3.65]) blancas.push(franja(s * d, l, 3, 0.14));
      if (d < -finNorte) blancas.push(franja(-3.65, -d, 0.14, 3), franja(3.65, -d, 0.14, 3));
      if (d < tunel.z + tunel.fondo) blancas.push(franja(-3.65, d, 0.14, 3));
    }
  }
  for (let i = -6; i <= 6; i++) {
    for (const s of [-1, 1]) {
      blancas.push(franja(i * 1.15, s * (m + 2.6), 0.55, 2.8));
      blancas.push(franja(s * (m + 2.6), i * 1.15, 2.8, 0.55));
    }
  }
  const brazoX = finX - m;
  for (const s of [-1, 1]) {
    neones.push(franja(s * (m + brazoX / 2), 0, brazoX, 0.16));
    for (const l of [-m, m]) neones.push(franja(s * (m + brazoX / 2), l, brazoX, 0.12));
  }
  for (const x of [-m, 0, m]) {
    neones.push(franja(x, (finNorte - m) / 2, x === 0 ? 0.16 : 0.12, -finNorte - m));
    neones.push(franja(x, (m + rampa.zBaja) / 2, x === 0 ? 0.16 : 0.12, rampa.zBaja - m));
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
    barra(x, tunel.alto + 0.1, 0, 0.2, 0.25, m * 2 + 1);
    for (const l of [-1, 1]) barra(x, tunel.alto / 2, l * (m + 0.55), 0.2, tunel.alto, 0.25);
    const z = s * (tunel.z - 0.1);
    barra(-m / 2 - 0.2, tunel.alto + 0.1, z, m + 0.8, 0.25, 0.2);
    barra(-m - 0.55, tunel.alto / 2, z, 0.25, tunel.alto, 0.2);
    barra(-0.2, tunel.alto / 2, z, 0.25, tunel.alto, 0.2);
  }
  barra(0, 4.1, finNorte + 0.1, ESCENARIO.fachada * 2, 0.3, 0.2);
  grupo.add(new THREE.Mesh(mergeGeometries(marcos), new THREE.MeshBasicMaterial({ color: MAGENTA })));

  grupo.add(crearRampa());

  // Resplandor de los carriles que cruzan, para leer de dónde viene el tráfico
  const flechas: THREE.BufferGeometry[] = [];
  for (const c of CRUCE.carriles) {
    const forma = new THREE.Shape([new THREE.Vector2(-0.6, -1), new THREE.Vector2(0, 1), new THREE.Vector2(0.6, -1), new THREE.Vector2(0, -0.5)]);
    for (const d of [-22, -42]) {
      const g = new THREE.ShapeGeometry(forma).rotateX(-Math.PI / 2);
      // La forma apunta hacia -z antes de girarla.
      g.rotateY(c.eje === 'x' ? -c.sentido * (Math.PI / 2) : c.sentido === 1 ? Math.PI : 0);
      flechas.push(c.eje === 'x' ? g.translate(d * c.sentido, 0, c.lado) : g.translate(c.lado, 0, d * c.sentido));
    }
  }
  grupo.add(plano(flechas, new THREE.MeshBasicMaterial({ color: 0x5b6a80 }), 0.045));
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
