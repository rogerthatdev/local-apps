import * as THREE from 'three';

export const ORNAMENT_CATALOG = [
  // Traditional Ornaments
  {
    id: 'crimson_bauble',
    name: 'Crimson Gold Bauble',
    category: 'traditional',
    icon: '🔴',
    desc: 'Blown ruby glass with gold filigree band',
  },
  {
    id: 'gold_fluted',
    name: 'Champagne Ribbed',
    category: 'traditional',
    icon: '🟡',
    desc: 'Polished champagne gold fluted globe',
  },
  {
    id: 'sapphire_star',
    name: 'Sapphire Starry Globe',
    category: 'traditional',
    icon: '🔵',
    desc: 'Royal blue glass painted with silver stars',
  },
  {
    id: 'emerald_finial',
    name: 'Emerald Finial Drop',
    category: 'traditional',
    icon: '💚',
    desc: 'Vintage European teardrop spire ornament',
  },
  {
    id: 'candy_cane',
    name: 'Peppermint Cane',
    category: 'traditional',
    icon: '🍬',
    desc: 'Striped red & white peppermint hook',
  },
  {
    id: 'sleigh_bell',
    name: 'Brass Sleigh Bell',
    category: 'traditional',
    icon: '🔔',
    desc: 'Polished golden bell with crimson bow',
  },
  {
    id: 'crystal_icicle',
    name: 'Twisted Crystal Icicle',
    category: 'traditional',
    icon: '💎',
    desc: 'Sparkling faceted clear glass icicle',
  },
  {
    id: 'gingerbread',
    name: 'Gingerbread Man',
    category: 'traditional',
    icon: '🍪',
    desc: 'Iced spiced cookie with gumdrop buttons',
  },

  // Funny Souvenir Ornaments
  {
    id: 'xmas_pickle',
    name: 'Lucky Xmas Pickle',
    category: 'souvenir',
    icon: '🥒',
    desc: 'Bumpy green pickle wearing a Santa hat',
  },
  {
    id: 'nyc_pizza',
    name: 'NYC Pepperoni Slice',
    category: 'souvenir',
    icon: '🍕',
    desc: 'Cheesy pizzeria souvenir with 3D pepperoni',
  },
  {
    id: 'flamingo_santa',
    name: 'Holiday Flamingo',
    category: 'souvenir',
    icon: '🦩',
    desc: 'Tropical pink flamingo in a Santa hat',
  },
  {
    id: 'ufo_cow',
    name: 'UFO Cow Abduction',
    category: 'souvenir',
    icon: '🛸',
    desc: 'Area 51 saucer beaming up a tiny cow',
  },
  {
    id: 'coffee_cup',
    name: 'Holiday Barista Cup',
    category: 'souvenir',
    icon: '☕',
    desc: 'To-go coffee cup with festive sleeve',
  },
  {
    id: 'tp_2020',
    name: '2020 Souvenir TP Roll',
    category: 'souvenir',
    icon: '🧻',
    desc: 'Quilted roll wrapped in a holiday bow',
  },
  {
    id: 'street_taco',
    name: 'Supreme Fiesta Taco',
    category: 'souvenir',
    icon: '🌮',
    desc: 'Crunchy taco shell loaded with toppings',
  },
  {
    id: 'rubber_ducky',
    name: 'Cozy Scarf Ducky',
    category: 'souvenir',
    icon: '🦆',
    desc: 'Yellow bath duck bundled in a knit scarf',
  },
];

// Shared procedural textures & materials cache so placing 100+ ornaments stays silky fast
const cache = {};

function getCached(key, fn) {
  if (!cache[key]) cache[key] = fn();
  return cache[key];
}

function getCommonMaterials() {
  return getCached('commonMats', () => ({
    goldCap: new THREE.MeshStandardMaterial({
      color: 0xe6be5c,
      roughness: 0.24,
      metalness: 0.9,
    }),
    silverCap: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.92,
    }),
    hookWire: new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.35,
      metalness: 0.85,
    }),
    redVelvet: new THREE.MeshStandardMaterial({
      color: 0xb81422,
      roughness: 0.78,
      metalness: 0.05,
    }),
    whiteFluff: new THREE.MeshStandardMaterial({
      color: 0xfaf8f5,
      roughness: 0.92,
      metalness: 0.0,
    }),
  }));
}

/**
 * Adds a wire hanging hook + metallic ornament crown cap so origin (0,0,0) is the branch contact point.
 */
