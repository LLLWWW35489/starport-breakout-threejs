// render.js — Three.js 渲染层：把 core 的 state 同步为 3D 场景（不参与任何规则判定）
import * as THREE from '../vendor/three.module.min.js';
import { CONFIG } from './config.js';

const WEAPON_COLORS = [0x67f2ff, 0xffd166, 0xb98cff];
const ENEMY_COLORS = {
  drone: { color: 0xff4d6d, emissive: 0x8a1530 },
  spitter: { color: 0xffb020, emissive: 0x7a4c00 },
  charger: { color: 0xb14dff, emissive: 0x4a1580 },
  warden: { color: 0xff2e63, emissive: 0x7a1130 }
};

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05080f);
  scene.fog = new THREE.Fog(0x05080f, 34, 68);

  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 140);
  camera.position.set(0, 20.5, 12.6);
  camera.lookAt(0, 0, 0.6);

  // ---------------- 灯光 ----------------
  scene.add(new THREE.HemisphereLight(0x9fd8ff, 0x0a0f1c, 1.05));
  const dir = new THREE.DirectionalLight(0xdff3ff, 1.5);
  dir.position.set(9, 20, 7);
  scene.add(dir);
  const rim = new THREE.DirectionalLight(0x3a7bff, 0.55);
  rim.position.set(-10, 6, -12);
  scene.add(rim);

  // ---------------- 地面与网格 ----------------
  const A = CONFIG.arena;
  const W = A.maxX - A.minX, H = A.maxZ - A.minZ;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 0.6, H + 0.6),
    new THREE.MeshStandardMaterial({ color: 0x0a1322, roughness: 0.92, metalness: 0.08 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  scene.add(floor);

  // 网格线（自制 LineSegments：x 方向每 2 单位一条，z 方向每 1.5 单位一条）
  {
    const pts = [];
    for (let x = A.minX; x <= A.maxX + 0.001; x += 2) { pts.push(x, 0, A.minZ, x, 0, A.maxZ); }
    for (let z = A.minZ; z <= A.maxZ + 0.001; z += 1.5) { pts.push(A.minX, 0, z, A.maxX, 0, z); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const grid = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1b4a63, transparent: true, opacity: 0.55 }));
    grid.position.y = 0.01;
    scene.add(grid);
  }

  // 边界墙
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0d2436, emissive: 0x1c6f8f, emissiveIntensity: 0.55, roughness: 0.5 });
  const wallT = 0.35, wallH = 0.55;
  const mkWall = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat); m.position.set(x, wallH / 2, z); scene.add(m); };
  mkWall(W + 0.6, wallT, 0, A.minZ - 0.1);
  mkWall(W + 0.6, wallT, 0, A.maxZ + 0.1);
  mkWall(wallT, H + 0.5, A.minX - 0.1, 0);
  mkWall(wallT, H + 0.5, A.maxX + 0.1, 0);
  // 四角灯柱
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0x123247, emissive: 0x2ea8c9, emissiveIntensity: 0.9 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.6, 6), pylonMat);
    p.position.set(sx * (A.maxX - 0.4), 0.8, sz * (A.maxZ - 0.4));
    scene.add(p);
  }

  // ---------------- 玩家 ----------------
  const playerGroup = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x35e0ff, emissive: 0x1b93b5, emissiveIntensity: 1.0, metalness: 0.35, roughness: 0.3 });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.44, 1.25, 4), bodyMat);
  body.rotation.x = Math.PI / 2;
  body.position.y = 0.42;
  playerGroup.add(body);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x0f3d52, emissive: 0x1c8fae, emissiveIntensity: 0.7 });
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.5), wingMat);
  wing.position.y = 0.3;
  wing.position.z = -0.15;
  playerGroup.add(wing);
  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.8, 28),
    new THREE.MeshBasicMaterial({ color: 0x67f2ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = 0.03;
  playerGroup.add(glowRing);
  scene.add(playerGroup);
  const playerLight = new THREE.PointLight(0x67f2ff, 14, 9);
  playerLight.position.set(0, 1.6, 0);
  playerGroup.add(playerLight);

  // ---------------- 敌人池 ----------------
  const enemyMeshes = new Map();
  const geos = {
    drone: new THREE.IcosahedronGeometry(0.52, 0),
    spitter: new THREE.OctahedronGeometry(0.64, 0),
    charger: new THREE.BoxGeometry(1.0, 0.72, 1.3),
    warden: new THREE.IcosahedronGeometry(1.55, 1)
  };
  const mats = {};
  for (const k of Object.keys(ENEMY_COLORS)) {
    mats[k] = new THREE.MeshStandardMaterial({
      color: ENEMY_COLORS[k].color, emissive: ENEMY_COLORS[k].emissive,
      emissiveIntensity: 0.85, roughness: 0.4, metalness: 0.25
    });
  }
  const wardenRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.25, 0.09, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0xff8c1a })
  );
  wardenRing.rotation.x = Math.PI / 2;
  wardenRing.visible = false;
  scene.add(wardenRing);

  // 冲锋者蓄力提示线
  const teleLine = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 7.2),
    new THREE.MeshBasicMaterial({ color: 0xff5dd6, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
  );
  teleLine.rotation.x = -Math.PI / 2;
  teleLine.visible = false;
  scene.add(teleLine);

  // ---------------- 子弹（InstancedMesh） ----------------
  const MAX_EB = 1200, MAX_PB = 400;
  const ebMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff5570 }), MAX_EB);
  ebMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  ebMesh.frustumCulled = false;
  scene.add(ebMesh);

  const pbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_PB);
  pbMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pbMesh.frustumCulled = false;
  scene.add(pbMesh);

  // ---------------- 拾取物池 ----------------
  const pickMeshes = new Map();
  const pickDefs = {
    repair: { geo: new THREE.BoxGeometry(0.5, 0.5, 0.5), color: 0x35e07a },
    emp: { geo: new THREE.TorusGeometry(0.3, 0.12, 8, 18), color: 0xffd23f },
    surge: { geo: new THREE.OctahedronGeometry(0.38, 0), color: 0xff5dd6 }
  };
  const pickMats = {};
  for (const k of Object.keys(pickDefs)) pickMats[k] = new THREE.MeshStandardMaterial({ color: pickDefs[k].color, emissive: pickDefs[k].color, emissiveIntensity: 0.8 });

  // ---------------- 特效环 ----------------
  const ringGeo = new THREE.RingGeometry(0.72, 1.0, 32);
  const effects = [];
  function spawnRing(x, z, color, r0, r1, life) {
    if (effects.length > 40) return;
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.06, z);
    scene.add(m);
    effects.push({ mesh: m, age: 0, life, r0, r1 });
  }

  // ---------------- 同步 ----------------
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  let shake = 0;

  function handleEvents(events) {
    for (const ev of events) {
      if (ev.type === 'kill') {
        const c = ev.etype === 'warden' ? 0xffb020 : (ev.etype === 'charger' ? 0xb14dff : 0xff6b81);
        spawnRing(ev.x, ev.z, c, 0.3, ev.etype === 'warden' ? 5.5 : 1.9, ev.etype === 'warden' ? 0.6 : 0.28);
      } else if (ev.type === 'bomb') {
        spawnRing(ev.x, ev.z, 0xffe066, 0.5, CONFIG.player.bombs.clearRadius, 0.45);
      } else if (ev.type === 'playerHit') {
        spawnRing(ev.x, ev.z, 0xff3b5c, 0.4, 1.6, 0.25);
        shake = 0.35;
      } else if (ev.type === 'bossPhase') {
        spawnRing(ev.x, ev.z, 0xff8c1a, 1.0, 7.5, 0.6);
        shake = 0.3;
      } else if (ev.type === 'pickup') {
        spawnRing(ev.x, ev.z, 0x9fffc4, 0.3, 1.1, 0.25);
      } else if (ev.type === 'dash') {
        spawnRing(ev.x, ev.z, 0x67f2ff, 0.3, 1.2, 0.2);
      }
    }
  }

  function sync(st) {
    const p = st.player;
    playerGroup.position.set(p.x, 0, p.z);
    playerGroup.rotation.y = Math.atan2(p.aimX, p.aimZ);
    glowRing.visible = p.dashCd <= 0;
    glowRing.material.opacity = p.dashCd <= 0 ? 0.85 : 0.25;
    bodyMat.emissiveIntensity = p.surge > 0 ? 1.9 : 1.0;
    // 无敌闪烁
    const blink = (p.invuln > 0 && p.dashT <= 0) ? (Math.floor(st.tick / 4) % 2 === 0) : true;
    body.visible = blink;
    wing.visible = blink;

    // 敌人
    const live = new Set();
    let teleVisible = false;
    for (const e of st.enemies) {
      live.add(e.id);
      let m = enemyMeshes.get(e.id);
      if (!m) {
        m = new THREE.Mesh(geos[e.type], mats[e.type].clone());
        if (e.type === 'charger') m.position.y = 0.5;
        else if (e.type === 'warden') m.position.y = 1.9;
        else m.position.y = 0.55;
        scene.add(m);
        enemyMeshes.set(e.id, m);
      }
      m.position.x = e.x; m.position.z = e.z;
      m.rotation.y += 0.02 + (e.type === 'warden' ? 0.012 : 0);
      if (e.type === 'charger') {
        m.rotation.y = Math.atan2(e.dirX, e.dirZ);
        if (e.state === 'tele') {
          m.material.emissiveIntensity = 1.2 + Math.sin(st.tick * 0.6) * 0.8;
          m.material.emissive.setHex(0xff5dd6);
          teleVisible = true;
          teleLine.position.set(e.x + e.dirX * 3.6, 0.05, e.z + e.dirZ * 3.6);
          teleLine.rotation.z = -Math.atan2(e.dirX, e.dirZ);
          teleLine.material.opacity = 0.18 + 0.18 * Math.abs(Math.sin(st.tick * 0.5));
        } else {
          m.material.emissiveIntensity = e.state === 'dash' ? 1.8 : 0.85;
          m.material.emissive.setHex(e.state === 'dash' ? 0xff8c1a : ENEMY_COLORS.charger.emissive);
        }
      } else if (e.type === 'spitter') {
        m.rotation.x += 0.03;
      } else if (e.type === 'warden') {
        if (e.phase === 2) { m.material.color.setHex(0xff8c1a); m.material.emissive.setHex(0x9a3a00); }
        else { m.material.color.setHex(0xff2e63); m.material.emissive.setHex(0x7a1130); }
        m.scale.setScalar(1 + Math.sin(st.tick * 0.08) * 0.04);
        wardenRing.visible = true;
        wardenRing.position.set(e.x, 0.9, e.z);
        wardenRing.rotation.z += 0.04;
        wardenRing.material.color.setHex(e.phase === 2 ? 0xffc04d : 0xff8c1a);
      }
    }
    teleLine.visible = teleVisible;
    if (!st.enemies.some(e => e.type === 'warden')) wardenRing.visible = false;
    for (const [id, m] of enemyMeshes) {
      if (!live.has(id)) { scene.remove(m); m.material.dispose(); enemyMeshes.delete(id); }
    }

    // 敌方弹幕
    let n = 0;
    for (const b of st.ebullets) {
      if (n >= MAX_EB) break;
      dummy.position.set(b.x, 0.42, b.z);
      dummy.scale.setScalar(b.r);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      ebMesh.setMatrixAt(n++, dummy.matrix);
    }
    ebMesh.count = n;
    ebMesh.instanceMatrix.needsUpdate = true;

    // 玩家子弹
    let k = 0;
    for (const b of st.pbullets) {
      if (k >= MAX_PB) break;
      const long = b.wid === 2 ? 2.6 : 1;
      dummy.position.set(b.x, 0.55, b.z);
      dummy.scale.set(b.r, b.r, b.r * long);
      dummy.rotation.set(0, Math.atan2(b.vx, b.vz), 0);
      dummy.updateMatrix();
      pbMesh.setMatrixAt(k, dummy.matrix);
      tmpColor.setHex(WEAPON_COLORS[b.wid] || 0xffffff);
      pbMesh.setColorAt(k, tmpColor);
      k++;
    }
    pbMesh.count = k;
    pbMesh.instanceMatrix.needsUpdate = true;
    if (pbMesh.instanceColor) pbMesh.instanceColor.needsUpdate = true;

    // 拾取物
    const livePick = new Set();
    for (const u of st.pickups) {
      livePick.add(u.id);
      let m = pickMeshes.get(u.id);
      if (!m) {
        m = new THREE.Mesh(pickDefs[u.type].geo, pickMats[u.type]);
        m.position.y = 0.6;
        scene.add(m);
        pickMeshes.set(u.id, m);
      }
      m.position.x = u.x; m.position.z = u.z;
      m.position.y = 0.6 + Math.sin((st.tick + u.id * 17) * 0.07) * 0.14;
      m.rotation.y += 0.05;
    }
    for (const [id, m] of pickMeshes) {
      if (!livePick.has(id)) { scene.remove(m); pickMeshes.delete(id); }
    }

    // 特效环动画
    for (let i = effects.length - 1; i >= 0; i--) {
      const fx = effects[i];
      fx.age += 1 / 60;
      const t = Math.min(1, fx.age / fx.life);
      const r = fx.r0 + (fx.r1 - fx.r0) * t;
      fx.mesh.scale.setScalar(r);
      fx.mesh.material.opacity = 0.9 * (1 - t);
      if (t >= 1) { scene.remove(fx.mesh); fx.mesh.material.dispose(); effects.splice(i, 1); }
    }

    // 镜头震动（确定性：由 tick 驱动）
    shake *= 0.86;
    const sx = shake > 0.005 ? Math.sin(st.tick * 2.3) * shake * 0.55 : 0;
    const sy = shake > 0.005 ? Math.cos(st.tick * 2.9) * shake * 0.35 : 0;
    camera.position.set(sx, 20.5 + sy, 12.6);
    camera.lookAt(sx * 0.2, 0, 0.6);
  }

  function resize(w, h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  // 清空残留特效环（场景快进 jump 后调用，避免把快进期间的击杀环留在画面上）
  function clearEffects() {
    for (const fx of effects) { scene.remove(fx.mesh); fx.mesh.material.dispose(); }
    effects.length = 0;
    shake = 0;
  }

  return { renderer, scene, camera, sync, handleEvents, resize, clearEffects };
}