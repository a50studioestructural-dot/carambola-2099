import * as THREE from 'three';

/**
 * Reflejo para la pintura: un cuarto oscuro con lámparas largas, como estudio de fotos con neón.
 * Se calcula una sola vez al abrir el juego.
 */
export function crearReflejo(renderer: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x141a2c);
  const lampara = (color: number, fuerza: number, a: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(a, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(fuerza), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  lampara(0xdfe8ff, 5, 14, 3, 0, 9, 0);
  lampara(0xbfd2ff, 3, 3, 9, -10, 3, -4);
  lampara(0xffc9a0, 3, 3, 9, 10, 3, 4);
  lampara(0xff3d8f, 2.5, 12, 1.2, 0, 2.2, -11);
  lampara(0x35e0ff, 2.5, 12, 1.2, 0, 2.2, 11);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0x0b0e16 }));
  piso.rotation.x = -Math.PI / 2;
  piso.position.y = -2;
  s.add(piso);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const t = pmrem.fromScene(s, 0.02).texture;
  pmrem.dispose();
  return t;
}

/** El color de cada vehículo solo tiñe lo blanco del modelo; rines, llantas y vidrios conservan el suyo. */
export function crearPintura(reflejo: THREE.Texture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.42, envMap: reflejo, envMapIntensity: 0.9 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `
      #include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
        // Muy oscuro significa quemado: ahí sí se ennegrece todo.
        bool quemado = max(instanceColor.r, max(instanceColor.g, instanceColor.b)) < 0.014;
        if (!quemado && min(color.r, min(color.g, color.b)) < 0.99) vColor.rgb = color.rgb;
      #endif`);
  };
  return m;
}