function addHangingCap(group, capOffsetY = -0.042, useSilver = false) {
  const mats = getCommonMaterials();

  // Thin wire hook loop from y = 0.008 down to capOffsetY
  const hookGeo = getCached('hookGeo', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.008, -0.008),
      new THREE.Vector3(0, 0.016, 0),
      new THREE.Vector3(0, 0.0, 0.007),
      new THREE.Vector3(0, -0.042, 0),
    ]);
    return new THREE.TubeGeometry(curve, 12, 0.0022, 6, false);
  });
  const hook = new THREE.Mesh(hookGeo, mats.hookWire);
  group.add(hook);

  const capGeo = getCached('capGeo', () =>
    new THREE.CylinderGeometry(0.016, 0.02, 0.018, 12)
  );
  const cap = new THREE.Mesh(
    capGeo,
    useSilver ? mats.silverCap : mats.goldCap
  );
  cap.position.y = capOffsetY;
  group.add(cap);
}

function addMiniSantaHat(parent, x, y, z, scale = 1.0) {
  const mats = getCommonMaterials();
  const hat = new THREE.Group();
  hat.position.set(x, y, z);
  hat.scale.setScalar(scale);

  const brim = new THREE.Mesh(
    new THREE.TorusGeometry(0.028, 0.009, 8, 16),
    mats.whiteFluff
  );
  brim.rotation.x = Math.PI / 2;
  hat.add(brim);

  const coneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.004, 0),
    new THREE.Vector3(0.005, 0.032, 0),
    new THREE.Vector3(0.022, 0.048, 0.006),
  ]);
  const cone = new THREE.Mesh(
    new THREE.TubeGeometry(coneCurve, 10, 0.016, 10, false),
    mats.redVelvet
  );
  // Taper cone manually via vertex positions? Or stack 2 cones for crisp silhouette:
  cone.visible = false;

  const mainCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.027, 0.052, 14),
    mats.redVelvet
  );
  mainCone.position.set(0.004, 0.026, 0);
  mainCone.rotation.z = -0.24;
  hat.add(mainCone);

  const pom = new THREE.Mesh(
    new THREE.SphereGeometry(0.01, 10, 10),
    mats.whiteFluff
  );
  pom.position.set(0.014, 0.052, 0);
  hat.add(pom);

  parent.add(hat);
}

function createCrimsonBauble() {
  const group = new THREE.Group();
  addHangingCap(group, -0.04, false);

  const mat = getCached('crimsonBaubleMat', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#b80c1c';
    ctx.fillRect(0, 0, 256, 128);
    // Gold filigree waist band
    ctx.fillStyle = '#e8c15a';
    ctx.fillRect(0, 56, 256, 16);
    ctx.fillStyle = '#fff2be';
    for (let x = 8; x < 256; x += 16) {
      ctx.beginPath();
      ctx.arc(x, 64, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.14,
      metalness: 0.35,
      envMapIntensity: 1.35,
    });
  });

  const geo = getCached('baubleSphereGeo', () =>
    new THREE.SphereGeometry(0.072, 24, 20)
  );
  const ball = new THREE.Mesh(geo, mat);
  ball.position.y = -0.112;
  ball.castShadow = true;
  group.add(ball);
  return group;
}

function createGoldFluted() {
  const group = new THREE.Group();
  addHangingCap(group, -0.04, false);

  const geo = getCached('goldFlutedGeo', () => {
    const g = new THREE.SphereGeometry(0.072, 32, 20);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const angle = Math.atan2(vz, vx);
      const rib = 1.0 + Math.cos(angle * 14) * 0.055;
      pos.setXYZ(i, vx * rib, vy * 1.06, vz * rib);
    }
    g.computeVertexNormals();
    return g;
  });

  const mat = getCached('goldFlutedMat', () =>
    new THREE.MeshStandardMaterial({
      color: 0xf0c75e,
      roughness: 0.18,
      metalness: 0.92,
      envMapIntensity: 1.4,
    })
  );

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -0.114;
  mesh.castShadow = true;
  group.add(mesh);
  return group;
}

