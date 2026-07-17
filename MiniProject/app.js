import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

// =========================================================================
// APPLICATION STATE
// =========================================================================
let scene, camera, renderer, css2dRenderer, controls;
let raycaster, mouse;
const keysPressed = {};
let navSpeed = 10; // Navigation sensitivity (1-10 scale, driven by slider)

const interactiveObjects = [];  // Meshes/groups that can be clicked
const animatedObjects   = [];   // Objects animated in render loop
const roomObjects       = [];   // All interactive room hotspot configs
let hoveredObject = null;
let selectedObject = null;

// FPP (First Person Perspective) State
let isFppMode = false;
let isDraggingFpp = false;
let previousMousePosition = { x: 0, y: 0 };
const fppEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const FPP_EYE_OFFSET = 30; // units above floor (eye-level above ground)

// Detect floor Y at a given XZ by raycasting downward
function detectFloorY(x, z) {
  if (!scene) return 7;
  const origin = new THREE.Vector3(x, 500, z);
  const dir    = new THREE.Vector3(0, -1, 0);
  const ray    = new THREE.Raycaster(origin, dir, 0, 600);
  const meshes = [];
  scene.traverse(obj => { if (obj.isMesh && !obj.userData.isHotspot) meshes.push(obj); });
  const hits = ray.intersectObjects(meshes, false);
  // Use the highest hit (topmost surface = floor the player stands on)
  if (hits.length > 0) return hits[0].point.y;
  return 7; // fallback
}

// Day/Night State & Transition Targets
let isNight = false;
let ambientLight, directionalLight;
let targetAmbientIntensity    = sceneConfig.sceneSettings.lights.ambientDay;
let targetDirectionalIntensity = sceneConfig.sceneSettings.lights.directionalDay;
let targetBgColor  = new THREE.Color(sceneConfig.sceneSettings.backgroundDay);
let targetFogColor = new THREE.Color(sceneConfig.sceneSettings.fog.colorDay);
const dayBgColor    = new THREE.Color(sceneConfig.sceneSettings.backgroundDay);
const nightBgColor  = new THREE.Color(sceneConfig.sceneSettings.backgroundNight);
const dayFogColor   = new THREE.Color(sceneConfig.sceneSettings.fog.colorDay);
const nightFogColor = new THREE.Color(sceneConfig.sceneSettings.fog.colorNight);

// Animated door state
let doorOpen = false;
let doorGroup = null;
let doorTargetAngle = 0;

// Lamp lights state
const lampLights = [];
let lampBulbMaterial = null;

// Tooltip positioning
const tooltip    = null; // DOM ref lazily fetched
let tooltipTimer = null;

// Room emoji map (id → emoji)
const ROOM_ICONS = {
  hotspot_zus_coffee:      '☕',
  hotspot_lemon_tree:      '🍋',
  hotspot_richiamo_coffee: '☕',
  hotspot_mynews:          '📰',
  hotspot_food_court:      '🍜',
  hotspot_tealive:         '🥤',
};

// Room stat templates (id → [{val, lbl}])
const ROOM_STATS = {
  hotspot_zus_coffee:      [{ val:'Premium', lbl:'Coffee' }, { val:'8am - 10pm', lbl:'Hours' }],
  hotspot_lemon_tree:      [{ val:'Cafe', lbl:'Type' }, { val:'Western Cuisine', lbl:'Specials' }],
  hotspot_richiamo_coffee: [{ val:'Local Brew', lbl:'Style' }, { val:'Student Cozy', lbl:'Vibe' }],
  hotspot_mynews:          [{ val:'Convenience', lbl:'Shop' }, { val:'24 Hours', lbl:'Hours' }],
  hotspot_food_court:      [{ val:'Food Court', lbl:'Dining' }, { val:'12 Stalls', lbl:'Capacity' }],
  hotspot_tealive:         [{ val:'Boba Tea', lbl:'Beverage' }, { val:'Teatime', lbl:'Popular' }],
};

// =========================================================================
// MINI-MAP
// =========================================================================
const MAP_BOUNDS = { minX: -50, maxX: 500, minZ: -400, maxZ: 400 };
function worldToMapPercent(x, z) {
  const left = ((x - MAP_BOUNDS.minX) / (MAP_BOUNDS.maxX - MAP_BOUNDS.minX)) * 100;
  const top  = ((z - MAP_BOUNDS.minZ) / (MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ)) * 100;
  return { left, top };
}

function buildMinimap() {
  const map = document.getElementById('minimap');
  if (!map) return;
  sceneConfig.objects
    .filter(o => o.interactive && o.label && o.position)
    .forEach(h => {
      const dot = document.createElement('div');
      dot.className = 'minimap-dot';
      const p = worldToMapPercent(h.position[0], h.position[2]);
      dot.style.left = p.left + '%';
      dot.style.top  = p.top + '%';
      dot.title = h.label;
      map.appendChild(dot);
    });
}

function updateMinimap() {
  const player = document.getElementById('minimap-player');
  if (!player || !camera) return;
  const p = worldToMapPercent(camera.position.x, camera.position.z);
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const angle = Math.atan2(dir.x, dir.z) * (180 / Math.PI);
  player.style.left = p.left + '%';
  player.style.top  = p.top + '%';
  player.style.transform = `translate(-50%, -50%) rotate(${angle}deg)`;
}

// =========================================================================
// GLOW TEXTURE (used by hotspot halos and fireflies)
// =========================================================================
let glowTexture = null;
function getGlowTexture() {
  if (glowTexture) return glowTexture;
  const size = 150;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2);
  gradient.addColorStop(0,   'rgba(255, 229, 138, 0.9)');
  gradient.addColorStop(0.4, 'rgba(212, 175, 55, 0.4)');
  gradient.addColorStop(1,   'rgba(212, 175, 55, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  glowTexture = new THREE.CanvasTexture(canvas);
  return glowTexture;
}

