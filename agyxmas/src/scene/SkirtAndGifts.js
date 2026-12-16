import * as THREE from 'three';

export const SKIRT_OPTIONS = [
  {
    id: 'white_snow',
    name: 'Fluffy White Snow Drift',
    swatch: 'radial-gradient(circle, #ffffff 45%, #dbeafe 100%)',
    desc: 'Plush sparkling snow-drift faux fur blanket',
  },
  {
    id: 'red_white_nordic',
    name: 'Red & White Nordic Knit',
    swatch: 'repeating-linear-gradient(45deg, #c81927 0 8px, #fff8f0 8px 16px)',
    desc: 'Scandinavian fair-isle snowflakes & white sherpa trim',
  },
  {
    id: 'red_gold_velvet',
    name: 'Crimson Velvet & Gold',
    swatch: 'radial-gradient(circle, #9e0b18 62%, #ebd06b 100%)',
    desc: 'Quilted ruby velvet with braided gold bullion border',
  },
  {
    id: 'tartan_plaid',
    name: 'Royal Stewart Tartan',
    swatch: 'linear-gradient(90deg, #b81422 40%, #14532d 40% 70%, #eab308 70%)',
    desc: 'Classic red, forest green & gold Scottish plaid',
  },
  {
    id: 'burlap_buffalo',
    name: 'Burlap & Buffalo Check',
    swatch: 'linear-gradient(135deg, #c29d70 55%, #b91c1c 55%)',
    desc: 'Woven farmhouse linen with red & black check border',
  },
  {
    id: 'none',
    name: 'None (Cast-Iron Stand)',
    swatch: 'linear-gradient(135deg, #1b3824, #d4a84f)',
    desc: 'Bare hardwood floor showcasing the cast-iron tree stand',
  },
];