function createSapphireStar() {
  const group = new THREE.Group();
  addHangingCap(group, -0.04, true);

  const mat = getCached('sapphireStarMat', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#0c276e');
    grad.addColorStop(0.5, '#1542ad');
    grad.addColorStop(1, '#091d54');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    // Draw crisp silver stars & dots
    ctx.fillStyle = '#e8f1ff';
    const stars = [
      [32, 48], [96, 68], [160, 44], [220, 72], [64, 84], [192, 86], [128, 42],
    ];
    for (const [sx, sy] of stars) {
      ctx.beginPath();
      for (let p = 0; p < 8; p++) {
        const r = p % 2 === 0 ? 9 : 2.5;
        const a = (p * Math.PI) / 4;
        const px = sx + Math.cos(a) * r;
        const py = sy + Math.sin(a) * r;
        if (p === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.13,
      metalness: 0.42,
      envMapIntensity: 1.35,
    });
  });

  const geo = getCached('baubleSphereGeo', () =>
    new THREE.SphereGeometry(0.072, 24, 20)
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -0.112;
  mesh.castShadow = true;
  group.add(mesh);
  return group;
}

function createEmeraldFinial() {
  const group = new THREE.Group();
  addHangingCap(group, -0.038, false);

  const geo = getCached('emeraldFinialGeo', () => {
    const pts = [
      new THREE.Vector2(0.0, -0.19),
      new THREE.Vector2(0.005, -0.165),
      new THREE.Vector2(0.018, -0.13),
      new THREE.Vector2(0.056, -0.082),
      new THREE.Vector2(0.058, -0.055),
      new THREE.Vector2(0.025, -0.022),
      new THREE.Vector2(0.012, 0.0),
    ];
    const g = new THREE.LatheGeometry(pts, 22);
    g.computeVertexNormals();
    return g;
  });

  const mat = getCached('emeraldFinialMat', () =>
    new THREE.MeshStandardMaterial({
      color: 0x0d8a47,
      roughness: 0.15,
      metalness: 0.55,
      envMapIntensity: 1.4,
    })
  );

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -0.04;
  mesh.castShadow = true;
  group.add(mesh);

  // Gold accent ring around belly
  const ring = new THREE.Mesh(
    getCached('finialRingGeo', () => new THREE.TorusGeometry(0.057, 0.0045, 8, 24)),
    getCommonMaterials().goldCap
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.11;
  group.add(ring);

  return group;
}

function createCandyCane() {
  const group = new THREE.Group();

  const geo = getCached('candyCaneGeo', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.042, -0.045, 0),
      new THREE.Vector3(-0.036, -0.008, 0),
      new THREE.Vector3(0.0, 0.008, 0),
      new THREE.Vector3(0.032, -0.012, 0),
      new THREE.Vector3(0.032, -0.095, 0),
      new THREE.Vector3(0.032, -0.185, 0),
    ]);
    return new THREE.TubeGeometry(curve, 32, 0.0135, 12, false);
  });

  const mat = getCached('candyCaneMat', () => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fffaf2';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#d91424';
    ctx.lineWidth = 22;
    for (let i = -128; i < 256; i += 44) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 128);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 1);
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.22,
      metalness: 0.05,
    });
  });

  const cane = new THREE.Mesh(geo, mat);
  cane.castShadow = true;
  group.add(cane);

  // Tiny green ribbon bow on the cane stem
  const bowMat = getCached('caneBowMat', () =>
    new THREE.MeshStandardMaterial({ color: 0x157a34, roughness: 0.55 })
  );
  const bow = new THREE.Mesh(
    new THREE.TorusGeometry(0.016, 0.0045, 8, 16),
    bowMat
  );
  bow.position.set(0.032, -0.068, 0.008);
  group.add(bow);

  return group;
}

function createSleighBell() {
  const group = new THREE.Group();
  const mats = getCommonMaterials();
  addHangingCap(group, -0.036, false);

  const bellMat = getCached('sleighBellMat', () =>
    new THREE.MeshStandardMaterial({
      color: 0xebb944,
      roughness: 0.2,
      metalness: 0.92,
      envMapIntensity: 1.45,
    })
  );

  const bell = new THREE.Mesh(
    getCached('sleighBellBody', () => new THREE.SphereGeometry(0.066, 22, 18)),
    bellMat
  );
  bell.position.y = -0.105;
  bell.castShadow = true;
  group.add(bell);

  // Raised equatorial crimp ridge
  const ridge = new THREE.Mesh(
    getCached('bellRidge', () => new THREE.TorusGeometry(0.066, 0.005, 8, 24)),
    bellMat
  );
  ridge.rotation.x = Math.PI / 2;
  ridge.position.y = -0.105;
  group.add(ridge);

  // Dark acoustic slot cutout cross at bottom
  const slotMat = getCached('bellSlotMat', () =>
    new THREE.MeshBasicMaterial({ color: 0x1a0f05 })
  );
  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.02, 0.014),
    slotMat
  );
  slot.position.y = -0.162;
  group.add(slot);

  // Crimson velvet bow on top
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(0.022, 0.007, 8, 14),
      mats.redVelvet
    );
    loop.position.set(side * 0.022, -0.038, 0.012);
    loop.rotation.z = side * 0.35;
    group.add(loop);
  }

  return group;
}

