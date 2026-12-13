// 动作参数规范求值器 v1 —— motions.json 的运行时
// 设计对齐 Aeloria "Authored Motion"：纯数据声明 + 单循环批量求值，只驱动非人形骨。
//
// 四条铁律（踩过坑，别改）：
// 1. 只写非人形骨。humanoid.update() 每帧用归一化骨骼覆盖 raw 骨骼，写人形骨等于白写。
// 2. 每帧从静止姿态「绝对写回」，不做增量累加。累加会沿链滚成绕圈。
// 3. 同一根骨被多条动作驱动时，按动作顺序做四元数连乘（世界轴合成），不是后者覆盖前者。
// 4. 必须在 vrm.update(dt) / springBone 之前调用，物理才会跟着动。

import * as THREE from 'three';

const DEG = Math.PI / 180;
const AXIS = {
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, 1, 0),
  z: new THREE.Vector3(0, 0, 1),
};

// ---------- 噪声 ----------
function hash1(n, seed) {
  const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
function vnoise(t, seed) {
  const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f);
  return (hash1(i, seed) * (1 - u) + hash1(i + 1, seed) * u) * 2 - 1;
}
function fbm(t, seed) {
  return vnoise(t, seed) * 0.7 + vnoise(t * 2.17, seed + 13.1) * 0.3;
}
// 可复现随机：同 seed 同结果，加参数时不跳变
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 骨骼分类 ----------
// 词边界防误判：forearm 不是 ear、ponytail 不是 tail。
// tail_L / tail_R（耳侧发束）必须先排掉——aliechka 上 5+5 根，当成尾巴会整个人在甩。
const RE_STRONG_TAIL = /sippo|shippo|しっぽ|尾巴/;
const RE_WEAK_TAIL = /(^|[^a-z])tails?([^a-z]|$)/;
const RE_HAIR_TAIL = /tails?[_\-\s]?[lr]([^a-z]|$)/;
const RE_EAR = /(^|[^a-z])ears?([^a-z]|$)|mimi|ミミ/;
function sideOf(name) {
  const n = name.toLowerCase();
  if (/left|(^|[^\-.])l($|[0-9_\-.])/.test(n)) return 'L';
  if (/right|(^|[^\-.])r($|[0-9_\-.])/.test(n)) return 'R';
  return null;
}
const byNum = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true });
const bonesFirst = (arr) => { const b = arr.filter((o) => o.isBone); return b.length ? b : arr; };

// 收集被弹簧骨系统接管的骨：它们每帧会被 springBoneManager 覆写，
// 所以「摆动」必须在 vrm.update 之后再叠一次（postUpdate），否则尾巴/耳朵的摆动会被物理抹掉。
export function collectSpringBones(vrm) {
  const set = new Set();
  const sm = vrm && vrm.springBoneManager;
  if (!sm) return set;
  const joints = sm.joints;
  const list = joints instanceof Set ? [...joints] : (Array.isArray(joints) ? joints : (joints ? Object.values(joints) : []));
  for (const j of list) {
    if (!j) continue;
    const b = j.bone || j._bone || (j.settings && j.settings.bone);
    if (b) set.add(b);
  }
  return set;
}

// 自动识别可驱动的链：{ tail, earL, earR, extra }
export function discoverRig(vrm) {
  const human = new Set();
  const hb = vrm && vrm.humanoid && vrm.humanoid.humanBones;
  if (hb) for (const k in hb) { const n = hb[k] && hb[k].node; if (n) human.add(n); }

  const out = { tail: [], earL: [], earR: [], extra: [] };
  if (!vrm || !vrm.scene) return out;
  const strong = [], weak = [], hair = [], earL = [], earR = [], earNo = [], rest = [];
  vrm.scene.traverse((o) => {
    if (!o || o === vrm.scene || human.has(o)) return;   // 人形骨一律不碰
    const n = o.name || '';
    if (!n) return;
    const low = n.toLowerCase();
    if (RE_STRONG_TAIL.test(low)) { strong.push(o); return; }
    if (RE_WEAK_TAIL.test(low)) { (RE_HAIR_TAIL.test(low) ? hair : weak).push(o); return; }
    if (RE_EAR.test(low)) {
      const s = sideOf(n);
      (s === 'L' ? earL : s === 'R' ? earR : earNo).push(o);
      return;
    }
    if (o.isBone) rest.push(o);
  });

  // 尾巴优先级：sippo 一类强特征 > 普通 tail > 只剩 tail_L/R 才当尾巴
  const tailChain = strong.length ? strong : (weak.length ? weak : hair);
  out.tail = bonesFirst(tailChain).sort(byNum);
  out.earL = bonesFirst(earL).sort(byNum);
  out.earR = bonesFirst(earR).sort(byNum);
  if (!out.earL.length && earNo.length) out.earL = bonesFirst(earNo).sort(byNum);   // 不分左右的模型
  out.extra = rest.concat(hair).sort(byNum);                                        // 发束留着手动用
  return out;
}