function createSkirtTexture(styleId) {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  if (styleId === 'white_snow') {
    const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 512);
    grad.addColorStop(0, '#eef5fc');
    grad.addColorStop(0.65, '#ffffff');
    grad.addColorStop(1, '#e2eef8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle soft snow crystals & plush fiber flecks
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const alpha = 0.08 + Math.random() * 0.14;
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(205, 226, 248, ${alpha})`
          : `rgba(255, 255, 255, ${alpha + 0.15})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + Math.random() * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (styleId === 'red_white_nordic') {
    // Classic Red & White Christmas Sweater / Fair Isle Circular Pattern
    ctx.fillStyle = '#bd1624';
    ctx.fillRect(0, 0, size, size);

    // Subtle knit stitch texture
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    for (let r = 60; r < 500; r += 8) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Concentric white Nordic bands
    const drawRing = (r, width, color = '#fff7ed') => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    };

    drawRing(475, 42, '#fffaf5'); // Outer fluffy white border
    drawRing(432, 8, '#fff7ed');
    drawRing(305, 10, '#fff7ed');
    drawRing(195, 8, '#fff7ed');

    // Zig-zag chevron ring at r=405 and r=220
    for (const zr of [408, 222]) {
      const steps = 64;
      ctx.strokeStyle = '#fff7ed';
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const rr = zr + (i % 2 === 0 ? -10 : 10);
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // 16 Nordic 8-point stars / snowflakes in the main band (r=356)
    ctx.strokeStyle = '#fff7ed';
    ctx.fillStyle = '#fff7ed';
    const numMotifs = 16;
    for (let i = 0; i < numMotifs; i++) {
      const a = (i / numMotifs) * Math.PI * 2;
      const mx = cx + Math.cos(a) * 356;
      const my = cy + Math.sin(a) * 356;

      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(a);
      ctx.lineWidth = 5;
      for (let k = 0; k < 4; k++) {
        const ka = (k * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ka) * -24, Math.sin(ka) * -24);
        ctx.lineTo(Math.cos(ka) * 24, Math.sin(ka) * 24);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Little white pine trees in inner band (r=262)
      const tx = cx + Math.cos(a + Math.PI / numMotifs) * 262;
      const ty = cy + Math.sin(a + Math.PI / numMotifs) * 262;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(a + Math.PI / numMotifs + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(15, 12);
      ctx.lineTo(-15, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (styleId === 'red_gold_velvet') {
    const grad = ctx.createRadialGradient(cx, cy, 50, cx, cy, 500);
    grad.addColorStop(0, '#6e0712');
    grad.addColorStop(0.7, '#9e0e1d');
    grad.addColorStop(1, '#7a0915');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle diamond quilting lines
    ctx.strokeStyle = 'rgba(45, 2, 6, 0.35)';
    ctx.lineWidth = 3;
    for (let i = -size; i < size * 2; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.moveTo(i, size);
      ctx.lineTo(i + size, 0);
      ctx.stroke();
    }

    // Gold bullion outer border & scrollwork ring
    ctx.strokeStyle = '#ebd06b';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.arc(cx, cy, 478, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, 442, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.fillStyle = '#f7df86';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 418, cy + Math.sin(a) * 418, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (styleId === 'tartan_plaid') {
    ctx.fillStyle = '#b31522';
    ctx.fillRect(0, 0, size, size);

    // Woven tartan bands
    const step = 128;
    for (let p = 0; p < size; p += step) {
      ctx.fillStyle = 'rgba(15, 72, 36, 0.68)';
      ctx.fillRect(p, 0, 44, size);
      ctx.fillRect(0, p, size, 44);

      ctx.fillStyle = 'rgba(18, 32, 68, 0.45)';
      ctx.fillRect(p + 44, 0, 16, size);
      ctx.fillRect(0, p + 44, size, 16);

      ctx.fillStyle = 'rgba(255, 250, 240, 0.72)';
      ctx.fillRect(p + 84, 0, 5, size);
      ctx.fillRect(0, p + 84, size, 5);

      ctx.fillStyle = 'rgba(238, 192, 56, 0.78)';
      ctx.fillRect(p + 20, 0, 4, size);
      ctx.fillRect(0, p + 20, size, 4);
    }

    // Forest green outer bias binding
    ctx.strokeStyle = '#0f3d21';
    ctx.lineWidth = 30;
    ctx.beginPath();
    ctx.arc(cx, cy, 480, 0, Math.PI * 2);
    ctx.stroke();
  } else if (styleId === 'burlap_buffalo') {
    // Center oatmeal woven burlap
    ctx.fillStyle = '#c4a278';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(92, 66, 38, 0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i < size; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }

    // Outer buffalo check ring using clip
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 500, 0, Math.PI * 2);
    ctx.arc(cx, cy, 375, 0, Math.PI * 2, true);
    ctx.clip();

    ctx.fillStyle = '#c81e24';
    ctx.fillRect(0, 0, size, size);
    const sq = 48;
    for (let x = 0; x < size; x += sq * 2) {
      for (let y = 0; y < size; y += sq * 2) {
        ctx.fillStyle = 'rgba(18, 18, 18, 0.55)';
        ctx.fillRect(x + sq, y, sq, sq);
        ctx.fillRect(x, y + sq, sq, sq);
        ctx.fillStyle = '#141414';
        ctx.fillRect(x + sq, y + sq, sq, sq);
      }
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Builds a custom draped skirt BufferGeometry whose vertices can be dynamically
 * updated for any outerRadius while keeping innerRadius snugly wrapped around the trunk!
 */
function createDynamicSkirtMesh() {
  const radialSegs = 96;
  const ringSegs = 22;
  const vertCount = (radialSegs + 1) * (ringSegs + 1);

  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  for (let r = 0; r <= ringSegs; r++) {
    for (let a = 0; a <= radialSegs; a++) {
      const idx = r * (radialSegs + 1) + a;
      if (r < ringSegs && a < radialSegs) {
        const i0 = idx;
        const i1 = idx + 1;
        const i2 = idx + (radialSegs + 1);
        const i3 = i2 + 1;
        indices.push(i0, i2, i1, i1, i2, i3);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.86,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;

  function updateRadius(outerRadius, isSnowStyle) {
    const innerRadius = 0.21;
    const posAttr = geo.attributes.position;
    const uvAttr = geo.attributes.uv;

    for (let r = 0; r <= ringSegs; r++) {
      const v = r / ringSegs; // 0 = inner collar, 1 = outer hem
      const radius = THREE.MathUtils.lerp(innerRadius, outerRadius, v);

      for (let a = 0; a <= radialSegs; a++) {
        const u = a / radialSegs;
        const theta = u * Math.PI * 2;
        const idx = r * (radialSegs + 1) + a;

        // Organic fabric drape: hugs stand at center (y ~ 0.17), slopes softly down to floor
        const standCover = Math.pow(1.0 - v, 2.4) * 0.165;
        const pleatWave =
          Math.sin(theta * 13 + v * 0.8) * 0.014 * Math.sin(v * Math.PI);
        const snowMound = isSnowStyle
          ? (Math.sin(theta * 5 + 1.1) * 0.018 + Math.cos(theta * 9) * 0.012) *
            Math.sin(v * Math.PI) +
            (1.0 - v) * 0.045
          : 0;
        // Plush hem lip at outer edge
        const hemLift = v > 0.92 ? Math.sin(((v - 0.92) / 0.08) * Math.PI) * (isSnowStyle ? 0.028 : 0.012) : 0;
        const edgeScallop = isSnowStyle
          ? 1.0 + Math.sin(theta * 7) * 0.035 * v + Math.cos(theta * 11) * 0.02 * v
          : 1.0 + Math.sin(theta * 13) * 0.008 * v;

        const finalR = radius * edgeScallop;
        const x = Math.cos(theta) * finalR;
        const z = Math.sin(theta) * finalR;
        const y = Math.max(
          0.004,
          0.01 + standCover + pleatWave + snowMound + hemLift
        );

        posAttr.setXYZ(idx, x, y, z);

        // Planar polar UV mapped cleanly to [0.02 .. 0.98] disc of texture!
        const uvR = 0.06 + v * 0.425;
        uvAttr.setXY(
          idx,
          0.5 + Math.cos(theta) * uvR,
          0.5 + Math.sin(theta) * uvR
        );
      }
    }

    posAttr.needsUpdate = true;
    uvAttr.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }

  return { mesh, mat, updateRadius };
}

// ============================================================================
// WRAPPED GIFTS COLLECTION
// ============================================================================

function createWrappingPaperTexture(style) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  if (style === 'red_stripes') {
    ctx.fillStyle = '#c81926';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#fff5e6';
    ctx.lineWidth = 18;
    for (let i = -256; i < 512; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }
  } else if (style === 'green_stars') {
    ctx.fillStyle = '#12542c';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#f2cc59';
    for (let x = 24; x < 256; x += 48) {
      for (let y = 24; y < 256; y += 48) {
        ctx.beginPath();
        ctx.arc(x + ((y / 48) % 2) * 16, y, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (style === 'navy_dots') {
    ctx.fillStyle = '#17326b';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#e8f1ff';
    for (let x = 16; x < 256; x += 36) {
      for (let y = 16; y < 256; y += 36) {
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (style === 'kraft_festive') {
    ctx.fillStyle = '#b98b59';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#9e1b24';
    for (let x = 28; x < 256; x += 56) {
      for (let y = 28; y < 256; y += 56) {
        ctx.fillRect(x - 5, y - 5, 10, 10);
      }
    }
  } else if (style === 'gold_foil') {
    ctx.fillStyle = '#e3b84f';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#fff1b8';
    ctx.lineWidth = 4;
    for (let i = 0; i < 256; i += 32) {
      ctx.strokeRect(i + 4, i + 4, 24, 24);
    }
  } else {
    // Cream & holly berry polka
    ctx.fillStyle = '#faf3e6';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 24; x < 256; x += 48) {
      for (let y = 24; y < 256; y += 48) {
        ctx.fillStyle = '#c91826';
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1b6e36';
        ctx.beginPath();
        ctx.arc(x + 9, y + 4, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildWrappedBox({ w, h, d, wrapStyle, ribbonColor, cylindrical = false }) {
  const gift = new THREE.Group();

  const paperTex = createWrappingPaperTexture(wrapStyle);
  const paperMat = new THREE.MeshStandardMaterial({
    map: paperTex,
    roughness: wrapStyle === 'gold_foil' ? 0.28 : 0.62,
    metalness: wrapStyle === 'gold_foil' ? 0.55 : 0.05,
  });

  const ribbonMat = new THREE.MeshStandardMaterial({
    color: ribbonColor,
    roughness: 0.32,
    metalness: 0.25,
  });

  if (cylindrical) {
    const r = w * 0.5;
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, h, 28),
      paperMat
    );
    body.position.y = h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    gift.add(body);

    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.04, r * 1.04, h * 0.18, 28),
      paperMat
    );
    lid.position.y = h - h * 0.08;
    lid.castShadow = true;
    gift.add(lid);

    // Crossed vertical ribbons
    for (const rotY of [0, Math.PI / 2]) {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(r * 2.1, h + 0.008, 0.032),
        ribbonMat
      );
      band.position.y = h * 0.5;
      band.rotation.y = rotY;
      gift.add(band);
    }
  } else {
    // Main box + slightly wider lid for authentic wrapped-box silhouette!
    const bodyH = h * 0.84;
    const lidH = h * 0.2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), paperMat);
    body.position.y = bodyH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    gift.add(body);

    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(w * 1.035, lidH, d * 1.035),
      paperMat
    );
    lid.position.y = h - lidH * 0.5;
    lid.castShadow = true;
    lid.receiveShadow = true;
    gift.add(lid);

    // Satin ribbon bands wrapping X & Z
    const rw = Math.min(w, d) * 0.14;
    const bandX = new THREE.Mesh(
      new THREE.BoxGeometry(w * 1.048, h + 0.006, rw),
      ribbonMat
    );
    bandX.position.y = h * 0.5;
    gift.add(bandX);

    const bandZ = new THREE.Mesh(
      new THREE.BoxGeometry(rw, h + 0.006, d * 1.048),
      ribbonMat
    );
    bandZ.position.y = h * 0.5;
    gift.add(bandZ);
  }

  // Multi-loop 3D bow rosette on top!
  const bow = new THREE.Group();
  bow.position.y = h + 0.008;
  const bowScale = Math.min(w, d) * 0.22;
  for (let i = 0; i < 4; i++) {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(bowScale, bowScale * 0.28, 8, 16),
      ribbonMat
    );
    loop.rotation.y = (i * Math.PI) / 4;
    loop.rotation.x = 0.35;
    loop.position.y = bowScale * 0.45;
    bow.add(loop);
  }
  gift.add(bow);

  return gift;
}

export function createSkirtAndGiftsController(scene) {
  const root = new THREE.Group();
  root.name = 'SkirtAndGifts';
  scene.add(root);

  // 1. Dynamic Resizable Tree Skirt
  const { mesh: skirtMesh, mat: skirtMat, updateRadius } = createDynamicSkirtMesh();
  root.add(skirtMesh);

  const textureCache = {};
  let currentSkirtId = 'red_white_nordic';
  let skirtSizePercent = 100; // 55% to 160%
  const baseRadius = 1.62;

  function applySkirtSettings() {
    if (currentSkirtId === 'none') {
      skirtMesh.visible = false;
      return;
    }
    skirtMesh.visible = true;
    if (!textureCache[currentSkirtId]) {
      textureCache[currentSkirtId] = createSkirtTexture(currentSkirtId);
    }
    skirtMat.map = textureCache[currentSkirtId];
    skirtMat.roughness =
      currentSkirtId === 'red_gold_velvet'
        ? 0.65
        : currentSkirtId === 'white_snow'
        ? 0.94
        : 0.85;
    skirtMat.needsUpdate = true;

    const outerRadius = baseRadius * (skirtSizePercent / 100);
    updateRadius(outerRadius, currentSkirtId === 'white_snow');
  }

  // 2. Toggleable Wrapped Gifts Group
  const giftsGroup = new THREE.Group();
  giftsGroup.name = 'UnderTreeGifts';
  root.add(giftsGroup);

  const giftSpecs = [
    { angle: 0.35, dist: 0.92, rot: 0.25, w: 0.44, h: 0.32, d: 0.38, wrapStyle: 'red_stripes', ribbonColor: 0xf4cf5d },
    { angle: 0.95, dist: 1.08, rot: -0.4, w: 0.34, h: 0.44, d: 0.34, wrapStyle: 'green_stars', ribbonColor: 0xd91b2b },
    { angle: 1.55, dist: 0.86, rot: 0.6, w: 0.48, h: 0.20, d: 0.36, wrapStyle: 'cream_holly', ribbonColor: 0x16783a },
    { angle: 2.25, dist: 1.02, rot: -0.15, w: 0.38, h: 0.28, d: 0.38, wrapStyle: 'gold_foil', ribbonColor: 0x1d4ed8, cylindrical: true },
    { angle: 2.95, dist: 0.90, rot: 0.45, w: 0.42, h: 0.36, d: 0.34, wrapStyle: 'navy_dots', ribbonColor: 0xe2e8f0 },
    { angle: 3.65, dist: 1.12, rot: -0.5, w: 0.32, h: 0.26, d: 0.42, wrapStyle: 'kraft_festive', ribbonColor: 0xc81e2b },
    { angle: 4.35, dist: 0.88, rot: 0.18, w: 0.46, h: 0.34, d: 0.40, wrapStyle: 'green_stars', ribbonColor: 0xf4cf5d },
    { angle: 5.05, dist: 1.06, rot: -0.35, w: 0.36, h: 0.42, d: 0.32, wrapStyle: 'red_stripes', ribbonColor: 0xfaf8f5 },
    { angle: 5.75, dist: 0.96, rot: 0.55, w: 0.38, h: 0.24, d: 0.38, wrapStyle: 'gold_foil', ribbonColor: 0xb91c1c },
    { angle: 0.62, dist: 1.32, rot: 0.8, w: 0.26, h: 0.22, d: 0.26, wrapStyle: 'navy_dots', ribbonColor: 0xf4cf5d },
    { angle: 5.42, dist: 1.28, rot: -0.7, w: 0.28, h: 0.20, d: 0.28, wrapStyle: 'cream_holly', ribbonColor: 0xc81e2b, cylindrical: true },
  ];

  const giftItems = [];
  giftSpecs.forEach((spec, idx) => {
    const mesh = buildWrappedBox(spec);
    mesh.position.set(
      Math.cos(spec.angle) * spec.dist,
      0.018,
      Math.sin(spec.angle) * spec.dist
    );
    mesh.rotation.y = spec.rot;
    giftsGroup.add(mesh);
    giftItems.push({ mesh, spec, delay: idx * 0.035 });
  });

  let showGifts = true;
  let giftAnimProgress = 1.0;

  function repositionGiftsForSkirt() {
    // Subtle radial adaptation so gifts nestle naturally on/around the resized skirt
    const scaleFactor = THREE.MathUtils.lerp(0.84, 1.18, (skirtSizePercent - 55) / 105);
    for (const item of giftItems) {
      const r = item.spec.dist * scaleFactor;
      item.mesh.position.x = Math.cos(item.spec.angle) * r;
      item.mesh.position.z = Math.sin(item.spec.angle) * r;
      item.mesh.position.y = currentSkirtId === 'none' ? 0.002 : 0.022;
    }
  }

  applySkirtSettings();
  repositionGiftsForSkirt();

  function setSkirtStyle(styleId) {
    currentSkirtId = styleId;
    applySkirtSettings();
    repositionGiftsForSkirt();
  }

  function setSkirtSize(percent) {
    skirtSizePercent = THREE.MathUtils.clamp(percent, 55, 160);
    applySkirtSettings();
    repositionGiftsForSkirt();
  }

  function setGiftsVisible(visible) {
    showGifts = visible;
    if (visible) {
      giftsGroup.visible = true;
    }
  }

  function update(delta) {
    const target = showGifts ? 1.0 : 0.0;
    if (Math.abs(giftAnimProgress - target) > 0.001) {
      giftAnimProgress = THREE.MathUtils.lerp(
        giftAnimProgress,
        target,
        Math.min(1, delta * 9.5)
      );
      for (const item of giftItems) {
        const s = Math.max(0.001, giftAnimProgress);
        item.mesh.scale.setScalar(s);
      }
      if (!showGifts && giftAnimProgress < 0.02) {
        giftAnimProgress = 0;
        giftsGroup.visible = false;
      }
    }
  }

  return {
    setSkirtStyle,
    setSkirtSize,
    setGiftsVisible,
    update,
    getState: () => ({
      skirtStyle: currentSkirtId,
      skirtSize: skirtSizePercent,
      showGifts,
    }),
  };
}
