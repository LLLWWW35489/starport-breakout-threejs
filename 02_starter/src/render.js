// src/render.js —— 【存根】Three.js 渲染层（只读 state，不参与任何规则判定）
// 参考实现对应文件约 13 KB；这里只给接口签名与场景清单。
import * as THREE from '../vendor/three.module.min.js';
import { CONFIG } from './config.js';

/**
 * TODO：创建 3D 舞台
 * @param {HTMLCanvasElement} canvas 页面上的 #stage
 * @returns {{ renderer, scene, camera, sync(st), handleEvents(events), resize(w,h), clearEffects?() }}
 */
export function createStage(canvas) {
  // TODO: 参考 docs/design_spec.md §2 的场景清单：
  //   背景 #05080f + 雾；半球光 + 两盏方向光；
  //   地面 PlaneGeometry(maxX-minX+0.6, maxZ-minZ+0.6) 深蓝 #0a1322 + 网格线 #1b4a63 + 四壁 Box + 四角灯柱；
  //   玩家：青色锥体 0x35e0ff（发射自发光）+ 机翼 + 地面光环 0x67f2ff + 点光；
  //   敌人（颜色 + 形状双编码，验收脚本 V04 会统计像素色相）：
  //     drone  0xff4d6d 二十面体 Icosahedron(0.52,0)
  //     spitter 0xffb020 八面体 Octahedron(0.64,0)
  //     charger 0xb14dff 方盒 Box(1.0,0.72,1.3)，蓄力时在脚下显示 0xff5dd6 预警线
  //     warden 0xff2e63 大二十面体 Icosahedron(1.55,1) + 橙色环 Torus 0xff8c1a
  //   弹幕：InstancedMesh（敌方 0xff5570；玩家按武器着色 0x67f2ff / 0xffd166 / 0xb98cff）；
  //   拾取物：绿盒 repair 0x35e07a / 金环 emp 0xffd23f / 粉八面体 surge 0xff5dd6；
  //   击杀 / EMP / 受击 / Boss 转阶段：地面扩散环（RingGeometry）池 + 镜头震动；
  //   相机：PerspectiveCamera(46°, 16/9, 0.1, 140)，position ≈ (0, 20.5, 12.6)，lookAt(0, 0, 0.6)。
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setClearColor(0x05080f, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 140);
  camera.position.set(0, 20.5, 12.6); camera.lookAt(0, 0, 0.6);
  return {
    renderer, scene, camera,
    sync(st) { /* TODO: 按 st 更新所有网格位置 / 可见性 / 数量；不要修改 st */ },
    handleEvents(events) { /* TODO: 消费本 tick 事件（注意：events 每 tick 会被 core 清空，必须立刻消费） */ },
    resize(w, h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); },
    clearEffects() { /* TODO: 清空残留特效环（场景快进 jump 后调用） */ }
  };
}