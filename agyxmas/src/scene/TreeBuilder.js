import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function createSeededRandom(seed = 1225) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createBarkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#3c2618';
  ctx.fillRect(0, 0, 256, 512);

  const rand = createSeededRandom(77);
  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const y = rand() * 512;
    const h = 16 + rand() * 55;
    const w = 2 + rand() * 4;
    const shade = Math.floor(24 + rand() * 32);
    ctx.fillStyle = `rgb(${shade + 18}, ${shade + 6}, ${shade - 4})`;
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  return tex;
}

/**
 * Builds a single 3D bottle-brush fir shoot geometry (~0.13u long along +Z)
 * with 22 individual 3D tapered pine needles radiating out & forward.
 */
function createNeedleClusterGeometry() {
  const parts = [];
  const rand = createSeededRandom(901);
  const needleCount = 22;
  const clusterLen = 0.135;

  for (let i = 0; i < needleCount; i++) {
    const t = i / (needleCount - 1);
    const zPos = (t - 0.5) * clusterLen;

    // Nordmann fir needles fan predominantly outward & slightly upward in lush ranks
    const goldenAngle = i * 2.39996 + (rand() - 0.5) * 0.25;
    // Bias slightly wider horizontally for realistic lush flat-ish fir bough fullness
    const radialAngle = goldenAngle;

    const needleLen = (0.072 + rand() * 0.026) * (1.0 - t * 0.22);
    const needleRadius = 0.0046;

    // 3-sided tapered prism needle oriented along +Y by default in ConeGeometry
    const needle = new THREE.ConeGeometry(needleRadius, needleLen, 3, 1, false);
    // Shift base of needle to origin
    needle.translate(0, needleLen * 0.5, 0);

    // Tilt forward toward shoot tip (+Z) by ~50 degrees, and fan radially around Z
    const forwardTilt = 0.82 + (rand() - 0.5) * 0.18; // angle from Z axis
    const dummy = new THREE.Matrix4();
    const qSpin = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 0, 1),
      radialAngle
    );
    // Rotate +Y needle toward +Z & radial outward
    const qPitch = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(1, 0, 0),
      Math.PI * 0.5 - forwardTilt
    );
    const q = new THREE.Quaternion().multiplyQuaternions(qSpin, qPitch);
    dummy.compose(
      new THREE.Vector3(0, 0, zPos),
      q,
      new THREE.Vector3(1, 0.65, 1)
    );
    needle.applyMatrix4(dummy);
    parts.push(needle);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.computeVertexNormals();
  return merged;
}

/**
 * Classic green & brass cast-iron Christmas tree stand at the base.
 */
function createTreeStand() {
  const standGroup = new THREE.Group();
  standGroup.name = 'TreeStand';

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x183422,
    roughness: 0.45,
    metalness: 0.65,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a84f,
    roughness: 0.26,
    metalness: 0.88,
  });

  // Water pot basin
  const basinGeo = new THREE.CylinderGeometry(0.24, 0.20, 0.22, 24);
  const basin = new THREE.Mesh(basinGeo, ironMat);
  basin.position.y = 0.12;
  basin.castShadow = true;
  basin.receiveShadow = true;
  standGroup.add(basin);

  // Brass collar ring
  const collarGeo = new THREE.TorusGeometry(0.242, 0.016, 12, 32);
  const collar = new THREE.Mesh(collarGeo, brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.225;
  standGroup.add(collar);

  // 4 scrolled iron legs + 4 brass eye-bolts
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.19, 0.18, 0),
      new THREE.Vector3(0.34, 0.12, 0),
      new THREE.Vector3(0.46, 0.025, 0),
      new THREE.Vector3(0.52, 0.035, 0),
    ]);
    const legGeo = new THREE.TubeGeometry(legCurve, 14, 0.022, 8, false);
    const leg = new THREE.Mesh(legGeo, ironMat);
    leg.rotation.y = angle;
    leg.castShadow = true;
    leg.receiveShadow = true;
    standGroup.add(leg);

    // Brass clamp bolt
    const boltGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.14, 8);
    const bolt = new THREE.Mesh(boltGeo, brassMat);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(Math.cos(angle) * 0.23, 0.2, Math.sin(angle) * 0.23);
    bolt.rotation.y = -angle;
    standGroup.add(bolt);
  }

  return standGroup;
}

/**
 * Generates a realistic 3D Nordmann Fir with:
 * - Bark trunk & cast-iron water stand
 * - 17 tiers of drooping/curving primary boughs, secondary lateral shoots, & tertiary twigs
 * - ~4,600 instanced 3D 22-needle clusters (~100,000+ actual 3D needles!)
 * - Invisible raycast bough collider & rich branch anchor catalog for ornaments & lights
 */
