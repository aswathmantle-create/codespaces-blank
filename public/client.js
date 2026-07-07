import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MAP, WEAPONS } from '/data.js';

const canvas = document.querySelector('#game');
const menu = document.querySelector('#menu');
const lobby = document.querySelector('#lobby');
const hud = document.querySelector('#hud');
const nameInput = document.querySelector('#name');
const modeButton = document.querySelector('#mode-tdm');
const joinButton = document.querySelector('#join');
const startAiButton = document.querySelector('#start-ai');
const lobbyStatus = document.querySelector('#lobby-status');
const redScore = document.querySelector('#red-score');
const blueScore = document.querySelector('#blue-score');
const phaseLabel = document.querySelector('#phase');
const timer = document.querySelector('#timer');
const health = document.querySelector('#health');
const staminaBar = document.querySelector('#stamina i');
const weaponName = document.querySelector('#weapon-name');
const ammo = document.querySelector('#ammo');
const aliveHud = document.querySelector('#alive');
const feed = document.querySelector('#feed');
const crosshair = document.querySelector('#crosshair');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 150);
// ponytail: keeps headless canvas pixel checks honest; remove if FPS suffers.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
const meshes = new Map();
const bandageMeshes = new Map();
const materials = new Map();
const surfaceMaterials = new Map();
const modelCache = new Map();
const textureLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader();
const keys = {};
const colors = { red: 0xfb7185, blue: 0x38bdf8 };
const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x172033, transparent: true, opacity: 0.18 });
const gun = new THREE.Group();
const MODELS = {
  barrier: '/assets/polyhaven/concrete_road_barrier/concrete_road_barrier_1k.gltf',
  streetLamp: '/assets/polyhaven/street_lamp_01/street_lamp_01_1k.gltf',
  woodenCrate: '/assets/polyhaven/wooden_crate_01/wooden_crate_01_1k.gltf',
  plasticCrate: '/assets/polyhaven/plastic_crate_01/plastic_crate_01_1k.gltf',
  cardboardBox: '/assets/polyhaven/cardboard_box_01/cardboard_box_01_1k.gltf',
  trashCan: '/assets/polyhaven/metal_trash_can/metal_trash_can_1k.gltf',
  coffeeCart: '/assets/polyhaven/CoffeeCart_01/CoffeeCart_01_1k.gltf',
  diya: '/assets/polyhaven/brass_diya_lantern/brass_diya_lantern_1k.gltf',
  basket: '/assets/polyhaven/wicker_basket_01/wicker_basket_01_1k.gltf',
  pot: '/assets/polyhaven/brass_pot_01/brass_pot_01_1k.gltf'
};
const SURFACES = {
  asphalt: { dir: 'asphalt_02', color: 0x2c3030, roughness: 0.96, repeat: 0.12 },
  brick: { dir: 'brick_pavement', color: 0x7c5b43, roughness: 0.9, repeat: 0.18 },
  concrete: { dir: 'concrete_wall_007', color: 0x9ca3af, roughness: 0.88, repeat: 0.2 },
  plaster: { dir: 'damaged_plaster', color: 0xd6c1a0, roughness: 0.86, repeat: 0.16 },
  metal: { color: 0x334155, roughness: 0.62, metalness: 0.45 },
  tarp: { color: 0xf59e0b, roughness: 0.78 },
  wood: { color: 0x92400e, roughness: 0.82 }
};
let myId = null;
let myState = null;
let phase = 'lobby';
let myWeapon = 'rifle';
let joined = false;
let modeSelected = false;
let pendingBots = false;
let yaw = 0;
let pitch = 0;
let firing = false;
let nextShot = 0;

joinButton.disabled = true;
startAiButton.disabled = true;
ws.addEventListener('open', () => {
  joinButton.disabled = false;
  startAiButton.disabled = false;
});

renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
scene.background = new THREE.Color(0xc9d8e6);
scene.fog = new THREE.Fog(0xc9d8e6, 42, 118);
scene.add(new THREE.HemisphereLight(0xfff0d4, 0x2f4f3f, 1.45));
const sun = new THREE.DirectionalLight(0xfff3d8, 2.15);
sun.position.set(-12, 24, 18);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -55;
sun.shadow.camera.right = 55;
sun.shadow.camera.top = 55;
sun.shadow.camera.bottom = -55;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x9ed8ff, 0.55);
fill.position.set(18, 10, -15);
scene.add(fill);
scene.add(camera);
camera.add(gun);
camera.position.set(0, 8, 38);
camera.lookAt(0, 2, 0);
buildMap();
setGun('rifle');

