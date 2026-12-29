import * as THREE from 'three';
import {
  CATENARY_Y,
  PLATFORM_OUTER_X,
  PLATFORM_Y,
  PSD_OFFSET_X,
  RAIL_TOP_Y,
  STATION_LENGTH,
  TRACK_OFFSET,
  TRAIN_CAR_LENGTH,
  TRAIN_HALF_WIDTH,
} from './track';
import { TexturePack } from './textures';
import { SignalAspect, StationDef } from './types';

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface MetroCarRig {
  group: THREE.Group;
  leftDoors: Array<{ mesh: THREE.Object3D; closedZ: number; dir: number }>;
  rightDoors: Array<{ mesh: THREE.Object3D; closedZ: number; dir: number }>;
  straps: THREE.Object3D[];
  headlightMat?: THREE.MeshStandardMaterial;
  taillightMat?: THREE.MeshStandardMaterial;
  headlightSpot?: THREE.SpotLight;
  interiorLedMat: THREE.MeshStandardMaterial;
  interiorLight?: THREE.PointLight;
  destinationMesh?: THREE.Mesh;
}

export function buildPassenger(seed: number, seated = false): THREE.Group {
  const rand = seededRand(seed);
  const g = new THREE.Group();

  const skinTones = [0x8d6348, 0x7b5239, 0x9c7254, 0x6f4830];
  const shirtColors = [
    0xd4a373, // cream/ochre salwar kameez
    0x6e8fa8, // office light blue
    0xb55d52, // muted coral/rose
    0x2f6d50, // Dhaka green kurta
    0xd9d9d9, // crisp white shirt
    0x5a4c6e, // plum
    0x4a5b66, // slate
    0xc47e3c, // warm mustard
  ];
  const pantColors = [0x2c3238, 0x3b444f, 0x4c4036, 0x222629, 0x5c4338];
  const hairColors = [0x171412, 0x1e1a18, 0x241e1b];

  const skinMat = new THREE.MeshStandardMaterial({
    color: skinTones[Math.floor(rand() * skinTones.length)],
    roughness: 0.72,
    metalness: 0.0,
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: shirtColors[Math.floor(rand() * shirtColors.length)],
    roughness: 0.85,
    metalness: 0.0,
  });
  const bottomMat = new THREE.MeshStandardMaterial({
    color: pantColors[Math.floor(rand() * pantColors.length)],
    roughness: 0.9,
    metalness: 0.0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColors[Math.floor(rand() * hairColors.length)],
    roughness: 0.75,
  });

  if (seated) {
    // Lower legs going straight down
    const calfGeo = new THREE.CylinderGeometry(0.065, 0.055, 0.42, 8);
    const lCalf = new THREE.Mesh(calfGeo, bottomMat);
    lCalf.position.set(-0.09, 0.21, 0.26);
    g.add(lCalf);
    const rCalf = new THREE.Mesh(calfGeo, bottomMat);
    rCalf.position.set(0.09, 0.21, 0.26);
    g.add(rCalf);

    // Thighs extending forward
    const thighGeo = new THREE.BoxGeometry(0.15, 0.14, 0.38);
    const lThigh = new THREE.Mesh(thighGeo, bottomMat);
    lThigh.position.set(-0.09, 0.44, 0.1);
    g.add(lThigh);
    const rThigh = new THREE.Mesh(thighGeo, bottomMat);
    rThigh.position.set(0.09, 0.44, 0.1);
    g.add(rThigh);

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.2), topMat);
    torso.position.set(0, 0.73, -0.02);
    g.add(torso);

    // Arms resting on lap
    const armGeo = new THREE.CylinderGeometry(0.048, 0.042, 0.42, 8);
    const lArm = new THREE.Mesh(armGeo, topMat);
    lArm.position.set(-0.2, 0.68, 0.06);
    lArm.rotation.x = -0.7;
    g.add(lArm);
    const rArm = new THREE.Mesh(armGeo, topMat);
    rArm.position.set(0.2, 0.68, 0.06);
    rArm.rotation.x = -0.7;
    g.add(rArm);

    // Head + hair cap
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.108, 12, 10), skinMat);
    head.position.set(0, 1.09, -0.01);
    g.add(head);
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.114, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat,
    );
    hair.position.set(0, 1.11, -0.02);
    g.add(hair);
  } else {
    const heightScale = 0.92 + rand() * 0.14;
    // Standing legs
    const legGeo = new THREE.CylinderGeometry(0.068, 0.056, 0.78, 8);
    const lLeg = new THREE.Mesh(legGeo, bottomMat);
    lLeg.position.set(-0.085, 0.39, 0);
    lLeg.name = 'lLeg';
    g.add(lLeg);
    const rLeg = new THREE.Mesh(legGeo, bottomMat);
    rLeg.position.set(0.085, 0.39, 0);
    rLeg.name = 'rLeg';
    g.add(rLeg);

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.2), topMat);
    torso.position.set(0, 1.04, 0);
    torso.castShadow = true;
    g.add(torso);

    // Shoulders/arms
    const armGeo = new THREE.CylinderGeometry(0.048, 0.04, 0.48, 8);
    const lArm = new THREE.Mesh(armGeo, topMat);
    lArm.position.set(-0.21, 1.02, 0);
    lArm.name = 'lArm';
    g.add(lArm);
    const rArm = new THREE.Mesh(armGeo, topMat);
    rArm.position.set(0.21, 1.02, 0);
    rArm.name = 'rArm';
    g.add(rArm);

    // Head + hair
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), skinMat);
    head.position.set(0, 1.43, 0);
    g.add(head);
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.112, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    hair.position.set(0, 1.45, -0.01);
    g.add(hair);

    // Optional occasional shoulder bag or dupatta accent
    if (rand() < 0.35) {
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.24, 0.22),
        new THREE.MeshStandardMaterial({ color: 0x3f2e24, roughness: 0.7 }),
      );
      bag.position.set(0.22, 0.85, 0);
      g.add(bag);
    }

    g.scale.setScalar(heightScale);
  }

  return g;
}