function createCrystalIcicle() {
  const group = new THREE.Group();
  addHangingCap(group, -0.028, true);

  const geo = getCached('crystalIcicleGeo', () => {
    const g = new THREE.ConeGeometry(0.028, 0.21, 7, 14);
    // Invert cone so point is downward and top is at y=0
    g.rotateX(Math.PI);
    g.translate(0, -0.105, 0);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const twist = vy * 24.0;
      const cosT = Math.cos(twist);
      const sinT = Math.sin(twist);
      const wave = 1.0 + Math.sin(vy * 55) * 0.12;
      pos.setXYZ(
        i,
        (vx * cosT - vz * sinT) * wave,
        vy,
        (vx * sinT + vz * cosT) * wave
      );
    }
    g.computeVertexNormals();
    return g;
  });

  const mat = getCached('crystalIcicleMat', () =>
    new THREE.MeshPhysicalMaterial({
      color: 0xdff2ff,
      roughness: 0.08,
      metalness: 0.15,
      transmission: 0.65,
      thickness: 0.08,
      ior: 1.52,
      clearcoat: 1.0,
      envMapIntensity: 1.6,
    })
  );

  const icicle = new THREE.Mesh(geo, mat);
  icicle.position.y = -0.032;
  group.add(icicle);
  return group;
}

function createGingerbreadMan() {
  const group = new THREE.Group();
  addHangingCap(group, -0.032, false);

  const cookieMat = getCached('cookieMat', () =>
    new THREE.MeshStandardMaterial({
      color: 0x9c5a25,
      roughness: 0.85,
      metalness: 0.02,
    })
  );
  const icingMat = getCommonMaterials().whiteFluff;

  const cookie = new THREE.Group();
  cookie.position.y = -0.115;

  // Head
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.016, 16), cookieMat);
  head.rotation.x = Math.PI / 2;
  head.position.y = 0.052;
  cookie.add(head);

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.016, 14), cookieMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.y = 0.0;
  cookie.add(torso);

  // Arms & Legs
  const limbGeo = new THREE.CapsuleGeometry(0.011, 0.042, 6, 8);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(limbGeo, cookieMat);
    arm.position.set(side * 0.042, 0.012, 0);
    arm.rotation.z = side * 1.15;
    cookie.add(arm);

    const leg = new THREE.Mesh(limbGeo, cookieMat);
    leg.position.set(side * 0.022, -0.048, 0);
    leg.rotation.z = side * 0.32;
    cookie.add(leg);
  }

  // Icing eyes & gumdrop buttons (on both front & back so looks great from all angles!)
  const dotGeo = new THREE.SphereGeometry(0.0055, 8, 8);
  const redGum = getCommonMaterials().redVelvet;
  const greenGum = new THREE.MeshStandardMaterial({ color: 0x1ca844, roughness: 0.4 });
  for (const zSign of [-1, 1]) {
    const z = zSign * 0.009;
    for (const sx of [-0.011, 0.011]) {
      const eye = new THREE.Mesh(dotGeo, icingMat);
      eye.position.set(sx, 0.056, z);
      cookie.add(eye);
    }
    const b1 = new THREE.Mesh(dotGeo, redGum);
    b1.position.set(0, 0.012, z);
    cookie.add(b1);
    const b2 = new THREE.Mesh(dotGeo, greenGum);
    b2.position.set(0, -0.012, z);
    cookie.add(b2);
  }

  group.add(cookie);
  return group;
}

// ============================================================================
// FUNNY SOUVENIR ORNAMENTS
// ============================================================================