// =========================================================================
// INITIALIZATION
// =========================================================================
function init() {
  const canvas = document.getElementById('webgl-canvas');

  // 1. Scene
  scene = new THREE.Scene();
  scene.background = new THREE.Color(sceneConfig.sceneSettings.backgroundDay);
  if (sceneConfig.sceneSettings.fog.enabled) {
    scene.fog = new THREE.FogExp2(sceneConfig.sceneSettings.fog.colorDay, 0.015);
  }

  // 2. Camera
  const cs = sceneConfig.sceneSettings.cameraStart;
  camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(cs[0], cs[1], cs[2]);

  // 3. Renderer
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
  renderer.toneMapping         = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  // 4. CSS2D Renderer
  css2dRenderer = new CSS2DRenderer();
  css2dRenderer.setSize(window.innerWidth, window.innerHeight);
  css2dRenderer.domElement.style.position      = 'absolute';
  css2dRenderer.domElement.style.top           = '0px';
  css2dRenderer.domElement.style.left          = '0px';
  css2dRenderer.domElement.style.pointerEvents = 'none';
  document.getElementById('css2d-container').appendChild(css2dRenderer.domElement);

  // 5. OrbitControls
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping  = true;
  controls.dampingFactor  = 0.05;
  controls.maxPolarAngle  = Math.PI;        // allow full vertical orbit including top-down view
  controls.minDistance    = 5;
  controls.maxDistance    = 2000;
  const la = sceneConfig.sceneSettings.cameraLookAt;
  controls.target.set(la[0], la[1], la[2]);
  controls.update();
  controls.enabled = false;

  // 6. Lighting
  setupLights();

  // 7. Grid helper (optional)
  if (sceneConfig.sceneSettings.gridHelper.enabled) {
    const g = sceneConfig.sceneSettings.gridHelper;
    const grid = new THREE.GridHelper(g.size, g.divisions,
      new THREE.Color(g.color1), new THREE.Color(g.color2));
    grid.position.y = 0.01;
    scene.add(grid);
  }

  // 8. Raycaster
  raycaster = new THREE.Raycaster();
  mouse      = new THREE.Vector2();

  // 9. Build scene objects
  buildScene();

  // 9b. Fireflies (night atmosphere)
  createFireflies();

  // 10. Event listeners
  window.addEventListener('resize', onWindowResize);
  renderer.domElement.addEventListener('mousemove', onMouseMove);
  renderer.domElement.addEventListener('click',     onClick);
  window.addEventListener('keydown', e => { keysPressed[e.code] = true; });
  window.addEventListener('keyup',   e => { keysPressed[e.code] = false; });
  window.addEventListener('blur',    ()=> { for (const k in keysPressed) keysPressed[k] = false; });

  // FPP specific drag look event listeners
  renderer.domElement.addEventListener('mousedown', onFppMouseDown);
  renderer.domElement.addEventListener('mousemove', onFppMouseMove);
  window.addEventListener('mouseup', onFppMouseUp);
  renderer.domElement.addEventListener('touchstart', onFppTouchStart, { passive: true });
  renderer.domElement.addEventListener('touchmove', onFppTouchMove, { passive: true });
  window.addEventListener('touchend', onFppMouseUp);

  // 11. UI wiring
  setupUI();

  // 12. Start render loop
  animate();
}

// =========================================================================
// LIGHTS
// =========================================================================
function setupLights() {
  const ls = sceneConfig.sceneSettings.lights;
  ambientLight = new THREE.AmbientLight(0xffffff, ls.ambientDay);
  scene.add(ambientLight);

  directionalLight = new THREE.DirectionalLight(ls.directionalDayColor, ls.directionalDay);
  directionalLight.position.set(ls.sunPosition[0], ls.sunPosition[1], ls.sunPosition[2]);
  directionalLight.castShadow = true;
  directionalLight.shadow.mapSize.width  = 2048;
  directionalLight.shadow.mapSize.height = 2048;
  directionalLight.shadow.camera.near   = 0.5;
  directionalLight.shadow.camera.far    = 70;
  const d = 20;
  directionalLight.shadow.camera.left   = -d;
  directionalLight.shadow.camera.right  =  d;
  directionalLight.shadow.camera.top    =  d;
  directionalLight.shadow.camera.bottom = -d;
  directionalLight.shadow.bias = -0.0005;
  scene.add(directionalLight);

  // Supplementary fill light for interior model
  const fillLight = new THREE.HemisphereLight(0xffeedd, 0x333355, 0.35);
  scene.add(fillLight);
}

// =========================================================================
// SCENE BUILDING
// =========================================================================
function buildScene() {
  const gltfLoader = new GLTFLoader();
  const fbxLoader = new FBXLoader();
  const loaders = { gltf: gltfLoader, fbx: fbxLoader };
  let loadCount  = 0;
  let loadTarget = 0;

  const modelObjects = sceneConfig.objects.filter(o => o.type === 'model' && o.url);
  loadTarget = modelObjects.length;

  const checkLoadingState = () => {
    loadCount++;
    // Animate loading bar
    const pct = Math.round((loadCount / Math.max(loadTarget, 1)) * 100);
    const bar = document.getElementById('loading-bar');
    if (bar) bar.style.width = pct + '%';
    if (loadCount >= loadTarget) {
      setTimeout(() => enableStartButton(), 200);
    }
  };

  if (loadTarget === 0) {
    const bar = document.getElementById('loading-bar');
    if (bar) bar.style.width = '100%';
    setTimeout(() => enableStartButton(), 200);
  }

  sceneConfig.objects.forEach(objDef => {
    if (objDef.type === 'group') {
      createGroupObject(objDef);
    } else if (objDef.type === 'model') {
      createModelObject(objDef, loaders, checkLoadingState);
    } else {
      const mesh = createPrimitiveMesh(objDef);
      if (mesh) {
        scene.add(mesh);
        if (objDef.interactive) interactiveObjects.push(mesh);
      }
    }
  });

  // Update room counter badge after build
  const roomDefs = sceneConfig.objects.filter(o => o.interactive && o.label);
  document.getElementById('room-count-num').textContent = roomDefs.length;

  // Build the mini-map dots for every hotspot
  buildMinimap();
}