modeButton.addEventListener('click', () => {
  modeSelected = true;
  menu.hidden = true;
  lobby.hidden = false;
  send({ t: 'selectMode', mode: 'tdm' });
});

joinButton.addEventListener('click', joinMatch);

startAiButton.addEventListener('click', () => {
  if (!joined) {
    pendingBots = true;
    joinMatch();
    return;
  }
  send({ t: 'startBots' });
  document.body.requestPointerLock();
});

canvas.addEventListener('click', () => {
  if (joined && phase === 'live' && document.pointerLockElement !== document.body) document.body.requestPointerLock();
});

document.addEventListener('keydown', (event) => {
  if (['Space', 'ControlLeft', 'ControlRight'].includes(event.code)) event.preventDefault();
  keys[event.code] = true;
  if (event.code === 'KeyR' && !event.repeat) send({ t: 'reload' });
});

document.addEventListener('keyup', (event) => {
  keys[event.code] = false;
});

document.addEventListener('mousemove', (event) => {
  if (document.pointerLockElement !== document.body) return;
  yaw -= event.movementX * 0.0024;
  pitch = Math.max(-1.2, Math.min(1.2, pitch - event.movementY * 0.0024));
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
});

document.addEventListener('mousedown', () => {
  if (document.pointerLockElement === document.body) firing = true;
});

document.addEventListener('mouseup', () => {
  firing = false;
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

setInterval(() => {
  if (!joined) return;
  send({
    t: 'input',
    k: {
      w: keys.KeyW || keys.ArrowUp,
      a: keys.KeyA || keys.ArrowLeft,
      s: keys.KeyS || keys.ArrowDown,
      d: keys.KeyD || keys.ArrowRight,
      sprint: keys.ShiftLeft || keys.ShiftRight,
      crouch: keys.ControlLeft || keys.ControlRight,
      jump: keys.Space
    },
    yaw,
    pitch
  });
}, 1000 / 30);

ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.t === 'welcome') {
    myId = msg.id;
    if (pendingBots) {
      pendingBots = false;
      send({ t: 'startBots' });
      document.body.requestPointerLock();
    }
  }
  if (msg.t === 'state') updateState(msg);
  if (msg.t === 'event') showEvent(msg);
});

function joinMatch() {
  joined = true;
  joinButton.disabled = true;
  send({ t: 'joinMatch', name: nameInput.value });
}

function updateState(msg) {
  phase = msg.phase;
  redScore.textContent = msg.scores.red;
  blueScore.textContent = msg.scores.blue;
  phaseLabel.textContent = msg.phase === 'ended' ? 'END' : msg.phase.toUpperCase();
  timer.textContent = `${Math.floor(msg.time / 60)}:${String(msg.time % 60).padStart(2, '0')}`;
  lobbyStatus.textContent = msg.phase === 'lobby'
    ? `Waiting: red ${msg.counts.red}/10, blue ${msg.counts.blue}/10`
    : `${title(msg.winner || 'fight')} ${msg.phase === 'ended' ? 'wins' : 'in progress'}`;
  hud.hidden = !(joined && msg.phase !== 'lobby');
  lobby.hidden = !modeSelected || (joined && msg.phase !== 'lobby');

  const alive = { red: 0, blue: 0 };
  const seen = new Set();
  myState = null;
  updateBandages(msg.bandages);

  for (const player of msg.players) {
    seen.add(player.id);
    if (player.alive) alive[player.team] += 1;
    if (player.id === myId) {
      myState = player;
      if (player.alive) {
        camera.position.set(player.x, player.y, player.z);
        camera.rotation.set(pitch, yaw, 0, 'YXZ');
      }
      health.textContent = player.alive ? player.hp : `RESPAWN ${Math.ceil(player.respawn / 1000)}`;
      staminaBar.style.width = `${Math.round(player.stamina * 100)}%`;
      setGun(player.weapon);
      weaponName.textContent = WEAPONS[player.weapon].name;
      ammo.textContent = player.reloading ? 'reloading' : `${player.ammo}/${WEAPONS[player.weapon].mag}`;
      continue;
    }
    const mesh = getPlayerMesh(player);
    mesh.position.set(player.x, 0, player.z);
    mesh.rotation.y = player.yaw;
    mesh.scale.y = player.crouching ? 0.72 : 1;
    mesh.visible = player.alive;
  }

  aliveHud.textContent = `${alive.red}v${alive.blue}`;
  for (const [id, mesh] of meshes) {
    if (!seen.has(id)) {
      scene.remove(mesh);
      meshes.delete(id);
    }
  }
}

