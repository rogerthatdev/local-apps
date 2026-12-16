import * as THREE from 'three';

export const TOPPER_OPTIONS = [
  {
    id: 'bethlehem_star',
    name: 'Star of Bethlehem',
    icon: '🌟',
    desc: 'Glowing 8-point dimensional gold filigree star',
  },
  {
    id: 'angel',
    name: 'Heirloom Tree Angel',
    icon: '👼',
    desc: 'Ivory & gold brocade angel with wings and halo',
  },
  {
    id: 'finial_spire',
    name: 'Vintage Glass Spire',
    icon: '🗼',
    desc: 'Blown ruby & gold European finial topper',
  },
  {
    id: 'velvet_bow',
    name: 'Grand Velvet Bow',
    icon: '🎀',
    desc: 'Crimson velvet bow with cascading ribbon tails',
  },
  {
    id: 'crystal_snowflake',
    name: 'Illuminated Snowflake',
    icon: '❄️',
    desc: 'Sparkling silver & frost-glow 6-point snowflake',
  },
  {
    id: 'santa_hat',
    name: 'Classic Santa Hat',
    icon: '🎅',
    desc: 'Plush red velvet cap with fluffy trim & pom-pom',
  },
  {
    id: 'none',
    name: 'None (Bare Peak)',
    icon: '🌲',
    desc: 'Natural Nordmann fir leader tip',
  },
];

function createGoldSpiralMount() {
  const pts = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const r = THREE.MathUtils.lerp(0.042, 0.016, t);
    const a = t * Math.PI * 7;
    pts.push(new THREE.Vector3(Math.cos(a) * r, -0.14 + t * 0.14, Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 40, 0.0045, 6, false);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe6be58,
    roughness: 0.25,
    metalness: 0.9,
  });
  return new THREE.Mesh(geo, mat);
}

function buildBethlehemStar() {
  const group = new THREE.Group();
  group.add(createGoldSpiralMount());

  const starCenterY = 0.21;
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf6cf65,
    emissive: 0x6b4506,
    emissiveIntensity: 0.45,
    roughness: 0.18,
    metalness: 0.88,
    envMapIntensity: 1.5,
  });

  // 4 major cardinal rays (top & bottom elongated) + 4 diagonal rays + 4 Z-axis 3D rays
  const rayConfigs = [
    { angle: 0, len: 0.29, rad: 0.048 },            // Top
    { angle: Math.PI, len: 0.32, rad: 0.048 },      // Bottom
    { angle: Math.PI / 2, len: 0.25, rad: 0.044 },  // Right
    { angle: -Math.PI / 2, len: 0.25, rad: 0.044 }, // Left
    { angle: Math.PI / 4, len: 0.17, rad: 0.032 },
    { angle: (3 * Math.PI) / 4, len: 0.17, rad: 0.032 },
    { angle: -Math.PI / 4, len: 0.17, rad: 0.032 },
    { angle: (-3 * Math.PI) / 4, len: 0.17, rad: 0.032 },
  ];

  const starBody = new THREE.Group();
  starBody.position.y = starCenterY;

  for (const cfg of rayConfigs) {
    const cone = new THREE.ConeGeometry(cfg.rad, cfg.len, 4);
    cone.translate(0, cfg.len * 0.5, 0);
    cone.scale(1.0, 1.0, 0.42);
    const ray = new THREE.Mesh(cone, goldMat);
    ray.rotation.z = cfg.angle;
    ray.castShadow = true;
    starBody.add(ray);
  }

  // Front & back glowing warm jewel core (HDR > 1 triggers optical bloom)
  const coreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 1.95, 1.05),
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 1), coreMat);
  core.scale.set(1, 1, 0.65);
  starBody.add(core);

  group.add(starBody);
  group.userData.lightColor = 0xffdf91;
  group.userData.lightIntensity = 1.6;
  group.userData.lightOffsetY = starCenterY;
  return group;
}