// Create single primitive mesh
function createPrimitiveMesh(def) {
  let geometry;
  switch (def.type) {
    case 'box':      geometry = new THREE.BoxGeometry(def.size[0], def.size[1], def.size[2]); break;
    case 'sphere':   geometry = new THREE.SphereGeometry(def.radius, 32, 32); break;
    case 'cylinder': {
      const rt = def.radiusTop    ?? def.radius ?? 1;
      const rb = def.radiusBottom ?? def.radius ?? 1;
      const h  = def.height ?? 2;
      geometry = new THREE.CylinderGeometry(rt, rb, h, 16);
      break;
    }
    case 'cone':  geometry = new THREE.ConeGeometry(def.radius, def.height, 16); break;
    case 'plane': geometry = new THREE.PlaneGeometry(def.size[0], def.size[1]); break;
    default:
      console.warn(`Unknown primitive type: ${def.type}`);
      return null;
  }

  const matParams = {
    color:     def.color     ?? 0xcccccc,
    roughness: def.roughness ?? 0.6,
    metalness: def.metalness ?? 0.1,
  };
  if (def.id === 'lamp_bulb') {
    matParams.emissive = new THREE.Color(0x111111);
    matParams.emissiveIntensity = 0;
  }

  const material = new THREE.MeshStandardMaterial(matParams);
  if (def.id === 'lamp_bulb') lampBulbMaterial = material;

  const mesh = new THREE.Mesh(geometry, material);
  if (def.id) mesh.name = def.id;

  if (def.position) mesh.position.set(...def.position);
  if (def.rotation) mesh.rotation.set(
    def.rotation[0] * Math.PI / 180,
    def.rotation[1] * Math.PI / 180,
    def.rotation[2] * Math.PI / 180,
  );

  if (def.id === 'ground_plane') {
    mesh.receiveShadow = true;
  } else {
    mesh.castShadow    = true;
    mesh.receiveShadow = true;
  }

  mesh.userData.config = def;
  return mesh;
}

// Assemble grouped objects
function createGroupObject(groupDef) {
  const group = new THREE.Group();
  if (groupDef.id) group.name = groupDef.id;
  if (groupDef.position) group.position.set(...groupDef.position);
  if (groupDef.rotation) group.rotation.set(
    groupDef.rotation[0] * Math.PI / 180,
    groupDef.rotation[1] * Math.PI / 180,
    groupDef.rotation[2] * Math.PI / 180,
  );

  groupDef.children.forEach(childDef => {
    if (childDef.type === 'group') {
      group.add(createGroupObject(childDef));
    } else {
      const m = createPrimitiveMesh(childDef);
      if (m) group.add(m);
    }
  });

  group.userData.config = groupDef;
  scene.add(group);

  if (groupDef.animationType === 'door')  doorGroup = group;
  if (groupDef.animationType === 'spin')  animatedObjects.push({ mesh: group, type:'spin', speed: groupDef.spinSpeed || 0.02 });
  if (groupDef.animationType === 'light_toggle') {
    const pt = new THREE.PointLight(0xffdb7a, 0, 15);
    pt.position.set(0.8, 4.5, 0);
    pt.castShadow = true;
    pt.shadow.bias = -0.002;
    group.add(pt);
    lampLights.push(pt);
  }

  if (groupDef.interactive) {
    interactiveObjects.push(group);
    if (groupDef.label) roomObjects.push(groupDef);
  }
  if (groupDef.label) createFloatingLabel(group, groupDef.label);

  // Floating guide marker: glowing diamond + soft halo above every hotspot
  if (groupDef.interactive && groupDef.label) {
    const markerY = 9;

    const haloMat = new THREE.SpriteMaterial({
      map: getGlowTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.set(6, 6, 1);
    halo.position.set(0, markerY, 0);
    halo.name = 'guide_halo';
    group.add(halo);

    const guideArrow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.9, 0),
      new THREE.MeshBasicMaterial({ color: 0xFFE58A })
    );
    guideArrow.position.set(0, markerY, 0);
    guideArrow.name = 'guide_marker';
    guideArrow.renderOrder = 999;
    group.add(guideArrow);

    animatedObjects.push({
      mesh: guideArrow,
      halo: halo,
      type: 'float',
      baseY: markerY,
      speed: 0.06,
      offset: Math.random() * Math.PI * 2
    });
  }

  return group;
}

