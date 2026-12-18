import * as THREE from 'three';
import { DeskTheme } from '../game/types';
import { createBrickTexture, createWoodTexture } from './textures';

export interface DeskEnvironment {
  root: THREE.Group;
  setTheme: (theme: DeskTheme) => void;
  update: (time: number, dt: number) => void;
  triggerSantaCheer: (duration?: number) => void;
}

/**
 * Builds the reference office table (warm wood top + dark green trapezoid metal legs)
 * and the 3 switchable background themes: Christmas, Classic Office, and Night Studio.
 */
export function createDeskEnvironment(scene: THREE.Scene): DeskEnvironment {
  const root = new THREE.Group();
  scene.add(root);

  const woodLightTex = createWoodTexture(false);
  const woodDarkTex = createWoodTexture(true);
  const brickTex = createBrickTexture();

  // --- Shared Reference Office Table (top surface at y = 0) ---
  const tableGroup = new THREE.Group();
  const tabletopMat = new THREE.MeshStandardMaterial({
    map: woodLightTex,
    roughness: 0.52,
    metalness: 0.05,
  });

  const tabletop = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.16, 4.9), tabletopMat);
  tabletop.position.set(0, -0.08, 0.25);
  tabletop.receiveShadow = true;
  tabletop.castShadow = true;
  tableGroup.add(tabletop);

  // Dark forest-green trapezoid U-legs matching the user's desk image
  const legMat = new THREE.MeshStandardMaterial({
    color: 0x16382d,
    roughness: 0.42,
    metalness: 0.45,
  });

  const buildLegFrame = (xPos: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xPos, -0.16, 0.25);

    const legHeight = 2.6;
    const postGeo = new THREE.BoxGeometry(0.11, legHeight, 0.14);

    // Slight inward taper toward bottom like the reference desk
    const frontPost = new THREE.Mesh(postGeo, legMat);
    frontPost.position.set(0, -legHeight * 0.5, 1.55);
    frontPost.rotation.x = -0.09;
    frontPost.castShadow = true;

    const backPost = new THREE.Mesh(postGeo, legMat);
    backPost.position.set(0, -legHeight * 0.5, -1.55);
    backPost.rotation.x = 0.09;
    backPost.castShadow = true;

    const bottomBar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 2.74), legMat);
    bottomBar.position.set(0, -legHeight + 0.05, 0);
    bottomBar.castShadow = true;

    legGroup.add(frontPost, backPost, bottomBar);
    return legGroup;
  };

  tableGroup.add(buildLegFrame(-3.55), buildLegFrame(3.55));
  root.add(tableGroup);

  // Subtle floor plane below table
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.85, metalness: 0.05 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 26), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.76;
  floor.receiveShadow = true;
  root.add(floor);

  // --- Lighting rig ---
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.72);
  const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x94a3b8, 0.55);
  const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.45);
  keyLight.position.set(4.5, 7.5, 5.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 22;
  keyLight.shadow.camera.left = -5.5;
  keyLight.shadow.camera.right = 5.5;
  keyLight.shadow.camera.top = 4.5;
  keyLight.shadow.camera.bottom = -4.5;
  keyLight.shadow.bias = -0.0005;

  const fillLight = new THREE.DirectionalLight(0xcbd5e1, 0.45);
  fillLight.position.set(-5.5, 3.5, 2.5);

  root.add(ambientLight, hemiLight, keyLight, fillLight);

  // --- Theme 1: CHRISTMAS OFFICE ---
  const christmasGroup = new THREE.Group();
  root.add(christmasGroup);

  // Festive red brick back wall (inspired by Image 2)
  const brickWallMat = new THREE.MeshStandardMaterial({
    map: brickTex,
    roughness: 0.85,
  });
  const brickWall = new THREE.Mesh(new THREE.PlaneGeometry(20, 9.5), brickWallMat);
  brickWall.position.set(0, 1.8, -3.5);
  brickWall.receiveShadow = true;
  christmasGroup.add(brickWall);

  // Snowy winter window on the back-left wall
  const winGroup = new THREE.Group();
  winGroup.position.set(-3.3, 2.25, -3.44);
  const skyMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.2),
    new THREE.MeshBasicMaterial({ color: 0x1e3a5f })
  );
  winGroup.add(skyMesh);

  // Snowy hills & moon inside window
  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(0.24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  moon.position.set(0.65, 0.65, 0.01);
  winGroup.add(moon);

  const snowHill = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 24, 0, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
  );
  snowHill.position.set(0, -1.1, 0.01);
  winGroup.add(snowHill);

  // Window wooden frame & crossbars
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.12, 0.1), frameMat);
  frameTop.position.y = 1.1;
  const frameBot = frameTop.clone();
  frameBot.position.y = -1.1;
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 0.1), frameMat);
  frameL.position.x = -1.29;
  const frameR = frameL.clone();
  frameR.position.x = 1.29;
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.08), frameMat);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.06, 0.08), frameMat);
  winGroup.add(frameTop, frameBot, frameL, frameR, crossV, crossH);
  christmasGroup.add(winGroup);

  // Green tinsel garland + glowing fairy bulbs + red poinsettia star on wall
  const tinselGroup = new THREE.Group();
  const tinselMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45, metalness: 0.2 });
  const fairyBulbs: THREE.Mesh[] = [];
  const bulbColors = [0xfef08a, 0xef4444, 0x22c55e, 0x38bdf8, 0xf97316];

  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const x = -5.2 + t * 10.4;
    const sag = Math.sin(t * Math.PI * 3) * 0.22;
    const y = 3.55 - Math.abs(sag);
    const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), tinselMat);
    tuft.position.set(x, y, -3.38);
    tuft.rotation.set(t * 2, t * 3, 0);
    tinselGroup.add(tuft);

    if (i % 2 === 0) {
      const col = bulbColors[(i / 2) % bulbColors.length];
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 10, 10),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 1.5,
        })
      );
      bulb.position.set(x, y - 0.14, -3.32);
      tinselGroup.add(bulb);
      fairyBulbs.push(bulb);
    }
  }
  christmasGroup.add(tinselGroup);

  // Hanging red & white stockings on the brick wall
  const stockingPositions = [1.4, 2.35, 3.3];
  stockingPositions.forEach((sx, idx) => {
    const sGroup = new THREE.Group();
    sGroup.position.set(sx, 2.5, -3.38);
    const bodyColor = idx === 1 ? 0xf8fafc : 0xdc2626;
    const sockBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.56, 0.1),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.7 })
    );
    const sockFoot = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.24, 0.1),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.7 })
    );
    sockFoot.position.set(0.08, -0.24, 0);
    const cuff = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.14, 0.12),
      new THREE.MeshStandardMaterial({ color: idx === 1 ? 0xdc2626 : 0xf8fafc, roughness: 0.8 })
    );
    cuff.position.y = 0.28;
    sGroup.add(sockBody, sockFoot, cuff);
    sGroup.rotation.z = (idx - 1) * 0.06;
    christmasGroup.add(sGroup);
  });

  // 3D Christmas Tree on the right side of the desk
  const treeGroup = new THREE.Group();
  treeGroup.position.set(2.95, 0, -1.15);

  const treePot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.26, 0.42, 16),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.5 })
  );
  treePot.position.y = 0.21;
  treePot.castShadow = true;
  treeGroup.add(treePot);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, 0.35, 12),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 })
  );
  trunk.position.y = 0.5;
  treeGroup.add(trunk);

  const pineMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.75 });
  const snowTipMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
  const treeTiers = [
    { r: 0.92, h: 0.95, y: 0.95 },
    { r: 0.72, h: 0.85, y: 1.52 },
    { r: 0.52, h: 0.75, y: 2.04 },
    { r: 0.32, h: 0.58, y: 2.48 },
  ];

  const treeOrnaments: THREE.Mesh[] = [];
  treeTiers.forEach((tier, tIdx) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 14), pineMat);
    cone.position.y = tier.y;
    cone.castShadow = true;
    cone.receiveShadow = true;
    treeGroup.add(cone);

    // Light snow dusting collar
    const snowRing = new THREE.Mesh(new THREE.ConeGeometry(tier.r * 0.65, tier.h * 0.36, 14), snowTipMat);
    snowRing.position.y = tier.y + tier.h * 0.24;
    treeGroup.add(snowRing);

    // Ornaments around each tier
    const count = 6 - tIdx;
    for (let o = 0; o < count; o++) {
      const angle = (o / count) * Math.PI * 2 + tIdx * 0.6;
      const col = bulbColors[(o + tIdx) % bulbColors.length];
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 12, 12),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.85,
          roughness: 0.2,
          metalness: 0.4,
        })
      );
      orb.position.set(
        Math.cos(angle) * tier.r * 0.82,
        tier.y - tier.h * 0.26,
        Math.sin(angle) * tier.r * 0.82
      );
      treeGroup.add(orb);
      treeOrnaments.push(orb);
    }
  });

  // Glowing golden tree topper star
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    metalness: 0.5,
    roughness: 0.2,
  });
  const starA = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), starMat);
  starA.position.y = 2.86;
  starA.scale.set(1, 1.25, 0.35);
  treeGroup.add(starA);

  const treeWarmLight = new THREE.PointLight(0xfde047, 1.15, 5.5);
  treeWarmLight.position.set(0, 1.8, 0.4);
  treeGroup.add(treeWarmLight);
  christmasGroup.add(treeGroup);

  // 3D Santa Claus figure on the left corner of the desk
  const santaGroup = new THREE.Group();
  santaGroup.position.set(-2.85, 0, -1.05);
  santaGroup.rotation.y = 0.42;

  const redSuitMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
  const whiteFurMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfecdd3, roughness: 0.65 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 });

  // Boots
  [-0.14, 0.14].forEach((bx) => {
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.22, 12), blackMat);
    boot.position.set(bx, 0.11, 0.03);
    boot.castShadow = true;
    santaGroup.add(boot);
  });

  // Plump torso
  const santaTorso = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 16), redSuitMat);
  santaTorso.scale.set(1, 1.12, 0.92);
  santaTorso.position.y = 0.56;
  santaTorso.castShadow = true;
  santaGroup.add(santaTorso);

  // Fur trim + Belt + Gold Buckle
  const furHem = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.055, 10, 22), whiteFurMat);
  furHem.rotation.x = Math.PI / 2;
  furHem.position.y = 0.28;
  santaGroup.add(furHem);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.385, 0.385, 0.08, 20), blackMat);
  belt.position.y = 0.54;
  santaGroup.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.05), goldMat);
  buckle.position.set(0, 0.54, 0.36);
  santaGroup.add(buckle);

  // Head + Beard + Nose + Eyes
  const santaHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), skinMat);
  santaHead.position.y = 1.08;
  santaHead.castShadow = true;
  santaGroup.add(santaHead);

  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.36, 14), whiteFurMat);
  beard.rotation.x = Math.PI;
  beard.position.set(0, 0.9, 0.13);
  santaGroup.add(beard);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), new THREE.MeshStandardMaterial({ color: 0xfb7185 }));
  nose.position.set(0, 1.08, 0.24);
  santaGroup.add(nose);

  [-0.075, 0.075].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), blackMat);
    eye.position.set(ex, 1.14, 0.21);
    santaGroup.add(eye);
  });

  // Santa Hat
  const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.05, 10, 20), whiteFurMat);
  hatBrim.rotation.x = Math.PI / 2;
  hatBrim.position.y = 1.24;
  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 16), redSuitMat);
  hatCone.position.set(-0.04, 1.44, -0.02);
  hatCone.rotation.z = 0.2;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), whiteFurMat);
  pom.position.set(-0.1, 1.65, -0.02);
  santaGroup.add(hatBrim, hatCone, pom);

  // Articulated arms for waving/cheering
  const santaLeftArm = new THREE.Group();
  santaLeftArm.position.set(-0.34, 0.78, 0);
  const lArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.24, 6, 10), redSuitMat);
  lArmMesh.position.set(-0.08, -0.1, 0);
  lArmMesh.rotation.z = 0.4;
  const lMitten = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), whiteFurMat);
  lMitten.position.set(-0.16, -0.22, 0);
  santaLeftArm.add(lArmMesh, lMitten);

  const santaRightArm = new THREE.Group();
  santaRightArm.position.set(0.34, 0.78, 0);
  const rArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.24, 6, 10), redSuitMat);
  rArmMesh.position.set(0.08, -0.1, 0);
  rArmMesh.rotation.z = -0.4;
  const rMitten = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), whiteFurMat);
  rMitten.position.set(0.16, -0.22, 0);
  santaRightArm.add(rArmMesh, rMitten);

  santaGroup.add(santaLeftArm, santaRightArm);
  christmasGroup.add(santaGroup);

  // Wrapped Gifts & Cocoa Mug on Desk Corners
  const addGift = (x: number, z: number, size: number, boxCol: number, ribbonCol: number, rotY = 0.2) => {
    const g = new THREE.Group();
    g.position.set(x, size * 0.5, z);
    g.rotation.y = rotY;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(size, size, size),
      new THREE.MeshStandardMaterial({ color: boxCol, roughness: 0.45 })
    );
    box.castShadow = true;
    const r1 = new THREE.Mesh(
      new THREE.BoxGeometry(size + 0.02, size + 0.02, size * 0.2),
      new THREE.MeshStandardMaterial({ color: ribbonCol, roughness: 0.3 })
    );
    const r2 = new THREE.Mesh(
      new THREE.BoxGeometry(size * 0.2, size + 0.02, size + 0.02),
      new THREE.MeshStandardMaterial({ color: ribbonCol, roughness: 0.3 })
    );
    g.add(box, r1, r2);
    christmasGroup.add(g);
  };
  addGift(2.15, -1.65, 0.42, 0xef4444, 0xfacc15, 0.3);
  addGift(3.45, -0.42, 0.34, 0x2563eb, 0xf8fafc, -0.4);
  addGift(-2.15, -1.65, 0.32, 0x16a34a, 0xef4444, 0.15);

  // 3D Snow Accumulation on the Wooden Desk Table Surface
  const tableSnowMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.72,
    metalness: 0.04,
  });

  // Soft snowdrifts along back, left, and right edges of the desk
  const snowMounds: Array<[number, number, number, number, number]> = [
    [-3.8, -1.5, 1.35, 0.24, 0.85],
    [-2.7, -1.65, 1.2, 0.2, 0.78],
    [-1.4, -1.88, 1.3, 0.14, 0.55],
    [0.0, -1.94, 1.5, 0.12, 0.48],
    [1.35, -1.88, 1.3, 0.15, 0.58],
    [2.75, -1.55, 1.45, 0.22, 0.92],
    [3.85, -1.1, 1.15, 0.22, 0.98],
    [-4.1, -0.35, 0.82, 0.18, 1.2],
    [-4.0, 0.95, 0.78, 0.16, 1.05],
    [4.05, 0.75, 0.82, 0.17, 1.1],
    [-3.15, 2.25, 1.05, 0.1, 0.45],
    [3.15, 2.25, 1.05, 0.1, 0.45],
  ];
  snowMounds.forEach(([x, z, rx, ry, rz]) => {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), tableSnowMat);
    mound.scale.set(rx, ry, rz);
    mound.position.set(x, 0.005, z);
    mound.receiveShadow = true;
    christmasGroup.add(mound);
  });

  // Thin frosted snow patches & scattered snowflakes resting across the wooden desk
  const deskFlakes = [
    [-2.4, 0.2, 0.28], [-2.1, 1.1, 0.22], [-1.75, -0.65, 0.25], [-0.95, -1.25, 0.3],
    [0.85, -1.3, 0.26], [1.9, -0.75, 0.24], [2.35, 0.35, 0.3], [2.15, 1.35, 0.24],
    [-0.55, 1.78, 0.22], [0.65, 1.85, 0.2], [-3.2, 1.5, 0.34], [3.2, 1.65, 0.32],
  ];
  deskFlakes.forEach(([fx, fz, fr], idx) => {
    const patch = new THREE.Mesh(new THREE.CylinderGeometry(fr, fr * 1.15, 0.018, 12), tableSnowMat);
    patch.position.set(fx, 0.009, fz);
    patch.scale.set(1.2, 1, 0.8 + (idx % 3) * 0.15);
    patch.rotation.y = idx * 0.7;
    patch.receiveShadow = true;
    christmasGroup.add(patch);
  });

  for (let i = 0; i < 65; i++) {
    const flake = new THREE.Mesh(new THREE.CircleGeometry(0.025 + Math.random() * 0.035, 6), tableSnowMat);
    flake.rotation.x = -Math.PI / 2;
    flake.position.set((Math.random() - 0.5) * 8.4, 0.012, -1.9 + Math.random() * 4.2);
    christmasGroup.add(flake);
  }

  // Falling 3D Snow Particles
  const snowCount = 260;
  const snowGeo = new THREE.BufferGeometry();
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 14;
    snowPositions[i * 3 + 1] = Math.random() * 6 - 0.5;
    snowPositions[i * 3 + 2] = -3.2 + Math.random() * 5.2;
    snowSpeeds[i] = 0.55 + Math.random() * 0.85;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.085,
      transparent: true,
      opacity: 0.88,
    })
  );
  christmasGroup.add(snowPoints);

  // --- Theme 2: CLASSIC MODERN OFFICE ---
  const classicGroup = new THREE.Group();
  root.add(classicGroup);

  const classicWall = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 12),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 })
  );
  classicWall.position.set(0, 2.2, -3.5);
  classicWall.receiveShadow = true;
  classicGroup.add(classicWall);

  // Desk mat (dark forest green matching legs)
  const deskMat = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 0.015, 2.5),
    new THREE.MeshStandardMaterial({ color: 0x143329, roughness: 0.82 })
  );
  deskMat.position.set(0, 0.008, 0.25);
  deskMat.receiveShadow = true;
  classicGroup.add(deskMat);

  // Modern Desk Lamp on back-left
  const buildDeskLamp = (x: number, z: number, bulbColor: number, glowingShade = false) => {
    const lamp = new THREE.Group();
    lamp.position.set(x, 0, z);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.34, 0.07, 22),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.3 })
    );
    base.position.y = 0.035;
    base.castShadow = true;

    const arm1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 1.05, 12),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.82, roughness: 0.22 })
    );
    arm1.position.set(0, 0.52, 0);
    arm1.rotation.z = -0.2;
    arm1.castShadow = true;

    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 0.34, 22, 1, true),
      new THREE.MeshStandardMaterial({
        color: glowingShade ? 0xf59e0b : 0x16382d,
        emissive: glowingShade ? 0xd97706 : 0x000000,
        emissiveIntensity: glowingShade ? 0.55 : 0,
        roughness: 0.35,
        metalness: 0.25,
        side: THREE.DoubleSide,
      })
    );
    shade.position.set(0.22, 1.0, 0.1);
    shade.rotation.z = 0.62;
    shade.castShadow = true;

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 14, 14),
      new THREE.MeshStandardMaterial({
        color: bulbColor,
        emissive: bulbColor,
        emissiveIntensity: 2.2,
      })
    );
    bulb.position.set(0.27, 0.91, 0.1);

    lamp.add(base, arm1, shade, bulb);

    if (glowingShade) {
      // Soft visible warm light cone & local point light under the shade
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(0.85, 1.15, 22, 1, true),
        new THREE.MeshBasicMaterial({
          color: bulbColor,
          transparent: true,
          opacity: 0.12,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beam.position.set(0.46, 0.45, 0.16);
      beam.rotation.z = 0.32;
      lamp.add(beam);

      const localGlow = new THREE.PointLight(bulbColor, 4.5, 6.5, 1.6);
      localGlow.position.set(0.3, 0.84, 0.14);
      lamp.add(localGlow);
    }

    return lamp;
  };
  classicGroup.add(buildDeskLamp(-2.75, -1.25, 0xfef3c7, false));

  // Potted Succulent on right corner
  const potGroup = new THREE.Group();
  potGroup.position.set(2.85, 0, -1.2);
  const plantPot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.18, 0.34, 16),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
  );
  plantPot.position.y = 0.17;
  plantPot.castShadow = true;
  potGroup.add(plantPot);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.5 });
  for (let l = 0; l < 8; l++) {
    const a = (l / 8) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 6), leafMat);
    leaf.position.set(Math.cos(a) * 0.11, 0.38, Math.sin(a) * 0.11);
    leaf.rotation.z = -Math.cos(a) * 0.65;
    leaf.rotation.x = Math.sin(a) * 0.65;
    potGroup.add(leaf);
  }
  classicGroup.add(potGroup);

  // Coffee Mug + Notebook on corners
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.14, 0.28, 18),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 })
  );
  mug.position.set(3.0, 0.14, -1.55);
  mug.castShadow = true;
  classicGroup.add(mug);

  const notebook = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.04, 1.0),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
  );
  notebook.position.set(-3.45, 0.02, 1.25);
  notebook.rotation.y = 0.18;
  notebook.receiveShadow = true;
  classicGroup.add(notebook);

  // --- Theme 3: NIGHT STUDIO DESK ---
  const nightGroup = new THREE.Group();
  root.add(nightGroup);

  const nightWall = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 12),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 })
  );
  nightWall.position.set(0, 2.2, -3.5);
  nightGroup.add(nightWall);

  // City skyline window lights
  const nightWin = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 2.4),
    new THREE.MeshBasicMaterial({ color: 0x020617 })
  );
  nightWin.position.set(0, 2.35, -3.45);
  nightGroup.add(nightWin);
  for (let b = 0; b < 32; b++) {
    const lit = new THREE.Mesh(
      new THREE.PlaneGeometry(0.06, 0.08),
      new THREE.MeshBasicMaterial({ color: b % 3 === 0 ? 0xfbbf24 : 0x38bdf8 })
    );
    lit.position.set((Math.random() - 0.5) * 3.1, 1.45 + Math.random() * 1.4, -3.42);
    nightGroup.add(lit);
  }

  const nightLamp = buildDeskLamp(-2.55, -1.05, 0xfbbf24, true);
  nightLamp.scale.setScalar(1.18);
  nightGroup.add(nightLamp);

  const nightSpot = new THREE.SpotLight(0xfbbf24, 24, 14, Math.PI / 3.0, 0.55, 1.5);
  nightSpot.position.set(-2.2, 2.35, -0.75);
  nightSpot.target.position.set(0, 0, 0.35);
  nightSpot.castShadow = true;
  nightGroup.add(nightSpot, nightSpot.target);

  // Leather desk blotter
  const nightBlotter = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.015, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
  );
  nightBlotter.position.set(0, 0.008, 0.25);
  nightBlotter.receiveShadow = true;
  nightGroup.add(nightBlotter);

  // --- Theme switching logic ---
  let currentTheme: DeskTheme = 'christmas';
  let cheerTimer = 0;

  const setTheme = (theme: DeskTheme) => {
    currentTheme = theme;
    christmasGroup.visible = theme === 'christmas';
    classicGroup.visible = theme === 'classic';
    nightGroup.visible = theme === 'night';

    if (theme === 'christmas') {
      scene.background = new THREE.Color(0x1b263b);
      tabletopMat.map = woodLightTex;
      floorMat.color.setHex(0x475569);
      ambientLight.intensity = 0.72;
      keyLight.color.setHex(0xfff1e0);
      keyLight.intensity = 1.35;
    } else if (theme === 'classic') {
      scene.background = new THREE.Color(0xeef2f6);
      tabletopMat.map = woodLightTex;
      floorMat.color.setHex(0xe2e8f0);
      ambientLight.intensity = 0.92;
      keyLight.color.setHex(0xffffff);
      keyLight.intensity = 1.5;
    } else {
      scene.background = new THREE.Color(0x090d16);
      tabletopMat.map = woodDarkTex;
      floorMat.color.setHex(0x0f172a);
      ambientLight.intensity = 0.42;
      keyLight.color.setHex(0x93c5fd);
      keyLight.intensity = 0.72;
    }
    tabletopMat.needsUpdate = true;
  };

  setTheme('christmas');

  const triggerSantaCheer = (duration = 2.0) => {
    cheerTimer = duration;
  };

  const update = (time: number, dt: number) => {
    if (currentTheme !== 'christmas') return;

    // Gentle snow fall
    const posAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < snowCount; i++) {
      let y = posAttr.getY(i) - snowSpeeds[i] * dt;
      let x = posAttr.getX(i) + Math.sin(time * 1.3 + i) * 0.16 * dt;
      if (y < -0.8) {
        y = 5.4;
        x = (Math.random() - 0.5) * 14;
      }
      posAttr.setXY(i, x, y);
    }
    posAttr.needsUpdate = true;

    // Twinkle fairy bulbs & tree ornaments
    fairyBulbs.forEach((b, i) => {
      const mat = b.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.9 + Math.sin(time * 3.5 + i * 0.9) * 0.65;
    });
    treeOrnaments.forEach((orb, i) => {
      const mat = orb.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.55 + Math.sin(time * 2.8 + i * 1.3) * 0.45;
    });
    starA.rotation.y = time * 0.9;

    // Santa idle wave & celebratory cheer bounce
    if (cheerTimer > 0) {
      cheerTimer = Math.max(0, cheerTimer - dt);
      santaGroup.position.y = Math.abs(Math.sin(time * 11)) * 0.22;
      santaLeftArm.rotation.z = 1.6 + Math.sin(time * 14) * 0.35;
      santaRightArm.rotation.z = -1.6 - Math.sin(time * 14) * 0.35;
    } else {
      santaGroup.position.y = 0;
      santaLeftArm.rotation.z = 0.15 + Math.sin(time * 2.2) * 0.1;
      santaRightArm.rotation.z = -0.85 + Math.sin(time * 3.2) * 0.28;
    }
  };

  return { root, setTheme, update, triggerSantaCheer };
}
