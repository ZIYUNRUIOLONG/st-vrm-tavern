// 无界面单元测试：node test/motion-spec.test.mjs
// 只验证数学与状态机，不碰 WebGL。
import * as THREE from 'three';
import { MotionRig, discoverRig, defaultSpec, collectSpringBones } from '../src/core/motion-spec.js';

let pass = 0, fail = 0;
const ok = (cond, msg, extra) => {
  if (cond) { pass++; console.log('  \x1b[32mPASS\x1b[0m ' + msg); }
  else { fail++; console.log('  \x1b[31mFAIL\x1b[0m ' + msg + (extra !== undefined ? '  → ' + extra : '')); }
};
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const deg = (r) => r * 180 / Math.PI;

// ---------- 造一个假 VRM ----------
function makeVRM({ tail = 12, ear = true } = {}) {
  const scene = new THREE.Group();
  scene.name = 'Root';
  const human = {};
  // 人形骨：必须存在，用来验证「绝不写人形骨」
  const hips = new THREE.Bone(); hips.name = 'J_Bip_C_Hips';
  const fore = new THREE.Bone(); fore.name = 'LeftForeArm';
  scene.add(hips); hips.add(fore);
  human.hips = { node: hips }; human.leftLowerArm = { node: fore };

  let parent = hips;
  const tailBones = [];
  for (let i = 0; i < tail; i++) {
    const b = new THREE.Bone();
    b.name = 'sippo' + String(i + 2).padStart(3, '0');
    b.position.set(0, 0.03, 0);
    parent.add(b); parent = b; tailBones.push(b);
  }
  // 干扰项：耳侧发束（名字叫 tail_L/R 但属于头发）+ 两个非骨骼裸根节点（VRM 弹簧组 hint）
  for (const n of ['tail_L', 'tail_L001', 'tail_R', 'tail_R001']) {
    const b = new THREE.Bone(); b.name = n; b.position.set(0, 0.1, 0); hips.add(b);
  }
  for (const n of ['sippo', 'mimi']) { const o = new THREE.Object3D(); o.name = n; scene.add(o); }

  const ears = {};
  if (ear) {
    for (const s of ['L', 'R']) {
      const b = new THREE.Bone(); b.name = 'mimi_' + s;
      b.position.set(s === 'L' ? 0.08 : -0.08, 0.1, 0);
      hips.add(b); ears[s] = b;
    }
  }
  scene.updateMatrixWorld(true);
  return { vrm: { scene, humanoid: { humanBones: human } }, hips, fore, tailBones, ears };
}

const worldAngle = (node, restQ) => {
  node.updateWorldMatrix(true, false);
  const w = node.getWorldQuaternion(new THREE.Quaternion());
  return deg(w.angleTo(restQ));
};

console.log('\n[1] 骨骼识别');
{
  const { vrm, tailBones, ears, hips, fore } = makeVRM();
  const rig = discoverRig(vrm);
  ok(rig.tail.length === 12, '尾巴识别 12 节', rig.tail.length);
  ok(rig.tail[0].name === 'sippo002' && rig.tail[11].name === 'sippo013', '按编号排序', rig.tail.map((b) => b.name).join(','));
  ok(rig.earL.length === 1 && rig.earL[0] === ears.L, 'earL = mimi_L');
  ok(rig.earR.length === 1 && rig.earR[0] === ears.R, 'earR = mimi_R');
  ok(!rig.tail.includes(hips) && !rig.tail.includes(fore), '人形骨未混入链');
  ok(!rig.tail.some((o) => /^tail_/i.test(o.name)), '耳侧发束 tail_L/R 没被当成尾巴', rig.tail.map((b) => b.name).join(','));
  ok(!rig.tail.some((o) => o.name === 'sippo') && !rig.earL.some((o) => o.name === 'mimi'), '非骨骼裸根节点没混进链');
  ok(!rig.earL.includes(fore), 'LeftForeArm 没被当成耳朵（词边界生效）');
}