function buildMap() {
  scene.add(box({ x: 0, y: -0.55, z: 0, w: MAP.floor.w, h: 1, d: MAP.floor.d, color: MAP.floor.color, material: 'asphalt' }));
  scene.add(box({ x: 0, y: -0.05, z: -34, w: 92, h: 0.12, d: 12, color: 0x7c5b43, material: 'brick' }));
  scene.add(box({ x: 0, y: -0.05, z: 34, w: 92, h: 0.12, d: 12, color: 0x7c5b43, material: 'brick' }));
  scene.add(box({ x: -35, y: -0.04, z: 0, w: 17, h: 0.1, d: 34, color: 0x7f1d1d, material: 'concrete' }));
  scene.add(box({ x: 35, y: -0.04, z: 0, w: 17, h: 0.1, d: 34, color: 0x164e63, material: 'concrete' }));
  for (let z = -28; z <= 28; z += 8) scene.add(roadStripe(-0.3, z, 0.32, 4.2));
  for (let x = -34; x <= 34; x += 7.5) {
    scene.add(box({ x, y: 0.015, z: -25, w: 4, h: 0.025, d: 0.32, color: 0xf8fafc }));
    scene.add(box({ x, y: 0.015, z: 25, w: 4, h: 0.025, d: 0.32, color: 0xf8fafc }));
  }
  for (const site of MAP.sites) scene.add(siteMesh(site));
  for (const block of MAP.cover) scene.add(coverMesh(block));
  for (const prop of MAP.decor) scene.add(propMesh(prop));
}

function roadStripe(x, z, w, d) {
  return box({ x, y: 0.02, z, w, h: 0.026, d, color: 0xfacc15 });
}

function coverMesh(block) {
  if (block.kind === 'shop') return shopBlock(block);
  if (block.kind === 'stall') return marketStall(block);
  if (block.kind === 'metro') return metroEntry(block);
  if (block.kind === 'arch') return templeArch(block);
  if (block.kind === 'rickshaw') return rickshaw(block.x, block.z, block.color, block.rot);
  if (block.kind === 'asset') {
    return placeAsset(block.asset, block, coverFallback(block));
  }
  return coverFallback(block);
}

function coverFallback(block) {
  const material = block.asset === 'barrier' ? 'concrete' : block.asset?.includes('Crate') ? 'wood' : 'plaster';
  return box({ ...block, y: block.h / 2 - 0.05, material });
}

function shopBlock(spec) {
  const group = new THREE.Group();
  const face = spec.face ?? (spec.z < 0 ? 1 : -1);
  group.position.set(spec.x, 0, spec.z);
  group.rotation.y = spec.rot || 0;
  group.add(box({ x: 0, y: spec.h / 2 - 0.05, z: 0, w: spec.w, h: spec.h, d: spec.d, color: spec.color, material: 'plaster' }));
  group.add(box({ x: 0, y: 1.45, z: face * (spec.d / 2 + 0.04), w: spec.w * 0.62, h: 2.45, d: 0.12, color: 0x334155, material: 'metal' }));
  group.add(box({ x: -spec.w * 0.34, y: 2.1, z: face * (spec.d / 2 + 0.06), w: 0.55, h: 2.1, d: 0.1, color: 0x111827, material: 'metal' }));
  group.add(box({ x: spec.w * 0.34, y: 2.1, z: face * (spec.d / 2 + 0.06), w: 0.55, h: 2.1, d: 0.1, color: 0x111827, material: 'metal' }));
  group.add(awning(0, 3.05, face * (spec.d / 2 + 0.55), spec.w + 0.7, 1.15, spec.color));
  group.add(signBoard(spec.label || 'MARKET', 0, 4.55, face * (spec.d / 2 + 0.08), spec.color));
  return group;
}