export function buildMetroCar(options: {
  carIndex: number;
  isFrontCab: boolean;
  isRearCab: boolean;
  hasPantograph: boolean;
  detailedInterior: boolean;
  textures: TexturePack;
  destinationKey: string;
}): MetroCarRig {
  const {
    carIndex,
    isFrontCab,
    isRearCab,
    hasPantograph,
    detailedInterior,
    textures,
    destinationKey,
  } = options;

  const group = new THREE.Group();
  const L = TRAIN_CAR_LENGTH;
  const W = TRAIN_HALF_WIDTH * 2; // 2.96m
  const HW = TRAIN_HALF_WIDTH; // 1.48m
  const floorLocalY = 0.96; // Relative to RAIL_TOP_Y (7.72 + 0.96 = 8.68m ≈ PLATFORM_Y 8.65m)
  const roofLocalY = 3.68; // 7.72 + 3.68 = 11.4m
  const wallH = roofLocalY - floorLocalY; // 2.72m

  // Shared materials calibrated for realistic brushed MRT finish
  const bodyWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe6ebec,
    roughness: 0.34,
    metalness: 0.22,
  });
  const bodyGreenMat = new THREE.MeshStandardMaterial({
    color: 0x007a43,
    roughness: 0.3,
    metalness: 0.14,
  });
  const bodyRedMat = new THREE.MeshStandardMaterial({
    color: 0xc82333,
    roughness: 0.34,
    metalness: 0.12,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2f363c,
    roughness: 0.65,
    metalness: 0.6,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xc8d0d4,
    roughness: 0.2,
    metalness: 0.9,
  });
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1b2b34,
    roughness: 0.08,
    metalness: 0.35,
    transparent: true,
    opacity: detailedInterior ? 0.26 : 0.42,
    depthWrite: false,
  });
  const interiorWallMat = new THREE.MeshStandardMaterial({
    color: 0xeff2f3,
    roughness: 0.55,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const interiorFloorMat = new THREE.MeshStandardMaterial({
    color: 0x626a70,
    roughness: 0.62,
    metalness: 0.05,
  });
  const seatGreenMat = new THREE.MeshStandardMaterial({
    color: 0x0c7a49,
    roughness: 0.38,
    metalness: 0.08,
  });
  const seatSilverMat = new THREE.MeshStandardMaterial({
    color: 0xbac3c8,
    roughness: 0.28,
    metalness: 0.72,
  });
  const interiorLedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf4f8ff,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });

  // Floor deck slab
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(W, 0.18, L),
    bodyWhiteMat,
  );
  floor.position.set(0, floorLocalY - 0.09, 0);
  floor.castShadow = true;
  floor.receiveShadow = true;
  group.add(floor);

  // Inner cabin floor overlay (prevents z-fighting)
  const innerFloor = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.16, 0.02, L - 0.12),
    interiorFloorMat,
  );
  innerFloor.position.set(0, floorLocalY + 0.015, 0);
  innerFloor.receiveShadow = true;
  group.add(innerFloor);

  // Undercarriage equipment boxes (AC inverters, battery racks)
  const eqMat = new THREE.MeshStandardMaterial({
    color: 0x454e56,
    roughness: 0.7,
    metalness: 0.45,
  });
  for (const ez of [-2.4, 0, 2.4]) {
    const eqBox = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 1.9), eqMat);
    eqBox.position.set(0, 0.56, ez);
    group.add(eqBox);
  }

  // Twin bogies (2 per car with wheelsets & frames)
  const wheelGeo = new THREE.CylinderGeometry(0.41, 0.41, 0.14, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x3b4147,
    roughness: 0.45,
    metalness: 0.8,
  });
  for (const bz of [-L * 0.31, L * 0.31]) {
    const bogie = new THREE.Group();
    bogie.position.set(0, 0, bz);
    for (const wz of [-1.05, 1.05]) {
      const axle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 1.65, 8).rotateZ(Math.PI / 2),
        darkMetalMat,
      );
      axle.position.set(0, 0.41, wz);
      bogie.add(axle);
      for (const wx of [-0.72, 0.72]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, 0.41, wz);
        bogie.add(w);
      }
    }
    for (const sx of [-0.92, 0.92]) {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.24, 2.7),
        darkMetalMat,
      );
      frame.position.set(sx, 0.48, 0);
      bogie.add(frame);
    }
    group.add(bogie);
  }

  // Roof shell with gentle crown + Dhaka MRT green upper band
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.08, 0.22, L),
    new THREE.MeshStandardMaterial({
      color: 0xd0d6d9,
      roughness: 0.48,
      metalness: 0.25,
    }),
  );
  roof.position.set(0, roofLocalY + 0.08, 0);
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Subtle green & red roofline accent stripes along both sides
  for (const side of [-1, 1]) {
    const greenStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.22, L + 0.02),
      bodyGreenMat,
    );
    greenStripe.position.set(side * (HW + 0.005), roofLocalY - 0.14, 0);
    group.add(greenStripe);

    const redLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.045, L + 0.02),
      bodyRedMat,
    );
    redLine.position.set(side * (HW + 0.005), roofLocalY - 0.28, 0);
    group.add(redLine);
  }

  // Two multi-part roof AC units per car (Ref Images 4 & 6)
  const acBodyMat = new THREE.MeshStandardMaterial({
    color: 0xc2c9cd,
    roughness: 0.42,
    metalness: 0.35,
  });
  const acVentMat = new THREE.MeshStandardMaterial({
    color: 0x3b4248,
    roughness: 0.65,
    metalness: 0.5,
  });
  for (const az of [-3.9, 3.9]) {
    const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.42, 4.1), acBodyMat);
    acPod.position.set(0, roofLocalY + 0.36, az);
    acPod.castShadow = true;
    group.add(acPod);
    for (const vz of [-1.2, 0, 1.2]) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.72), acVentMat);
      vent.position.set(0, roofLocalY + 0.57, az + vz);
      group.add(vent);
    }
  }

  // Single-arm pantograph on middle cars reaching exact CATENARY_Y height
  if (hasPantograph) {
    const pBaseY = roofLocalY + 0.22;
    const contactLocalY = CATENARY_Y - RAIL_TOP_Y; // 4.88m
    const pGroup = new THREE.Group();
    pGroup.position.set(0, pBaseY, 0);

    const baseFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.14, 1.35),
      darkMetalMat,
    );
    pGroup.add(baseFrame);

    // Lower arm angled backward
    const lowerArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.038, 1.25, 6),
      darkMetalMat,
    );
    lowerArm.position.set(0, 0.44, -0.35);
    lowerArm.rotation.x = -0.68;
    pGroup.add(lowerArm);

    // Upper arm angled forward
    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.03, 1.25, 6),
      steelMat,
    );
    upperArm.position.set(0, 1.05, -0.25);
    upperArm.rotation.x = 0.68;
    pGroup.add(upperArm);

    // Carbon collector bow touching overhead wire
    const headY = contactLocalY - pBaseY;
    const collectorBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.045, 0.12),
      darkMetalMat,
    );
    collectorBar.position.set(0, headY, 0.05);
    pGroup.add(collectorBar);

    group.add(pGroup);
  }

  // Side walls with 3 real door cutouts & 4 wide windows per side
  const doorPositionsZ = [-5.0, 0, 5.0];
  const doorOpeningW = 1.42;
  const doorH = 1.98;
  const winBottomY = floorLocalY + 0.88;
  const winTopY = floorLocalY + 2.02;
  const winH = winTopY - winBottomY;

  const leftDoors: Array<{ mesh: THREE.Object3D; closedZ: number; dir: number }> = [];
  const rightDoors: Array<{ mesh: THREE.Object3D; closedZ: number; dir: number }> = [];

  for (const side of [-1, 1]) {
    const sx = side * (HW - 0.05);
    // Solid lower skirt / waist panel below windows (broken at door openings)
    const wallSegments: Array<[number, number]> = [
      [-L / 2, doorPositionsZ[0] - doorOpeningW / 2],
      [doorPositionsZ[0] + doorOpeningW / 2, doorPositionsZ[1] - doorOpeningW / 2],
      [doorPositionsZ[1] + doorOpeningW / 2, doorPositionsZ[2] - doorOpeningW / 2],
      [doorPositionsZ[2] + doorOpeningW / 2, L / 2],
    ];

    for (const [z0, z1] of wallSegments) {
      const segLen = z1 - z0;
      const cz = (z0 + z1) / 2;

      // Lower panel (floor -> window sill)
      const lower = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, winBottomY - floorLocalY, segLen),
        bodyWhiteMat,
      );
      lower.position.set(sx, (floorLocalY + winBottomY) / 2, cz);
      lower.castShadow = true;
      lower.receiveShadow = true;
      group.add(lower);

      // Upper header panel (window top -> roofline)
      const upper = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, roofLocalY - winTopY, segLen),
        bodyWhiteMat,
      );
      upper.position.set(sx, (winTopY + roofLocalY) / 2, cz);
      group.add(upper);

      // Corner/pillar mullions flanking each window
      const winLen = Math.max(0.4, segLen - 0.44);
      const pillarW = (segLen - winLen) / 2;
      for (const pz of [z0 + pillarW / 2, z1 - pillarW / 2]) {
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, winH, pillarW),
          bodyWhiteMat,
        );
        pillar.position.set(sx, (winBottomY + winTopY) / 2, pz);
        group.add(pillar);
      }

      // Window frame + clear tinted glass pane
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, winH - 0.06, winLen - 0.04),
        windowGlassMat,
      );
      glass.position.set(sx, (winBottomY + winTopY) / 2, cz);
      glass.renderOrder = 2;
      group.add(glass);

      // Dark rubber window gasket bars
      const sill = new THREE.Mesh(
        new THREE.BoxGeometry(0.115, 0.055, winLen),
        darkMetalMat,
      );
      sill.position.set(sx, winBottomY + 0.02, cz);
      group.add(sill);
      const topBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.115, 0.055, winLen),
        darkMetalMat,
      );
      topBar.position.set(sx, winTopY - 0.02, cz);
      group.add(topBar);
    }

    // Header strip above doors
    for (const dz of doorPositionsZ) {
      const doorTopY = floorLocalY + doorH;
      const dHeader = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, roofLocalY - doorTopY, doorOpeningW),
        bodyWhiteMat,
      );
      dHeader.position.set(sx, (doorTopY + roofLocalY) / 2, dz);
      group.add(dHeader);

      // Twin animated sliding door leaves with signature RED center trim (Ref Image 6!)
      const leafW = doorOpeningW / 2 - 0.01;
      for (const leafSide of [-1, 1]) {
        const leaf = new THREE.Group();
        const closedZ = dz + leafSide * (leafW / 2);
        leaf.position.set(sx + side * 0.02, floorLocalY + doorH / 2, closedZ);

        const lowerLeaf = new THREE.Mesh(
          new THREE.BoxGeometry(0.055, 0.92, leafW),
          bodyWhiteMat,
        );
        lowerLeaf.position.set(0, -doorH / 2 + 0.46, 0);
        leaf.add(lowerLeaf);

        const upperLeaf = new THREE.Mesh(
          new THREE.BoxGeometry(0.055, 0.22, leafW),
          bodyWhiteMat,
        );
        upperLeaf.position.set(0, doorH / 2 - 0.11, 0);
        leaf.add(upperLeaf);

        // Bold Dhaka MRT vertical red door edge trim
        const redEdge = new THREE.Mesh(
          new THREE.BoxGeometry(0.065, doorH - 0.04, 0.085),
          bodyRedMat,
        );
        redEdge.position.set(0, 0, -leafSide * (leafW / 2 - 0.042));
        leaf.add(redEdge);

        // Door side frame edge
        const outerEdge = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, doorH - 0.04, 0.07),
          seatSilverMat,
        );
        outerEdge.position.set(0, 0, leafSide * (leafW / 2 - 0.035));
        leaf.add(outerEdge);

        // Door glass pane
        const dGlass = new THREE.Mesh(
          new THREE.BoxGeometry(0.025, 0.82, leafW - 0.16),
          windowGlassMat,
        );
        dGlass.position.set(0, 0.34, 0);
        leaf.add(dGlass);

        group.add(leaf);
        if (side === -1) leftDoors.push({ mesh: leaf, closedZ, dir: leafSide });
        else rightDoors.push({ mesh: leaf, closedZ, dir: leafSide });
      }
    }
  }

  // End bulkheads or sculpted Dhaka MRT Cab Nose
  let headlightMat: THREE.MeshStandardMaterial | undefined;
  let taillightMat: THREE.MeshStandardMaterial | undefined;
  let headlightSpot: THREE.SpotLight | undefined;
  let destinationMesh: THREE.Mesh | undefined;

  const buildCabEnd = (zSign: -1 | 1, isLead: boolean) => {
    // zSign = -1 is front nose facing -Z; zSign = +1 is rear nose facing +Z
    const nose = new THREE.Group();
    nose.position.set(0, floorLocalY, zSign * (L / 2));
    if (zSign === 1) nose.rotation.y = Math.PI;

    // White sculpted nose lower shell
    const lowerNose = new THREE.Mesh(
      new THREE.BoxGeometry(W, 1.15, 0.62),
      bodyWhiteMat,
    );
    lowerNose.position.set(0, 0.57, -0.28);
    lowerNose.castShadow = true;
    nose.add(lowerNose);

    // Bold Red lower skirt/bumper (matches Ref Images 1, 2, 5, 6, 7!)
    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.04, 0.44, 0.66),
      bodyRedMat,
    );
    bumper.position.set(0, 0.08, -0.32);
    nose.add(bumper);

    // Coupler pocket & assembly beneath bumper
    const coupler = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.28, 0.55),
      darkMetalMat,
    );
    coupler.position.set(0, -0.24, -0.45);
    nose.add(coupler);

    // Sweeping Emerald Green upper brow/mask frame
    const greenBrow = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.02, 0.48, 0.58),
      bodyGreenMat,
    );
    greenBrow.position.set(0, wallH - 0.16, -0.24);
    nose.add(greenBrow);

    // Green side cheeks framing windshield
    for (const sx of [-1, 1]) {
      const cheek = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 1.38, 0.58),
        bodyGreenMat,
      );
      cheek.position.set(sx * (HW - 0.15), 1.82, -0.26);
      nose.add(cheek);
    }

    // Dark recessed cab windshield frame
    const wsFrame = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.6, 1.16, 0.18),
      darkMetalMat,
    );
    wsFrame.position.set(0, 1.76, -0.5);
    nose.add(wsFrame);

    // Tinted cab glass showing driver silhouette
    const wsGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.78, 0.98),
      new THREE.MeshStandardMaterial({
        color: 0x16242c,
        roughness: 0.08,
        metalness: 0.4,
        transparent: true,
        opacity: 0.62,
      }),
    );
    wsGlass.position.set(0, 1.76, -0.6);
    wsGlass.rotation.y = Math.PI;
    nose.add(wsGlass);

    // Driver silhouette inside front cab (matches Ref Image 7)
    if (isLead) {
      const driver = buildPassenger(909, true);
      driver.position.set(0.45, 0.72, -0.05);
      driver.rotation.y = Math.PI;
      nose.add(driver);
    }

    // Windshield wiper blades
    for (const wx of [-0.42, 0.42]) {
      const wiper = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.72, 0.03),
        darkMetalMat,
      );
      wiper.position.set(wx, 1.54, -0.62);
      wiper.rotation.z = -0.32;
      nose.add(wiper);
    }

    // Glowing amber LED destination matrix
    const ledTex =
      textures.ledDestinations[destinationKey] ??
      textures.ledDestinations.MOTIJHEEL;
    const ledMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 0.26),
      new THREE.MeshBasicMaterial({ map: ledTex }),
    );
    ledMesh.position.set(0, 2.52, -0.545);
    ledMesh.rotation.y = Math.PI;
    nose.add(ledMesh);
    if (isLead) destinationMesh = ledMesh;

    // Dhaka MRT emblem logo on front white mask
    const logoPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.54, 0.27),
      new THREE.MeshBasicMaterial({
        map: textures.trainLogo,
        transparent: true,
      }),
    );
    logoPlane.position.set(0, 0.94, -0.6);
    logoPlane.rotation.y = Math.PI;
    nose.add(logoPlane);

    // Headlights (front) or Taillights (rear)
    const lampMat = new THREE.MeshStandardMaterial({
      color: isLead ? 0xfffce8 : 0xff4040,
      emissive: isLead ? 0xfff2c0 : 0xdc2626,
      emissiveIntensity: isLead ? 2.2 : 1.8,
      roughness: 0.1,
    });
    if (isLead) headlightMat = lampMat;
    else taillightMat = lampMat;

    for (const lx of [-0.95, 0.95]) {
      const bezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16).rotateX(Math.PI / 2),
        darkMetalMat,
      );
      bezel.position.set(lx, 0.72, -0.58);
      nose.add(bezel);

      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(0.11, 16),
        lampMat,
      );
      lens.position.set(lx, 0.72, -0.63);
      lens.rotation.y = Math.PI;
      nose.add(lens);

      // Secondary small marker light
      const marker = new THREE.Mesh(
        new THREE.CircleGeometry(0.055, 12),
        lampMat,
      );
      marker.position.set(lx * 0.72, 0.66, -0.625);
      marker.rotation.y = Math.PI;
      nose.add(marker);
    }

    // Actual dynamic headlight spotlight projecting forward on player lead car only
    if (isLead && carIndex === 0) {
      const spot = new THREE.SpotLight(0xfff1d2, 0, 120, Math.PI / 5, 0.65, 1.35);
      spot.position.set(0, 0.8, -0.7);
      spot.target.position.set(0, -1.2, -32);
      nose.add(spot);
      nose.add(spot.target);
      headlightSpot = spot;
    }

    // Cab rear partition wall so passenger interior view sees clean wall
    const cabWall = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.16, wallH - 0.12, 0.12),
      interiorWallMat,
    );
    cabWall.position.set(0, wallH / 2, 0.55);
    nose.add(cabWall);

    group.add(nose);
  };

  if (isFrontCab) {
    buildCabEnd(-1, true);
  } else {
    // End wall with openable gangway corridor door
    for (const sx of [-1, 1]) {
      const ew = new THREE.Mesh(
        new THREE.BoxGeometry(0.82, wallH, 0.12),
        interiorWallMat,
      );
      ew.position.set(sx * 1.02, floorLocalY + wallH / 2, -L / 2);
      group.add(ew);
    }
    const gHeader = new THREE.Mesh(
      new THREE.BoxGeometry(1.24, 0.62, 0.12),
      interiorWallMat,
    );
    gHeader.position.set(0, roofLocalY - 0.31, -L / 2);
    group.add(gHeader);
  }

  if (isRearCab) {
    buildCabEnd(1, false);
  } else {
    // Rear gangway bellows connector to next car
    const bellows = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 2.32, 0.94),
      new THREE.MeshStandardMaterial({ color: 0x262b2f, roughness: 0.9 }),
    );
    bellows.position.set(0, floorLocalY + 1.16, L / 2 + 0.45);
    group.add(bellows);
    for (const sx of [-1, 1]) {
      const ew = new THREE.Mesh(
        new THREE.BoxGeometry(0.82, wallH, 0.12),
        interiorWallMat,
      );
      ew.position.set(sx * 1.02, floorLocalY + wallH / 2, L / 2);
      group.add(ew);
    }
  }

  // Interior Cabin Details (Ref Image 3: green & brushed silver benches, steel poles, straps, LED strips)
  const straps: THREE.Object3D[] = [];
  let interiorLight: THREE.PointLight | undefined;

  // Ceiling linear LED strip lights & central louvered AC vent duct
  const acDuct = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.08, L - 1.2),
    new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.72 }),
  );
  acDuct.position.set(0, roofLocalY - 0.06, 0);
  group.add(acDuct);

  for (const lx of [-0.66, 0.66]) {
    const ledStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.04, L - 1.6),
      interiorLedMat,
    );
    ledStrip.position.set(lx, roofLocalY - 0.04, 0);
    group.add(ledStrip);
  }

  // Longitudinal green & silver bench seats between doors
  const benchSegs: Array<[number, number]> = [
    [-7.9, -5.85],
    [-4.15, -0.85],
    [0.85, 4.15],
    [5.85, 7.9],
  ];
  for (const side of [-1, 1]) {
    const bx = side * (HW - 0.34);
    for (const [z0, z1] of benchSegs) {
      const len = z1 - z0;
      const cz = (z0 + z1) / 2;

      // Seat base support
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.36, len),
        bodyWhiteMat,
      );
      base.position.set(bx, floorLocalY + 0.18, cz);
      group.add(base);

      // Alternating glossy green & brushed silver seat cushions (authentic Ref Image 3!)
      const seatCount = Math.max(2, Math.round(len / 0.56));
      const sw = len / seatCount;
      for (let i = 0; i < seatCount; i++) {
        const sz = z0 + sw * (i + 0.5);
        const cushionMat = i % 2 === 0 ? seatGreenMat : seatSilverMat;
        const pan = new THREE.Mesh(
          new THREE.BoxGeometry(0.48, 0.08, sw - 0.02),
          cushionMat,
        );
        pan.position.set(bx - side * 0.04, floorLocalY + 0.4, sz);
        group.add(pan);

        const back = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.48, sw - 0.02),
          cushionMat,
        );
        back.position.set(bx + side * 0.18, floorLocalY + 0.65, sz);
        group.add(back);
      }
    }
  }

  // Stainless steel vertical center grab poles & twin overhead rails with hanging straps
  const poleGeo = new THREE.CylinderGeometry(0.022, 0.022, wallH - 0.1, 8);
  for (const pz of [-2.5, 2.5]) {
    const centerPole = new THREE.Mesh(poleGeo, steelMat);
    centerPole.position.set(0, floorLocalY + wallH / 2 - 0.02, pz);
    group.add(centerPole);
  }

  for (const rx of [-0.72, 0.72]) {
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, L - 1.4, 8).rotateX(Math.PI / 2),
      steelMat,
    );
    rail.position.set(rx, floorLocalY + 2.02, 0);
    group.add(rail);

    // Crossbar connectors to ceiling
    for (const cz of [-5.2, -2.5, 0, 2.5, 5.2]) {
      const drop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.58, 6),
        steelMat,
      );
      drop.position.set(rx, floorLocalY + 2.31, cz);
      group.add(drop);
    }

    // Hanging triangular hand straps (only full set on detailed cabin cars for perf)
    if (detailedInterior) {
      const strapMat = new THREE.MeshStandardMaterial({
        color: 0xd0d4d6,
        roughness: 0.55,
      });
      for (let sz = -7.2; sz <= 7.2; sz += 1.2) {
        const pivot = new THREE.Group();
        pivot.position.set(rx, floorLocalY + 2.02, sz);

        const cord = new THREE.Mesh(
          new THREE.BoxGeometry(0.025, 0.16, 0.012),
          strapMat,
        );
        cord.position.set(0, -0.08, 0);
        pivot.add(cord);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.068, 0.013, 6, 3),
          strapMat,
        );
        ring.position.set(0, -0.21, 0);
        ring.rotation.z = Math.PI / 2;
        pivot.add(ring);

        group.add(pivot);
        straps.push(pivot);
      }
    }
  }

  // Interior commuters (seated & standing, matching Ref Image 3!)
  if (detailedInterior) {
    const seats: Array<[number, number, number]> = [
      [-1.02, -3.5, 10],
      [-1.02, -2.1, 11],
      [-1.02, 1.8, 12],
      [-1.02, 3.2, 13],
      [-1.02, 6.6, 14],
      [1.02, -6.6, 20],
      [1.02, -3.2, 21],
      [1.02, -1.6, 22],
      [1.02, 2.2, 23],
      [1.02, 3.6, 24],
    ];
    for (const [sx, sz, seed] of seats) {
      const p = buildPassenger(seed + carIndex * 50, true);
      p.position.set(sx, floorLocalY + 0.01, sz);
      p.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(p);
    }
    const standing: Array<[number, number, number, number]> = [
      [-0.36, -0.6, 0.3, 31],
      [0.34, 4.4, -0.4, 32],
      [-0.3, 5.8, 0.1, 33],
    ];
    for (const [px, pz, ry, seed] of standing) {
      const p = buildPassenger(seed + carIndex * 50, false);
      p.position.set(px, floorLocalY + 0.01, pz);
      p.rotation.y = ry;
      group.add(p);
    }

    // Single soft interior point light in Car 0 (camera cabin car) for fast shaders
    if (carIndex === 0) {
      interiorLight = new THREE.PointLight(0xf6f9ff, 0.4, 22, 1.2);
      interiorLight.position.set(0, floorLocalY + 2.2, 0);
      group.add(interiorLight);
    }
  }

  return {
    group,
    leftDoors,
    rightDoors,
    straps,
    headlightMat,
    taillightMat,
    headlightSpot,
    interiorLedMat,
    interiorLight,
    destinationMesh,
  };
}