// Load GLTF/GLB or FBX model
function createModelObject(def, loaders, onComplete) {
  if (!def.url) { createPlaceholderModel(def); onComplete(); return; }

  const isFbx = def.url.toLowerCase().endsWith('.fbx');
  const loader = isFbx ? loaders.fbx : loaders.gltf;

  if (isFbx) {
    loader.load(def.url,
      (fbx) => {
        const model = fbx;
        if (def.position) model.position.set(...def.position);
        if (def.scale)    model.scale.set(...def.scale);
        if (def.rotation) model.rotation.set(
          def.rotation[0] * Math.PI / 180,
          def.rotation[1] * Math.PI / 180,
          def.rotation[2] * Math.PI / 180,
        );

        model.traverse(node => {
          if (node.isMesh) {
            // Advanced architectural styling based on bounding boxes and height
            node.geometry.computeBoundingBox();
            const bbox = node.geometry.boundingBox;
            const size = new THREE.Vector3();
            bbox.getSize(size);

            // Get world position of the mesh center
            const center = new THREE.Vector3();
            node.getWorldPosition(center);

            const name = node.name.toLowerCase();
            let color = 0xd6cbbd; // Warm sand beige default
            let roughness = 0.7;
            let metalness = 0.1;
            let transparent = false;
            let opacity = 1.0;

            // 1. Identify ground / roads (flat, low down)
            if (center.y < -1.8 && size.y < 0.3) {
              color = 0x2b2e33; // Dark charcoal slate
              roughness = 0.9;
            }
            // 2. Identify roofs (high up, flat or horizontal)
            else if (center.y > 2.0 && size.y < 1.5) {
              color = 0x800000; // UTM Maroon Roof
              roughness = 0.8;
              metalness = 0.2;
            }
            // 3. Identify pillars / columns (thin, vertical)
            else if (size.y > 2.0 && size.x < 0.8 && size.z < 0.8) {
              color = 0xffffff; // Clean white pillars
              roughness = 0.4;
            }
            // 4. Identify glass / windows (very thin in one dimension, mid height)
            else if (name.includes('glass') || name.includes('cermin') || name.includes('window') || (size.x < 0.15 || size.z < 0.15) && size.y > 0.8 && center.y > -1.0) {
              color = 0xa4c6fc; // Light blue tinted glass
              roughness = 0.1;
              metalness = 0.9;
              transparent = true;
              opacity = 0.6;
            }
            // 5. Identify walls (tall vertical structures)
            else if (size.y > 1.5) {
              color = 0xf5f3ee; // Elegant warm off-white walls
              roughness = 0.8;
            }
            // 6. Furniture / Benches / Accents (smaller horizontal objects)
            else if (size.y < 1.0 && (size.x > 1.0 || size.z > 1.0)) {
              color = 0x8b5a2b; // Warm teak wood color
              roughness = 0.6;
            }
            // 7. General defaults/details (accents)
            else {
              color = 0xd4af37; // UTM Gold accents
              roughness = 0.3;
              metalness = 0.8;
            }

            // Keyword overrides for safety
            if (name.includes('grass') || name.includes('plant') || name.includes('pokok')) {
              color = 0x3b7a57; // Forest green
              roughness = 0.9;
              metalness = 0.0;
            } else if (name.includes('water') || name.includes('air') || name.includes('kolam')) {
              color = 0x4169e1; // Royal blue water
              roughness = 0.2;
              transparent = true;
              opacity = 0.8;
            }

            if (node.material) {
              if (Array.isArray(node.material)) {
                node.material = node.material.map(mat => {
                  const m = mat.clone();
                  if (!m.map) m.color.setHex(color);
                  m.roughness = roughness;
                  m.metalness = metalness;
                  if (transparent) { m.transparent = true; m.opacity = opacity; }
                  return m;
                });
              } else {
                const m = node.material.clone();
                if (!m.map) m.color.setHex(color);
                m.roughness = roughness;
                m.metalness = metalness;
                if (transparent) { m.transparent = true; m.opacity = opacity; }
                node.material = m;
              }
            } else {
              node.material = new THREE.MeshStandardMaterial({
                color, roughness, metalness, transparent, opacity
              });
            }
          }
        });

        model.userData.config = def;
        scene.add(model);
        if (def.interactive) interactiveObjects.push(model);
        if (def.label) createFloatingLabel(model, def.label);
        onComplete();
      },
      undefined,
      (err) => {
        console.error(`FBX load error: ${def.url}`, err);
        createPlaceholderModel(def);
        onComplete();
      }
    );
  } else {
    loader.load(def.url,
      (gltf) => {
        const model = gltf.scene;
        if (def.position) model.position.set(...def.position);
        if (def.scale)    model.scale.set(...def.scale);
        if (def.rotation) model.rotation.set(
          def.rotation[0] * Math.PI / 180,
          def.rotation[1] * Math.PI / 180,
          def.rotation[2] * Math.PI / 180,
        );

        model.traverse(node => {
          if (node.isMesh) {
            node.castShadow    = true;
            node.receiveShadow = true;
          }
        });

        model.userData.config = def;
        scene.add(model);
        if (def.interactive) interactiveObjects.push(model);
        if (def.label) createFloatingLabel(model, def.label);
        onComplete();
      },
      undefined,
      (err) => {
        console.error(`GLTF load error: ${def.url}`, err);
        createPlaceholderModel(def);
        onComplete();
      }
    );
  }
}

// Wireframe placeholder
function createPlaceholderModel(def) {
  const size = def.scale ? [def.scale[0]*2, def.scale[1]*2, def.scale[2]*2] : [2,2,2];
  const geo  = new THREE.BoxGeometry(...size);
  const grp  = new THREE.Group();
  grp.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color:0x800000, transparent:true, opacity:0.35 })));
  grp.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color:0xD4AF37, wireframe:true })));
  if (def.position) grp.position.set(...def.position);
  if (def.rotation) grp.rotation.set(
    def.rotation[0] * Math.PI / 180,
    def.rotation[1] * Math.PI / 180,
    def.rotation[2] * Math.PI / 180,
  );
  grp.userData.config = def;
  scene.add(grp);
  if (def.interactive) interactiveObjects.push(grp);
  if (def.label) createFloatingLabel(grp, def.label, size[1] / 2 + 0.6);
}

// =========================================================================
// FIREFLIES (night atmosphere)
// =========================================================================
let fireflies = null;
let fireflyOffsets = [];
let targetFireflyOpacity = 0;

function createFireflies() {
  const count = 150;
  const positions = new Float32Array(count * 3);
  fireflyOffsets = [];
  for (let i = 0; i < count; i++) {
    positions[i * 3]     = MAP_BOUNDS.minX + Math.random() * (MAP_BOUNDS.maxX - MAP_BOUNDS.minX);
    positions[i * 3 + 1] = 1 + Math.random() * 6;
    positions[i * 3 + 2] = MAP_BOUNDS.minZ + Math.random() * (MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ);
    fireflyOffsets.push(Math.random() * Math.PI * 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    size: 2.5,
    map: getGlowTexture(),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    color: 0xfff2c2
  });
  fireflies = new THREE.Points(geo, mat);
  scene.add(fireflies);
}

// =========================================================================
// FLOATING LABELS (CSS2DRenderer)
// =========================================================================
function createFloatingLabel(target, text, yOffset = null) {
  const div = document.createElement('div');
  div.className = 'hotspot-label';
  div.textContent = text;
  div.setAttribute('data-target-id', target.userData.config.id);

  // Calculate offset height
  let h = 2.0;
  if (yOffset !== null) {
    h = yOffset;
  } else {
    const cfg = target.userData.config;
    if (cfg.children?.length) {
      let maxH = 0;
      cfg.children.forEach(c => {
        const cy = c.position?.[1] ?? 0;
        const ch = c.height ?? c.size?.[1] ?? 0;
        if (cy + ch / 2 > maxH) maxH = cy + ch / 2;
      });
      h = maxH + 0.8;
    }
  }

  const obj = new CSS2DObject(div);
  obj.position.set(0, h, 0);
  target.add(obj);

  // Hover → show tooltip instantly
  div.addEventListener('mouseenter', (e) => {
    showTooltip(e, target.userData.config);
  });
  div.addEventListener('mousemove', (e) => {
    positionTooltip(e);
  });
  div.addEventListener('mouseleave', () => {
    hideTooltip();
  });

  // Click → open sidebar
  div.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerRoomSelect(target);
  });
}

