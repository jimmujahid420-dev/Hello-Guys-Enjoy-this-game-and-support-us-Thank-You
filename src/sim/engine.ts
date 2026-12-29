import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MetroAudio } from './audio';
import {
  buildMetroCar,
  buildRoadVehicle,
  buildSignalMast,
  buildStation,
  MetroCarRig,
  RoadVehicleType,
  SignalRig,
  StationRig,
  TrafficVehicleRig,
} from './models';
import { createTexturePack, TexturePack } from './textures';
import {
  CATENARY_Y,
  CROSSOVERS_S,
  DECK_Y,
  getDistrictAt,
  getTrackFrame,
  isNearIntersection,
  isNearStation,
  PARAPET_OFFSET_X,
  PLINTH_Y,
  RAIL_TOP_Y,
  ROAD_HALF_WIDTH,
  ROAD_Y,
  SIGNALS,
  STATION_LENGTH,
  STATIONS,
  TRACK_GAUGE,
  TRACK_LENGTH,
  TRACK_OFFSET,
  TRAIN_CAR_PITCH,
  TRAIN_NUM_CARS,
  trackToWorld,
} from './track';
import {
  AppPhase,
  CameraMode,
  DoorState,
  GraphicsQuality,
  HudState,
  RouteDirection,
  SignalAspect,
  TimeOfDay,
  TripSummary,
} from './types';

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildRibbonGeometry(
  sStart: number,
  sEnd: number,
  step: number,
  localXMin: number,
  localXMax: number,
  yBottom: number,
  yTop: number,
  uvScaleZ = 0.08,
  skipNearStations = false,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
    u0: number,
    u1: number,
    v0: number,
    v1: number,
  ) => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    normals.push(...n, ...n, ...n, ...n);
    uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  for (let s = sStart; s < sEnd; s += step) {
    const sNext = Math.min(sEnd, s + step);
    const sMid = (s + sNext) * 0.5;
    if (skipNearStations && isNearStation(sMid, STATION_LENGTH * 0.5 + 1)) {
      continue;
    }

    const f0 = getTrackFrame(s);
    const f1 = getTrackFrame(sNext);

    const aL: [number, number, number] = [
      f0.x + f0.rightX * localXMin,
      yTop,
      f0.z + f0.rightZ * localXMin,
    ];
    const aR: [number, number, number] = [
      f0.x + f0.rightX * localXMax,
      yTop,
      f0.z + f0.rightZ * localXMax,
    ];
    const bL: [number, number, number] = [
      f1.x + f1.rightX * localXMin,
      yTop,
      f1.z + f1.rightZ * localXMin,
    ];
    const bR: [number, number, number] = [
      f1.x + f1.rightX * localXMax,
      yTop,
      f1.z + f1.rightZ * localXMax,
    ];

    const v0 = s * uvScaleZ;
    const v1 = sNext * uvScaleZ;

    // Top face
    pushQuad(aL, aR, bR, bL, [0, 1, 0], 0, 1, v0, v1);

    if (yTop - yBottom > 0.01) {
      const aLB: [number, number, number] = [aL[0], yBottom, aL[2]];
      const aRB: [number, number, number] = [aR[0], yBottom, aR[2]];
      const bLB: [number, number, number] = [bL[0], yBottom, bL[2]];
      const bRB: [number, number, number] = [bR[0], yBottom, bR[2]];
      // Left wall
      pushQuad(bLB, aLB, aL, bL, [-f0.rightX, 0, -f0.rightZ], v1, v0, 0, 1);
      // Right wall
      pushQuad(aRB, bRB, bR, aR, [f0.rightX, 0, f0.rightZ], v0, v1, 0, 1);
      // Bottom face
      pushQuad(bLB, bRB, aRB, aLB, [0, -1, 0], 0, 1, v1, v0);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildRailLineGeometry(
  sStart: number,
  sEnd: number,
  step: number,
  localXCenter: number,
  yTop: number,
  halfW = 0.045,
  h = 0.11,
): THREE.BufferGeometry {
  return buildRibbonGeometry(
    sStart,
    sEnd,
    step,
    localXCenter - halfW,
    localXCenter + halfW,
    yTop - h,
    yTop,
    0.2,
    false,
  );
}

interface TrafficActor {
  rig: TrafficVehicleRig;
  s: number;
  laneX: number;
  speed: number;
  dir: 1 | -1;
}

interface AtmospherePreset {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunDir: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  exposure: number;
  windowEmissive: number;
  streetLightEmissive: number;
  stationLedEmissive: number;
  stationLightIntensity: number;
  headlightIntensity: number;
  carLightEmissive: number;
  interiorLightIntensity: number;
  tempC: number;
}

const ATMOSPHERE: Record<TimeOfDay, AtmospherePreset> = {
  day: {
    skyTop: new THREE.Color('#6ca0c9'),
    skyHorizon: new THREE.Color('#d8e4ec'),
    fogColor: new THREE.Color('#cfdce5'),
    fogDensity: 0.00175,
    sunColor: new THREE.Color('#fff5e4'),
    sunIntensity: 2.35,
    sunDir: new THREE.Vector3(0.55, 0.72, 0.42),
    hemiSky: new THREE.Color('#b6d4ec'),
    hemiGround: new THREE.Color('#6f685a'),
    hemiIntensity: 1.05,
    exposure: 1.05,
    windowEmissive: 0.0,
    streetLightEmissive: 0.05,
    stationLedEmissive: 0.45,
    stationLightIntensity: 0.0,
    headlightIntensity: 0.0,
    carLightEmissive: 0.12,
    interiorLightIntensity: 0.45,
    tempC: 28,
  },
  sunset: {
    skyTop: new THREE.Color('#3f486e'),
    skyHorizon: new THREE.Color('#e88a54'),
    fogColor: new THREE.Color('#d68b66'),
    fogDensity: 0.00215,
    sunColor: new THREE.Color('#ff9d57'),
    sunIntensity: 1.9,
    sunDir: new THREE.Vector3(-0.78, 0.22, -0.35),
    hemiSky: new THREE.Color('#cf8e76'),
    hemiGround: new THREE.Color('#423638'),
    hemiIntensity: 0.78,
    exposure: 1.02,
    windowEmissive: 1.25,
    streetLightEmissive: 1.8,
    stationLedEmissive: 1.55,
    stationLightIntensity: 14.0,
    headlightIntensity: 48.0,
    carLightEmissive: 2.1,
    interiorLightIntensity: 1.6,
    tempC: 24,
  },
  night: {
    skyTop: new THREE.Color('#09101f'),
    skyHorizon: new THREE.Color('#1c2a42'),
    fogColor: new THREE.Color('#172336'),
    fogDensity: 0.00225,
    sunColor: new THREE.Color('#7ca3d9'),
    sunIntensity: 0.58,
    sunDir: new THREE.Vector3(-0.45, 0.68, 0.48),
    hemiSky: new THREE.Color('#273b5c'),
    hemiGround: new THREE.Color('#141821'),
    hemiIntensity: 0.55,
    exposure: 1.18,
    windowEmissive: 2.35,
    streetLightEmissive: 3.6,
    stationLedEmissive: 2.45,
    stationLightIntensity: 34.0,
    headlightIntensity: 150.0,
    carLightEmissive: 3.4,
    interiorLightIntensity: 2.75,
    tempC: 21,
  },
};

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _localEye = new THREE.Vector3();
const _localLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export class DhakaMetroEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudState) => void;
  private onTripComplete: (summary: TripSummary) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: TexturePack;
  private audio = new MetroAudio();

  // Dynamic atmosphere
  private skyMat!: THREE.ShaderMaterial;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fog!: THREE.FogExp2;
  private buildingMaterials: THREE.MeshStandardMaterial[] = [];
  private skylineMaterial: THREE.MeshStandardMaterial | null = null;
  private streetLampMat!: THREE.MeshStandardMaterial;
  private streetPoolLights: THREE.PointLight[] = [];

  // Train & world entities
  private playerCars: MetroCarRig[] = [];
  private aiCars: MetroCarRig[] = [];
  private aiS = 2400;
  private stations: StationRig[] = [];
  private signals: Array<{ def: (typeof SIGNALS)[number]; rig: SignalRig; passedRed: boolean }> = [];
  private traffic: TrafficActor[] = [];

  // Simulation state
  private phase: AppPhase = 'login';
  private direction: RouteDirection = 'uttara-motijheel';
  private timeOfDay: TimeOfDay = 'day';
  private autoCycleTime = false;
  private atmosphereBlend = {
    skyTop: ATMOSPHERE.day.skyTop.clone(),
    skyHorizon: ATMOSPHERE.day.skyHorizon.clone(),
    fogColor: ATMOSPHERE.day.fogColor.clone(),
    sunColor: ATMOSPHERE.day.sunColor.clone(),
    hemiSky: ATMOSPHERE.day.hemiSky.clone(),
    hemiGround: ATMOSPHERE.day.hemiGround.clone(),
    sunDir: ATMOSPHERE.day.sunDir.clone(),
    fogDensity: ATMOSPHERE.day.fogDensity,
    sunIntensity: ATMOSPHERE.day.sunIntensity,
    hemiIntensity: ATMOSPHERE.day.hemiIntensity,
    exposure: ATMOSPHERE.day.exposure,
    windowEmissive: ATMOSPHERE.day.windowEmissive,
    streetLightEmissive: ATMOSPHERE.day.streetLightEmissive,
    stationLedEmissive: ATMOSPHERE.day.stationLedEmissive,
    stationLightIntensity: ATMOSPHERE.day.stationLightIntensity,
    headlightIntensity: ATMOSPHERE.day.headlightIntensity,
    carLightEmissive: ATMOSPHERE.day.carLightEmissive,
    interiorLightIntensity: ATMOSPHERE.day.interiorLightIntensity,
  };
  private dayClockMinutes = 9 * 60 + 42; // 09:42 AM start matching Ref Image 6

  private cameraMode: CameraMode = 1;
  private camOrbitYaw = 0;
  private camOrbitPitch = 0;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private cameraInitialized = false;
  private shakeTime = 0;
  private shakeAmp = 0;
  private quality: GraphicsQuality = 'medium';

  // Train physics & gameplay
  private trainS = 160;
  private velocityMs = 0; // m/s
  private throttle = 0;
  private brake = 0;
  private emergencyBrake = false;
  private hornActive = false;
  private doors: DoorState = 'closed';
  private doorProgress = 0; // 0..1
  private currentStationIdx = 0; // index in ordered route stops
  private servedStations = new Set<number>();
  private boardingProgress = 0;
  private departureCountdown = 0;
  private autoOpenTimer = 0;
  private score = 200;
  private passengerSatisfaction = 92;
  private smoothStops = 0;
  private redSignalViolations = 0;
  private overspeedSeconds = 0;
  private tripElapsedSeconds = 0;
  private maxBrakeDuringApproach = 0;
  private statusMessage: string | null = null;
  private statusMessageTimer = 0;
  private currentSignal: SignalAspect = 'green';
  private speedLimitKmh = 90;
  private tripSummary: TripSummary | null = null;

  // Input tracking
  private heldKeys = new Set<string>();
  private frameId = 0;
  private lastFrameTime = 0;
  private hudEmitAccum = 0;
  private strapSway = 0;
  private strapVel = 0;
  private loginOrbitAngle = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: HudState) => void,
    onTripComplete: (summary: TripSummary) => void,
    initialTime: TimeOfDay,
    initialQuality: GraphicsQuality,
    initialMuted: boolean,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onTripComplete = onTripComplete;
    this.timeOfDay = initialTime;
    this.quality = initialQuality;
    this.audio.setMuted(initialMuted);

    // Detect software WebGL strictly for rendering cost / pacing
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.renderer = new THREE.WebGLRenderer({ antialias: false });
    }
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      Math.max(1, container.clientHeight || window.innerHeight),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyPixelRatio();

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(ATMOSPHERE.day.fogColor.getHex(), ATMOSPHERE.day.fogDensity);
    this.scene.fog = this.fog;

    // Studio environment map for crisp steel/glass/painted reflections on every device
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch {
      // Fallback: continue without PMREM if driver rejects it
    }

    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.25, 1100);

    this.textures = createTexturePack(this.renderer);

    this.setupAtmosphere();
    this.buildWorld();
    this.buildTrains();
    this.snapAtmosphere(initialTime);
    this.setQuality(initialQuality);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Continue if shader pre-compile fails
      }
    }

    this.bindEvents();
    this.resetTripState(this.direction, false);
    // Stage the title/login screen train on the open curved viaduct near a crossover (Ref Image 7!)
    this.trainS = 745;
    this.updateTrainCarTransforms(this.playerCars, this.trainS, TRACK_OFFSET, 1);
    this.lastFrameTime = performance.now();
    this.emitHud();
    this.scheduleNextFrame();
  }

  private applyPixelRatio(): void {
    const cap =
      this.isSoftwareGl
        ? 1.0
        : this.quality === 'low'
          ? 1.0
          : this.quality === 'medium'
            ? 1.5
            : Math.min(window.devicePixelRatio || 1, 2.0);
    this.renderer.setPixelRatio(cap);
  }

  private setupAtmosphere(): void {
    // Procedural gradient sky dome
    const skyGeo = new THREE.SphereGeometry(950, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: ATMOSPHERE.day.skyTop.clone() },
        horizonColor: { value: ATMOSPHERE.day.skyHorizon.clone() },
        sunDir: { value: ATMOSPHERE.day.sunDir.clone().normalize() },
        sunColor: { value: ATMOSPHERE.day.sunColor.clone() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = position;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, topColor, pow(h, 0.58));
          float sunGlow = pow(max(dot(dir, normalize(sunDir)), 0.0), 18.0);
          col += sunColor * sunGlow * 0.25;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    skyDome.name = 'skyDome';
    this.scene.add(skyDome);

    this.hemiLight = new THREE.HemisphereLight(
      ATMOSPHERE.day.hemiSky,
      ATMOSPHERE.day.hemiGround,
      ATMOSPHERE.day.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(
      ATMOSPHERE.day.sunColor,
      ATMOSPHERE.day.sunIntensity,
    );
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const d = 58;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Streetlights glow brightly at Sunset/Night via emissive PBR heads (keeps active light count at 4)
  }

  private buildWorld(): void {
    const rand = seededRand(2026);

    // 1. Wide Dhaka ground plane extending well beyond horizon fog
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(2400, 5200),
      new THREE.MeshStandardMaterial({
        map: this.textures.grass,
        roughness: 0.96,
        metalness: 0.0,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(18, -0.06, -TRACK_LENGTH * 0.5);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Shared materials
    const concreteMat = new THREE.MeshStandardMaterial({
      map: this.textures.concrete,
      bumpMap: this.textures.concreteBump,
      bumpScale: 0.02,
      roughness: 0.88,
      metalness: 0.02,
    });
    const darkConcreteMat = new THREE.MeshStandardMaterial({
      color: 0x9b958c,
      roughness: 0.9,
      metalness: 0.02,
    });
    const steelRailMat = new THREE.MeshStandardMaterial({
      color: 0x6f6862,
      roughness: 0.42,
      metalness: 0.82,
    });
    const catenaryPoleMat = new THREE.MeshStandardMaterial({
      color: 0x8f989e,
      roughness: 0.48,
      metalness: 0.68,
    });
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x1d2022 });
    const asphaltMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphalt,
      roughness: 0.88,
      metalness: 0.04,
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0xaba59b,
      roughness: 0.92,
    });

    // 2. Curved Two-Way City Road directly below the elevated viaduct
    const roadGeo = buildRibbonGeometry(
      -80,
      TRACK_LENGTH + 120,
      16,
      -ROAD_HALF_WIDTH,
      ROAD_HALF_WIDTH,
      0,
      0.02,
      0.032,
      false,
    );
    const roadMesh = new THREE.Mesh(roadGeo, asphaltMat);
    roadMesh.receiveShadow = true;
    this.scene.add(roadMesh);

    // Sidewalks flanking both sides of the highway
    for (const side of [-1, 1]) {
      const swGeo = buildRibbonGeometry(
        -80,
        TRACK_LENGTH + 120,
        24,
        side === -1 ? -ROAD_HALF_WIDTH - 4.2 : ROAD_HALF_WIDTH,
        side === -1 ? -ROAD_HALF_WIDTH : ROAD_HALF_WIDTH + 4.2,
        0,
        0.18,
        0.04,
        false,
      );
      const swMesh = new THREE.Mesh(swGeo, sidewalkMat);
      swMesh.receiveShadow = true;
      this.scene.add(swMesh);
    }

    // Major crossroads intersections with zebra crossings near each station (Ref Image 4!)
    const interMat = new THREE.MeshStandardMaterial({
      map: this.textures.intersection,
      roughness: 0.85,
    });
    for (const st of STATIONS) {
      const crossS = st.s - 82;
      const f = getTrackFrame(crossS);
      const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(180, 26), asphaltMat);
      crossRoad.rotation.x = -Math.PI / 2;
      crossRoad.rotation.z = -f.yaw;
      crossRoad.position.set(f.x, 0.015, f.z);
      crossRoad.receiveShadow = true;
      this.scene.add(crossRoad);

      const junctionPad = new THREE.Mesh(new THREE.PlaneGeometry(34, 30), interMat);
      junctionPad.rotation.x = -Math.PI / 2;
      junctionPad.rotation.z = -f.yaw;
      junctionPad.position.set(f.x, 0.035, f.z);
      junctionPad.receiveShadow = true;
      this.scene.add(junctionPad);
    }

    // 3. Elevated Concrete Viaduct Deck, Twin Track Plinths, Parapets & Steel Rails
    const deckGeo = buildRibbonGeometry(
      -80,
      TRACK_LENGTH + 120,
      12,
      -PARAPET_OFFSET_X - 0.15,
      PARAPET_OFFSET_X + 0.15,
      DECK_Y - 1.15,
      DECK_Y,
      0.04,
      false,
    );
    const deckMesh = new THREE.Mesh(deckGeo, concreteMat);
    deckMesh.castShadow = true;
    deckMesh.receiveShadow = true;
    this.scene.add(deckMesh);

    // Outer concrete parapet barriers (stopped cleanly at stations so PSD platforms sit flush)
    for (const side of [-1, 1]) {
      const pGeo = buildRibbonGeometry(
        -80,
        TRACK_LENGTH + 120,
        12,
        side * PARAPET_OFFSET_X - 0.2,
        side * PARAPET_OFFSET_X + 0.2,
        DECK_Y,
        DECK_Y + 1.18,
        0.045,
        true,
      );
      const pMesh = new THREE.Mesh(pGeo, concreteMat);
      pMesh.castShadow = true;
      pMesh.receiveShadow = true;
      this.scene.add(pMesh);
    }

    // Center concrete spine walkway between the two tracks
    const spineGeo = buildRibbonGeometry(
      -80,
      TRACK_LENGTH + 120,
      12,
      -0.34,
      0.34,
      DECK_Y,
      DECK_Y + 0.28,
      0.06,
      false,
    );
    this.scene.add(new THREE.Mesh(spineGeo, darkConcreteMat));

    // Track concrete plinth slabs & 4 continuous steel running rails
    for (const tOff of [-TRACK_OFFSET, TRACK_OFFSET]) {
      const plinthGeo = buildRibbonGeometry(
        -80,
        TRACK_LENGTH + 120,
        12,
        tOff - 1.15,
        tOff + 1.15,
        DECK_Y,
        PLINTH_Y,
        0.08,
        false,
      );
      const plinth = new THREE.Mesh(plinthGeo, darkConcreteMat);
      plinth.receiveShadow = true;
      this.scene.add(plinth);

      for (const rOff of [-TRACK_GAUGE / 2, TRACK_GAUGE / 2]) {
        const railGeo = buildRailLineGeometry(
          -80,
          TRACK_LENGTH + 120,
          10,
          tOff + rOff,
          RAIL_TOP_Y,
        );
        this.scene.add(new THREE.Mesh(railGeo, steelRailMat));
      }
    }

    // Double scissor crossover switches (Ref Image 1!)
    for (const cs of CROSSOVERS_S) {
      const f = getTrackFrame(cs);
      const swGroup = new THREE.Group();
      swGroup.position.set(f.x, RAIL_TOP_Y - 0.04, f.z);
      swGroup.rotation.y = f.yaw;

      const xLen = 46;
      const diagLen = Math.hypot(TRACK_OFFSET * 2, xLen);
      const angle = Math.atan2(TRACK_OFFSET * 2, xLen);
      for (const dir of [-1, 1]) {
        for (const rOff of [-TRACK_GAUGE / 2, TRACK_GAUGE / 2]) {
          const rail = new THREE.Mesh(
            new THREE.BoxGeometry(0.085, 0.09, diagLen),
            steelRailMat,
          );
          rail.position.set(rOff * 0.45, 0, 0);
          rail.rotation.y = dir * angle;
          swGroup.add(rail);
        }
      }
      // Concrete crossover sleeper pad
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(6.6, 0.06, xLen + 2),
        darkConcreteMat,
      );
      pad.position.set(0, -0.04, 0);
      swGroup.add(pad);
      this.scene.add(swGroup);
    }

    // Instanced concrete sleepers/ties along both tracks
    const sleeperGeo = new THREE.BoxGeometry(2.1, 0.09, 0.24);
    const sleeperStep = 2.6;
    const sleeperCount = Math.floor((TRACK_LENGTH + 140) / sleeperStep) * 2;
    const sleepers = new THREE.InstancedMesh(sleeperGeo, concreteMat, sleeperCount);
    let slIdx = 0;
    for (let s = -70; s <= TRACK_LENGTH + 70; s += sleeperStep) {
      const f = getTrackFrame(s);
      for (const tOff of [-TRACK_OFFSET, TRACK_OFFSET]) {
        if (slIdx >= sleeperCount) break;
        _dummy.position.set(
          f.x + f.rightX * tOff,
          PLINTH_Y + 0.02,
          f.z + f.rightZ * tOff,
        );
        _dummy.rotation.set(0, f.yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        sleepers.setMatrixAt(slIdx++, _dummy.matrix);
      }
    }
    sleepers.count = slIdx;
    sleepers.instanceMatrix.needsUpdate = true;
    sleepers.computeBoundingSphere();
    this.scene.add(sleepers);

    // Viaduct Flared Support Piers + Catenary Portal Gantries
    const pierLocations: number[] = [];
    for (let s = -48; s <= TRACK_LENGTH + 64; s += 30) {
      if (isNearStation(s, STATION_LENGTH * 0.5 + 4)) continue;
      pierLocations.push(s);
    }
    const pierGeo = new THREE.BoxGeometry(2.2, DECK_Y - 1.1, 2.2);
    const pierCapGeo = new THREE.BoxGeometry(7.2, 0.85, 2.5);
    const piers = new THREE.InstancedMesh(pierGeo, concreteMat, pierLocations.length);
    const pierCaps = new THREE.InstancedMesh(pierCapGeo, concreteMat, pierLocations.length);
    piers.castShadow = !this.isSoftwareGl;
    piers.receiveShadow = true;

    pierLocations.forEach((s, i) => {
      const f = getTrackFrame(s);
      _dummy.position.set(f.x, (DECK_Y - 1.1) * 0.5, f.z);
      _dummy.rotation.set(0, f.yaw, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      piers.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(f.x, DECK_Y - 1.45, f.z);
      _dummy.updateMatrix();
      pierCaps.setMatrixAt(i, _dummy.matrix);
    });
    piers.instanceMatrix.needsUpdate = true;
    pierCaps.instanceMatrix.needsUpdate = true;
    piers.computeBoundingSphere();
    pierCaps.computeBoundingSphere();
    this.scene.add(piers, pierCaps);

    // Overhead Steel Catenary Portal Gantries every 32m (Ref Images 1, 5, 6, 7)
    const gantryPositions: number[] = [];
    for (let s = -40; s <= TRACK_LENGTH + 60; s += 32) {
      if (isNearStation(s, STATION_LENGTH * 0.5 + 2)) continue;
      gantryPositions.push(s);
    }
    const mastGeo = new THREE.BoxGeometry(0.24, 7.2, 0.24);
    const beamGeo = new THREE.BoxGeometry(PARAPET_OFFSET_X * 2 + 0.5, 0.22, 0.2);
    const masts = new THREE.InstancedMesh(mastGeo, catenaryPoleMat, gantryPositions.length * 2);
    const beams = new THREE.InstancedMesh(beamGeo, catenaryPoleMat, gantryPositions.length);
    let mIdx = 0;
    gantryPositions.forEach((s, i) => {
      const f = getTrackFrame(s);
      for (const side of [-1, 1]) {
        _dummy.position.set(
          f.x + f.rightX * (side * PARAPET_OFFSET_X),
          DECK_Y + 3.6,
          f.z + f.rightZ * (side * PARAPET_OFFSET_X),
        );
        _dummy.rotation.set(0, f.yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        masts.setMatrixAt(mIdx++, _dummy.matrix);
      }
      _dummy.position.set(f.x, CATENARY_Y + 0.92, f.z);
      _dummy.rotation.set(0, f.yaw, 0);
      _dummy.updateMatrix();
      beams.setMatrixAt(i, _dummy.matrix);
    });
    masts.instanceMatrix.needsUpdate = true;
    beams.instanceMatrix.needsUpdate = true;
    masts.computeBoundingSphere();
    beams.computeBoundingSphere();
    this.scene.add(masts, beams);

    // Overhead contact wires & messenger wires following the curved tracks
    for (const tOff of [-TRACK_OFFSET, TRACK_OFFSET]) {
      const pts: THREE.Vector3[] = [];
      const topPts: THREE.Vector3[] = [];
      for (let s = -80; s <= TRACK_LENGTH + 120; s += 20) {
        const w = trackToWorld(s, tOff, CATENARY_Y);
        pts.push(new THREE.Vector3(w.x, w.y, w.z));
        topPts.push(new THREE.Vector3(w.x, w.y + 0.65, w.z));
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const topGeo = new THREE.BufferGeometry().setFromPoints(topPts);
      this.scene.add(new THREE.Line(lineGeo, wireMat));
      this.scene.add(new THREE.Line(topGeo, wireMat));
    }

    // 4. Build All 5 Elevated Stations with Canopies, PSDs, Signage & Commuters
    for (const st of STATIONS) {
      const f = getTrackFrame(st.s);
      const rig = buildStation(st, this.textures);
      rig.group.position.set(f.x, 0, f.z);
      rig.group.rotation.y = f.yaw;
      this.scene.add(rig.group);
      this.stations.push(rig);
    }

    // 5. Build 3-Aspect Railway Signal Masts
    for (const sigDef of SIGNALS) {
      const f = getTrackFrame(sigDef.s);
      const rig = buildSignalMast();
      rig.group.position.set(
        f.x + f.rightX * sigDef.localX,
        DECK_Y + 0.1,
        f.z + f.rightZ * sigDef.localX,
      );
      rig.group.rotation.y = f.yaw;
      this.scene.add(rig.group);
      this.signals.push({ def: sigDef, rig, passedRed: false });
    }

    // 6. Streetlights lining both sides of the road below
    const lampPositions: Array<{ x: number; z: number; yaw: number; side: number }> = [];
    for (let s = -40; s <= TRACK_LENGTH + 80; s += 28) {
      if (isNearIntersection(s, 18)) continue;
      const f = getTrackFrame(s);
      for (const side of [-1, 1]) {
        lampPositions.push({
          x: f.x + f.rightX * (side * (ROAD_HALF_WIDTH + 0.6)),
          z: f.z + f.rightZ * (side * (ROAD_HALF_WIDTH + 0.6)),
          yaw: f.yaw,
          side,
        });
      }
    }
    const lampPoleGeo = new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6);
    const lampArmGeo = new THREE.BoxGeometry(2.1, 0.1, 0.1);
    const lampHeadGeo = new THREE.BoxGeometry(0.55, 0.12, 0.28);
    this.streetLampMat = new THREE.MeshStandardMaterial({
      color: 0xffe4b5,
      emissive: 0xffb347,
      emissiveIntensity: 0.1,
      roughness: 0.2,
    });
    const lpMesh = new THREE.InstancedMesh(lampPoleGeo, catenaryPoleMat, lampPositions.length);
    const laMesh = new THREE.InstancedMesh(lampArmGeo, catenaryPoleMat, lampPositions.length);
    const lhMesh = new THREE.InstancedMesh(lampHeadGeo, this.streetLampMat, lampPositions.length);
    lampPositions.forEach((lp, i) => {
      _dummy.position.set(lp.x, 3.1, lp.z);
      _dummy.rotation.set(0, lp.yaw, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      lpMesh.setMatrixAt(i, _dummy.matrix);

      const dir = -lp.side;
      _dummy.position.set(
        lp.x + Math.cos(lp.yaw) * dir * 0.95,
        6.15,
        lp.z - Math.sin(lp.yaw) * dir * 0.95,
      );
      _dummy.updateMatrix();
      laMesh.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(
        lp.x + Math.cos(lp.yaw) * dir * 1.85,
        6.08,
        lp.z - Math.sin(lp.yaw) * dir * 1.85,
      );
      _dummy.updateMatrix();
      lhMesh.setMatrixAt(i, _dummy.matrix);
    });
    lpMesh.instanceMatrix.needsUpdate = true;
    laMesh.instanceMatrix.needsUpdate = true;
    lhMesh.instanceMatrix.needsUpdate = true;
    lpMesh.computeBoundingSphere();
    laMesh.computeBoundingSphere();
    lhMesh.computeBoundingSphere();
    this.scene.add(lpMesh, laMesh, lhMesh);

    // 7. Dense Dhaka Multi-Story Buildings + Rooftop Water Tanks + Lush Trees
    this.buildingMaterials = this.textures.buildings.map(
      (b) =>
        new THREE.MeshStandardMaterial({
          map: b.map,
          emissiveMap: b.emissive,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.0,
          roughness: 0.86,
          metalness: 0.05,
        }),
    );
    const roofParapetMat = new THREE.MeshStandardMaterial({
      color: 0x9c968d,
      roughness: 0.92,
    });
    const tankBlueMat = new THREE.MeshStandardMaterial({
      color: 0x1d5f96,
      roughness: 0.4,
    });
    const awningMat = new THREE.MeshStandardMaterial({
      map: this.textures.shopAwning,
      roughness: 0.8,
    });

    const tankTransforms: THREE.Matrix4[] = [];
    const awningTransforms: THREE.Matrix4[] = [];
    const roofBoxTransforms: THREE.Matrix4[] = [];
    const roofGardenTransforms: THREE.Matrix4[] = [];
    const roofGardenMat = new THREE.MeshStandardMaterial({
      color: 0x3b6e35,
      roughness: 0.9,
    });

    // Collect dense 3-row Dhaka buildings in batches per facade material
    const bldgUnitGeo = new THREE.BoxGeometry(1, 1, 1);
    const bldgBatches: THREE.Matrix4[][] = this.buildingMaterials.map(() => []);

    for (let s = -40; s <= TRACK_LENGTH + 80; s += 24) {
      if (isNearIntersection(s, 17)) continue;
      const district = getDistrictAt(s);
      const f = getTrackFrame(s);

      for (const side of [-1, 1]) {
        // Skip first row occasionally in Uttara outskirts for lush parks & green patches
        const outskirtPark = district === 'outskirts' && rand() < 0.28;
        const rows = outskirtPark ? [1, 2] : [0, 1, 2];
        for (const row of rows) {
          const w = 13 + rand() * 11;
          const d = 14 + rand() * 10;
          const distFromTrack =
            row === 0
              ? 22 + w * 0.5 + rand() * 3.0
              : row === 1
                ? 44 + w * 0.5 + rand() * 10
                : 70 + w * 0.5 + rand() * 18;
          const localX = side * distFromTrack;

          let h = 11 + rand() * 15;
          if (district === 'residential') h = 13 + rand() * 20;
          else if (district === 'civic') h = 16 + rand() * 22;
          else if (district === 'commercial') h = 20 + rand() * 32;
          else if (district === 'cbd') h = 24 + rand() * 40;
          if (row === 2) h *= 1.15 + rand() * 0.25;

          const pickStyle =
            (district === 'commercial' || district === 'cbd') && rand() < 0.38
              ? 4 // Modern glass office
              : Math.floor(rand() * this.buildingMaterials.length);

          const wx = f.x + f.rightX * localX;
          const wz = f.z + f.rightZ * localX;
          const rotY = f.yaw + (rand() - 0.5) * 0.08;

          _dummy.position.set(wx, h * 0.5, wz);
          _dummy.rotation.set(0, rotY, 0);
          _dummy.scale.set(w, h, d);
          _dummy.updateMatrix();
          bldgBatches[pickStyle].push(_dummy.matrix.clone());

          // Rooftop stair bulkhead, rooftop garden greenery & iconic blue Dhaka water tanks
          if (pickStyle !== 4) {
            _dummy.position.set(wx, h + 1.15, wz);
            _dummy.scale.set(w * 0.32, 2.3, d * 0.3);
            _dummy.updateMatrix();
            roofBoxTransforms.push(_dummy.matrix.clone());

            if (row < 2 && rand() < 0.42) {
              _dummy.position.set(wx, h + 0.24, wz);
              _dummy.scale.set(w * 0.84, 0.38, d * 0.84);
              _dummy.updateMatrix();
              roofGardenTransforms.push(_dummy.matrix.clone());
            }

            if (row < 2) {
              const numTanks = rand() < 0.72 ? 2 : 1;
              for (let t = 0; t < numTanks; t++) {
                const ox = (t - 0.5) * 2.1 + (rand() - 0.5) * 1.4;
                const oz = (rand() - 0.5) * (d * 0.45);
                _dummy.position.set(
                  wx + f.rightX * ox - f.tangentX * oz,
                  h + 0.85,
                  wz + f.rightZ * ox - f.tangentZ * oz,
                );
                _dummy.scale.set(1, 1, 1);
                _dummy.updateMatrix();
                tankTransforms.push(_dummy.matrix.clone());
              }
            }
          }

          // Colorful ground-floor shop awnings on front row facing the road
          if (row === 0) {
            const ax = wx - f.rightX * side * (w * 0.5 + 1.1);
            const az = wz - f.rightZ * side * (w * 0.5 + 1.1);
            _dummy.position.set(ax, 3.35, az);
            _dummy.rotation.set(0, rotY, side * 0.25);
            _dummy.scale.set(2.4, 0.14, d * 0.78);
            _dummy.updateMatrix();
            awningTransforms.push(_dummy.matrix.clone());
          }
        }
      }
    }

    bldgBatches.forEach((list, idx) => {
      if (list.length === 0) return;
      const im = new THREE.InstancedMesh(bldgUnitGeo, this.buildingMaterials[idx], list.length);
      im.castShadow = !this.isSoftwareGl;
      im.receiveShadow = true;
      list.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      this.scene.add(im);
    });

    if (roofBoxTransforms.length > 0) {
      const rbIm = new THREE.InstancedMesh(bldgUnitGeo, roofParapetMat, roofBoxTransforms.length);
      roofBoxTransforms.forEach((m, i) => rbIm.setMatrixAt(i, m));
      rbIm.instanceMatrix.needsUpdate = true;
      rbIm.computeBoundingSphere();
      this.scene.add(rbIm);
    }

    if (roofGardenTransforms.length > 0) {
      const rgIm = new THREE.InstancedMesh(bldgUnitGeo, roofGardenMat, roofGardenTransforms.length);
      roofGardenTransforms.forEach((m, i) => rgIm.setMatrixAt(i, m));
      rgIm.instanceMatrix.needsUpdate = true;
      rgIm.computeBoundingSphere();
      this.scene.add(rgIm);
    }

    if (tankTransforms.length > 0) {
      const tankGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.5, 10);
      const tIm = new THREE.InstancedMesh(tankGeo, tankBlueMat, tankTransforms.length);
      tankTransforms.forEach((m, i) => tIm.setMatrixAt(i, m));
      tIm.instanceMatrix.needsUpdate = true;
      tIm.computeBoundingSphere();
      this.scene.add(tIm);
    }

    if (awningTransforms.length > 0) {
      const awIm = new THREE.InstancedMesh(bldgUnitGeo, awningMat, awningTransforms.length);
      awningTransforms.forEach((m, i) => awIm.setMatrixAt(i, m));
      awIm.instanceMatrix.needsUpdate = true;
      awIm.computeBoundingSphere();
      this.scene.add(awIm);
    }

    // Expanded distant Dhaka skyline with warmly glowing night windows fading into horizon fog
    const skyBoxGeo = new THREE.BoxGeometry(24, 1, 24);
    this.skylineMaterial = new THREE.MeshStandardMaterial({
      color: 0x9aa5b0,
      emissiveMap: this.textures.skylineEmissive,
      emissive: new THREE.Color(0xffdfa3),
      emissiveIntensity: 0.0,
      roughness: 0.9,
      metalness: 0.06,
    });
    const farCount = 220;
    const farIm = new THREE.InstancedMesh(skyBoxGeo, this.skylineMaterial, farCount);
    for (let i = 0; i < farCount; i++) {
      const s = -160 + rand() * (TRACK_LENGTH + 380);
      const f = getTrackFrame(s);
      const side = rand() > 0.5 ? 1 : -1;
      const dist = 104 + rand() * 195;
      const h = 24 + rand() * 76;
      _dummy.position.set(f.x + f.rightX * side * dist, h * 0.5, f.z + f.rightZ * side * dist);
      _dummy.rotation.set(0, f.yaw + (rand() - 0.5) * 0.25, 0);
      _dummy.scale.set(0.75 + rand() * 1.25, h, 0.75 + rand() * 1.25);
      _dummy.updateMatrix();
      farIm.setMatrixAt(i, _dummy.matrix);
    }
    farIm.instanceMatrix.needsUpdate = true;
    farIm.computeBoundingSphere();
    this.scene.add(farIm);

    // Dense lush tropical Dhaka roadside trees & outskirt park groves (InstancedMesh!)
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 4.2, 6);
    const crownGeo = new THREE.DodecahedronGeometry(2.85, 1);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.92 });
    const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });

    const treeTransforms: Array<{ tx: number; tz: number; s: number; tint: THREE.Color }> = [];
    const treeShades = [0x3b632e, 0x4b7537, 0x2f5425, 0x587d39, 0x3f6b3c, 0x32612b];
    for (let s = -40; s <= TRACK_LENGTH + 90; s += 11) {
      if (isNearIntersection(s, 13)) continue;
      const district = getDistrictAt(s);
      const density = district === 'outskirts' ? 3 : 2;
      const f = getTrackFrame(s);
      for (const side of [-1, 1]) {
        for (let k = 0; k < density; k++) {
          if (rand() < 0.22 && k > 0) continue;
          const dist =
            k === 0
              ? ROAD_HALF_WIDTH + 2.5 + rand() * 2.3
              : 23 + rand() * 26;
          if (isNearStation(s, 62) && dist < 24) continue;
          treeTransforms.push({
            tx: f.x + f.rightX * side * dist,
            tz: f.z + f.rightZ * side * dist,
            s: 0.78 + rand() * 0.65,
            tint: _color.setHex(treeShades[Math.floor(rand() * treeShades.length)]).clone(),
          });
        }
      }
    }

    const trunksIm = new THREE.InstancedMesh(trunkGeo, trunkMat, treeTransforms.length);
    const crownsIm = new THREE.InstancedMesh(crownGeo, crownMat, treeTransforms.length * 2);
    crownsIm.castShadow = !this.isSoftwareGl;
    let cIdx = 0;
    treeTransforms.forEach((tr, i) => {
      _dummy.position.set(tr.tx, 2.1 * tr.s, tr.tz);
      _dummy.rotation.set(0, i * 1.1, 0);
      _dummy.scale.set(tr.s, tr.s, tr.s);
      _dummy.updateMatrix();
      trunksIm.setMatrixAt(i, _dummy.matrix);

      // Lower lush foliage cluster
      _dummy.position.set(tr.tx, 4.9 * tr.s, tr.tz);
      _dummy.scale.set(tr.s * 1.18, tr.s * 0.88, tr.s * 1.18);
      _dummy.updateMatrix();
      crownsIm.setMatrixAt(cIdx, _dummy.matrix);
      crownsIm.setColorAt(cIdx, tr.tint);
      cIdx++;

      // Upper offset crown tuft for organic silhouette
      _dummy.position.set(tr.tx + 0.65 * tr.s, 6.2 * tr.s, tr.tz - 0.55 * tr.s);
      _dummy.scale.set(tr.s * 0.85, tr.s * 0.74, tr.s * 0.85);
      _dummy.updateMatrix();
      crownsIm.setMatrixAt(cIdx, _dummy.matrix);
      crownsIm.setColorAt(cIdx, tr.tint);
      cIdx++;
    });
    trunksIm.instanceMatrix.needsUpdate = true;
    crownsIm.instanceMatrix.needsUpdate = true;
    if (crownsIm.instanceColor) crownsIm.instanceColor.needsUpdate = true;
    trunksIm.computeBoundingSphere();
    crownsIm.computeBoundingSphere();
    this.scene.add(trunksIm, crownsIm);

    // Tall Dhaka coconut & royal palm trees lining avenues & Uttara parks
    const palmPositions: Array<{ px: number; pz: number; h: number }> = [];
    for (let s = -20; s <= TRACK_LENGTH + 60; s += 38) {
      if (isNearIntersection(s, 16) || isNearStation(s, 64)) continue;
      const f = getTrackFrame(s);
      const district = getDistrictAt(s);
      for (const side of [-1, 1]) {
        if (district !== 'outskirts' && rand() < 0.45) continue;
        const dist = ROAD_HALF_WIDTH + 3.4 + rand() * 5.2;
        palmPositions.push({
          px: f.x + f.rightX * side * dist,
          pz: f.z + f.rightZ * side * dist,
          h: 9.5 + rand() * 4.5,
        });
      }
    }
    if (palmPositions.length > 0) {
      const palmTrunkGeo = new THREE.CylinderGeometry(0.14, 0.28, 1, 6);
      const palmFrondGeo = new THREE.BoxGeometry(0.55, 0.1, 3.8);
      const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b5843, roughness: 0.94 });
      const palmFrondMat = new THREE.MeshStandardMaterial({ color: 0x2e662b, roughness: 0.82 });
      const pTrunksIm = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmPositions.length);
      const pFrondsIm = new THREE.InstancedMesh(palmFrondGeo, palmFrondMat, palmPositions.length * 6);
      let pfIdx = 0;
      palmPositions.forEach((pp, i) => {
        _dummy.position.set(pp.px, pp.h * 0.5, pp.pz);
        _dummy.rotation.set((rand() - 0.5) * 0.08, i * 0.9, (rand() - 0.5) * 0.08);
        _dummy.scale.set(1, pp.h, 1);
        _dummy.updateMatrix();
        pTrunksIm.setMatrixAt(i, _dummy.matrix);

        for (let fi = 0; fi < 6; fi++) {
          const ang = (fi / 6) * Math.PI * 2 + i * 0.4;
          _dummy.position.set(
            pp.px + Math.sin(ang) * 1.45,
            pp.h - 0.15,
            pp.pz + Math.cos(ang) * 1.45,
          );
          _dummy.rotation.set(0.32, ang, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          pFrondsIm.setMatrixAt(pfIdx++, _dummy.matrix);
        }
      });
      pTrunksIm.instanceMatrix.needsUpdate = true;
      pFrondsIm.instanceMatrix.needsUpdate = true;
      pTrunksIm.computeBoundingSphere();
      pFrondsIm.computeBoundingSphere();
      this.scene.add(pTrunksIm, pFrondsIm);
    }

    // 8. High-Density Animated Dhaka Road Traffic below the viaduct (Buses, Trucks, Cars, Taxis, CNGs, Rickshaws)
    const types: RoadVehicleType[] = [
      'bus',
      'car',
      'cng',
      'rickshaw',
      'taxi',
      'truck',
      'car',
      'cng',
      'bus',
      'taxi',
      'rickshaw',
      'car',
    ];
    const totalVehicles = 160;
    const laneRight = [4.2, 8.2, 11.8];
    const laneLeft = [-4.2, -8.2, -11.8];
    for (let i = 0; i < totalVehicles; i++) {
      const type = types[i % types.length];
      const rig = buildRoadVehicle(type, 1000 + i * 29, this.textures.contactShadow);
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const laneBucket = Math.floor(i / 2) % 3;
      const laneX = dir === 1 ? laneRight[laneBucket] : laneLeft[laneBucket];
      // Evenly stagger vehicles down each lane so Dhaka traffic feels bustling without bunching
      const slotInLane = Math.floor(i / 6);
      const perLaneCount = Math.ceil(totalVehicles / 6);
      const baseS = (slotInLane / perLaneCount) * TRACK_LENGTH;
      const jitter = (rand() - 0.5) * 42;
      const s = THREE.MathUtils.euclideanModulo(baseS + jitter, TRACK_LENGTH);
      const speed =
        type === 'bus'
          ? 7.8 + rand() * 3.8
          : type === 'truck'
            ? 6.6 + rand() * 2.8
            : type === 'car' || type === 'taxi'
              ? 10.5 + rand() * 5.8
              : type === 'cng'
                ? 7.4 + rand() * 4.0
                : 3.4 + rand() * 1.9;
      rig.group.visible =
        this.quality === 'high' ? true : this.quality === 'medium' ? i < 115 : i < 72;
      this.scene.add(rig.group);
      this.traffic.push({
        rig,
        s,
        laneX,
        speed,
        dir,
      });
    }
  }

  private buildTrains(): void {
    const destKey =
      this.direction === 'uttara-motijheel' ? 'MOTIJHEEL' : 'UTTARA NORTH';

    // Player 4-car Dhaka MRT train
    for (let i = 0; i < TRAIN_NUM_CARS; i++) {
      const car = buildMetroCar({
        carIndex: i,
        isFrontCab: i === 0,
        isRearCab: i === TRAIN_NUM_CARS - 1,
        hasPantograph: i === 1 || i === 2,
        detailedInterior: i === 0 || i === 1,
        textures: this.textures,
        destinationKey: destKey,
      });
      this.scene.add(car.group);
      this.playerCars.push(car);
    }

    // Opposite-track oncoming AI 4-car Dhaka MRT train
    const aiDestKey =
      this.direction === 'uttara-motijheel' ? 'UTTARA NORTH' : 'MOTIJHEEL';
    for (let i = 0; i < TRAIN_NUM_CARS; i++) {
      const car = buildMetroCar({
        carIndex: 10 + i,
        isFrontCab: i === 0,
        isRearCab: i === TRAIN_NUM_CARS - 1,
        hasPantograph: i === 1 || i === 2,
        detailedInterior: false,
        textures: this.textures,
        destinationKey: aiDestKey,
      });
      this.scene.add(car.group);
      this.aiCars.push(car);
    }
  }

  private getOrderedStations() {
    return this.direction === 'uttara-motijheel'
      ? STATIONS
      : [...STATIONS].reverse();
  }

  private updateTrainCarTransforms(
    cars: MetroCarRig[],
    leadS: number,
    trackLocalX: number,
    forwardDir: 1 | -1,
  ): void {
    for (let i = 0; i < cars.length; i++) {
      const carS = leadS - forwardDir * (i * TRAIN_CAR_PITCH + 8.8);
      const f = getTrackFrame(carS);
      const car = cars[i];
      car.group.position.set(
        f.x + f.rightX * trackLocalX,
        RAIL_TOP_Y,
        f.z + f.rightZ * trackLocalX,
      );
      car.group.rotation.y = forwardDir === 1 ? f.yaw : f.yaw + Math.PI;
    }
  }

  private updateDestinationTexture(): void {
    const destKey =
      this.direction === 'uttara-motijheel' ? 'MOTIJHEEL' : 'UTTARA NORTH';
    const tex =
      this.textures.ledDestinations[destKey] ??
      this.textures.ledDestinations.MOTIJHEEL;
    const mesh = this.playerCars[0]?.destinationMesh;
    if (mesh) {
      (mesh.material as THREE.MeshBasicMaterial).map = tex;
      (mesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
    }
  }

  public startDriving(direction: RouteDirection, timeOfDay: TimeOfDay): void {
    this.audio.unlock();
    this.direction = direction;
    this.setTimeOfDay(timeOfDay);
    this.resetTripState(direction, true);
    this.phase = 'playing';
    this.cameraInitialized = false;
    this.emitHud();
  }

  public resetTripState(direction: RouteDirection, startPlaying = true): void {
    this.direction = direction;
    this.updateDestinationTexture();
    const ordered = this.getOrderedStations();
    const forwardDir = direction === 'uttara-motijheel' ? 1 : -1;
    // Start nicely docked inside the origin station!
    this.trainS = ordered[0].s + forwardDir * 35;
    this.velocityMs = 0;
    this.throttle = 0;
    this.brake = 0;
    this.emergencyBrake = false;
    this.hornActive = false;
    this.doors = 'closed';
    this.doorProgress = 0;
    this.currentStationIdx = 0;
    this.servedStations.clear();
    this.servedStations.add(0); // Player starts ready to depart origin station!
    this.boardingProgress = 100;
    this.departureCountdown = 0;
    this.autoOpenTimer = 0;
    this.score = 200;
    this.passengerSatisfaction = 92;
    this.smoothStops = 0;
    this.redSignalViolations = 0;
    this.overspeedSeconds = 0;
    this.tripElapsedSeconds = 0;
    this.maxBrakeDuringApproach = 0;
    this.tripSummary = null;
    this.signals.forEach((sg) => {
      sg.passedRed = false;
      sg.rig.setAspect('green');
    });
    this.setStatusMessage(`Ready at ${ordered[0].name}. Apply throttle (W) to depart.`);
    this.cameraInitialized = false;
    this.camOrbitYaw = 0;
    this.camOrbitPitch = 0;
    if (startPlaying) this.phase = 'playing';
    this.updateTrainCarTransforms(
      this.playerCars,
      this.trainS,
      TRACK_OFFSET,
      forwardDir,
    );
    this.emitHud();
  }

  public setPhase(phase: AppPhase): void {
    this.phase = phase;
    if (phase === 'paused') {
      this.heldKeys.clear();
      this.hornActive = false;
    }
    this.emitHud();
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.camOrbitYaw = 0;
    this.camOrbitPitch = 0;
    this.emitHud();
  }

  public setTimeOfDay(tod: TimeOfDay): void {
    this.timeOfDay = tod;
    if (tod === 'day') this.dayClockMinutes = 9 * 60 + 42;
    else if (tod === 'sunset') this.dayClockMinutes = 17 * 60 + 48;
    else this.dayClockMinutes = 20 * 60 + 18;
    this.emitHud();
  }

  public setAutoCycleTime(enabled: boolean): void {
    this.autoCycleTime = enabled;
    this.emitHud();
  }

  public setQuality(q: GraphicsQuality): void {
    this.quality = q;
    this.applyPixelRatio();
    if (!this.isSoftwareGl) {
      const sz = q === 'low' ? 512 : q === 'medium' ? 1024 : 2048;
      this.sunLight.shadow.mapSize.set(sz, sz);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    // Scale visible road vehicles smoothly by graphics quality
    this.traffic.forEach((t, idx) => {
      t.rig.group.visible = q === 'high' ? true : q === 'medium' ? idx < 115 : idx < 72;
    });
    this.emitHud();
  }

  public setMuted(muted: boolean): void {
    this.audio.unlock();
    this.audio.setMuted(muted);
    this.emitHud();
  }

  public setThrottle(val: number): void {
    this.audio.unlock();
    const clamped = Math.max(0, Math.min(1, val));
    if (clamped > 0 && (this.doors !== 'closed' || this.doorProgress > 0.05)) {
      if (this.boardingProgress >= 100 || this.departureCountdown <= 0) {
        this.closeDoors();
      } else {
        this.setStatusMessage('Please wait for passenger boarding to finish');
        return;
      }
    }
    if (clamped > 0.05) {
      this.emergencyBrake = false;
      this.brake = 0;
    }
    this.throttle = clamped;
  }

  public setBrake(val: number): void {
    this.audio.unlock();
    const clamped = Math.max(0, Math.min(1, val));
    if (clamped > 0.05) this.throttle = 0;
    this.brake = clamped;
  }

  public toggleEmergencyBrake(): void {
    this.audio.unlock();
    this.emergencyBrake = !this.emergencyBrake;
    if (this.emergencyBrake) {
      this.throttle = 0;
      this.brake = 1;
      this.audio.playEmergencyBrakeChime();
      this.triggerShake(0.32, 0.14);
      this.setStatusMessage('Emergency Brake Engaged');
    } else {
      this.brake = 0;
      this.audio.playAirRelease(0.2);
      this.setStatusMessage('Emergency Brake Released');
    }
    this.emitHud();
  }

  public setHorn(active: boolean): void {
    this.audio.unlock();
    this.hornActive = active;
  }

  public toggleDoors(): void {
    this.audio.unlock();
    const speedKmh = Math.abs(this.velocityMs * 3.6);
    if (speedKmh > 1.2) {
      this.setStatusMessage('Stop inside a station before opening doors');
      return;
    }
    const ordered = this.getOrderedStations();
    const forwardDir = this.direction === 'uttara-motijheel' ? 1 : -1;
    const trainCenterS = this.trainS - forwardDir * 35;
    let dockedIdx = -1;
    for (let i = 0; i < ordered.length; i++) {
      if (Math.abs(trainCenterS - ordered[i].s) <= 28) {
        dockedIdx = i;
        break;
      }
    }
    if (dockedIdx === -1) {
      this.setStatusMessage('Align with a station platform to open doors');
      return;
    }

    if (this.doors === 'closed' || this.doors === 'closing') {
      this.openDoors(dockedIdx);
    } else {
      this.closeDoors();
    }
  }

  private openDoors(stationOrderIdx: number): void {
    const ordered = this.getOrderedStations();
    const st = ordered[stationOrderIdx];
    this.doors = 'opening';
    this.audio.playDoorChime(true);
    this.throttle = 0;

    if (!this.servedStations.has(stationOrderIdx)) {
      this.servedStations.add(stationOrderIdx);
      this.currentStationIdx = stationOrderIdx;
      this.boardingProgress = 0;
      this.departureCountdown = 14;
      this.audio.playStationChime();

      // Calculate smooth-stop & alignment bonus!
      const forwardDir = this.direction === 'uttara-motijheel' ? 1 : -1;
      const alignError = Math.abs(this.trainS - forwardDir * 35 - st.s);
      const isSmooth = this.maxBrakeDuringApproach < 0.78;
      let bonus = 100;
      if (alignError < 8) bonus += 120;
      else if (alignError < 16) bonus += 60;
      if (isSmooth) {
        bonus += 80;
        this.smoothStops++;
        this.passengerSatisfaction = Math.min(100, this.passengerSatisfaction + 3);
      }
      this.score += bonus;
      this.maxBrakeDuringApproach = 0;
      this.setStatusMessage(
        `${st.name}: +${bonus} pts${isSmooth ? ' (Smooth Stop!)' : ''}`,
      );
    } else {
      this.setStatusMessage(`Doors opening at ${st.name}`);
    }
    this.emitHud();
  }

  private closeDoors(): void {
    if (this.doors === 'closed' || this.doors === 'closing') return;
    this.doors = 'closing';
    this.audio.playDoorChime(false);
    this.emitHud();
  }

  private setStatusMessage(msg: string): void {
    this.statusMessage = msg;
    this.statusMessageTimer = 3.2;
  }

  private triggerShake(duration: number, amp: number): void {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeAmp = Math.max(this.shakeAmp, amp);
  }

  private snapAtmosphere(tod: TimeOfDay): void {
    const p = ATMOSPHERE[tod];
    this.atmosphereBlend.skyTop.copy(p.skyTop);
    this.atmosphereBlend.skyHorizon.copy(p.skyHorizon);
    this.atmosphereBlend.fogColor.copy(p.fogColor);
    this.atmosphereBlend.sunColor.copy(p.sunColor);
    this.atmosphereBlend.hemiSky.copy(p.hemiSky);
    this.atmosphereBlend.hemiGround.copy(p.hemiGround);
    this.atmosphereBlend.sunDir.copy(p.sunDir);
    this.atmosphereBlend.fogDensity = p.fogDensity;
    this.atmosphereBlend.sunIntensity = p.sunIntensity;
    this.atmosphereBlend.hemiIntensity = p.hemiIntensity;
    this.atmosphereBlend.exposure = p.exposure;
    this.atmosphereBlend.windowEmissive = p.windowEmissive;
    this.atmosphereBlend.streetLightEmissive = p.streetLightEmissive;
    this.atmosphereBlend.stationLedEmissive = p.stationLedEmissive;
    this.atmosphereBlend.stationLightIntensity = p.stationLightIntensity;
    this.atmosphereBlend.headlightIntensity = p.headlightIntensity;
    this.atmosphereBlend.carLightEmissive = p.carLightEmissive;
    this.atmosphereBlend.interiorLightIntensity = p.interiorLightIntensity;
    this.applyAtmosphereToScene();
  }

  private updateAtmosphere(dt: number): void {
    if (this.autoCycleTime && this.phase === 'playing') {
      this.dayClockMinutes = (this.dayClockMinutes + dt * 4.5) % 1440;
      const h = this.dayClockMinutes / 60;
      if (h >= 6.5 && h < 16.75) this.timeOfDay = 'day';
      else if (h >= 16.75 && h < 19.25) this.timeOfDay = 'sunset';
      else this.timeOfDay = 'night';
    } else if (this.phase === 'playing') {
      this.dayClockMinutes = (this.dayClockMinutes + dt * 0.25) % 1440;
    }

    const p = ATMOSPHERE[this.timeOfDay];
    const k = 1 - Math.exp(-2.2 * dt);
    const b = this.atmosphereBlend;
    b.skyTop.lerp(p.skyTop, k);
    b.skyHorizon.lerp(p.skyHorizon, k);
    b.fogColor.lerp(p.fogColor, k);
    b.sunColor.lerp(p.sunColor, k);
    b.hemiSky.lerp(p.hemiSky, k);
    b.hemiGround.lerp(p.hemiGround, k);
    b.sunDir.lerp(p.sunDir, k).normalize();
    b.fogDensity = THREE.MathUtils.lerp(b.fogDensity, p.fogDensity, k);
    b.sunIntensity = THREE.MathUtils.lerp(b.sunIntensity, p.sunIntensity, k);
    b.hemiIntensity = THREE.MathUtils.lerp(b.hemiIntensity, p.hemiIntensity, k);
    b.exposure = THREE.MathUtils.lerp(b.exposure, p.exposure, k);
    b.windowEmissive = THREE.MathUtils.lerp(b.windowEmissive, p.windowEmissive, k);
    b.streetLightEmissive = THREE.MathUtils.lerp(b.streetLightEmissive, p.streetLightEmissive, k);
    b.stationLedEmissive = THREE.MathUtils.lerp(b.stationLedEmissive, p.stationLedEmissive, k);
    b.stationLightIntensity = THREE.MathUtils.lerp(
      b.stationLightIntensity,
      p.stationLightIntensity,
      k,
    );
    b.headlightIntensity = THREE.MathUtils.lerp(b.headlightIntensity, p.headlightIntensity, k);
    b.carLightEmissive = THREE.MathUtils.lerp(b.carLightEmissive, p.carLightEmissive, k);
    b.interiorLightIntensity = THREE.MathUtils.lerp(
      b.interiorLightIntensity,
      p.interiorLightIntensity,
      k,
    );
    this.applyAtmosphereToScene();
  }

  private applyAtmosphereToScene(): void {
    const b = this.atmosphereBlend;
    this.skyMat.uniforms.topColor.value.copy(b.skyTop);
    this.skyMat.uniforms.horizonColor.value.copy(b.skyHorizon);
    this.skyMat.uniforms.sunDir.value.copy(b.sunDir);
    this.skyMat.uniforms.sunColor.value.copy(b.sunColor);

    this.fog.color.copy(b.fogColor);
    const qualityFogMul = this.quality === 'low' ? 1.38 : this.quality === 'medium' ? 1.05 : 0.85;
    this.fog.density = b.fogDensity * qualityFogMul;

    this.hemiLight.color.copy(b.hemiSky);
    this.hemiLight.groundColor.copy(b.hemiGround);
    this.hemiLight.intensity = b.hemiIntensity;

    this.sunLight.color.copy(b.sunColor);
    this.sunLight.intensity = b.sunIntensity;
    this.renderer.toneMappingExposure = b.exposure;

    // Follow player train with shadow frustum for razor-sharp local shadows
    const f = getTrackFrame(this.trainS);
    this.sunLight.position.set(
      f.x + b.sunDir.x * 110,
      b.sunDir.y * 110,
      f.z + b.sunDir.z * 110,
    );
    this.sunLight.target.position.set(f.x, DECK_Y, f.z);

    // Building windows, distant glowing skyline, streetlamps, station canopy LEDs
    for (const m of this.buildingMaterials) {
      m.emissiveIntensity = b.windowEmissive;
    }
    if (this.skylineMaterial) {
      this.skylineMaterial.emissiveIntensity = b.windowEmissive * 0.72;
    }
    this.streetLampMat.emissiveIntensity = b.streetLightEmissive;

    // Move pooled sodium streetlamps near train at Night/Sunset
    for (let i = 0; i < this.streetPoolLights.length; i++) {
      const sp = getTrackFrame(this.trainS + (i - 1.5) * 34);
      const pl = this.streetPoolLights[i];
      pl.position.set(sp.x + sp.rightX * 10, 6.2, sp.z + sp.rightZ * 10);
      pl.intensity = b.streetLightEmissive > 0.5 ? b.streetLightEmissive * 9 : 0;
    }

    for (const st of this.stations) {
      st.canopyLedMat.emissiveIntensity = b.stationLedEmissive;
      const close = Math.abs(st.station.s - this.trainS) < 220;
      for (const pl of st.stationLights) {
        pl.intensity = close ? b.stationLightIntensity : 0;
      }
    }

    // Train headlights, interior LED lights & road vehicle headlights
    for (const car of this.playerCars) {
      if (car.headlightSpot) car.headlightSpot.intensity = b.headlightIntensity;
      if (car.headlightMat) car.headlightMat.emissiveIntensity = 1.6 + b.carLightEmissive * 0.6;
      if (car.taillightMat) {
        car.taillightMat.emissiveIntensity =
          1.4 + this.brake * 2.2 + (this.emergencyBrake ? 1.5 : 0);
      }
      car.interiorLedMat.emissiveIntensity = 0.7 + b.interiorLightIntensity * 0.55;
      if (car.interiorLight) car.interiorLight.intensity = b.interiorLightIntensity;
    }
    for (const car of this.aiCars) {
      if (car.headlightSpot) car.headlightSpot.intensity = b.headlightIntensity * 0.4;
      if (car.headlightMat) car.headlightMat.emissiveIntensity = 1.6 + b.carLightEmissive * 0.5;
      if (car.interiorLight) car.interiorLight.intensity = b.interiorLightIntensity * 0.5;
    }
    if (this.traffic.length > 0) {
      this.traffic[0].rig.headlightMat.emissiveIntensity = b.carLightEmissive;
      this.traffic[0].rig.taillightMat.emissiveIntensity = b.carLightEmissive * 0.9;
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.applyPixelRatio();
  };

  private handleBlur = (): void => {
    this.heldKeys.clear();
    this.hornActive = false;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (
      (e.target instanceof HTMLInputElement && e.target.type !== 'range') ||
      e.target instanceof HTMLSelectElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return;
    }

    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'Space'].includes(code)) e.preventDefault();

    this.heldKeys.add(code);
    if (this.phase === 'playing') {
      if (code === 'Digit1') this.setCameraMode(1);
      else if (code === 'Digit2') this.setCameraMode(2);
      else if (code === 'Digit3') this.setCameraMode(3);
      else if (code === 'Digit4') this.setCameraMode(4);
      else if (code === 'Digit5') this.setCameraMode(5);
      else if (code === 'Digit6') this.setCameraMode(6);
      else if (code === 'Digit7') this.setCameraMode(7);
      else if (code === 'KeyO' && !e.repeat) this.toggleDoors();
      else if (code === 'Space' && !e.repeat) this.toggleEmergencyBrake();
      else if (code === 'KeyH') this.setHorn(true);
      else if (code === 'KeyM' && !e.repeat) this.setMuted(!this.audio.isMuted());
      else if (code === 'Escape' && !e.repeat) this.setPhase('paused');
    } else if (this.phase === 'paused' && code === 'Escape' && !e.repeat) {
      this.setPhase('playing');
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
    if (e.code === 'KeyH') this.setHorn(false);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.camOrbitYaw -= dx * 0.0045;
    this.camOrbitPitch = THREE.MathUtils.clamp(
      this.camOrbitPitch + dy * 0.0035,
      -0.38,
      0.55,
    );
  };

  private handlePointerUp = (): void => {
    this.isDragging = false;
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    let sync: WebGLSync | null = null;
    try {
      sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    } catch {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const deadline = performance.now() + 260;
    const poll = () => {
      if (this.disposed) return;
      const timedOut = performance.now() >= deadline;
      let signaled = true;
      try {
        signaled = !sync || gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.UNSIGNALED;
      } catch {
        signaled = true;
      }
      if (!signaled && !timedOut) {
        this.frameId = window.setTimeout(poll, 8);
      } else {
        if (sync) {
          try {
            gl.deleteSync(sync);
          } catch {
            // Ignore cleanup failure
          }
        }
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 8);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (this.phase === 'playing') {
      this.stepSimulation(dt);
    } else if (this.phase === 'login') {
      // Lively background traffic & oncoming train on the Title / Registration Screen!
      this.loginOrbitAngle += dt * 0.14;
      this.stepAmbientWorld(dt);
    }

    this.updateAtmosphere(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  }

  private stepAmbientWorld(dt: number): void {
    // Animate road traffic below
    for (const v of this.traffic) {
      if (!v.rig.group.visible) continue;
      v.s += v.dir * v.speed * dt;
      if (v.s > TRACK_LENGTH + 40) v.s = -40;
      if (v.s < -40) v.s = TRACK_LENGTH + 40;
      const f = getTrackFrame(v.s);
      v.rig.group.position.set(
        f.x + f.rightX * v.laneX,
        ROAD_Y + 0.02,
        f.z + f.rightZ * v.laneX,
      );
      v.rig.group.rotation.y = v.dir === 1 ? f.yaw : f.yaw + Math.PI;
    }

    // Animate oncoming AI Dhaka MRT train along opposite track
    const aiDir: 1 | -1 = this.direction === 'uttara-motijheel' ? -1 : 1;
    this.aiS += aiDir * 17.5 * dt;
    if (this.aiS < -60) this.aiS = TRACK_LENGTH + 60;
    if (this.aiS > TRACK_LENGTH + 60) this.aiS = -60;
    this.updateTrainCarTransforms(this.aiCars, this.aiS, -TRACK_OFFSET, aiDir);
  }

  private stepSimulation(dt: number): void {
    this.stepAmbientWorld(dt);
    this.tripElapsedSeconds += dt;

    if (this.statusMessageTimer > 0) {
      this.statusMessageTimer -= dt;
      if (this.statusMessageTimer <= 0) this.statusMessage = null;
    }

    // Continuous keyboard throttle / brake ramping
    const accelKey = this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp');
    const brakeKey = this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown');

    if (accelKey && !this.emergencyBrake) {
      if (this.doors === 'open' && (this.boardingProgress >= 100 || this.departureCountdown <= 0)) {
        this.closeDoors();
      }
      if (this.doors === 'closed') {
        this.brake = Math.max(0, this.brake - dt * 3.8);
        this.throttle = Math.min(1, this.throttle + dt * 2.2);
      }
    } else if (brakeKey) {
      this.throttle = Math.max(0, this.throttle - dt * 3.8);
      this.brake = Math.min(1, this.brake + dt * 2.8);
    }

    // Force zero throttle while doors aren't completely closed
    if (this.doors !== 'closed') {
      this.throttle = 0;
    }

    // Responsive electric MRT traction physics (punchy start + realistic momentum/braking curve)
    const maxMs = 27.8; // 100 km/h
    const fTrack = getTrackFrame(this.trainS);
    const curveDrag = Math.abs(fTrack.curvature) * 14;
    const launchBoost = this.velocityMs < 8 ? 1.18 : 1.0;
    const tractionAccel =
      this.throttle * 2.95 * launchBoost * (1 - (this.velocityMs / (maxMs * 1.24)) * 0.52);
    const serviceBrakeDecel = this.brake * 3.4;
    const eBrakeDecel = this.emergencyBrake ? 5.4 : 0;
    const rollingDrag = this.velocityMs > 0.05 ? 0.095 + this.velocityMs * 0.009 + curveDrag : 0;

    const netAccel = tractionAccel - serviceBrakeDecel - eBrakeDecel - rollingDrag;
    this.velocityMs = THREE.MathUtils.clamp(this.velocityMs + netAccel * dt, 0, maxMs);
    if (this.velocityMs < 0.04 && this.throttle < 0.05) this.velocityMs = 0;

    if (this.brake > this.maxBrakeDuringApproach && this.velocityMs > 2) {
      this.maxBrakeDuringApproach = this.brake;
    }

    const forwardDir: 1 | -1 = this.direction === 'uttara-motijheel' ? 1 : -1;
    this.trainS = THREE.MathUtils.clamp(
      this.trainS + forwardDir * this.velocityMs * dt,
      85,
      TRACK_LENGTH - 85,
    );

    const speedKmh = this.velocityMs * 3.6;
    const ordered = this.getOrderedStations();
    const trainCenterS = this.trainS - forwardDir * 35;

    // Identify next unserved station
    let nextIdx = -1;
    for (let i = 0; i < ordered.length; i++) {
      if (!this.servedStations.has(i)) {
        nextIdx = i;
        break;
      }
    }
    const nextStation = nextIdx >= 0 ? ordered[nextIdx] : ordered[ordered.length - 1];
    const distToNext = nextIdx >= 0 ? Math.max(0, (nextStation.s - trainCenterS) * forwardDir) : 0;

    // Speed limit & signal logic
    this.speedLimitKmh = distToNext < 220 && nextIdx >= 0 ? 55 : 90;
    this.currentSignal =
      distToNext < 85 && speedKmh < 12 && nextIdx >= 0
        ? 'green'
        : distToNext < 160 && nextIdx >= 0
          ? 'yellow'
          : 'green';

    if (speedKmh > this.speedLimitKmh + 4) {
      this.overspeedSeconds += dt;
      if (Math.random() < dt * 0.6) {
        this.passengerSatisfaction = Math.max(30, this.passengerSatisfaction - 0.5);
      }
    }

    // Update 3-aspect trackside signal masts
    for (const sg of this.signals) {
      const distAhead = (sg.def.s - this.trainS) * forwardDir;
      let aspect: SignalAspect = 'green';
      if (distAhead > -20 && distAhead < 140) {
        const st = STATIONS[sg.def.stationIndex];
        const approachingThis = st.id === nextStation.id;
        aspect = approachingThis && distToNext < 260 ? 'yellow' : 'green';
      }
      sg.rig.setAspect(aspect);
    }

    // Auto-open doors gracefully after holding stopped in an unserved station zone
    let dockedIdx = -1;
    for (let i = 0; i < ordered.length; i++) {
      if (Math.abs(trainCenterS - ordered[i].s) <= 28) {
        dockedIdx = i;
        break;
      }
    }
    if (
      dockedIdx >= 0 &&
      !this.servedStations.has(dockedIdx) &&
      speedKmh < 0.8 &&
      this.doors === 'closed'
    ) {
      this.autoOpenTimer += dt;
      if (this.autoOpenTimer >= 0.8) {
        this.autoOpenTimer = 0;
        this.openDoors(dockedIdx);
      }
    } else {
      this.autoOpenTimer = 0;
    }

    // Animate train doors & synced Station Platform Screen Doors (PSD)
    if (this.doors === 'opening') {
      this.doorProgress = Math.min(1, this.doorProgress + dt * 1.15);
      if (this.doorProgress >= 1) this.doors = 'open';
    } else if (this.doors === 'closing') {
      this.doorProgress = Math.max(0, this.doorProgress - dt * 1.15);
      if (this.doorProgress <= 0) {
        this.doors = 'closed';
        // Check if terminal station boarding just finished!
        if (this.servedStations.size >= ordered.length) {
          this.completeTrip();
        }
      }
    }

    // Boarding progress bar & departure countdown timer while docked
    if (this.doors === 'open' && this.boardingProgress < 100) {
      this.boardingProgress = Math.min(100, this.boardingProgress + dt * 8.2);
      this.departureCountdown = Math.max(0, this.departureCountdown - dt);
      if (this.boardingProgress >= 100) {
        this.setStatusMessage('Boarding complete — press O or W to depart');
        if (this.servedStations.size >= ordered.length) {
          this.closeDoors();
        }
      }
    }

    // Apply sliding animation to train doors on platform-facing side
    const slideDist = 0.68 * this.doorProgress;
    for (const car of this.playerCars) {
      const activeDoors = forwardDir === 1 ? car.rightDoors : car.leftDoors;
      const idleDoors = forwardDir === 1 ? car.leftDoors : car.rightDoors;
      for (const d of activeDoors) {
        d.mesh.position.z = d.closedZ + d.dir * slideDist;
      }
      for (const d of idleDoors) {
        d.mesh.position.z = d.closedZ;
      }
    }

    // Apply synced sliding animation to PSDs + animate boarding commuters on active station
    const activeStationDef = ordered[dockedIdx >= 0 ? dockedIdx : this.currentStationIdx];
    for (const stRig of this.stations) {
      const isCurrent = stRig.station.id === activeStationDef?.id && dockedIdx >= 0;
      const openAmt = isCurrent ? this.doorProgress : 0;
      for (const d of stRig.psdDoors) {
        d.mesh.position.z = d.closedZ + d.dir * (0.68 * openAmt);
      }
      if (isCurrent && (this.doors === 'open' || this.doors === 'opening')) {
        const bp = this.boardingProgress / 100;
        for (const p of stRig.boardingPassengers) {
          const wave = Math.max(0, Math.min(1, bp * 1.38 - p.phase * 0.28));
          const ease = wave * wave * (3 - 2 * wave);
          const x =
            p.dir === 1
              ? THREE.MathUtils.lerp(p.baseX, p.targetX, ease)
              : THREE.MathUtils.lerp(p.targetX + 0.55, p.baseX + 0.85, ease);
          p.mesh.position.x = x;
          p.mesh.rotation.y = p.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
          const walking = wave > 0.02 && wave < 0.96;
          const stridePhase = walking ? wave * 22 + p.phase * 7 : 0;
          const swing = walking ? Math.sin(stridePhase) * 0.48 : 0;
          p.mesh.position.y = 8.66 + (walking ? Math.abs(Math.sin(stridePhase)) * 0.055 : 0);
          p.mesh.visible = p.dir === 1 ? wave < 0.94 : wave > 0.05;

          // Smooth arm & leg walking stride animation
          const lLeg = p.mesh.getObjectByName('lLeg');
          const rLeg = p.mesh.getObjectByName('rLeg');
          const lArm = p.mesh.getObjectByName('lArm');
          const rArm = p.mesh.getObjectByName('rArm');
          if (lLeg) lLeg.rotation.x = swing;
          if (rLeg) rLeg.rotation.x = -swing;
          if (lArm) lArm.rotation.x = -swing * 0.72;
          if (rArm) rArm.rotation.x = swing * 0.72;
        }
      } else {
        for (const p of stRig.boardingPassengers) {
          p.mesh.position.x = p.baseX;
          p.mesh.position.y = 8.66;
          p.mesh.rotation.y = -Math.PI / 2;
          p.mesh.visible = true;
          const lLeg = p.mesh.getObjectByName('lLeg');
          const rLeg = p.mesh.getObjectByName('rLeg');
          const lArm = p.mesh.getObjectByName('lArm');
          const rArm = p.mesh.getObjectByName('rArm');
          if (lLeg) lLeg.rotation.x = 0;
          if (rLeg) rLeg.rotation.x = 0;
          if (lArm) lArm.rotation.x = 0;
          if (rArm) rArm.rotation.x = 0;
        }
      }
    }

    // Subtle hanging hand-strap pendulum sway from train acceleration / braking
    const targetSway = THREE.MathUtils.clamp(-netAccel * 0.08, -0.24, 0.24);
    this.strapVel += (targetSway - this.strapSway) * 18 * dt;
    this.strapVel *= Math.exp(-3.8 * dt);
    this.strapSway += this.strapVel * dt;
    for (const car of this.playerCars) {
      for (let i = 0; i < car.straps.length; i++) {
        car.straps[i].rotation.x = this.strapSway + Math.sin(this.tripElapsedSeconds * 2.1 + i) * 0.015;
      }
    }

    // Update train mesh world transforms
    this.updateTrainCarTransforms(this.playerCars, this.trainS, TRACK_OFFSET, forwardDir);

    // Update audio synthesizer (includes rhythmic double-beat clacks & brake screech)
    this.audio.updateContinuous(
      dt,
      speedKmh,
      this.throttle,
      this.brake,
      this.hornActive,
      this.emergencyBrake,
    );
  }

  private completeTrip(): void {
    const ordered = this.getOrderedStations();
    const onTimeRating = Math.round(
      THREE.MathUtils.clamp(
        100 - this.overspeedSeconds * 0.8 - this.redSignalViolations * 12,
        55,
        100,
      ),
    );
    const summary: TripSummary = {
      score: Math.round(this.score),
      stopsCompleted: this.servedStations.size,
      totalStops: ordered.length,
      smoothStops: this.smoothStops,
      redSignalViolations: this.redSignalViolations,
      overspeedSeconds: Math.round(this.overspeedSeconds),
      onTimeRating,
      elapsedSeconds: Math.round(this.tripElapsedSeconds),
      routeLabel:
        this.direction === 'uttara-motijheel'
          ? 'Uttara North → Motijheel'
          : 'Motijheel → Uttara North',
      isNewHighScore: false,
    };
    this.tripSummary = summary;
    this.phase = 'complete';
    this.audio.updateContinuous(0.016, 0, 0, 0, false);
    this.onTripComplete(summary);
    this.emitHud();
  }

  private updateCamera(dt: number): void {
    const forwardDir: 1 | -1 = this.direction === 'uttara-motijheel' ? 1 : -1;
    const fLead = getTrackFrame(this.trainS);
    const fCenter = getTrackFrame(this.trainS - forwardDir * 35);
    const leadX = fLead.x + fLead.rightX * TRACK_OFFSET;
    const leadZ = fLead.z + fLead.rightZ * TRACK_OFFSET;
    const centerX = fCenter.x + fCenter.rightX * TRACK_OFFSET;
    const centerZ = fCenter.z + fCenter.rightZ * TRACK_OFFSET;

    const fwdX = fLead.tangentX * forwardDir;
    const fwdZ = fLead.tangentZ * forwardDir;
    const rightX = -fwdZ;
    const rightZ = fwdX;

    // Gentle speed-based FOV feel on exterior cameras
    const speedKmh = this.velocityMs * 3.6;
    const targetFov =
      this.cameraMode === 5
        ? 62
        : this.cameraMode === 4
          ? 44
          : 48 + Math.min(7, speedKmh * 0.065);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-4 * dt));
      this.camera.updateProjectionMatrix();
    }

    if (this.phase === 'login') {
      // Iconic cinematic elevated front-quarter orbit matching Ref Image 7!
      const angle = Math.sin(this.loginOrbitAngle) * 0.34;
      const dist = 29;
      _camDesired.set(
        leadX + (fwdX * Math.cos(angle) + rightX * Math.sin(angle)) * dist - rightX * 3.5,
        DECK_Y + 7.2,
        leadZ + (fwdZ * Math.cos(angle) + rightZ * Math.sin(angle)) * dist - rightZ * 3.5,
      );
      _camTarget.set(
        leadX - fwdX * 12,
        DECK_Y + 2.4,
        leadZ - fwdZ * 12,
      );
    } else if (this.cameraMode === 1) {
      // [1] Front / Driver-Quarter elevated chase view looking forward
      const oy = this.camOrbitYaw;
      const back = 18;
      const side = -6.8;
      const height = 8.4 + this.camOrbitPitch * 10;
      const cos = Math.cos(oy);
      const sin = Math.sin(oy);
      const dx = -fwdX * back + rightX * side;
      const dz = -fwdZ * back + rightZ * side;
      _camDesired.set(
        leadX + dx * cos - dz * sin,
        DECK_Y + Math.max(2.6, height),
        leadZ + dx * sin + dz * cos,
      );
      _camTarget.set(
        leadX + fwdX * 26,
        DECK_Y + 2.6,
        leadZ + fwdZ * 26,
      );
    } else if (this.cameraMode === 2) {
      // [2] Side View framing train on viaduct piers & road traffic below (Ref Image 6!)
      const side = -24;
      const angle = this.camOrbitYaw;
      const rx = rightX * Math.cos(angle) - fwdX * Math.sin(angle);
      const rz = rightZ * Math.cos(angle) - fwdZ * Math.sin(angle);
      _camDesired.set(
        centerX + rx * side + fwdX * 24,
        DECK_Y + 4.8 + this.camOrbitPitch * 12,
        centerZ + rz * side + fwdZ * 24,
      );
      _camTarget.set(
        centerX - fwdX * 4,
        DECK_Y + 1.2,
        centerZ - fwdZ * 4,
      );
    } else if (this.cameraMode === 3) {
      // [3] Rear / Curve View down twin tracks & catenary gantries (Ref Image 5!)
      const fRear = getTrackFrame(this.trainS - forwardDir * 98);
      const rx = fRear.x + fRear.rightX * (TRACK_OFFSET - 1.6);
      const rz = fRear.z + fRear.rightZ * (TRACK_OFFSET - 1.6);
      _camDesired.set(
        rx + rightX * (this.camOrbitYaw * 8),
        DECK_Y + 5.6 + this.camOrbitPitch * 8,
        rz,
      );
      _camTarget.set(leadX, DECK_Y + 2.6, leadZ);
    } else if (this.cameraMode === 4) {
      // [4] Top-Down / Aerial Isometric View (Ref Image 4!)
      const angle = 0.72 + this.camOrbitYaw;
      const dist = 68;
      _camDesired.set(
        centerX + (rightX * Math.sin(angle) + fwdX * Math.cos(angle)) * dist,
        54 + this.camOrbitPitch * 22,
        centerZ + (rightZ * Math.sin(angle) + fwdZ * Math.cos(angle)) * dist,
      );
      _camTarget.set(centerX, DECK_Y - 1.5, centerZ);
    } else if (this.cameraMode === 5) {
      // [5] Passenger Interior View inside Car 0 looking straight down aisle (Ref Image 3!)
      const car0 = this.playerCars[0];
      if (car0) {
        _localEye
          .set(Math.sin(this.camOrbitYaw) * 0.16, 2.45, 5.8)
          .applyMatrix4(car0.group.matrixWorld);
        _localLook
          .set(Math.sin(this.camOrbitYaw) * 4.5, 2.28 - this.camOrbitPitch * 2.4, -6.5)
          .applyMatrix4(car0.group.matrixWorld);
        this.camera.position.copy(_localEye);
        this.camera.lookAt(_localLook);
        return;
      }
    } else if (this.cameraMode === 6) {
      // [6] Station Platform View watching train dock at PSDs (Ref Image 2!)
      const ordered = this.getOrderedStations();
      let closest = ordered[0];
      let minDist = Infinity;
      for (const st of ordered) {
        const d = Math.abs(st.s - (this.trainS - forwardDir * 35));
        if (d < minDist) {
          minDist = d;
          closest = st;
        }
      }
      const fs = getTrackFrame(closest.s);
      _camDesired.set(
        fs.x + fs.rightX * 7.2,
        10.75 + this.camOrbitPitch * 2.5,
        fs.z + fs.rightZ * 7.2 - fs.tangentZ * 18 * forwardDir,
      );
      _camTarget.set(
        fs.x + fs.rightX * 1.4,
        10.0,
        fs.z + fs.rightZ * 1.4 + fs.tangentZ * 26 * forwardDir,
      );
    } else {
      // [7] Trackside View near upcoming crossover switch & signal mast (Ref Image 1!)
      let chosenS = CROSSOVERS_S[0];
      for (const cs of CROSSOVERS_S) {
        if (cs >= this.trainS - 55) {
          chosenS = cs;
          break;
        }
        chosenS = cs;
      }
      const fc = getTrackFrame(chosenS - 52 * forwardDir);
      _camDesired.set(
        fc.x - fc.rightX * 6.5,
        DECK_Y + 9.2 + this.camOrbitPitch * 8,
        fc.z - fc.rightZ * 6.5,
      );
      _camTarget.set(leadX, DECK_Y + 2.2, leadZ);
    }

    if (!this.cameraInitialized) {
      this.camera.position.copy(_camDesired);
      this.cameraInitialized = true;
    } else {
      const k = 1 - Math.exp(-5.5 * dt);
      this.camera.position.lerp(_camDesired, k);
    }

    // Subtle decaying camera shake on emergency brake
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const s = (this.shakeTime / 0.35) * this.shakeAmp;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
    }

    this.camera.lookAt(_camTarget);
  }

  private emitHud(): void {
    const ordered = this.getOrderedStations();
    const forwardDir: 1 | -1 = this.direction === 'uttara-motijheel' ? 1 : -1;
    const trainCenterS = this.trainS - forwardDir * 35;

    let nextIdx = -1;
    for (let i = 0; i < ordered.length; i++) {
      if (!this.servedStations.has(i)) {
        nextIdx = i;
        break;
      }
    }
    const nextSt = nextIdx >= 0 ? ordered[nextIdx] : ordered[ordered.length - 1];
    const distToNext = nextIdx >= 0 ? Math.max(0, Math.round((nextSt.s - trainCenterS) * forwardDir)) : 0;

    let dockedIdx = -1;
    for (let i = 0; i < ordered.length; i++) {
      if (Math.abs(trainCenterS - ordered[i].s) <= 28) {
        dockedIdx = i;
        break;
      }
    }
    const dockedSt = dockedIdx >= 0 ? ordered[dockedIdx] : ordered[this.currentStationIdx];
    const speedKmh = Math.round(this.velocityMs * 3.6);
    const totalSpan = Math.abs(ordered[ordered.length - 1].s - ordered[0].s);
    const routeProgress = THREE.MathUtils.clamp(
      Math.abs(trainCenterS - ordered[0].s) / Math.max(1, totalSpan),
      0,
      1,
    );

    const mins = Math.floor(this.dayClockMinutes) % 1440;
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const clockText = `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;

    const fLead = getTrackFrame(this.trainS);
    const onTimeRating = Math.round(
      THREE.MathUtils.clamp(100 - this.overspeedSeconds * 0.7 - this.redSignalViolations * 10, 55, 100),
    );

    let stopHint: string | null = null;
    if (dockedIdx >= 0 && speedKmh < 1 && this.doors === 'closed') {
      stopHint = this.servedStations.has(dockedIdx)
        ? 'Press W / Throttle to depart'
        : 'Press O to open doors';
    } else if (distToNext < 120 && distToNext > 15 && speedKmh > 35 && nextIdx >= 0) {
      stopHint = `Slow down for ${nextSt.name}`;
    }

    this.onHudUpdate({
      phase: this.phase,
      speedKmh,
      speedLimitKmh: this.speedLimitKmh,
      throttle: this.throttle,
      brake: this.brake,
      emergencyBrake: this.emergencyBrake,
      hornActive: this.hornActive,
      signal: this.currentSignal,
      nextSignalDist: distToNext,
      doors: this.doors,
      doorProgress: this.doorProgress,
      atStation: dockedIdx >= 0 && this.doors !== 'closed',
      stationName: dockedSt.name,
      stationNameBn: dockedSt.nameBn,
      canOpenDoors: dockedIdx >= 0 && speedKmh < 1.2,
      boardingProgress: Math.round(this.boardingProgress),
      departureCountdown: Math.ceil(this.departureCountdown),
      nextStationName: nextSt.name,
      nextStationDist: distToNext,
      routeProgress,
      currentStationIndex: this.currentStationIdx,
      totalStations: ordered.length,
      routeLabel:
        this.direction === 'uttara-motijheel'
          ? 'Uttara to Motijheel'
          : 'Motijheel to Uttara',
      trainS: this.trainS,
      trainX: fLead.x,
      trainZ: fLead.z,
      trainYaw: fLead.yaw,
      score: Math.round(this.score),
      passengerSatisfaction: Math.round(this.passengerSatisfaction),
      onTimeRating,
      clockText,
      temperatureC: ATMOSPHERE[this.timeOfDay].tempC,
      timeOfDay: this.timeOfDay,
      autoCycleTime: this.autoCycleTime,
      cameraMode: this.cameraMode,
      muted: this.audio.isMuted(),
      quality: this.quality,
      statusMessage: this.statusMessage,
      overspeedWarning: speedKmh > this.speedLimitKmh + 4,
      signalWarning: false,
      stopHint,
      tripSummary: this.tripSummary,
      direction: this.direction,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);

    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