export interface SignalRig {
  group: THREE.Group;
  redLens: THREE.MeshStandardMaterial;
  yellowLens: THREE.MeshStandardMaterial;
  greenLens: THREE.MeshStandardMaterial;
  setAspect: (aspect: SignalAspect) => void;
}

export function buildSignalMast(): SignalRig {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x383e44,
    roughness: 0.55,
    metalness: 0.65,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0x16191c,
    roughness: 0.5,
    metalness: 0.4,
  });

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 4.2, 10),
    poleMat,
  );
  pole.position.set(0, 2.1, 0);
  group.add(pole);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.26, 0.36), headMat);
  housing.position.set(0, 3.65, 0);
  group.add(housing);

  const redLens = new THREE.MeshStandardMaterial({
    color: 0x451212,
    emissive: 0xff2b2b,
    emissiveIntensity: 0.05,
    roughness: 0.15,
  });
  const yellowLens = new THREE.MeshStandardMaterial({
    color: 0x4a3b10,
    emissive: 0xffb703,
    emissiveIntensity: 0.05,
    roughness: 0.15,
  });
  const greenLens = new THREE.MeshStandardMaterial({
    color: 0x0e3b24,
    emissive: 0x22c55e,
    emissiveIntensity: 2.8,
    roughness: 0.15,
  });

  const specs: Array<[number, THREE.MeshStandardMaterial]> = [
    [4.03, redLens],
    [3.65, yellowLens],
    [3.27, greenLens],
  ];
  for (const [ly, mat] of specs) {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.125, 16), mat);
    lens.position.set(0, ly, 0.19);
    group.add(lens);
    const hood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.22, 12, 1, true, 0, Math.PI).rotateX(
        Math.PI / 2,
      ),
      headMat,
    );
    hood.position.set(0, ly, 0.28);
    hood.rotation.z = Math.PI / 2;
    group.add(hood);
  }

  // Relay box at base
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.42), poleMat);
  box.position.set(0.35, 0.325, 0);
  group.add(box);

  const setAspect = (aspect: SignalAspect) => {
    redLens.emissiveIntensity = aspect === 'red' ? 3.2 : 0.06;
    yellowLens.emissiveIntensity = aspect === 'yellow' ? 3.0 : 0.06;
    greenLens.emissiveIntensity = aspect === 'green' ? 3.0 : 0.06;
  };
  setAspect('green');

  return { group, redLens, yellowLens, greenLens, setAspect };
}