// =========================================================================
// TOOLTIP (instant hover preview)
// =========================================================================
function getTooltipEl() {
  return document.getElementById('hover-tooltip');
}

function showTooltip(e, config) {
  const tt = getTooltipEl();
  if (!tt) return;
  document.getElementById('tooltip-title').textContent = config.label || config.id;
  document.getElementById('tooltip-icon').textContent  = ROOM_ICONS[config.id] || '🏠';
  tt.classList.remove('hidden');
  positionTooltip(e);
}

function positionTooltip(e) {
  const tt = getTooltipEl();
  if (!tt || tt.classList.contains('hidden')) return;
  const x = e.clientX + 16;
  const y = e.clientY - 60;
  tt.style.left = Math.min(x, window.innerWidth  - 240) + 'px';
  tt.style.top  = Math.max(y, 8) + 'px';
}

function hideTooltip() {
  const tt = getTooltipEl();
  if (tt) tt.classList.add('hidden');
}

// =========================================================================
// HOVER RAYCASTING (3D mesh hover highlight)
// =========================================================================
function onMouseMove(event) {
  mouse.x =  (event.clientX / window.innerWidth)  * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(interactiveObjects, true);

  if (hits.length > 0) {
    let obj = hits[0].object;
    while (obj.parent && !obj.userData.config) obj = obj.parent;

    if (hoveredObject !== obj) {
      clearHover();
      hoveredObject = obj;
      highlightObject(hoveredObject, true);
      document.body.style.cursor = 'pointer';

      const lbl = document.querySelector(`.hotspot-label[data-target-id="${obj.userData.config.id}"]`);
      if (lbl) lbl.classList.add('active');
    }
  } else {
    if (hoveredObject) {
      clearHover();
      document.body.style.cursor = 'default';
    }
  }
}

function onClick(event) {
  const ws = document.getElementById('welcome-screen');
  if (ws?.classList.contains('overlay') && !ws.classList.contains('fade-out')) return;

  raycaster.setFromCamera(mouse, camera);

  // ── ALT+CLICK: Coordinate Picker (shows world XYZ of clicked surface) ──
  if (event.altKey) {
    const allMeshes = [];
    scene.traverse(obj => { if (obj.isMesh) allMeshes.push(obj); });
    const debugHits = raycaster.intersectObjects(allMeshes, false);
    if (debugHits.length > 0) {
      const p = debugHits[0].point;
      const msg = `X: ${p.x.toFixed(2)}, Y: ${p.y.toFixed(2)}, Z: ${p.z.toFixed(2)}`;
      console.log('[Coord Picker]', msg);
      let dbg = document.getElementById('coord-debug');
      if (!dbg) {
        dbg = document.createElement('div');
        dbg.id = 'coord-debug';
        dbg.style.cssText = 'position:fixed;bottom:60px;left:50%;transform:translateX(-50%);z-index:99;background:rgba(0,0,0,0.85);color:#D4AF37;font-family:monospace;font-size:1rem;padding:10px 22px;border-radius:10px;border:1px solid #D4AF37;pointer-events:none;letter-spacing:0.5px;';
        document.body.appendChild(dbg);
      }
      dbg.textContent = msg;
      clearTimeout(dbg._t);
      dbg._t = setTimeout(() => dbg.remove(), 5000);
    }
    return;
  }

  const hits = raycaster.intersectObjects(interactiveObjects, true);

  if (hits.length > 0) {
    let obj = hits[0].object;
    while (obj.parent && !obj.userData.config) obj = obj.parent;
    triggerRoomSelect(obj);
  }
}

function highlightObject(object, state) {
  object.traverse(node => {
    if (node.isMesh && node.material) {
      if (node.userData.originalEmissive === undefined) {
        node.userData.originalEmissive          = node.material.emissive?.clone() ?? new THREE.Color(0);
        node.userData.originalEmissiveIntensity = node.material.emissiveIntensity ?? 0;
      }
      if (state) {
        node.material.emissive.setHex(0x2a0808);
        node.material.emissiveIntensity = 1.0;
      } else {
        node.material.emissive.copy(node.userData.originalEmissive);
        node.material.emissiveIntensity = node.userData.originalEmissiveIntensity;
      }
    }
  });
}

function clearHover() {
  if (!hoveredObject) return;
  highlightObject(hoveredObject, false);
  const lbl = document.querySelector(`.hotspot-label[data-target-id="${hoveredObject.userData.config?.id}"]`);
  if (lbl) lbl.classList.remove('active');
  hoveredObject = null;
}

// =========================================================================
// ROOM SELECT (click / label click)
// =========================================================================
function triggerRoomSelect(object) {
  const config = object.userData.config;
  if (!config) return;

  if (config.animationType === 'door') {
    doorOpen = !doorOpen;
    doorTargetAngle = doorOpen ? Math.PI / 1.8 : 0;
    return;
  }
  if (config.animationType === 'light_toggle') {
    toggleDayNight();
    return;
  }

  // Screen flash on room focus
  triggerFocusFlash();

  // Focus camera on room
  const pos = new THREE.Vector3();
  object.getWorldPosition(pos);

  if (isFppMode) {
    // Smooth transition to standing in front of the room (using fppOffset)
    const startPos = camera.position.clone();
    let targetX = pos.x;
    let targetZ = pos.z;
    if (config.fppOffset) {
      targetX += config.fppOffset[0];
      targetZ += config.fppOffset[2];
    }
    const floorY = detectFloorY(targetX, targetZ);
    const endPos = new THREE.Vector3(targetX, floorY + FPP_EYE_OFFSET, targetZ);
    let t = 0;
    const slideFpp = () => {
      t = Math.min(t + 0.08, 1);
      camera.position.lerpVectors(startPos, endPos, easeOutCubic(t));
      // Dynamically lock view vector looking at the room's store center/hotspot pos
      camera.lookAt(new THREE.Vector3(pos.x, floorY + FPP_EYE_OFFSET, pos.z));
      if (t < 1) {
        requestAnimationFrame(slideFpp);
      } else {
        // Re-align look controls
        fppEuler.setFromQuaternion(camera.quaternion);
      }
    };
    slideFpp();
  } else {
    const startTarget = controls.target.clone();
    const endTarget   = pos.clone().add(new THREE.Vector3(0, 0.5, 0));

    const startCamPos = camera.position.clone();
    let camX = pos.x;
    let camZ = pos.z;
    if (config.fppOffset) {
      camX += config.fppOffset[0] * 4.2;
      camZ += config.fppOffset[2] * 4.2;
    } else {
      camZ += 55;
    }
    const camY = pos.y + 32;
    const endCamPos = new THREE.Vector3(camX, camY, camZ);

    let t = 0;
    const slide = () => {
      t = Math.min(t + 0.06, 1);
      controls.target.lerpVectors(startTarget, endTarget, easeOutCubic(t));
      camera.position.lerpVectors(startCamPos, endCamPos, easeOutCubic(t));
      controls.update();
      if (t < 1) requestAnimationFrame(slide);
    };
    slide();
  }

  // Mark all labels active/inactive
  document.querySelectorAll('.hotspot-label').forEach(lbl => lbl.classList.remove('active'));
  const myLbl = document.querySelector(`.hotspot-label[data-target-id="${config.id}"]`);
  if (myLbl) myLbl.classList.add('active');

  selectedObject = object;
  openInfoSidebar(config);
}