// ---------- 求值器 ----------
export class MotionRig {
  /**
   * @param {object} vrm   已加载、且处于静止姿态的 VRM
   * @param {object} spec  motions.json {version, rigs, groups, modulate}
   * @param {object} opts  {rigId, seed, logger}
   */
  constructor(vrm, spec, opts = {}) {
    this.vrm = vrm;
    this.spec = spec || {};
    this.opts = opts;
    this.logger = opts.logger || console;
    this.rand = mulberry32(opts.seed == null ? 20251212 : opts.seed);
    this.time = 0;
    this.dt = 0;
    this.groups = new Map();
    this.records = [];
    this._rec = new Map();
    this._contrib = new Map();   // record -> [{axis, ang}]
    this.missing = [];
    this.rig = null;
    this.rigId = 'auto';
    this.modulate = this.spec.modulate || {};
    this.springSet = collectSpringBones(vrm);   // 这些骨每帧会被 springBoneManager 覆写
    this.build();
  }

  // ---- 构建 ----
  build() {
    // 重建前先把旧记录恢复到静止姿态，否则会拿「正在摆的姿势」当静止姿态，越调越偏
    for (const r of this.records) { r.node.quaternion.copy(r.restQ); r.node.position.copy(r.restPos); }
    this.records = [];
    this._rec.clear();
    this._contrib.clear();
    this.missing = [];
    const specRigId = this.opts.rigId || this.spec.rigId || 'auto';
    const mapped = (this.spec.rigs && this.spec.rigs[specRigId]) || null;
    this.rig = mapped ? this._resolveMapped(mapped) : discoverRig(this.vrm);
    this.rigId = mapped ? specRigId : 'auto';

    // 静止姿态下抓一次父节点世界朝向，把「世界轴」换算成父静止坐标系里的轴。
    // 只写 local：骨随身体走，但摆动轴始终相对身体固定（转身不会变成歪轴）。
    if (this.vrm && this.vrm.scene) this.vrm.scene.updateMatrixWorld(true);

    this.groups.clear();
    const groups = this.spec.groups || {};
    for (const gid in groups) {
      const g = groups[gid] || {};
      const rt = { id: gid, enabled: g.enabled !== false, movements: [] };
      for (const m of (g.movements || [])) {
        const c = this._compile(m);
        if (c) rt.movements.push(c);
      }
      this.groups.set(gid, rt);
    }
  }

  _resolveMapped(mapped) {
    const out = { tail: [], earL: [], earR: [], extra: [] };
    const scene = this.vrm && this.vrm.scene;
    if (!scene) return out;
    for (const key in mapped) {
      const list = Array.isArray(mapped[key]) ? mapped[key] : [mapped[key]];
      const bucket = out[key] || (out[key] = []);
      for (const item of list) {
        let nodes = [];
        if (item && typeof item === 'object' && item.match) {
          const re = new RegExp(item.match, item.flags || '');
          scene.traverse((o) => { if (o.name && re.test(o.name)) nodes.push(o); });
        } else {
          const n = scene.getObjectByName(String(item).replace(/\./g, ''));
          if (n) nodes.push(n); else this.missing.push(String(item) + ' (' + key + ')');
        }
        nodes.sort(byNum);
        bucket.push(...nodes);
      }
    }
    return out;
  }

  _chain(name) {
    if (Array.isArray(name)) {
      return name.map((n) => (typeof n === 'object' ? n : this.vrm.scene.getObjectByName(String(n).replace(/\./g, '')))).filter(Boolean);
    }
    return ((this.rig || {})[name] || []).slice();
  }