console.log('\n[2] Oscillate 幅度与相位');
{
  const { vrm, tailBones } = makeVRM();
  const spec = { version: 1, rigs: {}, groups: { idle: { enabled: true, movements: [
    { kind: 'oscillate', chain: 'tail', axis: 'z', ampDeg: 6, hz: 0.25, phaseStep: 0, falloff: 1 },
  ] } } };
  const rig = new MotionRig(vrm, spec, { seed: 1 });
  const rest0 = tailBones[0].quaternion.clone();
  const rest11 = tailBones[11].quaternion.clone();
  // 1/4 周期 = 1 s
  for (let i = 0; i < 60; i++) rig.update(1 / 60);
  const a0 = rig._rec.get(tailBones[0]) ? deg(tailBones[0].quaternion.angleTo(rest0)) : -1;
  ok(near(a0, 6, 0.35), '单节 = 6°（ampDeg）', a0.toFixed(3) + '°');
  const a11 = deg(tailBones[11].quaternion.angleTo(rest11));
  ok(near(a11, 6, 0.35), '无 falloff 时每节都是 6°（同一世界轴）', a11.toFixed(3) + '°');
  // 半周期后应为 0
  for (let i = 0; i < 60; i++) rig.update(1 / 60);
  const half = deg(tailBones[0].quaternion.angleTo(rest0));
  ok(half < 0.35, '半周期回中（sin 过零）', half.toFixed(3) + '°');
}

console.log('\n[3] falloff 末端累计角度');
{
  const { vrm, tailBones } = makeVRM();
  const spec = { version: 1, rigs: {}, groups: { idle: { enabled: true, movements: [
    { kind: 'oscillate', chain: 'tail', axis: 'z', ampDeg: 4, hz: 0.25, phaseStep: 0, falloff: 0.85 },
  ] } } };
  const rig = new MotionRig(vrm, spec, { seed: 1 });
  const m = [...rig.groups.get('idle').movements][0];
  const expect = 4 * (1 - Math.pow(0.85, 12)) / (1 - 0.85);
  ok(near(m.totalDeg, expect, 0.01), '面板末端累计 = amp·(1-r^N)/(1-r)', m.totalDeg.toFixed(2) + '° / 期望 ' + expect.toFixed(2) + '°');
  const tipRestWorld = tailBones[11].getWorldQuaternion(new THREE.Quaternion());
  for (let i = 0; i < 60; i++) rig.update(1 / 60);
  // 末端世界旋转 = 各节角度之和（链上累加发生在父级）
  const tip = worldAngle(tailBones[11], tipRestWorld);
  ok(near(tip, expect, 1.2), '末端世界累计 ≈ ' + expect.toFixed(1) + '°', tip.toFixed(2) + '°');
}

console.log('\n[4] 不累加（幂等）');
{
  const { vrm, tailBones } = makeVRM();
  const spec = { version: 1, rigs: {}, groups: { idle: { enabled: true, movements: [
    { kind: 'oscillate', chain: 'tail', axis: 'z', ampDeg: 6, hz: 0.11, phaseStep: 0.09, falloff: 0.86 },
  ] } } };
  const rig = new MotionRig(vrm, spec, { seed: 1 });
  for (let i = 0; i < 300; i++) rig.update(1 / 60);
  const snap = tailBones.map((b) => b.quaternion.clone());
  for (let i = 0; i < 200; i++) rig.update(0);          // 时间不动，反复跑
  let maxDiff = 0;
  tailBones.forEach((b, i) => {
    const a = b.quaternion, c = snap[i];
    maxDiff = Math.max(maxDiff, Math.abs(a.x - c.x), Math.abs(a.y - c.y), Math.abs(a.z - c.z), Math.abs(a.w - c.w));
  });
  ok(maxDiff < 1e-12, '时间不动时重复 200 帧四元数分量完全一致（无增量漂移）', maxDiff);
  // 换成「每帧累加」的错误写法会滚成绕圈：这里断言 30 秒后仍在合理范围
  for (let i = 0; i < 1800; i++) rig.update(1 / 60);
  const angle = deg(tailBones[0].quaternion.angleTo(new THREE.Quaternion()));
  ok(angle <= 6.5, '30 秒后单节角度不超过 ampDeg（没滚圈）', angle.toFixed(2) + '°');
}

