import * as THREE from 'three';

export const LIGHT_THEMES = [
  {
    id: 'warm_white',
    name: 'Warm White',
    swatch: 'linear-gradient(135deg, #fff3cf, #ffb957)',
    colors: ['#ffd996', '#ffe3ad', '#ffcf80'],
  },
  {
    id: 'cool_white',
    name: 'Pure Ice White',
    swatch: 'linear-gradient(135deg, #ffffff, #b5dcff)',
    colors: ['#eef7ff', '#d6ecff', '#ffffff'],
  },
  {
    id: 'multicolor',
    name: 'Classic Multicolor',
    swatch: 'linear-gradient(135deg, #ff2b2b, #ffb300, #1ce05a, #2979ff, #e040fb)',
    colors: ['#ff2424', '#16de4b', '#2274ff', '#ff9412', '#ff2ca8'],
  },
  {
    id: 'red',
    name: 'Ruby Red',
    swatch: 'linear-gradient(135deg, #ff4d4d, #b8000c)',
    colors: ['#ff1e27', '#ff333b'],
  },
  {
    id: 'green',
    name: 'Emerald Green',
    swatch: 'linear-gradient(135deg, #52ff7d, #068f2d)',
    colors: ['#18df4c', '#32eb64'],
  },
  {
    id: 'red_green',
    name: 'Red & Green',
    swatch: 'linear-gradient(135deg, #ff2424 50%, #16de4b 50%)',
    colors: ['#ff1e27', '#18df4c'],
  },
  {
    id: 'candy_cane',
    name: 'Candy Cane',
    swatch: 'linear-gradient(135deg, #ff2424 50%, #fff4e0 50%)',
    colors: ['#ff1e27', '#ffe8c2'],
  },
  {
    id: 'winter_blue',
    name: 'Sapphire & Ice',
    swatch: 'linear-gradient(135deg, #1b63ff, #8ce6ff, #ffffff)',
    colors: ['#1e6bff', '#5cd3ff', '#eef8ff'],
  },
  {
    id: 'gold_amber',
    name: 'Champagne Gold',
    swatch: 'linear-gradient(135deg, #fff0b8, #ff9914)',
    colors: ['#ffe28a', '#ffa726', '#fff2c6'],
  },
  {
    id: 'pastel_fairy',
    name: 'Sugarplum Pastel',
    swatch: 'linear-gradient(135deg, #ff8ac6, #84f2d0, #96beff, #ffe484)',
    colors: ['#ff78be', '#6ef0c8', '#85b4ff', '#ffe074', '#ca8eff'],
  },
];

export const LIGHT_PATTERNS = [
  { id: 'twinkle', name: 'Gentle Twinkle' },
  { id: 'steady', name: 'Steady On' },
  { id: 'blink', name: 'On / Off Flash' },
  { id: 'alternating', name: 'Alternating' },
  { id: 'chase', name: 'Spiral Chase' },
  { id: 'sparkle', name: 'Sparkle Pop' },
  { id: 'wave', name: 'Vertical Wave' },
  { id: 'breathe', name: 'Slow Breathe' },
  { id: 'off', name: 'Off' },
];

/**
 * Builds a realistic teardrop mini fairy bulb geometry oriented along +Y.
 */
function createFairyBulbGeometry() {
  const points = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.012, 0.002),
    new THREE.Vector2(0.0155, 0.016),
    new THREE.Vector2(0.013, 0.034),
    new THREE.Vector2(0.0065, 0.048),
    new THREE.Vector2(0.0, 0.055),
  ];
  const geo = new THREE.LatheGeometry(points, 10);
  geo.computeVertexNormals();
  return geo;
}

