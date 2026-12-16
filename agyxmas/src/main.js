import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createStudioEnvironment } from './scene/Environment.js';
import { buildRealisticFirTree } from './scene/TreeBuilder.js';
import { createLightSystem } from './scene/LightSystem.js';
import { createOrnamentManager } from './scene/OrnamentManager.js';
import { createTopperController } from './scene/TopperFactory.js';
import { createSkirtAndGiftsController } from './scene/SkirtAndGifts.js';
import { initControlsUI } from './ui/ControlsUI.js';

const container = document.getElementById('canvas-container');
const env = createStudioEnvironment(container);
const { scene, camera, renderer, composer } = env;

// 1. Build Realistic Nordmann Fir (~100,000 instanced 3D pine needles)
const treeData = buildRealisticFirTree();
scene.add(treeData.treeGroup);

// 2. Build Draped String Lights + Dynamic Canopy Illumination
const lightSystem = createLightSystem(treeData);
scene.add(lightSystem.group);

// 3. Build Topper Controller & Skirt + Gifts Controller
const topperController = createTopperController(scene, treeData.topperAnchor);
const skirtAndGifts = createSkirtAndGiftsController(scene);

// 4. Configure Smooth Slow-Zoom & Turntable OrbitControls
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2.25, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.045;
controls.rotateSpeed = 0.52;
controls.zoomSpeed = 0.42; // Silky slow, precise zoom in & out
controls.panSpeed = 0.45;
controls.minDistance = 1.35;
controls.maxDistance = 11.8;
controls.minPolarAngle = 0.14;
controls.maxPolarAngle = Math.PI * 0.486; // Stay cleanly above wood floor
controls.autoRotate = true;
controls.autoRotateSpeed = 0.45;

// Camera HUD & Preset Glide System
const CAMERA_PRESETS = {
  full: {
    pos: new THREE.Vector3(0, 2.55, 7.6),
    target: new THREE.Vector3(0, 2.25, 0),
  },
  closeup: {
    pos: new THREE.Vector3(0.85, 2.35, 2.65),
    target: new THREE.Vector3(0, 2.2, 0),
  },
  topper: {
    pos: new THREE.Vector3(0.45, 4.92, 2.15),
    target: new THREE.Vector3(0, 4.78, 0),
  },
  base: {
    pos: new THREE.Vector3(1.15, 1.38, 3.65),
    target: new THREE.Vector3(0, 0.36, 0),
  },
};

let glideTargetPos = null;
let glideTargetLook = null;
let manualZoomVelocity = 0;
let userAutoRotateEnabled = true;

const zoomSlider = document.getElementById('cam-zoom-slider');
const zoomInBtn = document.getElementById('cam-zoom-in');
const zoomOutBtn = document.getElementById('cam-zoom-out');
const autoRotateBtn = document.getElementById('toggle-autorotate');
const presetBtns = Array.from(document.querySelectorAll('.preset-btn[data-preset]'));

function distanceToSliderValue(dist) {
  const norm =
    1 -
    (dist - controls.minDistance) /
      (controls.maxDistance - controls.minDistance);
  return Math.round(THREE.MathUtils.clamp(norm * 100, 0, 100));
}

function sliderValueToDistance(val) {
  const norm = 1 - val / 100;
  return THREE.MathUtils.lerp(
    controls.minDistance,
    controls.maxDistance,
    norm
  );
}

function applyPreset(presetName) {
  const preset = CAMERA_PRESETS[presetName];
  if (!preset) return;

  // Keep current horizontal azimuth so gliding feels seamless!
  const offset = new THREE.Vector3().subVectors(camera.position, controls.target);
  const currentAzimuth = Math.atan2(offset.x, offset.z);
  const presetRadius = Math.hypot(preset.pos.x, preset.pos.z);

  glideTargetPos = new THREE.Vector3(
    Math.sin(currentAzimuth) * presetRadius,
    preset.pos.y,
    Math.cos(currentAzimuth) * presetRadius
  );
  glideTargetLook = preset.target.clone();

  presetBtns.forEach((b) =>
    b.classList.toggle('active', b.dataset.preset === presetName)
  );
}