function buildAngelTopper() {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xecc45c,
    roughness: 0.26,
    metalness: 0.86,
  });
  const gownMat = new THREE.MeshStandardMaterial({
    color: 0xfdf8ee,
    roughness: 0.58,
    metalness: 0.08,
  });
  const porcelainMat = new THREE.MeshStandardMaterial({
    color: 0xffe4d1,
    roughness: 0.38,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0xc98c42,
    roughness: 0.65,
  });

  // Flowing pleated ivory skirt cone slipping over the tree peak
  const skirtGeo = new THREE.ConeGeometry(0.145, 0.34, 24, 1, true);
  const pos = skirtGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const a = Math.atan2(vz, vx);
    const pleat = 1.0 + Math.sin(a * 12) * 0.05;
    pos.setXYZ(i, vx * pleat, vy, vz * pleat);
  }
  skirtGeo.computeVertexNormals();
  const skirt = new THREE.Mesh(skirtGeo, gownMat);
  skirt.material.side = THREE.DoubleSide;
  skirt.position.y = 0.07;
  skirt.castShadow = true;
  group.add(skirt);

  // Gold brocade hem ring & waist sash
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.008, 8, 28), goldMat);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = -0.098;
  group.add(hem);

  // Bodice
  const bodice = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.048, 0.095, 16),
    gownMat
  );
  bodice.position.y = 0.24;
  group.add(bodice);

  // Sleeves & praying hands holding a glowing warm star-candle
  for (const side of [-1, 1]) {
    const sleeve = new THREE.Mesh(
      new THREE.ConeGeometry(0.026, 0.095, 12),
      gownMat
    );
    sleeve.position.set(side * 0.038, 0.24, 0.024);
    sleeve.rotation.z = side * 0.52;
    sleeve.rotation.x = -0.55;
    group.add(sleeve);
  }

  const candleGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 12, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 1.05) })
  );
  candleGlow.position.set(0, 0.25, 0.058);
  group.add(candleGlow);

  // Sculpted feathered wings fanning out in back
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.bezierCurveTo(0.06, 0.09, 0.19, 0.14, 0.21, 0.05);
  wingShape.bezierCurveTo(0.19, -0.02, 0.12, -0.09, 0.04, -0.12);
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelSize: 0.004,
    bevelThickness: 0.004,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf7,
    emissive: 0x3b2f18,
    emissiveIntensity: 0.2,
    roughness: 0.42,
    metalness: 0.18,
  });

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, wingMat);
    wing.position.set(side * 0.018, 0.26, -0.028);
    if (side === -1) wing.scale.x = -1;
    wing.rotation.y = side * -0.32;
    wing.castShadow = true;
    group.add(wing);
  }

  // Porcelain head & hair bun
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.038, 18, 16), porcelainMat);
  head.position.y = 0.33;
  group.add(head);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.position.set(0, 0.334, -0.004);
  hairCap.rotation.x = -0.25;
  group.add(hairCap);

  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 12), hairMat);
  bun.position.set(0, 0.355, -0.036);
  group.add(bun);

  // Glowing golden halo
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.046, 0.0048, 8, 28),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.8, 0.85) })
  );
  halo.rotation.x = Math.PI / 2 - 0.18;
  halo.position.set(0, 0.395, -0.006);
  group.add(halo);

  group.userData.lightColor = 0xffe4a8;
  group.userData.lightIntensity = 1.35;
  group.userData.lightOffsetY = 0.28;
  return group;
}

function buildFinialSpire() {
  const group = new THREE.Group();

  const pts = [
    new THREE.Vector2(0.032, -0.09),
    new THREE.Vector2(0.030, -0.01),
    new THREE.Vector2(0.092, 0.055),
    new THREE.Vector2(0.094, 0.09),
    new THREE.Vector2(0.034, 0.145),
    new THREE.Vector2(0.068, 0.195),
    new THREE.Vector2(0.066, 0.225),
    new THREE.Vector2(0.024, 0.275),
    new THREE.Vector2(0.014, 0.37),
    new THREE.Vector2(0.002, 0.48),
  ];
  const spireGeo = new THREE.LatheGeometry(pts, 28);
  spireGeo.computeVertexNormals();

  const rubyGlassMat = new THREE.MeshStandardMaterial({
    color: 0xc91224,
    roughness: 0.1,
    metalness: 0.68,
    envMapIntensity: 1.65,
  });
  const spire = new THREE.Mesh(spireGeo, rubyGlassMat);
  spire.castShadow = true;
  group.add(spire);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf2c957,
    roughness: 0.18,
    metalness: 0.92,
  });
  for (const [ry, rr] of [
    [0.072, 0.095],
    [0.145, 0.036],
    [0.21, 0.068],
  ]) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(rr, 0.0055, 8, 28),
      goldMat
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = ry;
    group.add(band);
  }

  group.userData.lightColor = 0xffb38a;
  group.userData.lightIntensity = 0.65;
  group.userData.lightOffsetY = 0.22;
  return group;
}