function triggerFocusFlash() {
  const fl = document.getElementById('focus-flash');
  if (!fl) return;
  fl.classList.add('flash');
  setTimeout(() => {
    fl.style.transition = 'opacity 0.5s ease';
    fl.classList.remove('flash');
    setTimeout(() => { fl.style.transition = ''; }, 500);
  }, 30);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove('hidden');
  requestAnimationFrame(() => toast.classList.add('visible'));
  clearTimeout(toast._hideTimer);
  toast._hideTimer = setTimeout(() => {
    toast.classList.remove('visible');
    setTimeout(() => toast.classList.add('hidden'), 300);
  }, 2200);
}

// =========================================================================
// SIDEBAR POPULATION
// =========================================================================
function openInfoSidebar(config) {
  const sidebar = document.getElementById('details-sidebar');

  // Icon
  const icon = ROOM_ICONS[config.id] || '🏠';
  document.getElementById('sidebar-icon').textContent  = icon;
  document.getElementById('sidebar-title').textContent = config.label || config.id;
  document.getElementById('sidebar-type').textContent  = config.type === 'model' ? '3D Model' : 'Room';
  document.getElementById('sidebar-info').innerHTML  = config.info || 'No info configured.';

  // Stats row
  const statsRow = document.getElementById('sidebar-stats-row');
  const stats    = ROOM_STATS[config.id] ?? [{ val:'—', lbl:'Type' }, { val:'—', lbl:'Detail' }];
  statsRow.innerHTML = stats.map(s => `
    <div class="stat-card">
      <div class="stat-val">${s.val}</div>
      <div class="stat-lbl">${s.lbl}</div>
    </div>
  `).join('');

  // Extras (coordinates)
  const extras = document.getElementById('sidebar-extras');
  const pos    = config.position;
  extras.innerHTML = `
    <div class="extra-row"><span class="extra-label">ID</span><span class="extra-val">${config.id}</span></div>
    ${pos ? `<div class="extra-row"><span class="extra-label">Position</span><span class="extra-val">[${pos.map(n => n.toFixed(1)).join(', ')}]</span></div>` : ''}
  `;

  if (config.menu) {
    extras.innerHTML += `
      <div class="menu-section">
        <h3 class="section-label">Order a Drink</h3>
        <div class="menu-list">
          ${config.menu.map(item => `
            <button class="menu-item-btn" data-drink="${item.name}">
              <span>${item.name}</span>
              <span class="menu-price">${item.price}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
    extras.querySelectorAll('.menu-item-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        showToast(`✅ Successfully bought ${btn.dataset.drink}!`);
      });
    });
  }

  // Room navigator — list other rooms
  buildRoomNav(config.id);

  sidebar.classList.remove('hidden');
}

function buildRoomNav(currentId) {
  const list = document.getElementById('room-nav-list');
  if (!list) return;

  const rooms = sceneConfig.objects.filter(o => o.interactive && o.label && o.id !== currentId);
  list.innerHTML = rooms.slice(0, 6).map(r => `
    <div class="room-nav-item" data-room-id="${r.id}" role="button" tabindex="0">
      <span class="room-nav-icon">${ROOM_ICONS[r.id] || '🏠'}</span>
      <span class="room-nav-name">${r.label}</span>
    </div>
  `).join('');

  list.querySelectorAll('.room-nav-item').forEach(item => {
    item.addEventListener('click', () => {
      const roomId = item.dataset.roomId;
      const obj = interactiveObjects.find(o => o.userData?.config?.id === roomId);
      if (obj) triggerRoomSelect(obj);
    });
  });
}

// =========================================================================
// DAY / NIGHT TOGGLE
// =========================================================================
function toggleDayNight() {
  isNight = !isNight;
  const ls     = sceneConfig.sceneSettings.lights;
  const sunBtn = document.getElementById('toggle-light-btn');
  sunBtn?.querySelector('.sun-icon')?.classList.toggle('hidden',  isNight);
  sunBtn?.querySelector('.moon-icon')?.classList.toggle('hidden', !isNight);

  if (isNight) {
    targetAmbientIntensity     = ls.ambientNight;
    targetDirectionalIntensity = ls.directionalNight;
    directionalLight.color.setHex(ls.directionalNightColor);
    targetBgColor  = nightBgColor;
    targetFogColor = nightFogColor;
    targetFireflyOpacity = 0.9;
    lampLights.forEach(l => l.intensity = 3.5);
    if (lampBulbMaterial) { lampBulbMaterial.emissive.setHex(0xffdb7a); lampBulbMaterial.emissiveIntensity = 2.0; }
  } else {
    targetAmbientIntensity     = ls.ambientDay;
    targetDirectionalIntensity = ls.directionalDay;
    directionalLight.color.setHex(ls.directionalDayColor);
    targetBgColor  = dayBgColor;
    targetFogColor = dayFogColor;
    targetFireflyOpacity = 0;
    lampLights.forEach(l => l.intensity = 0);
    if (lampBulbMaterial) { lampBulbMaterial.emissive.setHex(0x111111); lampBulbMaterial.emissiveIntensity = 0; }
  }
}