function createChristmasPickle() {
  const group = new THREE.Group();
  addHangingCap(group, -0.032, false);

  const pickleMat = getCached('pickleMat', () =>
    new THREE.MeshStandardMaterial({
      color: 0x2b7a29,
      roughness: 0.28,
      metalness: 0.15,
      envMapIntensity: 1.1,
    })
  );

  const bodyGeo = getCached('pickleBodyGeo', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, -0.04, 0),
      new THREE.Vector3(0.014, -0.09, 0.005),
      new THREE.Vector3(0.008, -0.145, -0.004),
      new THREE.Vector3(-0.012, -0.19, 0),
    ]);
    return new THREE.TubeGeometry(curve, 20, 0.026, 12, true);
  });

  const body = new THREE.Mesh(bodyGeo, pickleMat);
  body.castShadow = true;
  group.add(body);

  // Rounded ends + classic pickle bumps!
  const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), pickleMat);
  capTop.position.set(0, -0.044, 0);
  group.add(capTop);
  const capBot = new THREE.Mesh(new THREE.SphereGeometry(0.023, 10, 10), pickleMat);
  capBot.position.set(-0.011, -0.186, 0);
  group.add(capBot);

  const bumpGeo = getCached('pickleBump', () => new THREE.SphereGeometry(0.0065, 6, 6));
  for (let i = 0; i < 14; i++) {
    const y = -0.055 - (i / 14) * 0.125;
    const a = i * 2.2;
    const bump = new THREE.Mesh(bumpGeo, pickleMat);
    bump.position.set(
      0.006 + Math.cos(a) * 0.026,
      y,
      Math.sin(a) * 0.026
    );
    group.add(bump);
  }

  addMiniSantaHat(group, 0, -0.032, 0, 0.85);
  return group;
}

function createPizzaSlice() {
  const group = new THREE.Group();
  addHangingCap(group, -0.032, false);

  const sliceGroup = new THREE.Group();
  sliceGroup.position.y = -0.045;

  const crustMat = getCached('pizzaCrustMat', () =>
    new THREE.MeshStandardMaterial({ color: 0xd48c3b, roughness: 0.78 })
  );
  const cheeseMat = getCached('pizzaCheeseMat', () =>
    new THREE.MeshStandardMaterial({ color: 0xffcf4d, roughness: 0.42 })
  );
  const pepMat = getCached('pizzaPepMat', () =>
    new THREE.MeshStandardMaterial({ color: 0xb81d18, roughness: 0.38 })
  );

  // Triangular pizza wedge extruded (crust base)
  const wedgeGeo = getCached('pizzaWedgeGeo', () => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.058, 0);
    shape.lineTo(0.058, 0);
    shape.lineTo(0, -0.155);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
    });
  });
  const base = new THREE.Mesh(wedgeGeo, crustMat);
  base.position.z = -0.006;
  base.castShadow = true;
  sliceGroup.add(base);

  // Puffy golden top crust cylinder
  const rim = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.015, 0.105, 6, 10),
    crustMat
  );
  rim.rotation.z = Math.PI / 2;
  rim.position.set(0, 0.002, 0);
  sliceGroup.add(rim);

  // Melted cheese & pepperoni on both sides
  const cheeseGeo = getCached('pizzaCheeseGeo', () => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.048, -0.014);
    shape.lineTo(0.048, -0.014);
    shape.lineTo(0, -0.145);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  });

  const pepGeo = getCached('pepGeo', () =>
    new THREE.CylinderGeometry(0.014, 0.014, 0.005, 12)
  );
  const pepCoords = [
    [-0.02, -0.042],
    [0.022, -0.048],
    [-0.006, -0.078],
    [0.014, -0.098],
    [-0.002, -0.122],
  ];

  for (const side of [-1, 1]) {
    const ch = new THREE.Mesh(cheeseGeo, cheeseMat);
    ch.position.z = side * 0.0095;
    if (side === -1) ch.rotation.y = Math.PI;
    sliceGroup.add(ch);

    for (const [px, py] of pepCoords) {
      const pep = new THREE.Mesh(pepGeo, pepMat);
      pep.rotation.x = Math.PI / 2;
      pep.position.set(px, py, side * 0.011);
      sliceGroup.add(pep);
    }
  }

  group.add(sliceGroup);
  return group;
}