export interface StationRig {
  station: StationDef;
  group: THREE.Group;
  psdDoors: Array<{ mesh: THREE.Object3D; closedZ: number; dir: number }>;
  canopyLedMat: THREE.MeshStandardMaterial;
  stationLights: THREE.PointLight[];
  boardingPassengers: Array<{
    mesh: THREE.Group;
    baseX: number;
    baseZ: number;
    targetX: number;
    dir: number; // +1 into train, -1 onto platform
    phase: number;
  }>;
}

export function buildStation(station: StationDef, textures: TexturePack): StationRig {
  const group = new THREE.Group();
  const L = STATION_LENGTH;

  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concrete,
    bumpMap: textures.concreteBump,
    bumpScale: 0.02,
    roughness: 0.85,
    metalness: 0.02,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    map: textures.platformTile,
    roughness: 0.65,
    metalness: 0.08,
  });
  const steelFrameMat = new THREE.MeshStandardMaterial({
    color: 0xaab4ba,
    roughness: 0.36,
    metalness: 0.78,
  });
  const psdSteelMat = new THREE.MeshStandardMaterial({
    color: 0xc2cacd,
    roughness: 0.28,
    metalness: 0.82,
  });
  const psdGlassMat = new THREE.MeshStandardMaterial({
    color: 0xd0e2ea,
    roughness: 0.08,
    metalness: 0.25,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const canopyRoofMat = new THREE.MeshStandardMaterial({
    color: 0xbac4ca,
    roughness: 0.42,
    metalness: 0.55,
    side: THREE.DoubleSide,
  });
  const canopyGlassMat = new THREE.MeshStandardMaterial({
    map: textures.canopyGlass,
    color: 0xe6f2f7,
    roughness: 0.18,
    metalness: 0.22,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
  });
  const canopyLedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff6e0,
    emissiveIntensity: 0.5,
    roughness: 0.3,
  });

  const psdDoors: Array<{ mesh: THREE.Object3D; closedZ: number; dir: number }> = [];
  const stationLights: THREE.PointLight[] = [];
  const boardingPassengers: StationRig['boardingPassengers'] = [];

  // Under-station concourse deck box spanning between viaduct & ground (Ref Image 2!)
  const concourse = new THREE.Mesh(
    new THREE.BoxGeometry(PLATFORM_OUTER_X * 2 + 0.4, 2.8, L - 10),
    concreteMat,
  );
  concourse.position.set(0, PLATFORM_Y - 3.6, 0);
  concourse.receiveShadow = true;
  concourse.castShadow = true;
  group.add(concourse);

  // Heavy flared station support columns to road median / curbs
  for (const cz of [-44, -22, 0, 22, 44]) {
    for (const cx of [-6.8, 6.8]) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.8, PLATFORM_Y - 4.8, 12),
        concreteMat,
      );
      col.position.set(cx, (PLATFORM_Y - 4.8) / 2, cz);
      col.castShadow = true;
      group.add(col);
    }
  }

  // Twin side platforms (left = -1, right = +1)
  const platW = PLATFORM_OUTER_X - PSD_OFFSET_X; // 5.38m
  for (const side of [-1, 1]) {
    const px = side * (PSD_OFFSET_X + platW / 2);

    // Concrete platform slab
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(platW, 1.3, L),
      concreteMat,
    );
    slab.position.set(px, PLATFORM_Y - 0.65, 0);
    slab.receiveShadow = true;
    slab.castShadow = true;
    group.add(slab);

    // Platform tiled surface with tactile strip oriented right along track edge
    const tileTex = tileMat.clone();
    const surface = new THREE.Mesh(new THREE.PlaneGeometry(platW, L), tileTex);
    surface.rotation.x = -Math.PI / 2;
    if (side === -1) surface.rotation.z = Math.PI;
    surface.position.set(px, PLATFORM_Y + 0.012, 0);
    surface.receiveShadow = true;
    group.add(surface);

    // Outer low parapet wall + stainless top rail
    const outerWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 1.25, L),
      concreteMat,
    );
    outerWall.position.set(side * (PLATFORM_OUTER_X - 0.16), PLATFORM_Y + 0.625, 0);
    outerWall.castShadow = true;
    group.add(outerWall);

    // Full-length Platform Screen Doors (PSD) along PSD_OFFSET_X
    const psdX = side * PSD_OFFSET_X;
    const psdH = 1.62; // half-height modern Dhaka MRT PSD matching Ref Image 2!
    const doorCenters = [
      -31.2, -26.2, -21.2,
      -12.7, -7.7, -2.7,
      5.8, 10.8, 15.8,
      24.3, 29.3, 34.3,
    ];

    // Fixed stainless steel & glass PSD barrier panels running station length
    const fixedSegments = [
      [-L / 2 + 2, -32.1],
      [-30.3, -27.1],
      [-25.3, -22.1],
      [-20.3, -13.6],
      [-11.8, -8.6],
      [-6.8, -3.6],
      [-1.8, 4.9],
      [6.7, 9.9],
      [11.7, 14.9],
      [16.7, 23.4],
      [25.2, 28.4],
      [30.2, 33.4],
      [35.2, L / 2 - 2],
    ];
    for (const [z0, z1] of fixedSegments) {
      const segLen = z1 - z0;
      const cz = (z0 + z1) / 2;
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, psdH, segLen),
        psdGlassMat,
      );
      panel.position.set(psdX, PLATFORM_Y + psdH / 2, cz);
      group.add(panel);

      // Stainless steel cabinet housing at ends
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, psdH + 0.04, 0.36),
        psdSteelMat,
      );
      cap.position.set(psdX, PLATFORM_Y + psdH / 2, z0);
      group.add(cap);
    }

    // Animated sliding PSD glass doors matching train doors on player side (+1)
    for (const dz of doorCenters) {
      const leafW = 0.72;
      for (const leafSide of [-1, 1]) {
        const leaf = new THREE.Group();
        const closedZ = dz + leafSide * (leafW / 2 + 0.01);
        leaf.position.set(psdX, PLATFORM_Y + psdH / 2, closedZ);

        const glass = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, psdH - 0.14, leafW),
          psdGlassMat,
        );
        leaf.add(glass);

        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.1, leafW),
          psdSteelMat,
        );
        frame.position.set(0, -psdH / 2 + 0.08, 0);
        leaf.add(frame);

        const topFrame = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.08, leafW),
          psdSteelMat,
        );
        topFrame.position.set(0, psdH / 2 - 0.04, 0);
        leaf.add(topFrame);

        const redStrip = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.16, 0.16),
          new THREE.MeshStandardMaterial({ color: 0xc82333, roughness: 0.4 }),
        );
        redStrip.position.set(0, 0.25, -leafSide * 0.18);
        leaf.add(redStrip);

        group.add(leaf);
        if (side === 1) {
          psdDoors.push({ mesh: leaf, closedZ, dir: leafSide });
        }
      }
    }

    // Hanging Bilingual Dhaka MRT Station Signs (Ref Image 2!)
    const signTex = textures.stationSigns[station.id] ?? textures.stationSigns.agargaon;
    for (const sz of [-28, 0, 28]) {
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.85, 0.12),
        new THREE.MeshBasicMaterial({ map: signTex }),
      );
      signBoard.position.set(side * (PSD_OFFSET_X + 2.4), PLATFORM_Y + 3.7, sz);
      group.add(signBoard);
      for (const hx of [-0.9, 0.9]) {
        const hanger = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.025, 2.2, 6),
          steelFrameMat,
        );
        hanger.position.set(
          side * (PSD_OFFSET_X + 2.4) + hx,
          PLATFORM_Y + 5.2,
          sz,
        );
        group.add(hanger);
      }
    }

    // Digital LED Arrival/Departure Board
    const depBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.82, 0.14),
      new THREE.MeshBasicMaterial({ map: textures.departureBoard }),
    );
    depBoard.position.set(side * (PSD_OFFSET_X + 2.1), PLATFORM_Y + 3.55, -14);
    group.add(depBoard);

    // Concourse / Ticketing sign & turnstiles near platform rear
    const concSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.56, 0.1),
      new THREE.MeshBasicMaterial({ map: textures.concourseSign }),
    );
    concSign.position.set(side * (PLATFORM_OUTER_X - 2.2), PLATFORM_Y + 3.4, 38);
    group.add(concSign);

    // Benches along outer wall
    for (const bz of [-36, -12, 12, 34]) {
      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.45, 3.2),
        psdSteelMat,
      );
      bench.position.set(side * (PLATFORM_OUTER_X - 1.05), PLATFORM_Y + 0.225, bz);
      group.add(bench);
    }

    // Stainless trash bins beside benches
    const binMat = new THREE.MeshStandardMaterial({ color: 0x6b7780, roughness: 0.35, metalness: 0.72 });
    const binLipMat = new THREE.MeshStandardMaterial({ color: 0x007d44, roughness: 0.45 });
    for (const bz of [-24, 0, 24]) {
      const bx = side * (PLATFORM_OUTER_X - 0.9);
      const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.78, 10), binMat);
      bin.position.set(bx, PLATFORM_Y + 0.39, bz);
      group.add(bin);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.1, 10), binLipMat);
      rim.position.set(bx, PLATFORM_Y + 0.76, bz);
      group.add(rim);
    }

    // Automated Fare Collection (AFC) turnstile gate row near concourse exit
    const gateGreenMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    for (let gi = 0; gi < 4; gi++) {
      const gx = side * (PSD_OFFSET_X + 1.55 + gi * 0.82);
      const gateBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.95, 1.35), psdSteelMat);
      gateBody.position.set(gx, PLATFORM_Y + 0.475, 42.5);
      group.add(gateBody);
      const gateLed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.08), gateGreenMat);
      gateLed.position.set(gx, PLATFORM_Y + 0.78, 41.78);
      group.add(gateLed);
    }

    // Glass stairwell balustrade enclosure + handrails on platform
    const stairRail = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1.1, 7.5),
      psdGlassMat,
    );
    stairRail.position.set(side * (PLATFORM_OUTER_X - 1.9), PLATFORM_Y + 0.55, -42);
    group.add(stairRail);
    const stairHandrail = new THREE.Mesh(
      new THREE.BoxGeometry(1.96, 0.08, 7.58),
      steelFrameMat,
    );
    stairHandrail.position.set(side * (PLATFORM_OUTER_X - 1.9), PLATFORM_Y + 1.12, -42);
    group.add(stairHandrail);

    // Tall glass-and-steel elevator shaft enclosure
    const elevX = side * (PLATFORM_OUTER_X - 1.45);
    const elevGlass = new THREE.Mesh(new THREE.BoxGeometry(2.05, 4.4, 2.05), psdGlassMat);
    elevGlass.position.set(elevX, PLATFORM_Y + 2.2, 48.2);
    group.add(elevGlass);
    const elevCap = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.3, 2.22), steelFrameMat);
    elevCap.position.set(elevX, PLATFORM_Y + 4.48, 48.2);
    group.add(elevCap);

    // Route map information boards
    const mapFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
    const mapFaceMat = new THREE.MeshStandardMaterial({
      color: 0xeff6f2,
      emissive: 0x005c32,
      emissiveIntensity: 0.14,
      roughness: 0.55,
    });
    for (const mz of [-18, 20]) {
      const mx = side * (PLATFORM_OUTER_X - 0.5);
      const mBoard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.4, 2.0), mapFrameMat);
      mBoard.position.set(mx, PLATFORM_Y + 1.75, mz);
      group.add(mBoard);
      const mFace = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.16, 1.76), mapFaceMat);
      mFace.position.set(mx, PLATFORM_Y + 1.75, mz);
      group.add(mFace);
    }

    // Overhead digital platform edge clocks
    const clockBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.6 });
    const clockFaceMat = new THREE.MeshStandardMaterial({
      color: 0xffd15c,
      emissive: 0xffb703,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });
    for (const cz of [-16, 16]) {
      const cx = side * (PSD_OFFSET_X + 0.55);
      const cBox = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.32, 0.2), clockBodyMat);
      cBox.position.set(cx, PLATFORM_Y + 3.85, cz);
      group.add(cBox);
      const cFace = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.22), clockFaceMat);
      cFace.position.set(cx, PLATFORM_Y + 3.85, cz);
      group.add(cFace);
    }

    // Structural concrete canopy columns
    for (const cz of [-46, -28, -10, 8, 26, 44]) {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 5.2, 0.56),
        concreteMat,
      );
      col.position.set(side * (PLATFORM_OUTER_X - 0.65), PLATFORM_Y + 2.6, cz);
      col.castShadow = true;
      group.add(col);
    }

    // Waiting & animated boarding/exiting commuters on platform
    const baseSeed = station.s * 3 + (side === 1 ? 100 : 500);
    const doorAlignedSpots = [
      -31.2, -26.2, -21.2, -12.7, -7.7, -2.7,
      5.8, 10.8, 15.8, 24.3, 29.3, 34.3,
    ];
    if (side === 1) {
      // 16 animated commuters aligned directly with the PSD door openings (mixed boarding & exiting)
      for (let idx = 0; idx < 16; idx++) {
        const dz = doorAlignedSpots[idx % doorAlignedSpots.length] + (idx >= 12 ? 0.28 : (idx % 2 === 0 ? -0.18 : 0.18));
        const p = buildPassenger(baseSeed + idx * 17, false);
        const dir = idx % 2 === 0 ? 1 : -1;
        const waitOffset = PSD_OFFSET_X + 1.35 + (idx % 3) * 0.6;
        const baseX = side * waitOffset;
        p.position.set(baseX, PLATFORM_Y + 0.01, dz);
        p.rotation.y = dir === 1 ? -Math.PI / 2 : Math.PI / 2;
        group.add(p);

        boardingPassengers.push({
          mesh: p,
          baseX,
          baseZ: dz,
          targetX: TRACK_OFFSET + 0.85,
          dir,
          phase: (idx % 4) * 0.22 + (idx >= 12 ? 0.3 : 0),
        });
      }
      // Extra stationary commuters waiting near benches/maps
      for (const [wx, wz] of [
        [PLATFORM_OUTER_X - 1.65, -35.5],
        [PLATFORM_OUTER_X - 1.65, -11.5],
        [PLATFORM_OUTER_X - 1.7, 12.2],
        [PSD_OFFSET_X + 2.8, 35.2],
      ]) {
        const p = buildPassenger(baseSeed + Math.floor(Math.abs(wz) * 19), false);
        p.position.set(wx, PLATFORM_Y + 0.01, wz);
        p.rotation.y = -Math.PI / 2;
        group.add(p);
      }
    } else {
      // Opposite platform waiting crowd
      doorAlignedSpots.forEach((wz, idx) => {
        if (idx % 2 === 1 && idx > 5) return;
        const p = buildPassenger(baseSeed + idx * 23, false);
        const pxPos = side * (PSD_OFFSET_X + 1.45 + (idx % 3) * 0.55);
        p.position.set(pxPos, PLATFORM_Y + 0.01, wz);
        p.rotation.y = Math.PI / 2;
        group.add(p);
      });
    }
  }

  // Sweeping Arched Steel-and-Glass Canopy Roof spanning full station width (Ref Image 2!)
  const archSpan = PLATFORM_OUTER_X * 2 + 1.4; // 19.8m
  const archSegs = 12;
  const archPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= archSegs; i++) {
    const t = i / archSegs;
    const x = -archSpan / 2 + t * archSpan;
    const y = PLATFORM_Y + 4.9 + Math.sin(t * Math.PI) * 2.55;
    archPoints.push(new THREE.Vector3(x, y, 0));
  }

  // Structural arch truss ribs every 14m
  for (let rz = -L / 2 + 6; rz <= L / 2 - 6; rz += 14) {
    const curve = new THREE.CatmullRomCurve3(archPoints);
    const rib = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 16, 0.2, 6, false),
      steelFrameMat,
    );
    rib.position.z = rz;
    rib.castShadow = true;
    group.add(rib);

    // Horizontal lower tie-chord truss beam
    const chord = new THREE.Mesh(
      new THREE.BoxGeometry(archSpan - 2.2, 0.24, 0.16),
      steelFrameMat,
    );
    chord.position.set(0, PLATFORM_Y + 4.95, rz);
    group.add(chord);
  }

  // Arched roof panels (outer metal deck + translucent central glass skylight!)
  for (let i = 0; i < archSegs; i++) {
    const p0 = archPoints[i];
    const p1 = archPoints[i + 1];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const segW = Math.hypot(dx, dy) + 0.08;
    const angle = Math.atan2(dy, dx);
    const isSkylight = i >= 4 && i <= 7;
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(segW, L + 2),
      isSkylight ? canopyGlassMat : canopyRoofMat,
    );
    panel.position.set((p0.x + p1.x) / 2, (p0.y + p1.y) / 2 + 0.18, 0);
    panel.rotation.x = Math.PI / 2;
    panel.rotation.y = -angle;
    group.add(panel);
  }

  // Signature Dhaka MRT emerald green outer canopy fascia strips + diagonal braces
  const mrtGreenMat = new THREE.MeshStandardMaterial({
    color: 0x007a43,
    roughness: 0.42,
    metalness: 0.25,
  });
  for (const side of [-1, 1]) {
    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.52, L + 2.4),
      mrtGreenMat,
    );
    fascia.position.set(side * (archSpan / 2), PLATFORM_Y + 4.92, 0);
    group.add(fascia);

    // Subtle diagonal steel bracing struts between arch chords and outer columns
    for (const cz of [-46, -28, -10, 8, 26, 44]) {
      const brace = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 2.2, 0.16),
        steelFrameMat,
      );
      brace.position.set(side * (PLATFORM_OUTER_X - 1.35), PLATFORM_Y + 4.25, cz);
      brace.rotation.z = side * 0.62;
      group.add(brace);
    }
  }

  // Bright Overhead LED linear light strips along canopy
  for (const lx of [-6.0, -2.5, 2.5, 6.0]) {
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.08, L - 14),
      canopyLedMat,
    );
    led.position.set(lx, PLATFORM_Y + 4.82, 0);
    group.add(led);
  }

  // Station lighting uses crisp emissive canopy LED strips (zero extra per-fragment PointLights)

  return {
    station,
    group,
    psdDoors,
    canopyLedMat,
    stationLights,
    boardingPassengers,
  };
}

