import * as THREE from 'three';
import { ORNAMENT_CATALOG, createOrnamentMesh } from './OrnamentFactory.js';

export function createOrnamentManager({
  scene,
  camera,
  domElement,
  treeData,
  onCountChange,
}) {
  const ornamentsGroup = new THREE.Group();
  ornamentsGroup.name = 'PlacedOrnaments';
  scene.add(ornamentsGroup);

  const anchors = treeData.ornamentAnchors;
  const placedOrnaments = []; // { id, typeId, anchorIndex, pivot, swingTime, swingAmpX, swingAmpZ }
  const occupiedAnchors = new Set();

  let selectedTypeId = 'crimson_bauble';
  // Modes: 'none' (view only), 'place' (click branch to add 1-by-1), 'remove' (click ornament to pluck)
  let interactionMode = 'none';

  // Ghost preview mesh for 1-by-1 placement
  const previewGroup = new THREE.Group();
  previewGroup.visible = false;
  scene.add(previewGroup);

  const previewRing = new THREE.Mesh(
    new THREE.RingGeometry(0.03, 0.048, 24),
    new THREE.MeshBasicMaterial({
      color: 0x7ef9ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    })
  );
  previewRing.rotation.x = Math.PI / 2;
  previewGroup.add(previewRing);

  let previewModel = null;
  let hoveredAnchorIdx = -1;

  function rebuildPreviewModel() {
    if (previewModel) {
      previewGroup.remove(previewModel);
    }
    previewModel = createOrnamentMesh(selectedTypeId);
    previewModel.traverse((child) => {
      if (child.isMesh && child.material) {
        child.material = child.material.clone();
        child.material.transparent = true;
        child.material.opacity = 0.72;
      }
    });
    previewGroup.add(previewModel);
  }
  rebuildPreviewModel();

  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  let pointerDownPos = null;
  let nextId = 1;

  function updatePointerNDC(event) {
    const rect = domElement.getBoundingClientRect();
    pointerNDC.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function findClosestFreeAnchor(worldPoint, maxDist = 0.65) {
    let bestIdx = -1;
    let bestDistSq = maxDist * maxDist;

    for (let i = 0; i < anchors.length; i++) {
      if (occupiedAnchors.has(i)) continue;
      const a = anchors[i];

      // Also avoid placing right on top of another placed ornament (< 0.17u)
      let tooClose = false;
      for (let p = 0; p < placedOrnaments.length; p++) {
        if (
          a.position.distanceToSquared(
            anchors[placedOrnaments[p].anchorIndex].position
          ) < 0.026
        ) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const dSq = a.position.distanceToSquared(worldPoint);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function placeAtAnchor(typeId, anchorIndex, withSwing = true) {
    if (anchorIndex < 0 || anchorIndex >= anchors.length) return null;
    if (occupiedAnchors.has(anchorIndex)) return null;

    const anchor = anchors[anchorIndex];
    const pivot = new THREE.Group();
    pivot.position.copy(anchor.position);

    // Face ornament outward radially from the tree trunk with slight natural twist
    const outwardAngle = Math.atan2(anchor.outward.x, anchor.outward.z);
    const mesh = createOrnamentMesh(typeId);
    mesh.rotation.y = outwardAngle + (Math.random() - 0.5) * 0.45;

    // Scale gently smaller toward top of tree for natural proportion & clear presence
    const scale = THREE.MathUtils.lerp(1.42, 0.98, anchor.tierNorm);
    pivot.scale.setScalar(scale);
    pivot.add(mesh);
    ornamentsGroup.add(pivot);

    const record = {
      id: nextId++,
      typeId,
      anchorIndex,
      pivot,
      mesh,
      swingAge: withSwing ? 0 : 99,
      swingAmpX: (Math.random() - 0.5) * 0.42 + 0.16,
      swingAmpZ: (Math.random() - 0.5) * 0.42,
    };

    occupiedAnchors.add(anchorIndex);
    placedOrnaments.push(record);
    pivot.userData.ornamentRecordId = record.id;

    if (onCountChange) onCountChange(placedOrnaments.length);
    return record;
  }

  function addRandomOrnaments(count = 5, filterCategory = null, specificTypeId = null) {
    let poolTypes;
    if (specificTypeId) {
      poolTypes = [specificTypeId];
    } else if (filterCategory) {
      poolTypes = ORNAMENT_CATALOG.filter((o) => o.category === filterCategory).map(
        (o) => o.id
      );
    } else {
      poolTypes = ORNAMENT_CATALOG.map((o) => o.id);
    }

    let added = 0;
    // Shuffle candidate indices so they distribute across all angles & tiers
    const candidateIndices = [];
    for (let i = 0; i < anchors.length; i++) {
      if (!occupiedAnchors.has(i)) candidateIndices.push(i);
    }
    for (let i = candidateIndices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidateIndices[i], candidateIndices[j]] = [
        candidateIndices[j],
        candidateIndices[i],
      ];
    }

    for (let k = 0; k < candidateIndices.length && added < count; k++) {
      const idx = candidateIndices[k];
      const pos = anchors[idx].position;

      // Keep comfortable visual spacing between ornaments
      let crowded = false;
      for (let p = 0; p < placedOrnaments.length; p++) {
        const otherPos = anchors[placedOrnaments[p].anchorIndex].position;
        if (pos.distanceToSquared(otherPos) < 0.048) {
          crowded = true;
          break;
        }
      }
      if (crowded) continue;

      const chosenType =
        poolTypes[Math.floor(Math.random() * poolTypes.length)];
      placeAtAnchor(chosenType, idx, true);
      added++;
    }

    return added;
  }

  function undoLast() {
    const last = placedOrnaments.pop();
    if (!last) return false;
    occupiedAnchors.delete(last.anchorIndex);
    ornamentsGroup.remove(last.pivot);
    if (onCountChange) onCountChange(placedOrnaments.length);
    return true;
  }

  function removeByRecordId(recordId) {
    const idx = placedOrnaments.findIndex((r) => r.id === recordId);
    if (idx === -1) return false;
    const [removed] = placedOrnaments.splice(idx, 1);
    occupiedAnchors.delete(removed.anchorIndex);
    ornamentsGroup.remove(removed.pivot);
    if (onCountChange) onCountChange(placedOrnaments.length);
    return true;
  }

  function clearAll() {
    while (placedOrnaments.length > 0) {
      const item = placedOrnaments.pop();
      ornamentsGroup.remove(item.pivot);
    }
    occupiedAnchors.clear();
    if (onCountChange) onCountChange(0);
  }

  // Pointer listeners for 1-by-1 branch placement & click-to-remove
  function onPointerMove(e) {
    if (interactionMode !== 'place') {
      previewGroup.visible = false;
      hoveredAnchorIdx = -1;
      domElement.style.cursor =
        interactionMode === 'remove' ? 'crosshair' : 'grab';
      return;
    }

    updatePointerNDC(e);
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObject(treeData.raycastCollider, false);

    if (hits.length > 0) {
      const bestIdx = findClosestFreeAnchor(hits[0].point, 0.72);
      if (bestIdx !== -1) {
        hoveredAnchorIdx = bestIdx;
        const anchor = anchors[bestIdx];
        previewGroup.position.copy(anchor.position);
        const scale = THREE.MathUtils.lerp(1.42, 0.98, anchor.tierNorm);
        previewGroup.scale.setScalar(scale);
        previewModel.rotation.y = Math.atan2(anchor.outward.x, anchor.outward.z);
        previewGroup.visible = true;
        domElement.style.cursor = 'pointer';
        return;
      }
    }

    hoveredAnchorIdx = -1;
    previewGroup.visible = false;
    domElement.style.cursor = 'grab';
  }

  function onPointerDown(e) {
    if (e.button !== 0) return;
    pointerDownPos = { x: e.clientX, y: e.clientY };
  }

  function onPointerUp(e) {
    if (!pointerDownPos || e.button !== 0) return;
    const dist = Math.hypot(
      e.clientX - pointerDownPos.x,
      e.clientY - pointerDownPos.y
    );
    pointerDownPos = null;

    // Ignore drags (let OrbitControls rotate smoothly!)
    if (dist > 6) return;

    if (interactionMode === 'place') {
      updatePointerNDC(e);
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObject(treeData.raycastCollider, false);
      if (hits.length > 0) {
        const idx = findClosestFreeAnchor(hits[0].point, 0.72);
        if (idx !== -1) {
          placeAtAnchor(selectedTypeId, idx, true);
          hoveredAnchorIdx = -1;
          previewGroup.visible = false;
        }
      }
    } else if (interactionMode === 'remove') {
      updatePointerNDC(e);
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(ornamentsGroup.children, true);
      if (hits.length > 0) {
        let obj = hits[0].object;
        while (obj && !obj.userData.ornamentRecordId) {
          obj = obj.parent;
        }
        if (obj && obj.userData.ornamentRecordId) {
          removeByRecordId(obj.userData.ornamentRecordId);
        }
      }
    }
  }

  domElement.addEventListener('pointermove', onPointerMove);
  domElement.addEventListener('pointerdown', onPointerDown);
  domElement.addEventListener('pointerup', onPointerUp);

  function update(elapsed, delta) {
    // Animate newly hung ornaments swinging gently like a real pendulum
    for (let i = 0; i < placedOrnaments.length; i++) {
      const r = placedOrnaments[i];
      if (r.swingAge < 4.5) {
        r.swingAge += delta;
        const decay = Math.exp(-r.swingAge * 1.65);
        const osc = Math.cos(r.swingAge * 7.8);
        r.pivot.rotation.x = r.swingAmpX * decay * osc;
        r.pivot.rotation.z = r.swingAmpZ * decay * osc;
      } else if (r.pivot.rotation.x !== 0) {
        r.pivot.rotation.set(0, 0, 0);
      }
    }

    if (previewGroup.visible) {
      previewRing.rotation.z = elapsed * 2.0;
    }
  }

  function setSelectedType(typeId) {
    selectedTypeId = typeId;
    rebuildPreviewModel();
  }

  function setInteractionMode(mode) {
    interactionMode = mode;
    if (mode !== 'place') {
      previewGroup.visible = false;
      hoveredAnchorIdx = -1;
    }
    domElement.style.cursor = mode === 'remove' ? 'crosshair' : 'grab';
  }

  return {
    update,
    setSelectedType,
    setInteractionMode,
    getInteractionMode: () => interactionMode,
    getSelectedType: () => selectedTypeId,
    addRandomOrnaments,
    undoLast,
    clearAll,
    getCount: () => placedOrnaments.length,
  };
}