function marketStall(spec) {
  const group = new THREE.Group();
  const face = spec.face ?? (spec.z < 0 ? 1 : -1);
  group.position.set(spec.x, 0, spec.z);
  group.rotation.y = spec.rot || 0;
  group.add(box({ x: 0, y: 0.85, z: 0, w: spec.w, h: 1.7, d: spec.d, color: spec.color, material: 'wood' }));
  group.add(box({ x: 0, y: 2.15, z: 0, w: spec.w + 0.8, h: 0.26, d: spec.d + 0.9, color: 0xf8fafc, material: 'tarp' }));
  group.add(awning(0, 2.65, face * 0.15, spec.w + 1.4, spec.d + 1, spec.color));
  group.add(signBoard(spec.label || 'SNACKS', 0, 1.35, face * (spec.d / 2 + 0.08), spec.color));
  for (let x = -spec.w * 0.35; x <= spec.w * 0.35; x += 1.7) group.add(box({ x, y: 0.35, z: face * (spec.d / 2 + 0.12), w: 0.25, h: 0.7, d: 0.25, color: 0x111827, material: 'metal' }));
  return group;
}

function metroEntry(spec) {
  const group = new THREE.Group();
  group.position.set(spec.x, 0, spec.z);
  group.add(box({ x: 0, y: 1.55, z: 0, w: spec.w, h: 3.1, d: spec.d, color: 0x1f2937, material: 'concrete' }));
  group.add(box({ x: 0, y: 0.32, z: 2.25, w: spec.w * 0.75, h: 0.62, d: 2.8, color: 0x64748b, material: 'concrete' }));
  group.add(box({ x: 0, y: 3.3, z: 0, w: spec.w + 0.7, h: 0.42, d: spec.d + 0.35, color: 0xfacc15, material: 'metal' }));
  group.add(signBoard(spec.label || 'METRO', 0, 3.92, 2.8, 0x38bdf8));
  return group;
}

function templeArch(spec) {
  const group = new THREE.Group();
  group.position.set(spec.x, 0, spec.z);
  group.add(box({ x: -2.6, y: 2, z: 0, w: 0.95, h: 4, d: spec.d, color: spec.color, material: 'plaster' }));
  group.add(box({ x: 2.6, y: 2, z: 0, w: 0.95, h: 4, d: spec.d, color: spec.color, material: 'plaster' }));
  group.add(box({ x: 0, y: 4.05, z: 0, w: spec.w * 0.72, h: 0.9, d: spec.d + 0.3, color: 0xfde68a, material: 'plaster' }));
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.8, 6), surfaceMat('plaster', 0xf59e0b, [3, 3]));
  top.position.y = 5.25;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);
  return group;
}

function awning(x, y, z, w, d, color) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.add(box({ x: 0, y: 0, z: 0, w, h: 0.16, d, color, material: 'tarp' }));
  for (let i = -w / 2 + 0.35; i < w / 2; i += 1.2) {
    group.add(box({ x: i, y: 0.02, z: 0, w: 0.42, h: 0.18, d: d + 0.05, color: 0xf8fafc, material: 'tarp' }));
  }
  return group;
}

function siteMesh(site) {
  const group = new THREE.Group();
  const pad = stylize(new THREE.Mesh(new THREE.CylinderGeometry(site.radius, site.radius, 0.12, 24), mat(site.color)), false);
  const center = stylize(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.22, 12), mat(0xfef3c7)));
  pad.position.y = 0.02;
  center.position.y = 0.12;
  group.position.set(site.x, 0, site.z);
  group.add(pad, center);
  return group;
}

function updateBandages(bandages) {
  for (const bandage of bandages || []) {
    let mesh = bandageMeshes.get(bandage.id);
    if (!mesh) {
      mesh = bandageMesh();
      mesh.position.set(bandage.x, 0, bandage.z);
      bandageMeshes.set(bandage.id, mesh);
      scene.add(mesh);
    }
    mesh.visible = bandage.available;
    mesh.rotation.y += 0.03;
  }
}

function bandageMesh() {
  const group = new THREE.Group();
  group.add(stylize(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.12, 16), mat(0xf8fafc))));
  group.add(box({ x: 0, y: 0.18, z: 0, w: 1.1, h: 0.16, d: 0.28, color: 0xef4444 }));
  group.add(box({ x: 0, y: 0.19, z: 0, w: 0.28, h: 0.18, d: 1.1, color: 0xef4444 }));
  return group;
}