// =========================================================================
// UI INITIALIZATION
// =========================================================================
function setupUI() {
  const ui = sceneConfig.ui;
  document.getElementById('welcome-title').textContent       = ui.title;
  document.getElementById('welcome-description').textContent = ui.description;

  const ws        = document.getElementById('welcome-screen');
  const enterBtn  = document.getElementById('enter-btn');
  const helpBtn   = document.getElementById('help-btn');
  const panel     = document.getElementById('instruction-panel');
  const closePnl  = document.getElementById('close-instructions-btn');
  const closeSidebar = document.getElementById('close-sidebar-btn');
  const sidebar   = document.getElementById('details-sidebar');
  const resetBtn  = document.getElementById('reset-camera-btn');
  const lightBtn  = document.getElementById('toggle-light-btn');
  const fppBtn    = document.getElementById('toggle-fpp-btn');
  const fsBtn     = document.getElementById('fullscreen-btn');

  enterBtn.addEventListener('click', () => {
    ws.classList.add('fade-out');
    controls.enabled = true;
  });

  helpBtn.addEventListener('click',   () => panel.classList.toggle('hidden'));
  closePnl.addEventListener('click',  () => panel.classList.add('hidden'));
  closeSidebar.addEventListener('click', () => {
    sidebar.classList.add('hidden');
    selectedObject = null;
    document.querySelectorAll('.hotspot-label').forEach(l => l.classList.remove('active'));
  });

  resetBtn.addEventListener('click', () => {
    if (isFppMode) {
      toggleFppMode();
    }
    const cs = sceneConfig.sceneSettings.cameraStart;
    const la = sceneConfig.sceneSettings.cameraLookAt;
    const p0 = camera.position.clone();
    const p1 = new THREE.Vector3(cs[0], cs[1], cs[2]);
    const t0 = controls.target.clone();
    const t1 = new THREE.Vector3(la[0], la[1], la[2]);
    let t = 0;
    const go = () => {
      t = Math.min(t + 0.045, 1);
      camera.position.lerpVectors(p0, p1, easeOutCubic(t));
      controls.target.lerpVectors(t0, t1, easeOutCubic(t));
      controls.update();
      if (t < 1) requestAnimationFrame(go);
    };
    go();
  });

  lightBtn.addEventListener('click', toggleDayNight);
  fppBtn?.addEventListener('click', toggleFppMode);

  // Speed / sensitivity slider
  const speedSlider = document.getElementById('speed-slider');
  const speedVal    = document.getElementById('speed-val');
  if (speedSlider) {
    speedSlider.addEventListener('input', () => {
      navSpeed = parseInt(speedSlider.value, 10);
      if (speedVal) speedVal.textContent = navSpeed;
    });
  }

  // Fullscreen toggle
  fsBtn?.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  });
}

// =========================================================================
// START BUTTON ENABLE
// =========================================================================
function enableStartButton() {
  const btn = document.getElementById('enter-btn');
  btn.classList.remove('disabled');
  btn.removeAttribute('disabled');
  const ui = sceneConfig.ui;
  btn.querySelector('span').textContent = ui?.buttonText ?? 'Explore Tour';
  const bar = document.getElementById('loading-bar');
  if (bar) bar.style.width = '100%';
}

// =========================================================================
// RESIZE
// =========================================================================
function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  css2dRenderer.setSize(window.innerWidth, window.innerHeight);
}

// =========================================================================
// KEYBOARD WASD & FLYING MOVEMENT
// =========================================================================
function updateKeyboardMovement() {
  let xd = 0, zd = 0, yd = 0;
  if (keysPressed['KeyW']    || keysPressed['ArrowUp'])    zd -= 1;
  if (keysPressed['KeyS']    || keysPressed['ArrowDown'])  zd += 1;
  if (keysPressed['KeyA']    || keysPressed['ArrowLeft'])  xd -= 1;
  if (keysPressed['KeyD']    || keysPressed['ArrowRight']) xd += 1;
  if (keysPressed['Space']   || keysPressed['KeyE'])       yd += 1;
  if (keysPressed['ShiftLeft'] || keysPressed['ShiftRight'] || keysPressed['KeyQ']) yd -= 1;

  if (xd === 0 && zd === 0 && yd === 0) return;

  const speed = isFppMode ? (navSpeed * 0.06) : (navSpeed * 0.12);
  const dir   = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up    = new THREE.Vector3(0, 1, 0);

  camera.getWorldDirection(dir);
  dir.y = 0; dir.normalize();
  right.crossVectors(dir, up).normalize();

  const move = new THREE.Vector3();
  if (zd !== 0) move.addScaledVector(dir, -zd);
  if (xd !== 0) move.addScaledVector(right, xd);
  if (yd !== 0) move.addScaledVector(up, yd);
  move.normalize().multiplyScalar(speed);

  camera.position.add(move);

  if (isFppMode) {
    const floorY = detectFloorY(camera.position.x, camera.position.z);
    camera.position.y = floorY + FPP_EYE_OFFSET;
  } else {
    controls.target.add(move);
  }
}

