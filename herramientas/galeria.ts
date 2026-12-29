/** Muestra los modelos en cuadrícula, para revisarlos. ?que=autos|trafico&vista=frente|atras */
import * as THREE from 'three';
import { AUTOS, IDS_AUTO } from '../src/config/autos';
import { TIPOS, VEHICULOS } from '../src/config/vehiculos';
import { crearAuto } from '../src/render/autos';
import { crearPintura, crearReflejo } from '../src/render/materiales';
import { crearModelo } from '../src/render/modelos';

const q = new URLSearchParams(location.search);
const lista = q.get('que') === 'trafico'
  ? TIPOS.map((t) => ({ m: crearModelo(t), c: VEHICULOS[t].colores[0]!, l: VEHICULOS[t].largo, h: VEHICULOS[t].alto }))
  : IDS_AUTO.map((t) => ({ m: crearAuto(t), c: AUTOS[t].color, l: AUTOS[t].largo, h: AUTOS[t].alto }));
const col = 4;
const w = 400;
const h = 260;
const filas = Math.ceil(lista.length / col);
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
r.setSize(col * w, filas * h);
r.toneMapping = THREE.ACESFilmicToneMapping;
r.setScissorTest(true);
const pintura = crearPintura(crearReflejo(r));
lista.forEach((x, i) => {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x232a3d);
  s.add(new THREE.HemisphereLight(0x8fa8ff, 0x3a2c3c, 1.5));
  const sol = new THREE.DirectionalLight(0xffffff, 2.4);
  sol.position.set(-4, 7, -5);
  s.add(sol);
  const grupo = new THREE.Group();
  const cuerpo = new THREE.InstancedMesh(x.m.carroceria, pintura, 1);
  cuerpo.setMatrixAt(0, new THREE.Matrix4());
  cuerpo.setColorAt(0, new THREE.Color(x.c));
  grupo.add(cuerpo, new THREE.Mesh(x.m.luces, new THREE.MeshBasicMaterial({ vertexColors: true })));
  s.add(grupo);
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 100);
  const d = x.l * 1.35 + x.h;
  const z = q.get('vista') === 'atras' ? 1 : -1;
  cam.position.set(d * 0.62, d * 0.32, z * d * 0.72);
  cam.lookAt(0, 0, 0);
  r.setViewport((i % col) * w, (filas - 1 - Math.floor(i / col)) * h, w, h);
  r.setScissor((i % col) * w, (filas - 1 - Math.floor(i / col)) * h, w, h);
  r.render(s, cam);
});
document.title = 'listo';