function propMesh(prop) {
  if (prop.kind === 'shop') return shopBlock({ w: 8.5, h: 5.8, d: 2.4, ...prop });
  if (prop.kind === 'stall') return marketStall({ w: 4.8, h: 2.7, d: 2.7, ...prop });
  if (prop.kind === 'scooter') {
    const group = scooter(prop.color);
    group.position.set(prop.x || 0, 0, prop.z || 0);
    group.rotation.y = prop.rot || 0;
    return group;
  }
  if (prop.kind === 'rickshaw') return rickshaw(prop.x || 0, prop.z || 0, prop.color, prop.rot || 0);
  if (prop.kind === 'lamp') return streetLamp(prop);
  if (prop.kind === 'asset') return placeAsset(prop.asset, prop, assetFallback(prop));
  const group = new THREE.Group();
  group.position.set(prop.x || 0, 0, prop.z || 0);
  group.rotation.y = prop.rot || 0;
  group.add(box({ x: 0, y: 1.2, z: 0, w: 3.2, h: 1.4, d: 0.22, color: prop.color, material: 'metal' }));
  group.add(box({ x: -1, y: 0.45, z: 0, w: 0.18, h: 0.9, d: 0.18, color: 0x111827, material: 'metal' }));
  group.add(box({ x: 1, y: 0.45, z: 0, w: 0.18, h: 0.9, d: 0.18, color: 0x111827, material: 'metal' }));
  group.add(signBoard(prop.label || 'MUMBAI', 0, 1.2, 0.14, prop.color));
  return group;
}

function streetLamp(prop) {
  const group = placeAsset('streetLamp', { x: prop.x, z: prop.z, w: 1.25, h: 5.2, d: 1.25, rot: prop.rot || 0 }, primitiveLamp());
  const glow = new THREE.PointLight(0xffc76b, 0.65, 13, 1.7);
  glow.position.set(0, 4.2, 0);
  group.add(glow);
  return group;
}

function primitiveLamp() {
  const group = new THREE.Group();
  group.add(box({ x: 0, y: 1.55, z: 0, w: 0.16, h: 3.1, d: 0.16, color: 0x0f172a, material: 'metal' }));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.72, 8), mat(0xfde047));
  cone.position.y = 3.25;
  cone.castShadow = true;
  group.add(cone);
  return group;
}

function assetFallback(prop) {
  if (prop.asset === 'basket' || prop.asset === 'pot' || prop.asset === 'diya') {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry((prop.w || 1) / 2, (prop.d || 1) / 2, prop.h || 1, 16), mat(0x92400e));
    mesh.position.y = (prop.h || 1) / 2;
    return stylize(mesh, false);
  }
  return box({ x: 0, y: (prop.h || 1) / 2, z: 0, w: prop.w || 1, h: prop.h || 1, d: prop.d || 1, color: prop.color || 0x9ca3af, material: 'concrete' });
}

function placeAsset(asset, spec, fallback) {
  const group = new THREE.Group();
  group.position.set(spec.x || 0, spec.y || 0, spec.z || 0);
  group.rotation.y = spec.rot || 0;
  if (fallback) group.add(fallback);
  loadModel(asset).then((source) => {
    if (!source) return;
    if (fallback?.parent === group) group.remove(fallback);
    const model = source.clone(true);
    prepareModel(model);
    fitModel(model, spec.w || 2, spec.h || 2, spec.d || 2, spec.fit || 1);
    group.add(model);
  });
  return group;
}

function loadModel(asset) {
  if (!MODELS[asset]) return Promise.resolve(null);
  if (!modelCache.has(asset)) {
    modelCache.set(asset, new Promise((resolve) => {
      gltfLoader.load(MODELS[asset], (gltf) => resolve(gltf.scene), undefined, () => resolve(null));
    }));
  }
  return modelCache.get(asset);
}

function prepareModel(root) {
  root.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
    for (const material of [child.material].flat()) {
      if (!material) continue;
      if (material.map) material.map.colorSpace = THREE.SRGBColorSpace;
      material.needsUpdate = true;
    }
  });
}