export type RoadVehicleType = 'bus' | 'truck' | 'car' | 'taxi' | 'cng' | 'rickshaw';

export interface TrafficVehicleRig {
  group: THREE.Group;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  type: RoadVehicleType;
}

interface VehicleAssetCache {
  wheelMat: THREE.MeshStandardMaterial;
  hubMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  taxiSignMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  busWheels: THREE.BufferGeometry;
  busHub: THREE.BufferGeometry;
  carWheels: THREE.BufferGeometry;
  cngWheels: THREE.BufferGeometry;
  rickWheels: THREE.BufferGeometry;
  unitBox: THREE.BoxGeometry;
  unitPlane: THREE.PlaneGeometry;
  busChassis: THREE.BoxGeometry;
  busStripe: THREE.BoxGeometry;
  busRoof: THREE.BoxGeometry;
  busWindows: THREE.BoxGeometry;
  busMats: Array<{ body: THREE.MeshStandardMaterial; stripe: THREE.MeshStandardMaterial; roof: THREE.MeshStandardMaterial }>;
  truckPalettes: Array<{ cab: THREE.MeshStandardMaterial; bed: THREE.MeshStandardMaterial; tarp: THREE.MeshStandardMaterial }>;
  carMats: THREE.MeshStandardMaterial[];
  taxiBodyMat: THREE.MeshStandardMaterial;
  taxiTrimMat: THREE.MeshStandardMaterial;
  cngGreenMat: THREE.MeshStandardMaterial;
  cngAccentMat: THREE.MeshStandardMaterial;
  cngCanopyMat: THREE.MeshStandardMaterial;
  rickHoodMats: THREE.MeshStandardMaterial[];
  rickSeatMat: THREE.MeshStandardMaterial;
  rickRiderMat: THREE.MeshStandardMaterial;
  rickSkinMat: THREE.MeshStandardMaterial;
  rickCanopyGeo: THREE.BufferGeometry;
  cngCanopyGeo: THREE.BufferGeometry;
  cngHeadlightGeo: THREE.CircleGeometry;
  riderHeadGeo: THREE.SphereGeometry;
}

