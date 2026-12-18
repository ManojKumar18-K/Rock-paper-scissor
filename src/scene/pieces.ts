import * as THREE from 'three';
import { createPaperTexture, createStoneTextures } from './textures';

export interface StonePiece {
  group: THREE.Group;
  reset: () => void;
}

export interface PaperPiece {
  group: THREE.Group;
  reset: () => void;
  setCutProgress: (t: number) => void;
  setWrapProgress: (t: number) => void;
}

export interface ScissorPiece {
  group: THREE.Group;
  reset: () => void;
  setSnipAngle: (angle: number) => void;
  setBreakProgress: (t: number) => void;
}

const stoneTex = createStoneTextures();
const paperTex = createPaperTexture();

/**
 * 3D sculpted craggy stone with flattened base for resting on the office desk.
 */
export function createStonePiece(): StonePiece {
  const group = new THREE.Group();

  const geo = new THREE.IcosahedronGeometry(0.62, 2);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n1 = Math.sin(v.x * 4.2 + 0.7) * Math.cos(v.y * 3.8) * Math.sin(v.z * 4.5);
    const n2 = Math.cos(v.x * 8.5 - v.z * 6.2) * 0.06;
    const scale = 1.0 + n1 * 0.17 + n2;
    v.multiplyScalar(scale);
    // Slightly flatten bottom & widen horizontally like a solid desk rock
    v.x *= 1.12;
    v.z *= 0.96;
    v.y *= 0.78;
    if (v.y < -0.34) v.y = -0.34 + (v.y + 0.34) * 0.25;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.045,
    roughness: 0.86,
    metalness: 0.06,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.36;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  return {
    group,
    reset: () => {
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
      group.scale.set(1, 1, 1);
      group.visible = true;
    },
  };
}

/**
 * Plain white subdivided A4 office paper sheet composed of seamless left/right halves
 * so it can visibly be sliced in two by scissors OR smoothly deform to wrap around the stone.
 */
export function createPaperPiece(): PaperPiece {
  const group = new THREE.Group();

  const paperMat = new THREE.MeshStandardMaterial({
    map: paperTex,
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const halfW = 0.64;
  const fullH = 1.62;
  const segX = 12;
  const segY = 22;

  const makeHalf = (side: -1 | 1) => {
    const geo = new THREE.PlaneGeometry(halfW, fullH, segX, segY);
    geo.rotateX(-Math.PI / 2);
    // Offset geometry so inner seam sits along x = 0
    geo.translate(side * halfW * 0.5, 0.025, 0);

    const basePos = new Float32Array(geo.getAttribute('position').array.length);
    basePos.set(geo.getAttribute('position').array as Float32Array);

    const mesh = new THREE.Mesh(geo, paperMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return { mesh, geo, basePos };
  };

  const left = makeHalf(-1);
  const right = makeHalf(1);
  group.add(left.mesh, right.mesh);

  const applyIdleCurl = (half: { geo: THREE.PlaneGeometry; basePos: Float32Array }) => {
    const pos = half.geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const bx = half.basePos[i * 3];
      const by = half.basePos[i * 3 + 1];
      const bz = half.basePos[i * 3 + 2];
      // Subtle natural corner lift so the plain paper looks tactile on the desk
      const edgeLift = Math.pow(Math.abs(bx) / halfW, 2) * 0.028 + Math.pow(Math.abs(bz) / (fullH * 0.5), 3) * 0.018;
      pos.setXYZ(i, bx, by + edgeLift, bz);
    }
    pos.needsUpdate = true;
    half.geo.computeVertexNormals();
  };

  const setCutProgress = (t: number) => {
    const clamped = Math.max(0, Math.min(1, t));
    const slide = clamped * 0.55;
    left.mesh.position.set(-slide, clamped * 0.04, clamped * 0.14);
    left.mesh.rotation.set(0, -clamped * 0.24, clamped * 0.12);

    right.mesh.position.set(slide, clamped * 0.04, -clamped * 0.14);
    right.mesh.rotation.set(0, clamped * 0.28, -clamped * 0.14);

    // Extra curl near the cut edge as blades pass through
    [left, right].forEach((half, idx) => {
      const dir = idx === 0 ? -1 : 1;
      const pos = half.geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const bx = half.basePos[i * 3];
        const by = half.basePos[i * 3 + 1];
        const bz = half.basePos[i * 3 + 2];
        const distFromCut = Math.abs(bx);
        const curl = Math.max(0, 1 - distFromCut * 2.5) * clamped * 0.14;
        pos.setXYZ(i, bx, by + curl + Math.sin(bz * 4 + dir) * clamped * 0.02, bz);
      }
      pos.needsUpdate = true;
      half.geo.computeVertexNormals();
    });
  };

  const setWrapProgress = (t: number) => {
    const clamped = Math.max(0, Math.min(1, t));
    // Rejoin halves cleanly while wrapping around the stone
    left.mesh.position.set(0, 0, 0);
    left.mesh.rotation.set(0, 0, 0);
    right.mesh.position.set(0, 0, 0);
    right.mesh.rotation.set(0, 0, 0);

    const wrapRadiusX = 0.74;
    const wrapRadiusY = 0.56;
    const wrapRadiusZ = 0.7;

    [left, right].forEach((half) => {
      const pos = half.geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const bx = half.basePos[i * 3];
        const by = half.basePos[i * 3 + 1];
        const bz = half.basePos[i * 3 + 2];

        // Spherical/ellipsoidal mapping that folds paper edges downward around the rock
        const r = Math.sqrt(bx * bx + bz * bz);
        const theta = Math.atan2(bz, bx);
        const arc = Math.min(Math.PI * 0.92, (r / 0.85) * Math.PI * 0.78);

        const targetX = Math.sin(arc) * Math.cos(theta) * wrapRadiusX;
        const targetY = 0.36 + Math.cos(arc) * wrapRadiusY;
        const targetZ = Math.sin(arc) * Math.sin(theta) * wrapRadiusZ;

        // Slight crinkle fold creases during wrap
        const crinkle = Math.sin(theta * 6) * 0.025 * Math.sin(clamped * Math.PI);

        pos.setXYZ(
          i,
          THREE.MathUtils.lerp(bx, targetX, clamped),
          THREE.MathUtils.lerp(by, Math.max(0.03, targetY) + crinkle, clamped),
          THREE.MathUtils.lerp(bz, targetZ, clamped)
        );
      }
      pos.needsUpdate = true;
      half.geo.computeVertexNormals();
    });
  };

  applyIdleCurl(left);
  applyIdleCurl(right);

  return {
    group,
    setCutProgress,
    setWrapProgress,
    reset: () => {
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
      group.scale.set(1, 1, 1);
      group.visible = true;
      left.mesh.position.set(0, 0, 0);
      left.mesh.rotation.set(0, 0, 0);
      right.mesh.position.set(0, 0, 0);
      right.mesh.rotation.set(0, 0, 0);
      applyIdleCurl(left);
      applyIdleCurl(right);
    },
  };
}