function buildVelvetBow() {
  const group = new THREE.Group();

  const velvetMat = new THREE.MeshStandardMaterial({
    color: 0xb80f20,
    roughness: 0.72,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xebc354,
    roughness: 0.28,
    metalness: 0.88,
  });

  const bowCenter = new THREE.Group();
  bowCenter.position.set(0, 0.08, 0.03);

  // Plush center knot
  const knot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.068, 16),
    velvetMat
  );
  knot.rotation.z = Math.PI / 2;
  bowCenter.add(knot);

  const knotBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.043, 0.005, 8, 20),
    goldTrimMat
  );
  knotBand.rotation.y = Math.PI / 2;
  bowCenter.add(knotBand);

  // Double layered ribbon loops left & right
  for (const side of [-1, 1]) {
    for (let layer = 0; layer < 2; layer++) {
      const rScale = layer === 0 ? 1.0 : 0.76;
      const loopCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.13 * rScale, 0.095 * rScale, -0.02 * layer),
        new THREE.Vector3(side * 0.23 * rScale, 0.02 * rScale, 0.01),
        new THREE.Vector3(side * 0.13 * rScale, -0.065 * rScale, 0.02),
        new THREE.Vector3(0, 0, 0),
      ]);
      const loopGeo = new THREE.TubeGeometry(loopCurve, 28, 0.034 * rScale, 10, true);
      loopGeo.scale(1, 1, 0.42);
      const loopMesh = new THREE.Mesh(loopGeo, velvetMat);
      loopMesh.rotation.z = side * (layer === 0 ? 0.08 : 0.28);
      loopMesh.castShadow = true;
      bowCenter.add(loopMesh);
    }

    // Long flowing ribbon tails cascading down the crown
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.02, -0.02, 0),
      new THREE.Vector3(side * 0.09, -0.18, 0.05),
      new THREE.Vector3(side * 0.16, -0.38, 0.09),
      new THREE.Vector3(side * 0.19, -0.58, 0.14),
    ]);
    const tailGeo = new THREE.TubeGeometry(tailCurve, 24, 0.03, 8, false);
    tailGeo.scale(1.1, 1, 0.22);
    const tail = new THREE.Mesh(tailGeo, velvetMat);
    tail.castShadow = true;
    bowCenter.add(tail);
  }

  group.add(bowCenter);
  group.userData.lightColor = 0xffcfa0;
  group.userData.lightIntensity = 0.45;
  group.userData.lightOffsetY = 0.12;
  return group;
}

function buildCrystalSnowflake() {
  const group = new THREE.Group();
  group.add(createGoldSpiralMount());

  const center = new THREE.Group();
  center.position.y = 0.22;

  const iceMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.55, 2.05, 2.55),
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2ff,
    roughness: 0.14,
    metalness: 0.88,
    envMapIntensity: 1.5,
  });

  // 6 dendritic crystal arms + chevrons
  for (let i = 0; i < 6; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 3;

    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.25, 0.016),
      silverMat
    );
    spine.position.y = 0.125;
    arm.add(spine);

    const glowLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.007, 0.23, 0.02),
      iceMat
    );
    glowLine.position.y = 0.12;
    arm.add(glowLine);

    for (const yBranch of [0.11, 0.18]) {
      const len = yBranch === 0.11 ? 0.078 : 0.052;
      for (const side of [-1, 1]) {
        const twig = new THREE.Mesh(
          new THREE.BoxGeometry(0.012, len, 0.014),
          silverMat
        );
        twig.position.set(side * len * 0.35, yBranch + len * 0.25, 0);
        twig.rotation.z = side * -0.78;
        arm.add(twig);
      }
    }
    center.add(arm);
  }

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.022, 6), iceMat);
  hub.rotation.x = Math.PI / 2;
  center.add(hub);

  group.add(center);
  group.userData.lightColor = 0xbfe6ff;
  group.userData.lightIntensity = 1.45;
  group.userData.lightOffsetY = 0.22;
  return group;
}

