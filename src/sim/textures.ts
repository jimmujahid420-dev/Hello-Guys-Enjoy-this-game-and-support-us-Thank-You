import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

export interface TexturePack {
  concrete: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  intersection: THREE.CanvasTexture;
  platformTile: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  buildings: Array<{
    map: THREE.CanvasTexture;
    emissive: THREE.CanvasTexture;
    roofColor: number;
  }>;
  trainSide: THREE.CanvasTexture;
  trainLogo: THREE.CanvasTexture;
  ledDestinations: Record<string, THREE.CanvasTexture>;
  stationSigns: Record<string, THREE.CanvasTexture>;
  departureBoard: THREE.CanvasTexture;
  concourseSign: THREE.CanvasTexture;
  canopyGlass: THREE.CanvasTexture;
  shopAwning: THREE.CanvasTexture;
  skylineEmissive: THREE.CanvasTexture;
  dispose: () => void;
}

function createConcreteTexture(anisotropy: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [b, bctx] = makeCanvas(512, 512);
  const rand = seededRand(42);

  ctx.fillStyle = '#c2bcb2';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Subtle formwork grain & Dhaka dust weathering
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 2 + rand() * 14;
    const h = 2 + rand() * 14;
    const delta = Math.floor((rand() - 0.5) * 24);
    const v = 190 + delta;
    ctx.fillStyle = `rgba(${v}, ${v - 5}, ${v - 12}, 0.22)`;
    ctx.fillRect(x, y, w, h);

    const bv = 128 + delta * 1.4;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.3)`;
    bctx.fillRect(x, y, w, h);
  }

  // Expansion joint seams
  ctx.strokeStyle = 'rgba(72,68,62,0.45)';
  ctx.lineWidth = 3;
  bctx.strokeStyle = 'rgba(40,40,40,0.6)';
  bctx.lineWidth = 4;
  for (let y = 0; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(512, y);
    bctx.stroke();
  }
  for (let x = 0; x < 512; x += 256) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Soft vertical rainwater weathering streaks
  for (let i = 0; i < 28; i++) {
    const x = rand() * 512;
    const grad = ctx.createLinearGradient(x, 0, x, 260 + rand() * 200);
    grad.addColorStop(0, 'rgba(85,80,72,0.22)');
    grad.addColorStop(1, 'rgba(85,80,72,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 4 + rand() * 10, 512);
  }

  const color = finalizeColorTex(c, anisotropy, 1, 1);
  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = anisotropy;
  return { color, bump };
}

function createAsphaltTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(99);

  // Base worn Dhaka asphalt
  ctx.fillStyle = '#474a4d';
  ctx.fillRect(0, 0, 512, 512);

  // Aggregate noise
  for (let i = 0; i < 7000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 58 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${v},${v + 1},${v + 2},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Dusty curb strips along left & right edges
  const leftDust = ctx.createLinearGradient(0, 0, 48, 0);
  leftDust.addColorStop(0, 'rgba(130,120,104,0.55)');
  leftDust.addColorStop(1, 'rgba(130,120,104,0)');
  ctx.fillStyle = leftDust;
  ctx.fillRect(0, 0, 48, 512);

  const rightDust = ctx.createLinearGradient(512, 0, 464, 0);
  rightDust.addColorStop(0, 'rgba(130,120,104,0.55)');
  rightDust.addColorStop(1, 'rgba(130,120,104,0)');
  ctx.fillStyle = rightDust;
  ctx.fillRect(464, 0, 48, 512);

  // Subtle tire track darkening on lanes
  ctx.fillStyle = 'rgba(28,30,32,0.22)';
  for (const lx of [78, 134, 186, 326, 378, 434]) {
    ctx.fillRect(lx, 0, 14, 512);
  }

  // Solid yellow median borders
  ctx.fillStyle = '#c8a646';
  ctx.fillRect(236, 0, 5, 512);
  ctx.fillRect(271, 0, 5, 512);

  // Dashed white lane dividers
  ctx.fillStyle = 'rgba(235,235,232,0.8)';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(108, y, 5, 34);
    ctx.fillRect(172, y, 5, 34);
    ctx.fillRect(340, y, 5, 34);
    ctx.fillRect(404, y, 5, 34);
  }

  // Outer solid white edge lines
  ctx.fillStyle = 'rgba(225,225,220,0.68)';
  ctx.fillRect(20, 0, 5, 512);
  ctx.fillRect(487, 0, 5, 512);

  return finalizeColorTex(c, anisotropy, 1, 1);
}

function createIntersectionTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(131);
  ctx.fillStyle = '#4c4f52';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4500; i++) {
    const v = 64 + Math.floor(rand() * 32);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(rand() * 512, rand() * 512, 3, 3);
  }
  // Zebra crossings on top & bottom edges
  ctx.fillStyle = 'rgba(238,238,232,0.85)';
  for (let x = 28; x < 484; x += 36) {
    ctx.fillRect(x, 16, 18, 56);
    ctx.fillRect(x, 440, 18, 56);
  }
  for (let y = 96; y < 416; y += 36) {
    ctx.fillRect(16, y, 52, 18);
    ctx.fillRect(444, y, 52, 18);
  }
  return finalizeColorTex(c, anisotropy, 1, 1);
}

function createPlatformTileTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(77);
  ctx.fillStyle = '#bdbcb8';
  ctx.fillRect(0, 0, 512, 512);

  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const tint = Math.floor((rand() - 0.5) * 14);
      const r = 186 + tint;
      ctx.fillStyle = `rgb(${r},${r},${r - 2})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      // Speckle
      for (let k = 0; k < 20; k++) {
        ctx.fillStyle = 'rgba(90,90,88,0.18)';
        ctx.fillRect(x + rand() * step, y + rand() * step, 2, 2);
      }
    }
  }

  // Yellow tactile safety strip along edge (U = 0.05..0.14)
  ctx.fillStyle = '#e0b422';
  ctx.fillRect(28, 0, 54, 512);
  ctx.fillStyle = '#b98e12';
  for (let y = 8; y < 512; y += 16) {
    for (let x = 35; x < 78; x += 14) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeColorTex(c, anisotropy, 1, 1);
}

function createGrassTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(505);
  ctx.fillStyle = '#4e6b3f';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const pick = rand();
    if (pick < 0.45) ctx.fillStyle = 'rgba(66,94,48,0.45)';
    else if (pick < 0.8) ctx.fillStyle = 'rgba(92,118,62,0.35)';
    else ctx.fillStyle = 'rgba(118,108,82,0.28)'; // dusty Dhaka soil patch
    ctx.fillRect(x, y, 4 + rand() * 10, 4 + rand() * 10);
  }
  return finalizeColorTex(c, anisotropy, 42, 42);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.58)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createBuildingTexture(
  seed: number,
  wallHex: string,
  accentHex: string,
  windowBg: string,
  isGlassOffice: boolean,
  anisotropy: number,
): { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture; roofColor: number } {
  const [c, ctx] = makeCanvas(256, 512);
  const [e, ectx] = makeCanvas(256, 512);
  const rand = seededRand(seed);

  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 256, 512);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 256, 512);

  // Subtle concrete/brick texture & grime
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(rand() * 256, rand() * 512, 4 + rand() * 16, 2 + rand() * 8);
  }

  // Floors & window grid
  const cols = isGlassOffice ? 6 : 4;
  const rows = isGlassOffice ? 10 : 8;
  const cw = 256 / cols;
  const rh = 448 / rows; // leave bottom 64px for ground-floor shops

  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    // Horizontal slab ledge / balcony band
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, y + rh - 8, 256, 8);

    // Subtle rain grime under ledges
    const grime = ctx.createLinearGradient(0, y, 0, y + 14);
    grime.addColorStop(0, 'rgba(30,28,24,0.22)');
    grime.addColorStop(1, 'rgba(30,28,24,0)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, y, 256, 14);

    for (let col = 0; col < cols; col++) {
      const x = col * cw;
      const padX = isGlassOffice ? 3 : 8;
      const padY = isGlassOffice ? 4 : 10;
      const ww = cw - padX * 2;
      const wh = rh - padY - 11;

      if (isGlassOffice) {
        ctx.fillStyle = windowBg;
        ctx.fillRect(x + padX, y + padY, ww, wh);
        // Subtle sky reflection streak
        ctx.fillStyle = 'rgba(200,225,245,0.22)';
        ctx.fillRect(x + padX, y + padY, ww * 0.4, wh);
      } else {
        // Recessed balcony/window
        ctx.fillStyle = 'rgba(28,32,36,0.35)';
        ctx.fillRect(x + padX - 2, y + padY - 2, ww + 4, wh + 4);
        ctx.fillStyle = windowBg;
        ctx.fillRect(x + padX, y + padY, ww, wh);
        // Window mullion grill
        ctx.fillStyle = '#393d40';
        ctx.fillRect(x + padX + ww / 2 - 1, y + padY, 2, wh);
        ctx.fillRect(x + padX, y + padY + wh / 2 - 1, ww, 2);

        // Occasional balcony railing
        if ((r + col) % 2 === 0) {
          ctx.fillStyle = accentHex;
          ctx.fillRect(x + padX - 3, y + padY + wh * 0.62, ww + 6, 3);
          for (let gx = x + padX - 2; gx < x + padX + ww + 3; gx += 6) {
            ctx.fillRect(gx, y + padY + wh * 0.62, 1.5, wh * 0.38);
          }
        }

        // Occasional AC outdoor unit box
        if (rand() < 0.24) {
          ctx.fillStyle = '#d4d4d0';
          ctx.fillRect(x + padX + ww - 10, y + padY + wh + 2, 10, 7);
          ctx.fillStyle = '#404448';
          ctx.fillRect(x + padX + ww - 8, y + padY + wh + 3.5, 4, 4);
        }
      }

      // Emissive warm apartment/office light at night (lived-in Dhaka glow)
      if (rand() < (isGlassOffice ? 0.74 : 0.66)) {
        const warm = rand();
        const alpha = (0.72 + rand() * 0.28).toFixed(2);
        const rgb =
          warm < 0.44
            ? `255, 200, 112` // warm tungsten living room
            : warm < 0.76
              ? `255, 232, 178` // cozy warm white
              : warm < 0.9
                ? `255, 176, 86` // deep amber curtain glow
                : `152, 214, 255`; // cool TV / fluorescent room
        ectx.fillStyle = `rgba(${rgb}, ${alpha})`;
        ectx.fillRect(x + padX + 1, y + padY + 1, ww - 2, wh - 2);
      }
    }
  }

  // Ground-floor Dhaka shopfront strip (colorful shutters & warm glowing signage)
  ctx.fillStyle = '#2f3438';
  ctx.fillRect(0, 448, 256, 64);
  const shopColors = ['#b9382c', '#1f5e8c', '#1c7a48', '#d48d24', '#5b4273'];
  for (let i = 0; i < 4; i++) {
    const sx = i * 64 + 4;
    const sc = shopColors[Math.floor(rand() * shopColors.length)];
    // Shop signboard
    ctx.fillStyle = sc;
    ctx.fillRect(sx, 452, 56, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(sx + 8, 457, 40, 4);
    // Open shutter / warm shop interior
    const lit = rand() < 0.86;
    ctx.fillStyle = lit ? '#8c7d64' : '#434a50';
    ctx.fillRect(sx + 2, 468, 52, 40);
    if (lit) {
      ectx.fillStyle = rand() < 0.7 ? '#ffd280' : '#fff0c8';
      ectx.fillRect(sx + 3, 469, 50, 36);
      // Warm backlit signboard glow
      ectx.fillStyle = 'rgba(255, 224, 165, 0.55)';
      ectx.fillRect(sx + 2, 453, 52, 12);
    }
  }

  const map = finalizeColorTex(c, anisotropy, 1, 1);
  const emissive = finalizeColorTex(e, anisotropy, 1, 1);
  const roofColor = new THREE.Color(wallHex).multiplyScalar(0.76).getHex();
  return { map, emissive, roofColor };
}

function createTrainSideTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 256);

  // Brushed metallic white-silver body (matches Ref Images 6 & 7)
  const bodyGrad = ctx.createLinearGradient(0, 0, 0, 256);
  bodyGrad.addColorStop(0, '#c8cfd2');
  bodyGrad.addColorStop(0.18, '#eef1f2');
  bodyGrad.addColorStop(0.84, '#dfe4e6');
  bodyGrad.addColorStop(1, '#aeb6ba');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, 1024, 256);

  // Dhaka MRT Emerald green upper stripe
  ctx.fillStyle = '#007d44';
  ctx.fillRect(0, 16, 1024, 20);
  // Crisp thin red accent line beneath green stripe
  ctx.fillStyle = '#c82333';
  ctx.fillRect(0, 36, 1024, 4);

  // Lower dark skirt stripe
  ctx.fillStyle = '#3f474d';
  ctx.fillRect(0, 232, 1024, 24);

  // Subtle vertical stainless panel seams
  ctx.fillStyle = 'rgba(80,90,98,0.18)';
  for (let x = 0; x < 1024; x += 64) {
    ctx.fillRect(x, 42, 2, 190);
  }

  // Small Dhaka MRT logo near car ends
  for (const lx of [36, 956]) {
    ctx.fillStyle = '#007d44';
    ctx.beginPath();
    ctx.arc(lx + 16, 168, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#c82333';
    ctx.fillRect(lx + 6, 169, 20, 4);
  }

  return finalizeColorTex(c, anisotropy, 1, 1);
}

function createTrainLogoTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.clearRect(0, 0, 256, 128);

  // Stylized Dhaka MRT emblem (green arch + red sun/rail accent)
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(128, 72, 46, Math.PI, 0);
  ctx.lineTo(174, 96);
  ctx.lineTo(82, 96);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#007d44';
  ctx.beginPath();
  ctx.arc(128, 72, 38, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(128, 70, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(94, 70, 68, 8);
  ctx.fillStyle = '#007d44';
  ctx.fillRect(94, 80, 68, 12);

  return finalizeColorTex(c, anisotropy, 1, 1);
}

function createLedDestinationTexture(
  label: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 96);
  ctx.fillStyle = '#111514';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#26302d';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 88);

  ctx.fillStyle = '#ffd15c';
  ctx.font = '700 44px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.toUpperCase(), 256, 50);

  // Subtle LED dot-matrix scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < 96; y += 6) ctx.fillRect(0, y, 512, 2);

  return finalizeColorTex(c, anisotropy, 1, 1);
}

function createStationSignTexture(
  nameEn: string,
  nameBn: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  // Crisp white signboard with thick Dhaka MRT green bottom border (Ref Image 2)
  ctx.fillStyle = '#f3f5f4';
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = '#007a43';
  ctx.fillRect(0, 126, 512, 34);
  ctx.fillStyle = '#c82333';
  ctx.fillRect(0, 118, 512, 8);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 152);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(nameBn, 256, 48);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(nameEn.toUpperCase(), 256, 94);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('MRT LINE-6 · DHAKA METRO', 256, 144);

  return finalizeColorTex(c, anisotropy, 1, 1);
}

function createDepartureBoardTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 192);
  ctx.fillStyle = '#111618';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 184);

  ctx.fillStyle = '#007a43';
  ctx.fillRect(8, 8, 496, 36);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('NEXT TRAINS · DEPARTURES', 22, 32);

  const rows = [
    ['MOTIJHEEL', '00:22', 'BOARDING'],
    ['UTTARA NORTH', '04:10', 'ON TIME'],
    ['MOTIJHEEL', '08:00', 'ON TIME'],
  ];
  ctx.font = '600 22px "JetBrains Mono", monospace';
  rows.forEach((r, idx) => {
    const y = 78 + idx * 38;
    ctx.fillStyle = '#ffd15c';
    ctx.textAlign = 'left';
    ctx.fillText(r[0], 22, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = idx === 0 ? '#4ade80' : '#f8fafc';
    ctx.fillText(r[1], 340, y);
    ctx.fillStyle = idx === 0 ? '#4ade80' : '#94a3b8';
    ctx.fillText(r[2], 488, y);
  });

  return finalizeColorTex(c, anisotropy, 1, 1);
}

function createConcourseSignTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 112);
  ctx.fillStyle = '#f3f4f6';
  ctx.fillRect(0, 0, 512, 112);
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(0, 0, 96, 112);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('↓', 48, 56);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Ticketing / Concourse', 118, 48);
  ctx.fillStyle = '#475569';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('টিকিট / কনকোর্স · Exit A / B', 118, 82);

  return finalizeColorTex(c, anisotropy, 1, 1);
}

function createCanopyGlassTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#d3e1e8';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#60717a';
  ctx.lineWidth = 6;
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  return finalizeColorTex(c, anisotropy, 4, 2);
}

function createShopAwningTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  const colors = ['#1e5fa6', '#c0392b', '#197a4b', '#d97706'];
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors[i % 4] : '#f1f5f9';
    ctx.fillRect(i * 32, 0, 32, 64);
  }
  return finalizeColorTex(c, anisotropy, 1, 1);
}

function createSkylineEmissiveTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  const rand = seededRand(888);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 128, 256);

  const cols = 6;
  const rows = 18;
  const cw = 128 / cols;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      if (rand() < 0.56) {
        const t = rand();
        ctx.fillStyle =
          t < 0.5
            ? 'rgba(255, 204, 118, 0.92)'
            : t < 0.85
              ? 'rgba(255, 238, 192, 0.88)'
              : 'rgba(150, 208, 255, 0.72)';
        ctx.fillRect(col * cw + 4, r * rh + 3, cw - 8, rh - 6);
      }
    }
  }
  return finalizeColorTex(c, anisotropy, 1, 1);
}

export function createTexturePack(renderer: THREE.WebGLRenderer): TexturePack {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const { color: concrete, bump: concreteBump } = createConcreteTexture(anisotropy);
  const asphalt = createAsphaltTexture(anisotropy);
  const intersection = createIntersectionTexture(anisotropy);
  const platformTile = createPlatformTileTexture(anisotropy);
  const grass = createGrassTexture(anisotropy);
  const contactShadow = createContactShadowTexture();

  // 6 authentic Dhaka multi-story building architectural palettes (matching Ref Images 1, 4, 6, 7)
  const buildings = [
    createBuildingTexture(101, '#d8d2c5', '#b5ad9d', '#334048', false, anisotropy), // Cream Dhaka apartment
    createBuildingTexture(202, '#a8705a', '#8c5a46', '#2e3338', false, anisotropy), // Terracotta brick
    createBuildingTexture(303, '#b8cbd4', '#8ea8b6', '#2c4152', false, anisotropy), // Pale blue residential
    createBuildingTexture(404, '#b5b2aa', '#8f8b82', '#333638', false, anisotropy), // Dusty concrete mid-rise
    createBuildingTexture(505, '#c6d0d6', '#6b7e8a', '#264154', true, anisotropy), // Modern glass office
    createBuildingTexture(606, '#c7b8a1', '#9c8b75', '#2f373d', false, anisotropy), // Warm ochre apartment
  ];

  const trainSide = createTrainSideTexture(anisotropy);
  const trainLogo = createTrainLogoTexture(anisotropy);

  const ledDestinations: Record<string, THREE.CanvasTexture> = {
    MOTIJHEEL: createLedDestinationTexture('MOTIJHEEL', anisotropy),
    'UTTARA NORTH': createLedDestinationTexture('UTTARA NORTH', anisotropy),
    AGARGAON: createLedDestinationTexture('AGARGAON', anisotropy),
    'MIRPUR-10': createLedDestinationTexture('MIRPUR-10', anisotropy),
    'KARWAN BAZAR': createLedDestinationTexture('KARWAN BAZAR', anisotropy),
  };

  const stationSigns: Record<string, THREE.CanvasTexture> = {
    'uttara-north': createStationSignTexture('Uttara North', 'উত্তরা উত্তর', anisotropy),
    'mirpur-10': createStationSignTexture('Mirpur-10', 'মিরপুর-১০', anisotropy),
    agargaon: createStationSignTexture('Agargaon', 'আগারগাঁও', anisotropy),
    'karwan-bazar': createStationSignTexture('Karwan Bazar', 'কারওয়ান বাজার', anisotropy),
    motijheel: createStationSignTexture('Motijheel', 'মতিঝিল', anisotropy),
  };

  const departureBoard = createDepartureBoardTexture(anisotropy);
  const concourseSign = createConcourseSignTexture(anisotropy);
  const canopyGlass = createCanopyGlassTexture(anisotropy);
  const shopAwning = createShopAwningTexture(anisotropy);
  const skylineEmissive = createSkylineEmissiveTexture(anisotropy);

  return {
    concrete,
    concreteBump,
    asphalt,
    intersection,
    platformTile,
    grass,
    contactShadow,
    buildings,
    trainSide,
    trainLogo,
    ledDestinations,
    stationSigns,
    departureBoard,
    concourseSign,
    canopyGlass,
    shopAwning,
    skylineEmissive,
    dispose: () => {
      concrete.dispose();
      concreteBump.dispose();
      asphalt.dispose();
      intersection.dispose();
      platformTile.dispose();
      grass.dispose();
      contactShadow.dispose();
      buildings.forEach((b) => {
        b.map.dispose();
        b.emissive.dispose();
      });
      trainSide.dispose();
      trainLogo.dispose();
      Object.values(ledDestinations).forEach((t) => t.dispose());
      Object.values(stationSigns).forEach((t) => t.dispose());
      departureBoard.dispose();
      concourseSign.dispose();
      canopyGlass.dispose();
      shopAwning.dispose();
      skylineEmissive.dispose();
    },
  };
}