export function buildRealisticFirTree() {
  const rand = createSeededRandom(20261225);
  const treeGroup = new THREE.Group();
  treeGroup.name = 'NordmannFir';

  const treeHeight = 4.68;
  const foliageStartY = 0.72; // Clear room underneath lowest boughs for gifts & skirt!
  const foliageEndY = 4.48;
  const maxBaseRadius = 1.66;

  // 1. Cast-iron tree stand
  const stand = createTreeStand();
  treeGroup.add(stand);

  // 2. Tapered wooden trunk
  const barkMap = createBarkTexture();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkMap,
    bumpMap: barkMap,
    bumpScale: 0.018,
    roughness: 0.88,
    metalness: 0.02,
  });
  const trunkGeo = new THREE.CylinderGeometry(0.018, 0.145, treeHeight - 0.06, 18, 12);
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = (treeHeight - 0.06) * 0.5 + 0.04;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  treeGroup.add(trunk);

  // Data collectors for instanced twigs, instanced needle clusters, anchors, and light loops
  const twigTransforms = [];
  const clusterTransforms = []; // { matrix, color }
  const ornamentAnchors = [];   // valid outer/sub-outer branch hooks for ornaments
  const tierOuterTips = [];     // per-tier ordered outer tips for draping lights
  const raycastCapsules = [];

  const upVec = new THREE.Vector3(0, 1, 0);
  const tempMat = new THREE.Matrix4();
  const tempQuat = new THREE.Quaternion();
  const tempScale = new THREE.Vector3();

  function addSegmentFoliage(curve, baseRadius, tipRadius, tierNorm, densityScale = 1.0) {
    const length = curve.getLength();
    // Curved 2-part woody stem tucked inside needle clusters (stops at 86% so brown stick never pokes past green tip)
    for (const [t0, t1] of [
      [0.0, 0.45],
      [0.45, 0.86],
    ]) {
      const pStart = curve.getPoint(t0);
      const pEnd = curve.getPoint(t1);
      const pMid = new THREE.Vector3().addVectors(pStart, pEnd).multiplyScalar(0.5);
      const dir = new THREE.Vector3().subVectors(pEnd, pStart);
      const segLen = dir.length();
      if (segLen > 0.02) {
        const rMid = THREE.MathUtils.lerp(baseRadius, tipRadius, (t0 + t1) * 0.5);
        tempQuat.setFromUnitVectors(upVec, dir.clone().normalize());
        tempScale.set(rMid, segLen, rMid);
        tempMat.compose(pMid, tempQuat, tempScale);
        twigTransforms.push(tempMat.clone());
      }
    }

    // Place 3D needle clusters tightly along the shoot
    const step = 0.062 / densityScale;
    const count = Math.max(2, Math.floor(length / step));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const pos = curve.getPoint(t);
      const tangent = curve.getTangent(t).normalize();

      // Orient needle cluster's +Z along shoot tangent, with slight natural twist
      const lookMat = new THREE.Matrix4().lookAt(
        pos,
        pos.clone().add(tangent),
        upVec
      );
      const qAlign = new THREE.Quaternion()
        .setFromRotationMatrix(lookMat)
        .multiply(new THREE.Quaternion().setFromAxisAngle(upVec, Math.PI));
      const qRoll = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 0, 1),
        i * 1.15 + (rand() - 0.5) * 0.35
      );
      qAlign.multiply(qRoll);

      const s = (1.02 + t * 0.18) * (1.0 - tierNorm * 0.15);
      tempScale.set(s, s * 0.95, s);
      tempMat.compose(pos, qAlign, tempScale);

      // Deep realistic Nordmann fir evergreen palette so lights & ornaments pop vividly
      const color = new THREE.Color();
      const tipFactor = Math.pow(t, 1.45);
      const hue = 0.355 - tipFactor * 0.024 + (rand() - 0.5) * 0.014;
      const sat = 0.58 + tipFactor * 0.07 + (rand() - 0.5) * 0.05;
      const lum = 0.075 + tipFactor * 0.072 + tierNorm * 0.015 + (rand() - 0.5) * 0.016;
      color.setHSL(hue, sat, lum);

      clusterTransforms.push({ matrix: tempMat.clone(), color });
    }
  }

  // 3. Generate 17 organic whorls of boughs from bottom to crown
  const numTiers = 17;
  for (let tier = 0; tier < numTiers; tier++) {
    const tierNorm = tier / (numTiers - 1); // 0 = bottom, 1 = top crown
    // Slightly denser spacing near top
    const yBase =
      foliageStartY + (foliageEndY - foliageStartY) * Math.pow(tierNorm, 0.95);

    // Classic full Nordmann silhouette: broad lower skirt tapering cleanly to narrow spire
    const profileRadius =
      maxBaseRadius *
      Math.pow(1.0 - tierNorm * 0.91, 0.94) *
      (tier === 0 ? 0.94 : 1.0);

    const boughsInTier = Math.max(
      5,
      Math.round(13 - tierNorm * 7.5 + (tier % 2 === 0 ? 1 : 0))
    );
    const tierAngleOffset = tier * 2.39996; // golden angle offset between whorls
    const thisTierTips = [];

    for (let b = 0; b < boughsInTier; b++) {
      const azimuth =
        tierAngleOffset +
        (b / boughsInTier) * Math.PI * 2 +
        (rand() - 0.5) * 0.18;

      const boughLen = profileRadius * (0.88 + rand() * 0.22);
      const yAttach = yBase + (rand() - 0.5) * 0.055;
      const cosA = Math.cos(azimuth);
      const sinA = Math.sin(azimuth);

      // Lower boughs droop gently then curl up at tip; upper boughs angle skyward
      const midDrop = THREE.MathUtils.lerp(-0.20, 0.08, tierNorm) * boughLen;
      const endLift = THREE.MathUtils.lerp(-0.11, 0.24, tierNorm) * boughLen;

      const p0 = new THREE.Vector3(cosA * 0.05, yAttach, sinA * 0.05);
      const p1 = new THREE.Vector3(
        cosA * boughLen * 0.45,
        yAttach + midDrop,
        sinA * boughLen * 0.45
      );
      const p2 = new THREE.Vector3(
        cosA * boughLen * 0.80,
        yAttach + midDrop * 1.05 + endLift * 0.25,
        sinA * boughLen * 0.80
      );
      const p3 = new THREE.Vector3(
        cosA * boughLen,
        yAttach + endLift,
        sinA * boughLen
      );

      const mainCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
      addSegmentFoliage(
        mainCurve,
        0.022 * (1 - tierNorm * 0.5),
        0.007,
        tierNorm,
        1.1
      );

      thisTierTips.push({
        azimuth,
        position: p3.clone(),
        midOuter: p2.clone(),
      });

      // Invisible raycast collider capsule along primary bough so clicking anywhere on a branch works reliably
      const boughChord = new THREE.Vector3().subVectors(p3, p0);
      const chordLen = boughChord.length();
      const capGeo = new THREE.CylinderGeometry(
        0.13 * (1 - tierNorm * 0.35),
        0.18 * (1 - tierNorm * 0.35),
        chordLen,
        6,
        1
      );
      const capMid = new THREE.Vector3().addVectors(p0, p3).multiplyScalar(0.5);
      tempQuat.setFromUnitVectors(upVec, boughChord.clone().normalize());
      capGeo.applyMatrix4(
        new THREE.Matrix4().compose(capMid, tempQuat, new THREE.Vector3(1, 1, 1))
      );
      raycastCapsules.push(capGeo);

      // Register outer tip & 80% point as natural ornament hanging hooks
      if (tierNorm < 0.93) {
        const radialOut = new THREE.Vector3(cosA, 0, sinA);
        ornamentAnchors.push({
          position: p3
            .clone()
            .addScaledVector(radialOut, 0.025)
            .add(new THREE.Vector3(0, -0.012, 0)),
          outward: radialOut.clone(),
          tierNorm,
          azimuth,
          isOuterTip: true,
        });
        if (boughLen > 0.52) {
          ornamentAnchors.push({
            position: mainCurve
              .getPoint(0.82)
              .add(new THREE.Vector3(0, -0.018, 0)),
            outward: radialOut.clone(),
            tierNorm,
            azimuth,
            isOuterTip: false,
          });
        }
      }

      // Secondary lateral sub-branches fanning left & right off the primary bough
      const lateralPairs = boughLen > 0.95 ? 4 : boughLen > 0.5 ? 3 : 2;
      for (let lp = 0; lp < lateralPairs; lp++) {
        const frac = 0.26 + (lp / lateralPairs) * 0.56;
        const origin = mainCurve.getPoint(frac);
        const tangent = mainCurve.getTangent(frac).normalize();

        for (const side of [-1, 1]) {
          const spreadAngle = side * (0.62 + rand() * 0.22);
          const latDir = tangent
            .clone()
            .applyAxisAngle(upVec, spreadAngle)
            .normalize();
          const latLen =
            boughLen * (1.0 - frac * 0.72) * (0.44 + rand() * 0.16);

          const lp1 = origin
            .clone()
            .addScaledVector(latDir, latLen * 0.55)
            .add(new THREE.Vector3(0, -0.025 * latLen, 0));
          const lp2 = origin
            .clone()
            .addScaledVector(latDir, latLen)
            .add(new THREE.Vector3(0, 0.015 * latLen, 0));

          const latCurve = new THREE.CatmullRomCurve3([origin, lp1, lp2]);
          addSegmentFoliage(latCurve, 0.011, 0.005, tierNorm, 0.95);

          // Outer lateral shoots also make great recessed ornament hooks!
          if (frac > 0.45 && latLen > 0.22 && tierNorm < 0.9) {
            ornamentAnchors.push({
              position: lp2.clone().add(new THREE.Vector3(0, -0.015, 0)),
              outward: new THREE.Vector3(lp2.x, 0, lp2.z).normalize(),
              tierNorm,
              azimuth: Math.atan2(lp2.z, lp2.x),
              isOuterTip: false,
            });
          }
        }
      }
    }

    // Sort this tier's tips by angle [0..2PI) so light wires can wrap smoothly around the tree
    thisTierTips.sort(
      (a, b) =>
        ((a.azimuth % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) -
        (((b.azimuth % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2))
    );
    tierOuterTips.push({ y: yBase, tierNorm, tips: thisTierTips });
  }

  // 4. Central vertical crown leader spire at the very peak
  const leaderCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, foliageEndY - 0.12, 0),
    new THREE.Vector3(0.005, treeHeight - 0.08, -0.004),
    new THREE.Vector3(0, treeHeight + 0.04, 0),
  ]);
  addSegmentFoliage(leaderCurve, 0.016, 0.006, 1.0, 1.25);

  // Small crown side-sprigs just below peak so topper blends naturally
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2 + 0.4;
    const sc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, foliageEndY + 0.02, 0),
      new THREE.Vector3(Math.cos(a) * 0.13, foliageEndY + 0.14, Math.sin(a) * 0.13),
    ]);
    addSegmentFoliage(sc, 0.009, 0.004, 1.0, 1.0);
  }

  // 5. Build InstancedMesh for woody twigs
  const twigGeo = new THREE.CylinderGeometry(0.65, 1.0, 1.0, 5, 1);
  const twigMat = new THREE.MeshStandardMaterial({
    color: 0x4b311d,
    roughness: 0.9,
    metalness: 0.02,
  });
  const twigInstanced = new THREE.InstancedMesh(
    twigGeo,
    twigMat,
    twigTransforms.length
  );
  twigTransforms.forEach((m, idx) => twigInstanced.setMatrixAt(idx, m));
  twigInstanced.instanceMatrix.needsUpdate = true;
  twigInstanced.castShadow = true;
  twigInstanced.receiveShadow = true;
  treeGroup.add(twigInstanced);

  // 6. Build InstancedMesh for all 3D pine needle clusters (~4,500 clusters = ~100k needles)
  const needleClusterGeo = createNeedleClusterGeometry();
  const needleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, // driven by per-instance colors
    roughness: 0.62,
    metalness: 0.04,
    envMapIntensity: 0.5,
  });
  const needleInstanced = new THREE.InstancedMesh(
    needleClusterGeo,
    needleMat,
    clusterTransforms.length
  );
  clusterTransforms.forEach((item, idx) => {
    needleInstanced.setMatrixAt(idx, item.matrix);
    needleInstanced.setColorAt(idx, item.color);
  });
  needleInstanced.instanceMatrix.needsUpdate = true;
  if (needleInstanced.instanceColor) {
    needleInstanced.instanceColor.needsUpdate = true;
  }
  needleInstanced.castShadow = true;
  needleInstanced.receiveShadow = true;
  treeGroup.add(needleInstanced);

  // 7. Build invisible raycast mesh for instant click-to-place ornament picking
  const mergedColliders = mergeGeometries(raycastCapsules, false);
  raycastCapsules.forEach((g) => g.dispose());
  const colliderMat = new THREE.MeshBasicMaterial({
    visible: false,
  });
  const raycastCollider = new THREE.Mesh(mergedColliders, colliderMat);
  raycastCollider.name = 'TreeBranchCollider';
  // Note: Three.js Raycaster skips visible=false unless material opacity=0 & transparent=true, so let's make it transparent opacity 0 with depthWrite false!
  colliderMat.visible = true;
  colliderMat.transparent = true;
  colliderMat.opacity = 0;
  colliderMat.depthWrite = false;
  colliderMat.colorWrite = false;
  treeGroup.add(raycastCollider);

  const topperAnchor = new THREE.Vector3(0, treeHeight + 0.04, 0);

  return {
    treeGroup,
    stand,
    raycastCollider,
    ornamentAnchors,
    tierOuterTips,
    topperAnchor,
    treeHeight,
    maxBaseRadius,
    needleClusterCount: clusterTransforms.length,
  };
}