export function createLightSystem(treeData) {
  const group = new THREE.Group();
  group.name = 'StringLights';

  const startY = 0.77;
  const endY = 4.40;
  const turns = 10.5;
  const pegCount = 128;
  const bulbCount = 290;

  // Build spiral catenary control points draped along the outer branch envelope
  const catenaryPoints = [];
  const pegs = [];

  for (let i = 0; i <= pegCount; i++) {
    const t = i / pegCount;
    const yLinear = startY + (endY - startY) * Math.pow(t, 0.96);
    const tierNorm = (yLinear - 0.72) / (4.48 - 0.72);

    // Match tree profile radius so wire rests right near outer branch tips
    const baseR =
      treeData.maxBaseRadius *
      Math.pow(Math.max(0.06, 1.0 - tierNorm * 0.91), 0.94) *
      0.92;

    const theta = t * turns * Math.PI * 2;
    // Slight organic undulation as wire hops from bough to bough
    const boughWave = Math.sin(i * 2.1) * 0.035 * (1 - t * 0.6);
    const r = Math.max(0.07, baseR + boughWave);

    pegs.push(
      new THREE.Vector3(
        Math.cos(theta) * r,
        yLinear,
        Math.sin(theta) * r
      )
    );
  }

  // Subdivide between pegs with realistic downward catenary sag
  for (let i = 0; i < pegs.length - 1; i++) {
    const a = pegs[i];
    const b = pegs[i + 1];
    const subSteps = 4;
    const sagAmount = 0.042 * (1.0 - (i / pegs.length) * 0.65);

    for (let s = 0; s < subSteps; s++) {
      const u = s / subSteps;
      const pt = new THREE.Vector3().lerpVectors(a, b, u);
      const sag = Math.sin(u * Math.PI) * sagAmount;
      pt.y -= sag;
      // Slight inward tuck mid-span
      const inward = 1.0 - Math.sin(u * Math.PI) * 0.025;
      pt.x *= inward;
      pt.z *= inward;
      catenaryPoints.push(pt);
    }
  }
  catenaryPoints.push(pegs[pegs.length - 1].clone());

  const wireCurve = new THREE.CatmullRomCurve3(catenaryPoints);

  // 1. Dark green insulated cord mesh
  const wireGeo = new THREE.TubeGeometry(wireCurve, 560, 0.0044, 6, false);
  const wireMat = new THREE.MeshStandardMaterial({
    color: 0x102915,
    roughness: 0.72,
    metalness: 0.08,
  });
  const wireMesh = new THREE.Mesh(wireGeo, wireMat);
  wireMesh.castShadow = false;
  group.add(wireMesh);

  // 2. Instanced sockets & HDR fairy bulbs along the cord
  const socketGeo = new THREE.CylinderGeometry(0.0085, 0.0075, 0.022, 8);
  socketGeo.translate(0, 0.01, 0);
  const socketMat = new THREE.MeshStandardMaterial({
    color: 0x123019,
    roughness: 0.55,
    metalness: 0.1,
  });
  const socketInstanced = new THREE.InstancedMesh(socketGeo, socketMat, bulbCount);

  const bulbGeo = createFairyBulbGeometry();
  bulbGeo.translate(0, 0.019, 0);
  const bulbMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
  });
  const bulbInstanced = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);

  const bulbMeta = [];
  const upVec = new THREE.Vector3(0, 1, 0);
  const dummyMat = new THREE.Matrix4();
  const dummyQuat = new THREE.Quaternion();
  const dummyScale = new THREE.Vector3(1, 1, 1);

  for (let i = 0; i < bulbCount; i++) {
    const t = (i + 0.5) / bulbCount;
    const pos = wireCurve.getPointAt(t);

    // Point bulb radially outward and slightly alternating up/sideways like real twisted fairy strands
    const radialOut = new THREE.Vector3(pos.x, 0, pos.z).normalize();
    const tiltY = ((i % 3) - 1) * 0.38 + 0.18;
    const sideJitter = Math.sin(i * 4.7) * 0.32;
    const dir = radialOut
      .clone()
      .applyAxisAngle(upVec, sideJitter)
      .add(new THREE.Vector3(0, tiltY, 0))
      .normalize();

    dummyQuat.setFromUnitVectors(upVec, dir);
    dummyMat.compose(pos, dummyQuat, dummyScale);

    socketInstanced.setMatrixAt(i, dummyMat);
    bulbInstanced.setMatrixAt(i, dummyMat);
    bulbInstanced.setColorAt(i, new THREE.Color(1, 1, 1));

    bulbMeta.push({
      index: i,
      t,
      yNorm: (pos.y - startY) / (endY - startY),
      position: pos,
      phase: (i * 1.6180339) % (Math.PI * 2),
      speedMul: 0.72 + ((i * 7919) % 100) / 140,
      baseColor: new THREE.Color(),
    });
  }

  socketInstanced.instanceMatrix.needsUpdate = true;
  bulbInstanced.instanceMatrix.needsUpdate = true;
  group.add(socketInstanced);
  group.add(bulbInstanced);

  // 3. Distributed real PointLights so branches, baubles, & gifts glow with the active light colors & pattern!
  const canopyLightCount = 10;
  const canopyLights = [];
  for (let i = 0; i < canopyLightCount; i++) {
    const frac = (i + 0.5) / canopyLightCount;
    const sampleIdx = Math.min(
      bulbCount - 1,
      Math.floor(frac * bulbCount)
    );
    const bPos = bulbMeta[sampleIdx].position;
    const pl = new THREE.PointLight(0xffd996, 0.85, 2.75, 1.75);
    // Nudge slightly outward from wire so it illuminates surrounding foliage & ornaments evenly
    pl.position.set(bPos.x * 1.04, bPos.y, bPos.z * 1.04);
    group.add(pl);
    canopyLights.push({ light: pl, sampleIdx });
  }

  // State
  let currentThemeId = 'warm_white';
  let currentPatternId = 'twinkle';
  let patternSpeed = 1.0;
  let glowIntensity = 1.0;

  const workingColor = new THREE.Color();

  function assignPaletteColors() {
    const theme =
      LIGHT_THEMES.find((t) => t.id === currentThemeId) || LIGHT_THEMES[0];
    const palette = theme.colors.map((hex) => new THREE.Color(hex));
    for (let i = 0; i < bulbCount; i++) {
      bulbMeta[i].baseColor.copy(palette[i % palette.length]);
    }
  }

  assignPaletteColors();

  function computeBulbBrightness(meta, time) {
    const t = time * patternSpeed;

    switch (currentPatternId) {
      case 'off':
        return 0.0;

      case 'steady':
        return 0.94 + Math.sin(time * 2.5 + meta.phase) * 0.06;

      case 'blink': {
        const cycle = Math.sin(t * 3.2);
        // Smooth crisp transition so it's pleasant & realistic incandescent warm-up/cool-down
        return THREE.MathUtils.smoothstep(cycle, -0.18, 0.18);
      }

      case 'twinkle': {
        const w1 = Math.sin(t * 2.8 * meta.speedMul + meta.phase);
        const w2 = Math.sin(t * 5.1 + meta.phase * 2.3);
        const raw = 0.55 + 0.32 * w1 + 0.18 * w2;
        return THREE.MathUtils.clamp(raw, 0.08, 1.15);
      }

      case 'alternating': {
        const s = Math.sin(t * 3.0);
        const isEven = meta.index % 2 === 0;
        const v = isEven ? s : -s;
        return 0.06 + 0.94 * THREE.MathUtils.smoothstep(v, -0.22, 0.22);
      }

      case 'chase': {
        const wave = ((meta.index * 0.22 - t * 4.8) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        const pulse = Math.pow(0.5 + 0.5 * Math.sin(wave), 2.8);
        return 0.08 + 1.05 * pulse;
      }

      case 'sparkle': {
        const shimmer = Math.sin(t * 9.5 * meta.speedMul + meta.phase * 3.7);
        const pop = shimmer > 0.86 ? (shimmer - 0.86) / 0.14 : 0;
        return 0.32 + pop * 1.15;
      }

      case 'wave': {
        const vWave = 0.5 + 0.5 * Math.sin(meta.yNorm * 9.0 - t * 3.4);
        return 0.08 + Math.pow(vWave, 1.8) * 1.02;
      }

      case 'breathe': {
        const b = 0.5 + 0.5 * Math.sin(t * 1.65);
        return 0.06 + Math.pow(b, 1.5) * 0.98;
      }

      default:
        return 1.0;
    }
  }

  function update(elapsed) {
    // HDR multiplier > 1.12 drives UnrealBloomPass cleanly while snow/skirts stay unbloomed
    const hdrPeak = 2.85 * glowIntensity;

    for (let i = 0; i < bulbCount; i++) {
      const meta = bulbMeta[i];
      const b = computeBulbBrightness(meta, elapsed);

      // Unlit glass still retains tiny dark tinted base (0.09)
      const scale = 0.09 + b * hdrPeak;
      workingColor.copy(meta.baseColor).multiplyScalar(scale);
      bulbInstanced.setColorAt(i, workingColor);
    }
    if (bulbInstanced.instanceColor) {
      bulbInstanced.instanceColor.needsUpdate = true;
    }

    // Sync real canopy PointLights with local cluster average
    for (let c = 0; c < canopyLights.length; c++) {
      const { light, sampleIdx } = canopyLights[c];
      // Blend 3 neighboring bulbs so multicolor strands cast rich blended light
      let r = 0;
      let g = 0;
      let bl = 0;
      let avgB = 0;
      for (let k = -1; k <= 1; k++) {
        const idx = THREE.MathUtils.clamp(sampleIdx + k, 0, bulbCount - 1);
        const m = bulbMeta[idx];
        const br = computeBulbBrightness(m, elapsed);
        r += m.baseColor.r * br;
        g += m.baseColor.g * br;
        bl += m.baseColor.b * br;
        avgB += br;
      }
      avgB /= 3;
      if (avgB > 0.005) {
        light.color.setRGB(r / 3 / avgB, g / 3 / avgB, bl / 3 / avgB);
      }
      light.intensity = avgB * 0.92 * glowIntensity;
    }
  }

  function setTheme(themeId) {
    currentThemeId = themeId;
    assignPaletteColors();
  }

  function setPattern(patternId) {
    currentPatternId = patternId;
  }

  function setSpeed(speed) {
    patternSpeed = speed;
  }

  function setGlowIntensity(val) {
    glowIntensity = val;
  }

  return {
    group,
    update,
    setTheme,
    setPattern,
    setSpeed,
    setGlowIntensity,
    getState: () => ({
      theme: currentThemeId,
      pattern: currentPatternId,
      speed: patternSpeed,
      glowIntensity,
    }),
  };
}