function createFlamingoSanta() {
  const group = new THREE.Group();
  addHangingCap(group, -0.03, false);

  const pinkMat = getCached('flamingoPink', () =>
    new THREE.MeshStandardMaterial({ color: 0xff5ca8, roughness: 0.45 })
  );
  const darkPinkMat = getCached('flamingoWing', () =>
    new THREE.MeshStandardMaterial({ color: 0xe62e84, roughness: 0.48 })
  );
  const legMat = getCached('flamingoLeg', () =>
    new THREE.MeshStandardMaterial({ color: 0xff8ec4, roughness: 0.5 })
  );
  const blackMat = getCached('obsidianMat', () =>
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.2 })
  );

  // Plump oval flamingo body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 14), pinkMat);
  body.scale.set(1.35, 0.9, 0.88);
  body.position.set(-0.012, -0.125, 0);
  body.castShadow = true;
  group.add(body);

  // Wing detail on both sides
  for (const z of [-0.032, 0.032]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), darkPinkMat);
    wing.scale.set(1.3, 0.7, 0.35);
    wing.position.set(-0.015, -0.124, z);
    group.add(wing);
  }

  // Graceful S-curved neck
  const neckGeo = getCached('flamingoNeckGeo', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.028, -0.115, 0),
      new THREE.Vector3(0.052, -0.085, 0),
      new THREE.Vector3(0.026, -0.052, 0),
      new THREE.Vector3(0.034, -0.035, 0),
    ]);
    return new THREE.TubeGeometry(curve, 18, 0.01, 8, false);
  });
  group.add(new THREE.Mesh(neckGeo, pinkMat));

  // Head & curved tropical beak
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), pinkMat);
  head.position.set(0.036, -0.034, 0);
  group.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.028, 8), blackMat);
  beak.position.set(0.056, -0.042, 0);
  beak.rotation.z = -Math.PI * 0.68;
  group.add(beak);

  // Dangling skinny legs
  const legGeo = new THREE.CylinderGeometry(0.0032, 0.0032, 0.075, 6);
  const leg1 = new THREE.Mesh(legGeo, legMat);
  leg1.position.set(-0.016, -0.185, 0.01);
  group.add(leg1);
  const leg2 = new THREE.Mesh(legGeo, legMat);
  leg2.position.set(-0.004, -0.18, -0.01);
  leg2.rotation.z = 0.25;
  group.add(leg2);

  // Mini Santa hat on flamingo's head!
  addMiniSantaHat(group, 0.034, -0.02, 0, 0.65);

  return group;
}

function createUfoCow() {
  const group = new THREE.Group();
  addHangingCap(group, -0.028, true);

  const chromeMat = getCached('ufoChrome', () =>
    new THREE.MeshStandardMaterial({
      color: 0xd4dce8,
      roughness: 0.16,
      metalness: 0.92,
      envMapIntensity: 1.5,
    })
  );
  const domeMat = getCached('ufoDome', () =>
    new THREE.MeshPhysicalMaterial({
      color: 0x7ef9ff,
      roughness: 0.1,
      transmission: 0.65,
      transparent: true,
      opacity: 0.82,
    })
  );
  const neonMat = getCached('ufoNeon', () =>
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.2, 1.1) })
  );
  const beamMat = getCached('ufoBeam', () =>
    new THREE.MeshBasicMaterial({
      color: 0x52ffc8,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // Saucer disc
  const saucer = new THREE.Mesh(new THREE.SphereGeometry(0.076, 24, 14), chromeMat);
  saucer.scale.set(1, 0.24, 1);
  saucer.position.y = -0.072;
  saucer.castShadow = true;
  group.add(saucer);

  // Glowing cockpit dome + tiny alien inside!
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    domeMat
  );
  dome.position.y = -0.064;
  group.add(dome);

  const alien = new THREE.Mesh(
    new THREE.SphereGeometry(0.015, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.3 })
  );
  alien.position.y = -0.052;
  group.add(alien);

  // Glowing rim lights around saucer
  const rimLightGeo = new THREE.SphereGeometry(0.0055, 6, 6);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rl = new THREE.Mesh(rimLightGeo, neonMat);
    rl.position.set(Math.cos(a) * 0.073, -0.072, Math.sin(a) * 0.073);
    group.add(rl);
  }

  // Translucent tractor beam cone
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(0.052, 0.115, 18, 1, true),
    beamMat
  );
  beam.position.y = -0.135;
  group.add(beam);

  // Tiny levitating spotted cow inside the beam!
  const cow = new THREE.Group();
  cow.position.set(0, -0.152, 0);
  cow.rotation.set(0.35, 0.5, -0.28);
  const cowWhite = getCommonMaterials().whiteFluff;
  const cowBlack = new THREE.MeshStandardMaterial({ color: 0x1f2937 });
  const cowBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.02, 6, 8), cowWhite);
  cowBody.rotation.z = Math.PI / 2;
  cow.add(cowBody);
  const cowSpot = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 8), cowBlack);
  cowSpot.position.set(-0.003, 0.006, 0.005);
  cow.add(cowSpot);
  const cowHead = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.014), cowWhite);
  cowHead.position.set(0.018, 0.008, 0);
  cow.add(cowHead);
  group.add(cow);

  return group;
}