  _record(node) {
    let rec = this._rec.get(node);
    if (rec) return rec;
    const parent = node.parent;
    const pq = new THREE.Quaternion();
    if (parent) parent.getWorldQuaternion(pq); else pq.identity();
    rec = { node, restQ: node.quaternion.clone(), restPos: node.position.clone(), parentRestWorld: pq };
    this._rec.set(node, rec);
    this.records.push(rec);
    return rec;
  }

  // 世界轴 → 该骨父静止坐标系里的轴（每次返回新向量，绝不复用，否则多轴会互相覆盖）
  _axisFor(rec, axisName) {
    const w = AXIS[axisName] || AXIS.z;
    return w.clone().applyQuaternion(rec.parentRestWorld.clone().invert()).normalize();
  }

  _compile(m) {
    if (!m || !m.kind) return null;
    const kind = String(m.kind).toLowerCase();
    const mod = this.modulate[m.chain || m.target] || {};
    const ampK = mod.amp == null ? 1 : mod.amp;
    const hzK = mod.hz == null ? 1 : mod.hz;

    if (kind === 'oscillate' || kind === 'noise') {
      const bones = this._chain(m.chain);
      if (!bones.length) { this.missing.push('chain:' + (m.chain || '?')); return null; }
      const falloff = m.falloff == null ? 1 : m.falloff;
      const ampDeg = m.ampDeg == null ? 3 : m.ampDeg;
      const recs = bones.map((b, i) => {
        const r = this._record(b);
        return { r, axis: this._axisFor(r, m.axis || 'z'), k: Math.pow(falloff, i) };
      });
      return {
        kind, label: m.label || kind, chain: m.chain, recs,
        ampRad: ampDeg * DEG * ampK,
        hz: (m.hz == null ? 0.1 : m.hz) * hzK,
        wave: m.wave || 'sin',
        phaseStep: m.phaseStep == null ? 0 : m.phaseStep,
        noiseSpeed: m.noiseSpeed == null ? 0.5 : m.noiseSpeed,
        seed: m.seed == null ? 1 : m.seed,
        totalDeg: Math.abs(ampDeg) * this._sumK(falloff, bones.length),   // 末端累计，面板显示防绕圈
      };
    }

    if (kind === 'randomselect') {
      const optSpecs = (m.options && m.options.length)
        ? m.options
        : [{ target: m.target, axis: m.axis, angleDeg: m.angleDeg, weight: 1 }];   // 简写支持
      const options = optSpecs.map((o) => {
        const bones = this._chain(o.target != null ? o.target : m.target);
        return {
          recs: bones.map((b) => { const r = this._record(b); return { r, axis: this._axisFor(r, o.axis || m.axis || 'x') }; }),
          angle: (o.angleDeg == null ? 20 : o.angleDeg) * DEG * ampK,
          weight: o.weight == null ? 1 : o.weight,
        };
      }).filter((o) => o.recs.length);
      if (!options.length) { this.missing.push('randomSelect:options'); return null; }
      const iv = Array.isArray(m.intervalSec) ? m.intervalSec : [1.4, 3.8];
      return {
        kind, label: m.label || 'randomSelect',
        options, idleWeight: m.idleWeight == null ? 4 : m.idleWeight,
        interval: [iv[0] || 0, iv[1] == null ? (iv[0] || 0) : iv[1]],
        attack: Math.max(0.001, m.attack == null ? 0.1 : m.attack),
        release: Math.max(0.001, m.release == null ? 0.25 : m.release),
        hold: m.hold == null ? 0.12 : m.hold,
        st: { phase: 'idle', t: 0, timer: 0, pick: -1, env: 0 },
        totalDeg: options.reduce((a, o) => a + Math.abs(o.angle), 0) / DEG,
      };
    }

    if (kind === 'rotate') {
      const bones = this._chain(m.target || m.chain);
      if (!bones.length) { this.missing.push('target:' + (m.target || '?')); return null; }
      return {
        kind, label: m.label || 'rotate',
        recs: bones.map((b) => { const r = this._record(b); return { r, axis: this._axisFor(r, m.axis || 'y') }; }),
        speed: (m.speedDeg == null ? 45 : m.speedDeg) * DEG * hzK,
      };
    }

    if (kind === 'orbit') {
      const bones = this._chain(m.target || m.chain);
      if (!bones.length) return null;
      const p = m.pivot || [0, 0, 0];
      const pivot = new THREE.Vector3(p[0] || 0, p[1] || 0, p[2] || 0);
      return {
        kind, label: m.label || 'orbit',
        recs: bones.map((b) => { const r = this._record(b); return { r, pivot, off: r.restPos.clone().sub(pivot) }; }),
        speed: (m.orbitSpeedDeg == null ? 30 : m.orbitSpeedDeg) * DEG * hzK,
      };
    }

    this.missing.push('kind:' + kind);
    return null;
  }