function fitModel(model, w, h, d, fit = 1) {
  let bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const scale = Math.min(w / size.x, h / size.y, d / size.z) * fit;
  model.scale.multiplyScalar(Number.isFinite(scale) ? scale : 1);
  bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= bounds.min.y;
}

function getPlayerMesh(player) {
  if (meshes.has(player.id)) return meshes.get(player.id);
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.95, 4, 8), mat(colors[player.team]));
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.08), mat(0x111827));
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.58, 0.18), mat(0x334155));
  const padL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.22), mat(0xfef3c7));
  const padR = padL.clone();
  const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.9), mat(WEAPONS[player.weapon].color));
  body.position.y = 0.9;
  visor.position.set(0, 1.5, -0.42);
  pack.position.set(0, 1.05, 0.45);
  padL.position.set(-0.52, 1.25, -0.08);
  padR.position.set(0.52, 1.25, -0.08);
  rifle.position.set(0.45, 1, -0.45);
  group.add(stylize(body), stylize(visor), stylize(pack), stylize(padL), stylize(padR), stylize(rifle));
  meshes.set(player.id, group);
  scene.add(group);
  return group;
}

function setGun(weapon) {
  if (myWeapon === weapon && gun.children.length) return;
  myWeapon = weapon;
  while (gun.children.length) gun.remove(gun.children[0]);
  const model = weaponModel(weapon, 1);
  model.position.set(0.32, -0.28, -0.75);
  gun.add(model);
}

function weaponModel(weapon, scale) {
  const group = new THREE.Group();
  const color = WEAPONS[weapon].color;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.24), mat(0x27272a));
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.74), mat(color));
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.6), mat(0x111827));
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.22), mat(0x1f2937));
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.28), mat(0xfef3c7));
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.32), mat(0x334155));
  grip.position.set(0, -0.18, 0.18);
  body.position.set(0, 0, -0.1);
  barrel.position.set(0, 0.02, -0.62);
  mag.position.set(0, -0.21, -0.18);
  sight.position.set(0, 0.16, -0.2);
  stock.position.set(0, -0.02, 0.42);
  group.add(stylize(grip), stylize(body), stylize(barrel), stylize(mag), stylize(sight), stylize(stock));
  group.scale.setScalar(scale);
  return group;
}

function showEvent(msg) {
  if (msg.kind === 'hit' && msg.shooterId === myId) {
    crosshair.classList.add('hit');
    setTimeout(() => crosshair.classList.remove('hit'), 90);
  }
  if (msg.kind === 'empty' && msg.shooterId !== myId) return;
  if (!['join', 'leave', 'kill', 'matchEnd', 'phase', 'respawn', 'bandage', 'reload', 'empty', 'full'].includes(msg.kind)) return;
  const line = document.createElement('div');
  line.textContent = eventText(msg);
  feed.prepend(line);
  while (feed.children.length > 5) feed.lastChild.remove();
  setTimeout(() => line.remove(), 4500);
}

function eventText(msg) {
  if (msg.kind === 'kill') return `${msg.shooterName} eliminated ${msg.targetName} (${msg.zone})`;
  if (msg.kind === 'matchEnd') return `${title(msg.winner)} win`;
  if (msg.kind === 'phase') return 'Match live';
  if (msg.kind === 'respawn') return `${msg.name} respawned`;
  if (msg.kind === 'bandage') return `${msg.name} healed`;
  if (msg.kind === 'reload') return `${msg.name} reloading`;
  if (msg.kind === 'empty') return 'No ammo';
  if (msg.kind === 'full') return 'Match full';
  return `${msg.name} ${msg.kind === 'join' ? 'joined' : 'left'}`;
}

function box({ x, y, z, w, h, d, color, material, outline = false }) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material ? surfaceMat(material, color, [w, d]) : mat(color));
  mesh.position.set(x, y ?? h / 2 - 0.05, z);
  return stylize(mesh, outline);
}

function mat(color) {
  if (!materials.has(color)) {
    const texture = surfaceTexture(color);
    materials.set(color, new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.62,
      metalness: 0.03
    }));
  }
  return materials.get(color);
}