function createCoffeeCup() {
  const group = new THREE.Group();
  addHangingCap(group, -0.032, false);

  const cupWhite = getCommonMaterials().whiteFluff;
  const cupRed = getCached('holidayCupRed', () =>
    new THREE.MeshStandardMaterial({ color: 0xc81e2b, roughness: 0.45 })
  );
  const sleeveKraft = getCached('kraftMat', () =>
    new THREE.MeshStandardMaterial({ color: 0xb58654, roughness: 0.88 })
  );
  const logoGreen = getCached('baristaGreen', () =>
    new THREE.MeshStandardMaterial({ color: 0x0b7043, roughness: 0.4 })
  );

  // Tapered holiday red cup
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.031, 0.115, 20),
    cupRed
  );
  body.position.y = -0.108;
  body.castShadow = true;
  group.add(body);

  // Kraft cardboard sleeve + green barista medallion
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.041, 0.036, 0.052, 20),
    sleeveKraft
  );
  sleeve.position.y = -0.108;
  group.add(sleeve);

  for (const zSign of [-1, 1]) {
    const logo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.004, 14),
      logoGreen
    );
    logo.rotation.x = Math.PI / 2;
    logo.position.set(0, -0.108, zSign * 0.038);
    group.add(logo);
  }

  // White travel sip-lid
  const lidRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.047, 0.012, 20),
    cupWhite
  );
  lidRim.position.y = -0.046;
  group.add(lidRim);

  const lidTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.046, 0.01, 20),
    cupWhite
  );
  lidTop.position.y = -0.037;
  group.add(lidTop);

  return group;
}

function createTpRoll2020() {
  const group = new THREE.Group();
  addHangingCap(group, -0.034, false);

  const mats = getCommonMaterials();
  const kraft = getCached('tpKraft', () =>
    new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.9 })
  );

  const rollGroup = new THREE.Group();
  rollGroup.position.y = -0.102;
  rollGroup.rotation.z = 0.12;

  // Plush white roll cylinder oriented horizontally so you see the iconic core!
  const paper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.088, 22),
    mats.whiteFluff
  );
  paper.rotation.z = Math.PI / 2;
  paper.castShadow = true;
  rollGroup.add(paper);

  // Cardboard inner core
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.091, 16),
    kraft
  );
  core.rotation.z = Math.PI / 2;
  rollGroup.add(core);

  const hole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.093, 14),
    new THREE.MeshBasicMaterial({ color: 0x261a10 })
  );
  hole.rotation.z = Math.PI / 2;
  rollGroup.add(hole);

  // Hanging loose TP sheet square!
  const sheet = new THREE.Mesh(
    new THREE.BoxGeometry(0.082, 0.065, 0.003),
    mats.whiteFluff
  );
  sheet.position.set(0, -0.048, 0.051);
  sheet.rotation.x = 0.15;
  rollGroup.add(sheet);

  // Festive red satin ribbon belt & bow around the roll
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0535, 0.0535, 0.016, 22),
    mats.redVelvet
  );
  belt.rotation.z = Math.PI / 2;
  rollGroup.add(belt);

  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(0.018, 0.0055, 8, 14),
      mats.redVelvet
    );
    loop.position.set(side * 0.018, 0.056, 0);
    loop.rotation.z = side * 0.4;
    rollGroup.add(loop);
  }

  group.add(rollGroup);
  return group;
}