  _sumK(falloff, n) {
    if (Math.abs(falloff - 1) < 1e-6) return n;
    return (1 - Math.pow(falloff, n)) / (1 - falloff);
  }
  _randInterval() { return 0; }

  // ---- 运行 ----
  update(dt) {
    if (!this.vrm) return;
    this.dt = Math.min(Math.max(dt || 0, 0), 0.1);   // 掉帧时防跳变
    this.time += this.dt;

    // 1. 回到静止姿态（关掉动作组时自动复原）
    for (const r of this.records) r.node.quaternion.copy(r.restQ);
    // 2. 收集本帧所有动作的贡献
    this._contrib.clear();
    for (const g of this.groups.values()) {
      if (!g.enabled) continue;
      for (const m of g.movements) this._apply(m);
    }
    // 3. 一次性合成（世界轴连乘，顺序＝动作声明顺序）
    for (const [rec, list] of this._contrib) {
      const q = rec.node.quaternion.copy(rec.restQ);
      for (let i = 0; i < list.length; i++) {
        _q.setFromAxisAngle(list[i].axis, list[i].ang);
        q.premultiply(_q);
      }
    }
  }

  // 必须在 vrm.update(dt) 之后、render 之前调用：
  // update() 负责把动作写进所有骨（弹簧骨能采样到），这一步负责在物理覆写之后把动作叠回去。
  postUpdate() {
    if (!this.springSet || !this.springSet.size) return 0;
    let n = 0;
    for (const [rec, list] of this._contrib) {
      if (!this.springSet.has(rec.node)) continue;
      for (let i = 0; i < list.length; i++) {
        _q.setFromAxisAngle(list[i].axis, list[i].ang);
        rec.node.quaternion.premultiply(_q);
      }
      n++;
    }
    return n;
  }

  _push(rec, axis, ang) {
    if (!ang) return;
    let list = this._contrib.get(rec);
    if (!list) { list = []; this._contrib.set(rec, list); }
    list.push({ axis, ang });
  }

  _apply(m) {
    const t = this.time;

    if (m.kind === 'oscillate') {
      for (let i = 0; i < m.recs.length; i++) {
        const it = m.recs[i];
        const ph = Math.PI * 2 * (m.hz * t - i * m.phaseStep);
        let w;
        if (m.wave === 'triangle') w = (2 / Math.PI) * Math.asin(Math.sin(ph));
        else if (m.wave === 'square') w = Math.sin(ph) >= 0 ? 1 : -1;
        else if (m.wave === 'pulse') w = Math.pow(0.5 + 0.5 * Math.sin(ph), 3) * 2 - 1;
        else w = Math.sin(ph);
        this._push(it.r, it.axis, m.ampRad * it.k * w);
      }
      return;
    }

    if (m.kind === 'noise') {
      for (let i = 0; i < m.recs.length; i++) {
        const it = m.recs[i];
        const n = fbm(t * m.noiseSpeed + i * m.phaseStep, m.seed);
        this._push(it.r, it.axis, m.ampRad * it.k * n);
      }
      return;
    }

    if (m.kind === 'rotate') {
      const ang = Math.atan2(Math.sin(m.speed * t), Math.cos(m.speed * t));   // 归一到 ±180°
      for (const it of m.recs) this._push(it.r, it.axis, ang);
      return;
    }

    if (m.kind === 'orbit') {
      const ang = m.speed * t, c = Math.cos(ang), s = Math.sin(ang);
      for (const it of m.recs) {
        const o = it.off;
        it.r.node.position.set(it.pivot.x + o.x * c + o.z * s, it.pivot.y + o.y, it.pivot.z - o.x * s + o.z * c);
      }
      return;
    }

    if (m.kind === 'randomselect') {
      const st = m.st;
      st.t += this.dt;
      if (st.phase === 'idle') {
        if (st.timer <= 0) st.timer = this._iv(m);
        st.timer -= this.dt;
        if (st.timer <= 0) {
          const iv = this._iv(m, true);
          const total = m.options.reduce((a, o) => a + o.weight, 0) + m.idleWeight;
          let r = this.rand() * total, idx = -1;
          for (let i = 0; i < m.options.length; i++) { r -= m.options[i].weight; if (r <= 0) { idx = i; break; } }
          if (idx < 0) { st.timer = iv; st.t = 0; return; }        // 抽到 idle：什么都不做
          st.pick = idx; st.phase = 'attack'; st.t = 0; st.env = 0;
        }
      } else if (st.phase === 'attack') {
        st.env = Math.min(1, st.t / m.attack);
        if (st.env >= 1) { st.phase = 'hold'; st.t = 0; }
      } else if (st.phase === 'hold') {
        st.env = 1;
        if (st.t >= m.hold) { st.phase = 'release'; st.t = 0; }
      } else if (st.phase === 'release') {
        st.env = Math.max(0, 1 - st.t / m.release);
        if (st.env <= 0) { st.phase = 'idle'; st.t = 0; st.env = 0; st.pick = -1; st.timer = this._iv(m); }
      }
      if (st.pick < 0 || st.env <= 0) return;
      const o = m.options[st.pick];
      if (o) for (const it of o.recs) this._push(it.r, it.axis, o.angle * st.env);
    }
  }