/**
 * Detailed 3D Steel Scissors with molded plastic finger-loop handles and central steel pivot screw.
 * Supports articulated snipping AND breaking apart when smashed by the stone.
 */
export function createScissorPiece(handleColor = 0xdc2626): ScissorPiece {
  const group = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.72,
    roughness: 0.24,
    emissive: 0x334155,
    emissiveIntensity: 0.32,
  });

  const plasticMat = new THREE.MeshStandardMaterial({
    color: handleColor,
    roughness: 0.28,
    metalness: 0.06,
  });

  const screwMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    metalness: 0.95,
    roughness: 0.15,
  });

  // Tapered steel blade shape
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.22, -0.055);
  bladeShape.lineTo(0.82, -0.015);
  bladeShape.lineTo(0.95, 0.025);
  bladeShape.lineTo(-0.22, 0.065);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  bladeGeo.rotateX(Math.PI / 2);

  const buildHalf = (isUpper: boolean) => {
    const half = new THREE.Group();
    const yOffset = isUpper ? 0.032 : -0.005;

    const blade = new THREE.Mesh(bladeGeo, steelMat);
    blade.position.y = yOffset;
    blade.castShadow = true;
    half.add(blade);

    // Molded plastic neck + oval finger loop handle
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.075), plasticMat);
    neck.position.set(-0.34, yOffset - 0.01, isUpper ? 0.02 : -0.02);
    neck.castShadow = true;
    half.add(neck);

    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.036, 12, 28), plasticMat);
    loop.rotation.x = Math.PI / 2;
    loop.scale.set(1.28, 0.88, 1);
    loop.position.set(-0.62, yOffset - 0.01, isUpper ? 0.11 : -0.11);
    loop.castShadow = true;
    half.add(loop);

    return half;
  };

  const upperHalf = buildHalf(true);
  const lowerHalf = buildHalf(false);
  // Mirror lower blade profile subtly by scaling Z
  lowerHalf.scale.z = -1;

  const pivotScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.09, 16), screwMat);
  pivotScrew.position.set(0, 0.02, 0);
  pivotScrew.castShadow = true;

  const assembly = new THREE.Group();
  assembly.position.y = 0.09;
  assembly.add(upperHalf, lowerHalf, pivotScrew);
  group.add(assembly);

  const setSnipAngle = (angle: number) => {
    upperHalf.rotation.y = angle;
    lowerHalf.rotation.y = -angle;
  };

  const setBreakProgress = (t: number) => {
    const c = Math.max(0, Math.min(1, t));
    // Snap apart violently across the desk
    upperHalf.position.set(-c * 0.35, c * 0.08, c * 0.42);
    upperHalf.rotation.set(c * 0.32, c * 0.95, -c * 0.25);

    lowerHalf.position.set(c * 0.32, 0, -c * 0.45);
    lowerHalf.rotation.set(-c * 0.2, -c * 0.85, c * 0.18);

    pivotScrew.position.set(c * 0.12, 0.02 + Math.sin(c * Math.PI) * 0.45, c * 0.15);
    pivotScrew.rotation.z = c * 3.5;
  };

  setSnipAngle(0.32);

  return {
    group,
    setSnipAngle,
    setBreakProgress,
    reset: () => {
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
      group.scale.set(1, 1, 1);
      group.visible = true;
      upperHalf.position.set(0, 0, 0);
      upperHalf.rotation.set(0, 0, 0);
      lowerHalf.position.set(0, 0, 0);
      lowerHalf.rotation.set(0, 0, 0);
      pivotScrew.position.set(0, 0.02, 0);
      pivotScrew.rotation.set(0, 0, 0);
      setSnipAngle(0.32);
    },
  };
}