function createStreetTaco() {
  const group = new THREE.Group();
  addHangingCap(group, -0.035, false);

  const taco = new THREE.Group();
  taco.position.y = -0.095;

  const shellMat = getCached('tacoShellMat', () =>
    new THREE.MeshStandardMaterial({
      color: 0xe8a938,
      roughness: 0.72,
      side: THREE.DoubleSide,
    })
  );
  const beefMat = new THREE.MeshStandardMaterial({ color: 0x5c2e14, roughness: 0.85 });
  const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x4ade4b, roughness: 0.65 });
  const tomatoMat = new THREE.MeshStandardMaterial({ color: 0xe11d2e, roughness: 0.35 });
  const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.5 });

  // Folded crunchy corn shell (two curved half-discs)
  const halfDisc = new THREE.CircleGeometry(0.068, 18, 0, Math.PI);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(halfDisc, shellMat);
    wall.position.set(0, -0.032, side * 0.018);
    wall.rotation.x = side * -0.22;
    wall.castShadow = true;
    taco.add(wall);
  }

  // Beef filling along fold
  const beef = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.016, 0.09, 6, 8),
    beefMat
  );
  beef.rotation.z = Math.PI / 2;
  beef.position.y = -0.005;
  taco.add(beef);

  // Ruffled lettuce, diced tomatoes, & sour cream dollop along top opening!
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.016;
    const yCurve = Math.cos((i / 3.5) * 1.2) * 0.022;
    const letBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.015, 8, 8),
      lettuceMat
    );
    letBall.position.set(x, yCurve, (i % 2 === 0 ? 1 : -1) * 0.006);
    taco.add(letBall);

    if (i % 2 === 0) {
      const tom = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.012, 0.012),
        tomatoMat
      );
      tom.position.set(x + 0.004, yCurve + 0.01, 0);
      tom.rotation.set(i, i * 0.5, 0);
      taco.add(tom);
    } else {
      const ch = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.005, 0.006),
        cheeseMat
      );
      ch.position.set(x, yCurve + 0.012, 0);
      ch.rotation.z = i * 0.4;
      taco.add(ch);
    }
  }

  // Dollop of sour cream on center
  const cream = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 10, 10),
    getCommonMaterials().whiteFluff
  );
  cream.position.set(0, 0.03, 0);
  taco.add(cream);

  group.add(taco);
  return group;
}

function createRubberDucky() {
  const group = new THREE.Group();
  addHangingCap(group, -0.03, false);

  const duckYellow = getCached('duckYellow', () =>
    new THREE.MeshStandardMaterial({
      color: 0xffd60a,
      roughness: 0.28,
      metalness: 0.05,
    })
  );
  const billOrange = getCached('duckOrange', () =>
    new THREE.MeshStandardMaterial({ color: 0xff6d00, roughness: 0.35 })
  );
  const eyeBlack = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1 });
  const mats = getCommonMaterials();

  const duck = new THREE.Group();
  duck.position.y = -0.115;

  // Plump body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 14), duckYellow);
  body.scale.set(1.25, 0.88, 0.95);
  body.position.set(-0.008, -0.018, 0);
  body.castShadow = true;
  duck.add(body);

  // Perky tail
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.032, 10), duckYellow);
  tail.position.set(-0.055, 0.0, 0);
  tail.rotation.z = 0.75;
  duck.add(tail);

  // Round head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.031, 16, 14), duckYellow);
  head.position.set(0.022, 0.032, 0);
  duck.add(head);

  // Duck bill
  const bill = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), billOrange);
  bill.scale.set(1.35, 0.45, 0.95);
  bill.position.set(0.052, 0.026, 0);
  duck.add(bill);

  // Glossy eyes
  for (const z of [-0.022, 0.022]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 8), eyeBlack);
    eye.position.set(0.038, 0.04, z);
    duck.add(eye);
  }

  // Cozy crimson winter scarf around neck!
  const scarf = new THREE.Mesh(
    new THREE.TorusGeometry(0.027, 0.009, 8, 18),
    mats.redVelvet
  );
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0.018, 0.008, 0);
  duck.add(scarf);

  const scarfTail = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.042, 0.008),
    mats.redVelvet
  );
  scarfTail.position.set(0.026, -0.012, 0.03);
  scarfTail.rotation.z = 0.2;
  duck.add(scarfTail);

  group.add(duck);
  return group;
}

const BUILDERS = {
  crimson_bauble: createCrimsonBauble,
  gold_fluted: createGoldFluted,
  sapphire_star: createSapphireStar,
  emerald_finial: createEmeraldFinial,
  candy_cane: createCandyCane,
  sleigh_bell: createSleighBell,
  crystal_icicle: createCrystalIcicle,
  gingerbread: createGingerbreadMan,
  xmas_pickle: createChristmasPickle,
  nyc_pizza: createPizzaSlice,
  flamingo_santa: createFlamingoSanta,
  ufo_cow: createUfoCow,
  coffee_cup: createCoffeeCup,
  tp_2020: createTpRoll2020,
  street_taco: createStreetTaco,
  rubber_ducky: createRubberDucky,
};

export function createOrnamentMesh(typeId) {
  const builder = BUILDERS[typeId] || BUILDERS.crimson_bauble;
  const mesh = builder();
  mesh.userData.ornamentType = typeId;
  return mesh;
}