// Cancel preset glide if user grabs or scrolls manually
renderer.domElement.addEventListener('pointerdown', () => {
  glideTargetPos = null;
  glideTargetLook = null;
});
renderer.domElement.addEventListener(
  'wheel',
  () => {
    glideTargetPos = null;
    glideTargetLook = null;
  },
  { passive: true }
);

// Holdable + / - buttons for ultra-smooth slow zoom
function bindHoldZoom(btn, dir) {
  const start = (e) => {
    e.preventDefault();
    glideTargetPos = null;
    manualZoomVelocity = dir * 2.1; // slow, steady zoom units/sec
  };
  const stop = () => {
    manualZoomVelocity = 0;
  };
  btn.addEventListener('pointerdown', start);
  window.addEventListener('pointerup', stop);
  btn.addEventListener('pointerleave', stop);
}
bindHoldZoom(zoomInBtn, -1);
bindHoldZoom(zoomOutBtn, 1);

zoomSlider.addEventListener('input', () => {
  glideTargetPos = null;
  const desiredDist = sliderValueToDistance(parseFloat(zoomSlider.value));
  const dir = new THREE.Vector3()
    .subVectors(camera.position, controls.target)
    .normalize();
  camera.position.copy(controls.target).addScaledVector(dir, desiredDist);
});

autoRotateBtn.addEventListener('click', () => {
  userAutoRotateEnabled = !userAutoRotateEnabled;
  autoRotateBtn.classList.toggle('active', userAutoRotateEnabled);
});

presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
});

const cameraController = { applyPreset };

// 5. Build Ornament Manager + Seed Starter Ornaments
let uiRef = null;
const ornamentManager = createOrnamentManager({
  scene,
  camera,
  domElement: renderer.domElement,
  treeData,
  onCountChange: (count) => {
    if (uiRef) uiRef.updateCounter(count);
  },
});

// Tasteful initial decoration: 22 classic traditional + 10 funny souvenirs
ornamentManager.addRandomOrnaments(22, 'traditional', null);
ornamentManager.addRandomOrnaments(10, 'souvenir', null);

// 6. Initialize Studio UI Drawer
uiRef = initControlsUI({
  lightSystem,
  ornamentManager,
  topperController,
  skirtAndGifts,
  cameraController,
});

window.addEventListener('resize', () => {
  env.handleResize();
});

// 7. Main Render & Animation Loop
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // Pause turntable auto-rotation while actively aiming to place/remove an ornament
  const mode = ornamentManager.getInteractionMode();
  controls.autoRotate = userAutoRotateEnabled && mode === 'none';

  // Smooth camera preset glide
  if (glideTargetPos && glideTargetLook) {
    const k = Math.min(1, delta * 3.8);
    camera.position.lerp(glideTargetPos, k);
    controls.target.lerp(glideTargetLook, k);
    if (
      camera.position.distanceToSquared(glideTargetPos) < 0.002 &&
      controls.target.distanceToSquared(glideTargetLook) < 0.002
    ) {
      glideTargetPos = null;
      glideTargetLook = null;
    }
  }

  // Smooth +/- button hold zoom
  if (manualZoomVelocity !== 0) {
    const offset = new THREE.Vector3().subVectors(
      camera.position,
      controls.target
    );
    const currentDist = offset.length();
    const nextDist = THREE.MathUtils.clamp(
      currentDist + manualZoomVelocity * delta,
      controls.minDistance,
      controls.maxDistance
    );
    offset.setLength(nextDist);
    camera.position.copy(controls.target).add(offset);
  }

  controls.update();

  // Keep HUD zoom slider synced with actual camera distance
  const currentDist = camera.position.distanceTo(controls.target);
  if (document.activeElement !== zoomSlider) {
    zoomSlider.value = String(distanceToSliderValue(currentDist));
  }

  // Update all 3D subsystems
  env.update(elapsed, delta);
  lightSystem.update(elapsed);
  ornamentManager.update(elapsed, delta);
  topperController.update(elapsed);
  skirtAndGifts.update(delta);

  composer.render();
}

animate();