console.log('\n[5] 多轴合成（不是后者覆盖前者）');
{
  const { vrm, tailBones } = makeVRM();
  const spec = { version: 1, rigs: {}, groups: { idle: { enabled: true, movements: [
    { kind: 'oscillate', chain: 'tail', axis: 'z', ampDeg: 10, hz: 0.25, falloff: 1 },
    { kind: 'oscillate', chain: 'tail', axis: 'x', ampDeg: 10, hz: 0.25, falloff: 1 },
  ] } } };
  const rig = new MotionRig(vrm, spec, { seed: 1 });
  for (let i = 0; i < 60; i++) rig.update(1 / 60);
  const q = tailBones[0].quaternion;
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  ok(Math.abs(deg(e.z)) > 3 && Math.abs(deg(e.x)) > 3, '同一根骨上 z+x 两个轴同时生效', 'x=' + deg(e.x).toFixed(1) + ' z=' + deg(e.z).toFixed(1));
  const expect = 2 * 10 * Math.SQRT1_2;   // 两轴各 90° 相位下的合矢量大小 ≈ 14.14°
  const mag = deg(q.angleTo(new THREE.Quaternion()));
  ok(near(mag, 14.14, 1.2), '合旋转角度 ≈ 14.1°（10°z ⊗ 10°x 的合成）', mag.toFixed(2) + '°');
}

console.log('\n[6] RandomSelect 状态机');
{
  const { vrm, ears } = makeVRM();
  const spec = { version: 1, rigs: {}, groups: { idle: { enabled: true, movements: [
    { kind: 'randomSelect', target: 'earL', idleWeight: 0, intervalSec: [0.1, 0.1], attack: 0.05, release: 0.1, hold: 0.1,
      options: [{ target: 'earL', axis: 'x', angleDeg: 30, weight: 1 }] },
  ] } } };
  const rig = new MotionRig(vrm, spec, { seed: 3 });
  const rest = ears.L.quaternion.clone();
  let max = 0, hits = 0, wasOn = false;
  for (let i = 0; i < 180; i++) {
    rig.update(1 / 60);
    const a = deg(ears.L.quaternion.angleTo(rest));
    max = Math.max(max, a);
    const on = a > 20;
    if (on && !wasOn) hits++;
    wasOn = on;
  }
  ok(near(max, 30, 1.5), '峰值 = angleDeg 30°', max.toFixed(2) + '°');
  ok(hits >= 2, '3 秒内触发多次（interval 0.1）', hits + ' 次');
  const still = deg(ears.R.quaternion.angleTo(new THREE.Quaternion()));
  ok(still < 0.01, '没被选中的另一只耳朵不动', still.toFixed(3) + '°');
}

console.log('\n[7] idleWeight 能让抽动变偶尔');
{
  const { vrm, ears } = makeVRM();
  const run = (idleWeight) => {
    const spec = { version: 1, rigs: {}, groups: { idle: { enabled: true, movements: [
      { kind: 'randomSelect', target: 'earL', idleWeight, intervalSec: [0.1, 0.1], attack: 0.05, release: 0.1, hold: 0.4,
        options: [{ target: 'earL', axis: 'x', angleDeg: 30, weight: 1 }, { target: 'earR', axis: 'x', angleDeg: 30, weight: 1 }] },
    ] } } };
    const rig = new MotionRig(vrm, spec, { seed: 9 });
    const rest = ears.L.quaternion.clone();
    let on = 0;
    for (let i = 0; i < 1200; i++) { rig.update(1 / 60); if (deg(ears.L.quaternion.angleTo(rest)) > 5) on++; }
    return on / 1200;
  };
  const low = run(0.2), high = run(20);
  ok(high < low, '大 idleWeight 命中率更低（' + (high * 100).toFixed(0) + '% < ' + (low * 100).toFixed(0) + '%）');
}

console.log('\n[8] Rotate / Orbit / Noise / 动作组开关 / modulate');
{
  const { vrm, tailBones, ears } = makeVRM();
  const spec = { version: 1, rigs: {}, groups: {
    idle: { enabled: true, movements: [
      { kind: 'rotate', target: ['sippo002'], axis: 'y', speedDeg: 90 },
      { kind: 'noise', chain: 'earL', axis: 'x', ampDeg: 5, noiseSpeed: 1, seed: 2, falloff: 1 },
    ] },
    sleep: { enabled: false, movements: [
      { kind: 'oscillate', chain: 'earR', axis: 'z', ampDeg: 8, hz: 0.3, falloff: 1 },
    ] },
  } };
  const rig = new MotionRig(vrm, spec, { seed: 1 });
  for (let i = 0; i < 60; i++) rig.update(1 / 60);
  const rot = deg(tailBones[0].quaternion.angleTo(new THREE.Quaternion()));
  ok(near(rot, 90, 1), 'Rotate 1 秒 90°/s = 90°', rot.toFixed(2) + '°');

  const n1 = deg(ears.L.quaternion.angleTo(new THREE.Quaternion()));
  ok(n1 > 0 && n1 <= 6, 'Noise 有输出且不超幅', n1.toFixed(2) + '°');

  ok(deg(ears.R.quaternion.angleTo(new THREE.Quaternion())) < 0.01, '未启用的组（sleep）不动');
  rig.setGroup('sleep', true);
  for (let i = 0; i < 30; i++) rig.update(1 / 60);
  ok(deg(ears.R.quaternion.angleTo(new THREE.Quaternion())) > 0.5, 'setGroup 打开后立刻生效');
  rig.setGroup('idle', false);
  rig.update(1 / 60);
  ok(deg(tailBones[0].quaternion.angleTo(new THREE.Quaternion())) < 0.01, '关组后立刻回静止');
}