function surfaceMat(name, color, size = [2, 2]) {
  const spec = SURFACES[name] || {};
  const repeat = spec.repeat || 0.2;
  const rx = Math.max(1, Math.round((size[0] || 1) * repeat));
  const ry = Math.max(1, Math.round((size[1] || 1) * repeat));
  const key = `${name}:${color || spec.color}:${rx}:${ry}`;
  if (!surfaceMaterials.has(key)) {
    const material = new THREE.MeshStandardMaterial({
      color: color || spec.color || 0xffffff,
      roughness: spec.roughness ?? 0.8,
      metalness: spec.metalness ?? 0.02
    });
    if (spec.dir) {
      material.map = loadTexture(`/assets/textures/${spec.dir}/diff.jpg`, rx, ry, true);
      material.normalMap = loadTexture(`/assets/textures/${spec.dir}/normal.jpg`, rx, ry);
      material.roughnessMap = loadTexture(`/assets/textures/${spec.dir}/rough.jpg`, rx, ry);
    }
    surfaceMaterials.set(key, material);
  }
  return surfaceMaterials.get(key);
}

function loadTexture(url, repeatX, repeatY, color = false) {
  const texture = textureLoader.load(url);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function surfaceTexture(color) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const hex = `#${color.toString(16).padStart(6, '0')}`;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 360; i += 1) {
    const shade = i % 2 ? '255,255,255' : '0,0,0';
    ctx.fillStyle = `rgba(${shade},${0.025 + (i % 5) * 0.008})`;
    ctx.fillRect((i * 37) % 128, (i * 53) % 128, 1 + (i % 5), 1);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  for (let x = 0; x <= 128; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  for (let y = 0; y <= 128; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function stylize(mesh, outline = true) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (!outline) return mesh;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 35), edgeMaterial);
  mesh.add(edges);
  return mesh;
}

function signBoard(text, x, y, z, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#111827';
  ctx.fillRect(16, 16, canvas.width - 32, canvas.height - 32);
  ctx.fillStyle = '#fef3c7';
  ctx.font = '900 70px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.25), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
  mesh.position.set(x, y, z);
  return mesh;
}

function scooter(color) {
  const group = new THREE.Group();
  group.add(box({ x: 0, y: 0.55, z: 0, w: 2.2, h: 0.48, d: 0.7, color, material: 'metal' }));
  group.add(box({ x: 0.68, y: 0.98, z: 0, w: 0.64, h: 0.74, d: 0.55, color, material: 'metal' }));
  group.add(wheel(-0.7, 0.24, 0.42));
  group.add(wheel(0.82, 0.24, 0.42));
  group.add(box({ x: 1.15, y: 1.35, z: 0, w: 0.12, h: 0.7, d: 0.12, color: 0x111827, material: 'metal' }));
  return group;
}

function rickshaw(x, z, color, rot = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rot;
  group.add(box({ x: 0, y: 0.78, z: 0, w: 3.1, h: 1.25, d: 1.55, color, material: 'metal' }));
  group.add(box({ x: 0, y: 1.58, z: 0, w: 3.3, h: 0.35, d: 1.75, color: 0x111827, material: 'metal' }));
  group.add(box({ x: 0, y: 1.1, z: 0.83, w: 2.2, h: 0.62, d: 0.1, color: 0xfef3c7, material: 'metal' }));
  group.add(box({ x: -1.58, y: 0.86, z: 0, w: 0.12, h: 1.1, d: 1.4, color: 0xfef3c7, material: 'tarp' }));
  group.add(box({ x: 1.58, y: 0.86, z: 0, w: 0.12, h: 1.1, d: 1.4, color: 0xfef3c7, material: 'tarp' }));
  group.add(wheel(-1, 0.22, 0.83));
  group.add(wheel(1, 0.22, 0.83));
  group.add(wheel(0, 0.22, -0.84));
  return group;
}

function wheel(x, y, z) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 16), mat(0x111827));
  mesh.rotation.z = Math.PI / 2;
  mesh.position.set(x, y, z);
  return stylize(mesh);
}

function title(value) {
  return value ? value[0].toUpperCase() + value.slice(1) : '';
}

function send(msg) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function animate(time) {
  requestAnimationFrame(animate);
  if (joined && firing && myState?.alive && phase === 'live' && time >= nextShot) {
    nextShot = time + WEAPONS[myWeapon].fireMs;
    send({ t: 'shoot', yaw, pitch });
    gun.position.z = -0.06;
  }
  gun.position.z *= 0.72;
  renderer.render(scene, camera);
}

animate();
