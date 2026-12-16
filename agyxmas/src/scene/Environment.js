import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

function createWoodFloorTextures() {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  // Base warm walnut oak
  ctx.fillStyle = '#3b2618';
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#888888';
  rCtx.fillRect(0, 0, size, size);

  const plankRows = 8;
  const plankH = size / plankRows;
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let row = 0; row < plankRows; row++) {
    const y = row * plankH;
    const cols = 3;
    const colW = size / cols;
    const offset = (row % 2) * (colW * 0.45);

    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const hueShift = (rand() - 0.5) * 8;
      const lightShift = (rand() - 0.5) * 7;
      ctx.fillStyle = `hsl(${24 + hueShift}, 40%, ${17 + lightShift}%)`;
      ctx.fillRect(x + 2, y + 2, colW - 4, plankH - 4);

      const roughVal = Math.floor(115 + (rand() - 0.5) * 38);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(x + 2, y + 2, colW - 4, plankH - 4);

      // Subtle wood grain fibers
      for (let g = 0; g < 26; g++) {
        const gy = y + 4 + rand() * (plankH - 8);
        ctx.strokeStyle = `rgba(22, 11, 5, ${0.06 + rand() * 0.1})`;
        ctx.lineWidth = 1 + rand() * 2.2;
        ctx.beginPath();
        ctx.moveTo(x + 2, gy);
        ctx.bezierCurveTo(
          x + colW * 0.33,
          gy + (rand() - 0.5) * 6,
          x + colW * 0.66,
          gy + (rand() - 0.5) * 6,
          x + colW - 2,
          gy + (rand() - 0.5) * 3
        );
        ctx.stroke();
      }

      // Plank seam grooves
      ctx.strokeStyle = 'rgba(12, 6, 3, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x + 1, y + 1, colW - 2, plankH - 2);

      rCtx.strokeStyle = '#e0e0e0';
      rCtx.lineWidth = 3;
      rCtx.strokeRect(x + 1, y + 1, colW - 2, plankH - 2);
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(5, 5);
  colorMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(5, 5);

  return { colorMap, roughnessMap };
}

function createSoftParticleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 248, 230, 1)');
  grad.addColorStop(0.35, 'rgba(255, 235, 195, 0.55)');
  grad.addColorStop(1, 'rgba(255, 220, 170, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStudioEnvironment(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090c14);
  scene.fog = new THREE.FogExp2(0x090c14, 0.036);

  const camera = new THREE.PerspectiveCamera(
    42,
    window.innerWidth / window.innerHeight,
    0.12,
    60
  );
  camera.position.set(0, 2.55, 7.6);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // Realistic PBR reflections for glass baubles, gold toppers, and bells
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(envScene, 0.045);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.62;
  envScene.dispose();
  pmremGenerator.dispose();

  // Post-processing with subtle optical bloom for HDR fairy lights & topper star
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.52, // strength
    0.42, // radius
    1.12  // > 1.0 HDR threshold so snow skirts & white ribbons stay crisp while bulbs glow!
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Cozy multi-source interior lighting
  const hemiLight = new THREE.HemisphereLight(0x9db8e8, 0x3d2817, 0.42);
  scene.add(hemiLight);

  // Soft overhead parlor key light with shadows
  const keyLight = new THREE.DirectionalLight(0xfff0dd, 1.15);
  keyLight.position.set(3.4, 7.8, 4.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 16.5;
  const d = 3.6;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d + 1.5;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  // Warm fireplace glow from front-left
  const hearthLight = new THREE.PointLight(0xff9b4e, 2.4, 14, 1.6);
  hearthLight.position.set(-4.2, 1.5, 3.6);
  scene.add(hearthLight);

  // Cool winter moonlight rim from back-right window
  const windowRimLight = new THREE.DirectionalLight(0x6e98e8, 0.58);
  windowRimLight.position.set(-3.2, 5.2, -5.0);
  scene.add(windowRimLight);

  // Hardwood floor with seamless dark-room perimeter vignette fade
  const { colorMap, roughnessMap } = createWoodFloorTextures();
  const floorGeo = new THREE.CircleGeometry(18, 72);
  const floorMat = new THREE.MeshStandardMaterial({
    map: colorMap,
    roughnessMap,
    roughness: 0.56,
    metalness: 0.05,
    envMapIntensity: 0.42,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Seamless radial shadow-vignette ring so floor melts softly into evening parlor
  const vigCanvas = document.createElement('canvas');
  vigCanvas.width = 512;
  vigCanvas.height = 512;
  const vCtx = vigCanvas.getContext('2d');
  const vGrad = vCtx.createRadialGradient(256, 256, 75, 256, 256, 252);
  vGrad.addColorStop(0, 'rgba(9, 12, 20, 0)');
  vGrad.addColorStop(0.55, 'rgba(9, 12, 20, 0.25)');
  vGrad.addColorStop(0.85, 'rgba(9, 12, 20, 0.88)');
  vGrad.addColorStop(1, 'rgba(9, 12, 20, 1)');
  vCtx.fillStyle = vGrad;
  vCtx.fillRect(0, 0, 512, 512);
  const vigTex = new THREE.CanvasTexture(vigCanvas);
  const vigPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(37, 37),
    new THREE.MeshBasicMaterial({
      map: vigTex,
      transparent: true,
      depthWrite: false,
    })
  );
  vigPlane.rotation.x = -Math.PI / 2;
  vigPlane.position.y = 0.003;
  scene.add(vigPlane);

  // Subtle ambient sparkle/dust motes floating warmly around the room
  const moteCount = 130;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSpeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const r = 1.2 + Math.random() * 4.5;
    const angle = Math.random() * Math.PI * 2;
    motePositions[i * 3] = Math.cos(angle) * r;
    motePositions[i * 3 + 1] = 0.3 + Math.random() * 5.6;
    motePositions[i * 3 + 2] = Math.sin(angle) * r;
    moteSpeeds[i] = 0.08 + Math.random() * 0.16;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: createSoftParticleTexture(),
    size: 0.055,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  function update(elapsed, delta) {
    // Gentle hearth flicker
    hearthLight.intensity =
      2.25 +
      Math.sin(elapsed * 5.3) * 0.12 +
      Math.sin(elapsed * 11.7 + 1.2) * 0.07;

    // Gentle floating motes
    const pos = moteGeo.attributes.position.array;
    for (let i = 0; i < moteCount; i++) {
      pos[i * 3 + 1] += moteSpeeds[i] * delta * 0.35;
      pos[i * 3] += Math.sin(elapsed * 0.5 + i) * delta * 0.04;
      if (pos[i * 3 + 1] > 6.0) {
        pos[i * 3 + 1] = 0.25;
      }
    }
    moteGeo.attributes.position.needsUpdate = true;
  }

  function handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  }

  return {
    scene,
    camera,
    renderer,
    composer,
    bloomPass,
    floor,
    update,
    handleResize,
  };
}