// =========================================================================
// FIRST PERSON PERSPECTIVE (FPP) LOOK HANDLERS & TOGGLE
// =========================================================================
function toggleFppMode() {
  isFppMode = !isFppMode;

  const fppBtn = document.getElementById('toggle-fpp-btn');
  if (fppBtn) {
    fppBtn.classList.toggle('active', isFppMode);
    fppBtn.querySelector('.walk-icon')?.classList.toggle('hidden', isFppMode);
    fppBtn.querySelector('.orbit-icon')?.classList.toggle('hidden', !isFppMode);
  }

  // Update key hint bar description
  const keyHintBar = document.getElementById('key-hint-bar');
  if (keyHintBar) {
    if (isFppMode) {
      keyHintBar.innerHTML = `
        <div class="key-chip"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Walk</div>
        <div class="key-chip"><kbd>↑↓←→</kbd> Walk</div>
        <div class="key-chip">Drag Look Around</div>
        <div class="key-chip">Click Hotspots</div>
      `;
    } else {
      keyHintBar.innerHTML = `
        <div class="key-chip"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</div>
        <div class="key-chip"><kbd>↑↓←→</kbd> Move</div>
        <div class="key-chip"><kbd>Space</kbd>/<kbd>E</kbd> Up</div>
        <div class="key-chip"><kbd>Shift</kbd>/<kbd>Q</kbd> Down</div>
        <div class="key-chip">🖱 Drag Orbit</div>
      `;
    }
  }

  if (isFppMode) {
    controls.enabled = false;

    let targetX = camera.position.x;
    let targetZ = camera.position.z;

    if (selectedObject) {
      const pos = new THREE.Vector3();
      selectedObject.getWorldPosition(pos);
      targetX = pos.x;
      targetZ = pos.z;
    } else {
      // Default entry: spawn at reset coordinate
      targetX = 52.39;
      targetZ = 12.51;
    }

    const floorY = detectFloorY(targetX, targetZ);
    const eyeY = floorY + FPP_EYE_OFFSET;
    camera.position.set(targetX, eyeY, targetZ);
    camera.lookAt(new THREE.Vector3(targetX + 10, eyeY, targetZ));
    fppEuler.setFromQuaternion(camera.quaternion);
  } else {
    const lookDir = new THREE.Vector3();
    camera.getWorldDirection(lookDir);
    controls.target.copy(camera.position).addScaledVector(lookDir, 6);
    controls.enabled = true;
    controls.update();
  }
}

function onFppMouseDown(e) {
  if (!isFppMode) return;
  isDraggingFpp = true;
  previousMousePosition = { x: e.clientX, y: e.clientY };
}

function onFppMouseMove(e) {
  if (!isFppMode || !isDraggingFpp) return;
  const deltaX = e.clientX - previousMousePosition.x;
  const deltaY = e.clientY - previousMousePosition.y;

  const sensitivity = 0.0003 * navSpeed;
  fppEuler.y -= deltaX * sensitivity;
  fppEuler.x -= deltaY * sensitivity;
  fppEuler.x = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, fppEuler.x));

  camera.quaternion.setFromEuler(fppEuler);
  previousMousePosition = { x: e.clientX, y: e.clientY };
}

function onFppMouseUp() {
  isDraggingFpp = false;
}

function onFppTouchStart(e) {
  if (!isFppMode || e.touches.length !== 1) return;
  isDraggingFpp = true;
  previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}

function onFppTouchMove(e) {
  if (!isFppMode || !isDraggingFpp || e.touches.length !== 1) return;
  const deltaX = e.touches[0].clientX - previousMousePosition.x;
  const deltaY = e.touches[0].clientY - previousMousePosition.y;

  const sensitivity = 0.0005 * navSpeed;
  fppEuler.y -= deltaX * sensitivity;
  fppEuler.x -= deltaY * sensitivity;
  fppEuler.x = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, fppEuler.x));

  camera.quaternion.setFromEuler(fppEuler);
  previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}

// =========================================================================
// COMPASS UPDATE
// =========================================================================
function updateCompass() {
  const needle = document.getElementById('compass-needle');
  if (!needle) return;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const angle = Math.atan2(dir.x, dir.z) * (180 / Math.PI);
  needle.style.transform = `rotate(${angle}deg)`;
}

// =========================================================================
// RENDER LOOP
// =========================================================================
function animate() {
  requestAnimationFrame(animate);

  // 1. Keyboard + controls
  if (controls?.enabled || isFppMode) {
    updateKeyboardMovement();
    if (controls?.enabled) controls.update();
  }

  // 2. Spinning / floating objects (turbine blades, guide markers, etc.)
  animatedObjects.forEach(item => {
    if (item.type === 'spin') {
      const blades = item.mesh.getObjectByName('turbine_blades');
      if (blades) blades.rotation.z += item.speed;
    }
    if (item.type === 'float') {
      const t = performance.now() * 0.001 * item.speed + item.offset;
      const bob = Math.sin(t * 4) * 0.5;
      item.mesh.position.y = item.baseY + bob;
      item.mesh.rotation.y += 0.02;
      item.mesh.rotation.x += 0.008;
      const s = 1 + Math.sin(t * 6) * 0.15;
      item.mesh.scale.set(s, s, s);

      if (item.halo) {
        item.halo.position.y = item.baseY + bob;
        const haloScale = 6 + Math.sin(t * 6) * 1.2;
        item.halo.scale.set(haloScale, haloScale, 1);
        item.halo.material.opacity = 0.6 + Math.sin(t * 6) * 0.2;
      }
    }
  });

  // 2b. Fireflies drift + fade
  if (fireflies) {
    fireflies.material.opacity = THREE.MathUtils.lerp(fireflies.material.opacity, targetFireflyOpacity, 0.03);
    const pos = fireflies.geometry.attributes.position;
    const t = performance.now() * 0.0005;
    for (let i = 0; i < pos.count; i++) {
      pos.array[i * 3 + 1] += Math.sin(t * 2 + fireflyOffsets[i]) * 0.003;
    }
    pos.needsUpdate = true;
  }

  // 3. Door animation
  if (doorGroup) {
    doorGroup.rotation.y = THREE.MathUtils.lerp(doorGroup.rotation.y, doorTargetAngle, 0.08);
  }

  // 4. Smooth day/night lighting transitions
  if (ambientLight)     ambientLight.intensity     = THREE.MathUtils.lerp(ambientLight.intensity,     targetAmbientIntensity,     0.05);
  if (directionalLight) directionalLight.intensity = THREE.MathUtils.lerp(directionalLight.intensity, targetDirectionalIntensity, 0.05);
  if (scene) {
    scene.background.lerp(targetBgColor, 0.05);
    if (scene.fog) scene.fog.color.lerp(targetFogColor, 0.05);
  }

  // 5. Compass + mini-map
  updateCompass();
  updateMinimap();

  // 6. Render
  renderer.render(scene, camera);
  css2dRenderer.render(scene, camera);
}

// Start
window.onload = init;