console.log('\n[9] modulate（AI 实时改参数）');
{
  const { vrm, ears } = makeVRM();
  const mk = (mod) => {
    const spec = { version: 1, rigs: {}, modulate: mod, groups: { idle: { enabled: true, movements: [
      { kind: 'oscillate', chain: 'earL', axis: 'x', ampDeg: 10, hz: 0.25, falloff: 1 },
    ] } } };
    const rig = new MotionRig(vrm, spec, { seed: 1 });
    const rest = ears.L.quaternion.clone();
    let peak = 0;
    for (let i = 0; i < 180; i++) { rig.update(1 / 60); peak = Math.max(peak, deg(ears.L.quaternion.angleTo(rest))); }
    return peak;
  };
  const base = mk({});
  const fast = mk({ earL: { amp: 2 } });
  const slow = mk({ earL: { hz: 0.5 } });
  ok(near(base, 10, 0.6), '基础峰值 10°', base.toFixed(2) + '°');
  ok(near(fast, 20, 0.8), 'amp×2 峰值 20°', fast.toFixed(2) + '°');
  ok(near(slow, 10, 0.6), 'hz×0.5 只改频率不改幅度', slow.toFixed(2) + '°');
}

console.log('\n[10] 绝不写人形骨');
{
  const { vrm, hips, fore } = makeVRM();
  const before = [hips.quaternion.clone(), fore.quaternion.clone()];
  const spec = { version: 1, rigs: {}, groups: { idle: { enabled: true, movements: [
    { kind: 'oscillate', chain: 'tail', axis: 'z', ampDeg: 6, hz: 0.25, falloff: 0.9 },
  ] } } };
  const rig = new MotionRig(vrm, spec, { seed: 1 });
  for (let i = 0; i < 120; i++) rig.update(1 / 60);
  ok(hips.quaternion.equals(before[0]) && fore.quaternion.equals(before[1]), 'hips / forearm 四元数完全未变');
  ok(rig.records.every((r) => r.node.name === '' ? false : true) && rig.records.length === 12, '只登记了 12 根尾巴骨', rig.records.length);
}

console.log('\n[11] 性能（12 节 × 5 条动作）');
{
  const { vrm } = makeVRM();
  const rig = new MotionRig(vrm, defaultSpec(), { seed: 1 });
  const N = 10000;
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < N; i++) rig.update(1 / 60);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const per = ms / N;
  ok(per < 0.05, '单帧 ' + (per * 1000).toFixed(1) + ' µs（预算 < 50 µs）', per.toFixed(4) + ' ms');
}

console.log('\n[12] info / missing 上报');
{
  const { vrm } = makeVRM();
  const spec = { version: 1, rigs: { foo: { tail: ['sippo002', 'doesNotExist'] } }, groups: { idle: { enabled: true, movements: [
    { kind: 'oscillate', chain: 'tail', axis: 'z', ampDeg: 5, hz: 0.2 },
    { kind: 'oscillate', chain: 'noSuchChain', axis: 'z', ampDeg: 5, hz: 0.2 },
  ] } } };
  const rig = new MotionRig(vrm, spec, { rigId: 'foo' });
  const info = rig.info;
  ok(info.rigId === 'foo', 'rigId 应用了显式映射', info.rigId);
  ok(info.missing.some((s) => s.includes('doesNotExist')), '缺骨骼上报到 missing（不许静默 404）', JSON.stringify(info.missing));
  ok(info.missing.some((s) => s.includes('noSuchChain')), '缺链上报到 missing');
  ok(info.movements === 1, '坏动作被丢弃，好动作保留', info.movements);
}