const vehicleCacheMap = new WeakMap<THREE.Texture, VehicleAssetCache>();

function getVehicleCache(shadowTex: THREE.Texture): VehicleAssetCache {
  let c = vehicleCacheMap.get(shadowTex);
  if (c) return c;

  c = {
    wheelMat: new THREE.MeshStandardMaterial({ color: 0x1e2022, roughness: 0.88 }),
    hubMat: new THREE.MeshStandardMaterial({ color: 0xaab2b8, roughness: 0.35, metalness: 0.72 }),
    chromeMat: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.8 }),
    glassMat: new THREE.MeshStandardMaterial({ color: 0x1d2d3a, roughness: 0.14, metalness: 0.55 }),
    headlightMat: new THREE.MeshStandardMaterial({
      color: 0xfffce0,
      emissive: 0xffeeb0,
      emissiveIntensity: 0.15,
      roughness: 0.1,
    }),
    taillightMat: new THREE.MeshStandardMaterial({
      color: 0xcc2222,
      emissive: 0xff2222,
      emissiveIntensity: 0.15,
      roughness: 0.2,
    }),
    taxiSignMat: new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    }),
    shadowMat: new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.46,
    }),
    busWheels: new THREE.CylinderGeometry(0.45, 0.45, 0.28, 10).rotateZ(Math.PI / 2),
    busHub: new THREE.CylinderGeometry(0.22, 0.22, 0.3, 8).rotateZ(Math.PI / 2),
    carWheels: new THREE.CylinderGeometry(0.31, 0.31, 0.22, 10).rotateZ(Math.PI / 2),
    cngWheels: new THREE.CylinderGeometry(0.22, 0.22, 0.16, 10).rotateZ(Math.PI / 2),
    rickWheels: new THREE.TorusGeometry(0.34, 0.036, 6, 12),
    unitBox: new THREE.BoxGeometry(1, 1, 1),
    unitPlane: new THREE.PlaneGeometry(1, 1),
    busChassis: new THREE.BoxGeometry(2.48, 2.35, 9.4),
    busStripe: new THREE.BoxGeometry(2.52, 0.36, 9.44),
    busRoof: new THREE.BoxGeometry(2.4, 0.24, 9.15),
    busWindows: new THREE.BoxGeometry(2.52, 0.86, 8.65),
    busMats: [
      {
        body: new THREE.MeshStandardMaterial({ color: 0x1e6b43, roughness: 0.45 }),
        stripe: new THREE.MeshStandardMaterial({ color: 0xd9382c, roughness: 0.4 }),
        roof: new THREE.MeshStandardMaterial({ color: 0xe6e8e6, roughness: 0.55 }),
      },
      {
        body: new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.48 }),
        stripe: new THREE.MeshStandardMaterial({ color: 0x205d8c, roughness: 0.4 }),
        roof: new THREE.MeshStandardMaterial({ color: 0xf1f3f2, roughness: 0.55 }),
      },
      {
        body: new THREE.MeshStandardMaterial({ color: 0xb8382c, roughness: 0.45 }),
        stripe: new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.42 }),
        roof: new THREE.MeshStandardMaterial({ color: 0xe8e8e6, roughness: 0.55 }),
      },
      {
        body: new THREE.MeshStandardMaterial({ color: 0x1f5673, roughness: 0.42 }),
        stripe: new THREE.MeshStandardMaterial({ color: 0xe9c46a, roughness: 0.42 }),
        roof: new THREE.MeshStandardMaterial({ color: 0xeaf0f2, roughness: 0.55 }),
      },
    ],
    truckPalettes: [
      {
        cab: new THREE.MeshStandardMaterial({ color: 0x1d4f91, roughness: 0.45 }),
        bed: new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.72 }),
        tarp: new THREE.MeshStandardMaterial({ color: 0x1e5631, roughness: 0.88 }),
      },
      {
        cab: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 }),
        bed: new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72 }),
        tarp: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 }),
      },
      {
        cab: new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.45 }),
        bed: new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.72 }),
        tarp: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.88 }),
      },
    ],
    carMats: [0xdbe1e5, 0x36414c, 0x8f2d2d, 0xf2f4f5, 0x26486b, 0x5c5b58, 0x9ca3af, 0x1e3a5f].map(
      (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.28, metalness: 0.48 }),
    ),
    taxiBodyMat: new THREE.MeshStandardMaterial({ color: 0xf5c518, roughness: 0.34, metalness: 0.32 }),
    taxiTrimMat: new THREE.MeshStandardMaterial({ color: 0x1f2428, roughness: 0.65 }),
    cngGreenMat: new THREE.MeshStandardMaterial({ color: 0x0f8a4c, roughness: 0.38 }),
    cngAccentMat: new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.45 }),
    cngCanopyMat: new THREE.MeshStandardMaterial({ color: 0x222629, roughness: 0.85 }),
    rickHoodMats: [0xc93b2b, 0x2665a8, 0xd49b24, 0x8f2d68, 0x0d7a5f].map(
      (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 }),
    ),
    rickSeatMat: new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.82 }),
    rickRiderMat: new THREE.MeshStandardMaterial({ color: 0x4b6a7a, roughness: 0.85 }),
    rickSkinMat: new THREE.MeshStandardMaterial({ color: 0x7d553d, roughness: 0.72 }),
    rickCanopyGeo: new THREE.CylinderGeometry(0.54, 0.54, 0.98, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2),
    cngCanopyGeo: new THREE.CylinderGeometry(0.64, 0.66, 2.15, 8, 1, false, 0, Math.PI).rotateX(Math.PI / 2),
    cngHeadlightGeo: new THREE.CircleGeometry(0.11, 10),
    riderHeadGeo: new THREE.SphereGeometry(0.12, 8, 6),
  };

  vehicleCacheMap.set(shadowTex, c);
  return c;
}