  _iv(m, refresh) {
    const a = m.interval[0], b = m.interval[1];
    return a + this.rand() * Math.max(0, b - a);
  }

  // ---- 控制 ----
  setGroup(id, on) { const g = this.groups.get(id); if (g) g.enabled = !!on; }
  toggleGroup(id) { const g = this.groups.get(id); if (g) { g.enabled = !g.enabled; } return this.isGroupOn(id); }
  isGroupOn(id) { const g = this.groups.get(id); return !!(g && g.enabled); }
  setModulate(mod) { this.spec.modulate = mod || {}; this.modulate = this.spec.modulate; this.build(); }
  reset() {
    for (const r of this.records) { r.node.quaternion.copy(r.restQ); r.node.position.copy(r.restPos); }
    this.time = 0;
  }
  get info() {
    const chains = {};
    if (this.rig) for (const k in this.rig) chains[k] = (this.rig[k] || []).map((o) => o.name);
    let movements = 0;
    for (const g of this.groups.values()) movements += g.movements.length;
    return { rigId: this.rigId, chains, groups: [...this.groups.keys()], movements, missing: this.missing.slice() };
  }
}

const _q = new THREE.Quaternion();

// 默认动作表（面板「重置为默认」用；数值来自现有 updateExtras 的实测常数）
export function defaultSpec() {
  return {
    version: 1,
    rigs: {},
    groups: {
      idle: {
        enabled: true,
        movements: [
          { kind: 'oscillate', label: '尾巴主摆', chain: 'tail', axis: 'z', ampDeg: 6, hz: 0.11, wave: 'sin', phaseStep: 0.09, falloff: 0.86 },
          { kind: 'oscillate', label: '尾巴慢漂', chain: 'tail', axis: 'x', ampDeg: 2, hz: 0.03, wave: 'sin', phaseStep: 0.05, falloff: 0.9 },
          { kind: 'noise', label: '尾巴噪声', chain: 'tail', axis: 'y', ampDeg: 1.5, noiseSpeed: 0.4, seed: 7, falloff: 0.9 },
          { kind: 'oscillate', label: '耳根轻摆', chain: 'earL', axis: 'x', ampDeg: 4, hz: 0.4, wave: 'sin', falloff: 0.7 },
          { kind: 'randomSelect', label: '耳朵抽动', target: 'earL', idleWeight: 5, intervalSec: [1.4, 3.8], attack: 0.1, release: 0.25, hold: 0.12,
            options: [{ target: 'earL', axis: 'x', angleDeg: 26, weight: 1 }, { target: 'earR', axis: 'x', angleDeg: 26, weight: 1 }] },
        ],
      },
    },
    modulate: {},
  };
}