function buildSantaHatTopper() {
  const group = new THREE.Group();

  const redPlush = new THREE.MeshStandardMaterial({
    color: 0xc91422,
    roughness: 0.86,
    metalness: 0.02,
  });
  const whiteSherpa = new THREE.MeshStandardMaterial({
    color: 0xfbf9f5,
    roughness: 0.95,
    metalness: 0.0,
  });

  // Thick fluffy sherpa brim hugging the crown
  const brim = new THREE.Mesh(
    new THREE.TorusGeometry(0.135, 0.044, 14, 28),
    whiteSherpa
  );
  brim.rotation.x = Math.PI / 2 + 0.08;
  brim.position.y = -0.05;
  brim.castShadow = true;
  group.add(brim);

  // Slouching tapered Santa hat body built from progressive spheres/tubes
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.04, 0),
    new THREE.Vector3(0.01, 0.11, 0.01),
    new THREE.Vector3(0.06, 0.23, 0.02),
    new THREE.Vector3(0.16, 0.25, 0.04),
    new THREE.Vector3(0.23, 0.16, 0.06),
  ]);

  const segments = 24;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPoint(t);
    const radius = THREE.MathUtils.lerp(0.132, 0.022, Math.pow(t, 0.82));
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 16, 12),
      redPlush
    );
    puff.position.copy(pt);
    puff.castShadow = true;
    group.add(puff);
  }

  // Big fluffy snowy pom-pom at tip
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 16), whiteSherpa);
  pom.position.set(0.245, 0.135, 0.065);
  pom.castShadow = true;
  group.add(pom);

  group.userData.lightColor = 0xffdfad;
  group.userData.lightIntensity = 0.4;
  group.userData.lightOffsetY = 0.18;
  return group;
}

export function createTopperController(scene, topperAnchor) {
  const holder = new THREE.Group();
  holder.position.copy(topperAnchor);
  scene.add(holder);

  const topperLight = new THREE.PointLight(0xffdf91, 1.5, 3.2, 1.6);
  holder.add(topperLight);

  let currentTopperId = 'bethlehem_star';
  let activeMesh = null;

  const builders = {
    bethlehem_star: buildBethlehemStar,
    angel: buildAngelTopper,
    finial_spire: buildFinialSpire,
    velvet_bow: buildVelvetBow,
    crystal_snowflake: buildCrystalSnowflake,
    santa_hat: buildSantaHatTopper,
  };

  function setTopper(id) {
    currentTopperId = id;
    if (activeMesh) {
      holder.remove(activeMesh);
      activeMesh = null;
    }

    if (id === 'none' || !builders[id]) {
      topperLight.intensity = 0;
      return;
    }

    activeMesh = builders[id]();
    holder.add(activeMesh);
    topperLight.color.setHex(activeMesh.userData.lightColor || 0xffdf91);
    topperLight.intensity = activeMesh.userData.lightIntensity ?? 1.0;
    topperLight.position.set(0, activeMesh.userData.lightOffsetY || 0.2, 0);
  }

  setTopper(currentTopperId);

  function update(elapsed) {
    if (activeMesh && topperLight.intensity > 0.8) {
      topperLight.intensity =
        (activeMesh.userData.lightIntensity || 1.4) +
        Math.sin(elapsed * 3.1) * 0.12;
    }
  }

  return {
    setTopper,
    getTopper: () => currentTopperId,
    update,
  };
}