function addBox(
  parent: THREE.Group,
  geo: THREE.BoxGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  parent.add(m);
  return m;
}

function addContactShadow(parent: THREE.Group, w: number, l: number, c: VehicleAssetCache) {
  const s = new THREE.Mesh(c.unitPlane, c.shadowMat);
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.03;
  s.scale.set(w * 1.25, l * 1.2, 1);
  parent.add(s);
}

export function buildRoadVehicle(
  type: RoadVehicleType,
  seed: number,
  shadowTex: THREE.Texture,
): TrafficVehicleRig {
  const rand = seededRand(seed);
  const c = getVehicleCache(shadowTex);
  const group = new THREE.Group();

  if (type === 'bus') {
    // Detailed Dhaka city bus (Green/Red, Cream/Blue, Red/Orange, Blue/Gold)
    const pal = c.busMats[Math.floor(rand() * c.busMats.length)];
    const chassis = new THREE.Mesh(c.busChassis, pal.body);
    chassis.position.set(0, 1.55, 0);
    group.add(chassis);

    const stripe = new THREE.Mesh(c.busStripe, pal.stripe);
    stripe.position.set(0, 1.12, 0);
    group.add(stripe);

    const roof = new THREE.Mesh(c.busRoof, pal.roof);
    roof.position.set(0, 2.82, 0);
    group.add(roof);

    // Roof AC / luggage rack pod
    addBox(group, c.unitBox, c.hubMat, 0, 3.04, -0.4, 1.45, 0.24, 3.8);
    // Front brow & amber destination strip
    addBox(group, c.unitBox, pal.stripe, 0, 2.72, -4.64, 2.38, 0.26, 0.24);
    addBox(group, c.unitBox, c.taxiSignMat, 0, 2.48, -4.74, 1.32, 0.2, 0.06);
    // Front/rear bumpers & side mirrors
    addBox(group, c.unitBox, c.wheelMat, 0, 0.44, -4.76, 2.54, 0.26, 0.22);
    addBox(group, c.unitBox, c.wheelMat, 0, 0.44, 4.76, 2.54, 0.26, 0.22);
    addBox(group, c.unitBox, c.wheelMat, -1.36, 1.98, -4.15, 0.22, 0.34, 0.14);
    addBox(group, c.unitBox, c.wheelMat, 1.36, 1.98, -4.15, 0.22, 0.34, 0.14);

    const windows = new THREE.Mesh(c.busWindows, c.glassMat);
    windows.position.set(0, 2.08, 0.05);
    group.add(windows);

    for (const wz of [-2.9, 2.9]) {
      for (const wx of [-1.2, 1.2]) {
        const w = new THREE.Mesh(c.busWheels, c.wheelMat);
        w.position.set(wx, 0.45, wz);
        group.add(w);
        const h = new THREE.Mesh(c.busHub, c.hubMat);
        h.position.set(wx, 0.45, wz);
        group.add(h);
      }
    }
    for (const lx of [-0.88, 0.88]) {
      addBox(group, c.unitBox, c.headlightMat, lx, 0.86, -4.72, 0.36, 0.18, 0.08);
      addBox(group, c.unitBox, c.taillightMat, lx, 0.92, 4.72, 0.3, 0.22, 0.08);
    }
    addContactShadow(group, 2.75, 9.8, c);
  } else if (type === 'truck') {
    // Classic colorful Dhaka cargo truck with arched tarp cover
    const pal = c.truckPalettes[Math.floor(rand() * c.truckPalettes.length)];
    // Heavy frame chassis
    addBox(group, c.unitBox, c.wheelMat, 0, 0.62, 0.2, 2.15, 0.36, 7.6);
    // Cab
    addBox(group, c.unitBox, pal.cab, 0, 1.62, -2.65, 2.26, 1.68, 2.05);
    // Windshield
    addBox(group, c.unitBox, c.glassMat, 0, 1.9, -3.69, 2.0, 0.68, 0.08);
    // Cab visor / decorative crown
    addBox(group, c.unitBox, c.taxiBodyMat, 0, 2.52, -3.35, 2.22, 0.22, 0.65);
    // Front bumper
    addBox(group, c.unitBox, c.chromeMat, 0, 0.56, -3.76, 2.38, 0.3, 0.2);
    // Cargo wooden/metal bed
    addBox(group, c.unitBox, pal.bed, 0, 1.48, 1.15, 2.36, 1.38, 5.1);
    // Side slats stripe
    addBox(group, c.unitBox, c.taxiBodyMat, 0, 1.56, 1.15, 2.4, 0.16, 4.9);
    // Arched canvas tarp load
    addBox(group, c.unitBox, pal.tarp, 0, 2.52, 1.15, 2.24, 0.85, 4.92);
    addBox(group, c.unitBox, pal.tarp, 0, 3.02, 1.15, 1.65, 0.34, 4.78);

    // Front + twin rear wheels
    for (const wz of [-2.4, 1.6, 2.75]) {
      for (const wx of [-1.14, 1.14]) {
        const w = new THREE.Mesh(c.busWheels, c.wheelMat);
        w.position.set(wx, 0.45, wz);
        group.add(w);
        const h = new THREE.Mesh(c.busHub, c.hubMat);
        h.position.set(wx, 0.45, wz);
        group.add(h);
      }
    }
    for (const lx of [-0.78, 0.78]) {
      addBox(group, c.unitBox, c.headlightMat, lx, 0.92, -3.71, 0.3, 0.18, 0.08);
      addBox(group, c.unitBox, c.taillightMat, lx, 0.88, 3.74, 0.28, 0.18, 0.08);
    }
    addContactShadow(group, 2.6, 8.2, c);
  } else if (type === 'car' || type === 'taxi') {
    const isTaxi = type === 'taxi';
    const bodyMat = isTaxi ? c.taxiBodyMat : c.carMats[Math.floor(rand() * c.carMats.length)];
    // Lower body + bumpers
    addBox(group, c.unitBox, bodyMat, 0, 0.6, 0, 1.8, 0.6, 4.22);
    addBox(group, c.unitBox, isTaxi ? c.taxiTrimMat : c.wheelMat, 0, 0.38, -2.12, 1.78, 0.2, 0.14);
    addBox(group, c.unitBox, isTaxi ? c.taxiTrimMat : c.wheelMat, 0, 0.38, 2.12, 1.78, 0.2, 0.14);
    // Front grille
    addBox(group, c.unitBox, c.wheelMat, 0, 0.56, -2.13, 0.92, 0.2, 0.06);
    if (isTaxi) {
      // Iconic black Dhaka taxi stripe band
      addBox(group, c.unitBox, c.taxiTrimMat, 0, 0.72, 0, 1.82, 0.14, 4.24);
    }
    // Cabin greenhouse + body roof
    addBox(group, c.unitBox, c.glassMat, 0, 1.15, 0.14, 1.56, 0.54, 2.16);
    addBox(group, c.unitBox, bodyMat, 0, 1.46, 0.14, 1.52, 0.11, 1.78);
    // Side mirrors
    addBox(group, c.unitBox, bodyMat, -0.96, 1.0, -0.58, 0.18, 0.12, 0.14);
    addBox(group, c.unitBox, bodyMat, 0.96, 1.0, -0.58, 0.18, 0.12, 0.14);
    // Glowing roof TAXI topper sign
    if (isTaxi) {
      addBox(group, c.unitBox, c.taxiSignMat, 0, 1.62, 0.05, 0.56, 0.18, 0.22);
    }
    for (const wz of [-1.28, 1.28]) {
      for (const wx of [-0.88, 0.88]) {
        const w = new THREE.Mesh(c.carWheels, c.wheelMat);
        w.position.set(wx, 0.31, wz);
        group.add(w);
      }
    }
    for (const lx of [-0.62, 0.62]) {
      addBox(group, c.unitBox, c.headlightMat, lx, 0.66, -2.12, 0.3, 0.14, 0.08);
      addBox(group, c.unitBox, c.taillightMat, lx, 0.7, 2.12, 0.3, 0.14, 0.08);
    }
    addContactShadow(group, 2.02, 4.48, c);
  } else if (type === 'cng') {
    // Iconic bright green Dhaka CNG auto-rickshaw with yellow trim & black canopy
    addBox(group, c.unitBox, c.cngGreenMat, 0, 0.62, 0.05, 1.28, 0.76, 2.38);
    addBox(group, c.unitBox, c.cngAccentMat, 0, 0.48, 0.05, 1.31, 0.12, 2.4);
    const roof = new THREE.Mesh(c.cngCanopyGeo, c.cngCanopyMat);
    roof.position.set(0, 1.15, 0.1);
    roof.scale.set(1, 0.65, 1);
    group.add(roof);
    // Windshield & metal cage corner bars
    addBox(group, c.unitBox, c.glassMat, 0, 1.18, -1.04, 1.06, 0.46, 0.08);
    for (const sx of [-0.58, 0.58]) {
      addBox(group, c.unitBox, c.chromeMat, sx, 1.15, -0.35, 0.04, 0.55, 0.04);
      addBox(group, c.unitBox, c.chromeMat, sx, 1.15, 0.62, 0.04, 0.55, 0.04);
    }

    const fWheel = new THREE.Mesh(c.cngWheels, c.wheelMat);
    fWheel.position.set(0, 0.22, -0.95);
    group.add(fWheel);
    for (const wx of [-0.58, 0.58]) {
      const w = new THREE.Mesh(c.cngWheels, c.wheelMat);
      w.position.set(wx, 0.22, 0.78);
      group.add(w);
    }

    const hl = new THREE.Mesh(c.cngHeadlightGeo, c.headlightMat);
    hl.position.set(0, 0.72, -1.16);
    hl.rotation.y = Math.PI;
    group.add(hl);
    for (const lx of [-0.4, 0.4]) {
      addBox(group, c.unitBox, c.taillightMat, lx, 0.62, 1.25, 0.14, 0.1, 0.06);
    }
    addContactShadow(group, 1.5, 2.6, c);
  } else {
    // Colorful Dhaka Cycle Rickshaw with rider & passenger
    const hoodMat = c.rickHoodMats[Math.floor(rand() * c.rickHoodMats.length)];
    addBox(group, c.unitBox, c.rickSeatMat, 0, 0.78, 0.42, 1.02, 0.55, 0.95);
    // Decorative footplate & chrome bar
    addBox(group, c.unitBox, c.chromeMat, 0, 0.42, 0.0, 0.7, 0.06, 1.2);
    const hood = new THREE.Mesh(c.rickCanopyGeo, hoodMat);
    hood.position.set(0, 1.25, 0.45);
    group.add(hood);
    // Passenger silhouette inside
    addBox(group, c.unitBox, c.taxiBodyMat, 0.12, 1.15, 0.42, 0.3, 0.42, 0.22);
    // Rider silhouette in front
    addBox(group, c.unitBox, c.rickRiderMat, 0, 1.05, -0.58, 0.32, 0.7, 0.25);
    const rHead = new THREE.Mesh(c.riderHeadGeo, c.rickSkinMat);
    rHead.position.set(0, 1.52, -0.58);
    group.add(rHead);

    const fw = new THREE.Mesh(c.rickWheels, c.wheelMat);
    fw.position.set(0, 0.34, -0.82);
    fw.rotation.y = Math.PI / 2;
    group.add(fw);
    for (const wx of [-0.54, 0.54]) {
      const rw = new THREE.Mesh(c.rickWheels, c.wheelMat);
      rw.position.set(wx, 0.34, 0.45);
      rw.rotation.y = Math.PI / 2;
      group.add(rw);
    }
    addContactShadow(group, 1.32, 2.32, c);
  }

  return { group, headlightMat: c.headlightMat, taillightMat: c.taillightMat, type };
}