console.log('\n[12b] randomSelect 简写（无 options）');
{
  const { vrm, ears } = makeVRM();
  const spec = { version: 1, rigs: {}, groups: { idle: { enabled: true, movements: [
    { kind: 'randomSelect', target: 'earR', axis: 'x', angleDeg: 22, idleWeight: 0, intervalSec: [0.1, 0.1], attack: 0.05, release: 0.1, hold: 0.1 },
  ] } } };
  const rig = new MotionRig(vrm, spec, { seed: 2 });
  ok(rig.groups.get('idle').movements.length === 1, '简写动作没被丢弃', rig.info.missing.join(','));
  const rest = ears.R.quaternion.clone();
  let peak = 0;
  for (let i = 0; i < 120; i++) { rig.update(1 / 60); peak = Math.max(peak, deg(ears.R.quaternion.angleTo(rest))); }
  ok(near(peak, 22, 1.2), '简写也能抽到 22°', peak.toFixed(1) + '°');
}

console.log('\n[13] 运行中重建不污染静止姿态');
{
  const { vrm, tailBones } = makeVRM();
  const spec = { version: 1, rigs: {}, groups: { idle: { enabled: true, movements: [
    { kind: 'oscillate', chain: 'tail', axis: 'z', ampDeg: 8, hz: 0.25, falloff: 1 },
  ] } } };
  const rig = new MotionRig(vrm, spec, { seed: 1 });
  const rest0 = tailBones[0].quaternion.clone();
  for (let i = 0; i < 60; i++) rig.update(1 / 60);      // 摆到 8° 峰值
  rig.setModulate({ tail: { amp: 1 } });                 // 中途重建（改参数）
  rig.update(0);
  const a = deg(tailBones[0].quaternion.angleTo(rest0));
  ok(near(a, 8, 0.4), '重建后恢复原幅度（没把摆开的姿势当静止姿态）', a.toFixed(2) + '°');
}

console.log('\n[14] 弹簧骨：物理覆写后要能叠回去（postUpdate）');
{
  const { vrm, tailBones, ears } = makeVRM();
  // 假装 mimi_L 被弹簧骨接管（真实 aliechka 的 mimi 组有 2 根）
  vrm.springBoneManager = { joints: new Set([{ bone: ears.L }]) };
  const spec = { version: 1, rigs: {}, groups: { idle: { enabled: true, movements: [
    { kind: 'oscillate', chain: 'earL', axis: 'x', ampDeg: 10, hz: 0.25, falloff: 1 },
    { kind: 'oscillate', chain: 'tail', axis: 'z', ampDeg: 6, hz: 0.25, phaseStep: 0, falloff: 1 },
  ] } } };
  const rig = new MotionRig(vrm, spec, { seed: 1 });
  ok(rig.springSet.size === 1 && rig.springSet.has(ears.L), 'collectSpringBones 认出被接管的骨', rig.springSet.size);

  for (let i = 0; i < 60; i++) {
    rig.update(1 / 60);
    // 模拟 springBoneManager：把弹簧骨写回静止姿态（等于物理抹掉了我们的旋转）
    const rest = ears.L.quaternion.clone();
    ears.L.userData.rest = rest;
    const a0 = deg(ears.L.quaternion.angleTo(new THREE.Quaternion()));
    if (i === 59) rig._lastEar = a0;
    ears.L.quaternion.copy(new THREE.Quaternion());
    rig.postUpdate();
  }
  const ear = deg(ears.L.quaternion.angleTo(new THREE.Quaternion()));
  ok(near(ear, 10, 0.6), 'postUpdate 把耳朵摆动叠回去了', ear.toFixed(2) + '°');

  // 非弹簧骨（尾巴）不能被叠两次
  const tipWake = deg(tailBones[0].quaternion.angleTo(new THREE.Quaternion()));
  rig.update(0);
  const before = deg(tailBones[0].quaternion.angleTo(new THREE.Quaternion()));
  rig.postUpdate();
  const after = deg(tailBones[0].quaternion.angleTo(new THREE.Quaternion()));
  ok(Math.abs(after - before) < 1e-9, '非弹簧骨不被重复叠加', before.toFixed(2) + ' → ' + after.toFixed(2));
}

console.log('\n=== ' + pass + ' passed, ' + fail + ' failed ===');
process.exit(fail ? 1 : 0);
