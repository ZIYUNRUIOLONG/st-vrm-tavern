// VRM Tavern 壳 v0.2 —— 手机卡片 + 手机壳 + 全屏舞台
//
// 铁律：iframe 永远只有一个，只改位置和尺寸，**绝不换父节点**
// （reparent = iframe 重载 = 27MB 模型重新解码，每次切屏都要等几秒）
//
// 结构：
//   #vrmt-root
//     ├─ iframe            z 2  唯一的 WebGL 上下文，由 layout() 摆位置
//     └─ #vrmt-ui          z 3  纯装饰层（pointer-events:none，按钮自己开 auto）
//          ├─ #vrmt-card    卡片态：170×344 手机形
//          └─ #vrmt-phone   手机态：366×760 完整手机壳
//
// 三种相位：card（卡片）→ phone（手机）→ stage（铺满整页的舞台）

const VERSION = '0.3.14';

// 酒馆助手脚本跑在沙箱 iframe 里，真正要挂的是宿主页面（同「小手机」的做法）
const HOST = (() => {
    try {
        const w = window.parent;
        if (w && w !== window && w.document && w.document.body) return w;
    } catch { /* 跨源时退回自身 */ }
    return window;
})();
const D = HOST.document;
const originBase = (() => {
    try { return HOST.location.origin + '/'; } catch { return '/'; }
})();

const CARD_W = 170, CARD_H = 344;
const PHONE_W = 366, PHONE_H = 760;

// 自己这个脚本从哪来：扩展模式下由 import.meta 给出，助手脚本（IIFE）里没有
const SELF_BASE = (() => {
    try { return new URL('../', import.meta.url).href; } catch { return null; }
})();

// 主程序位置：先找扩展自带的 assets，再找酒馆数据目录，最后是本机演示
const CORE_CANDIDATES = [
    // 扩展自带（<扩展目录>/assets/vrm-core.html，素材放在同级 assets/vrm/）
    ...(SELF_BASE ? [SELF_BASE + 'assets/vrm-core.html'] : []),
    'assets/vrm-core.html',
    '/assets/vrm/core.html',
    '/assets/vrm-core.html',
    '/assets/vrm/web/vrm-core.html',
    '/vrm-core.html',
];

// 低配设备：房间（24MB glb + 阴影）默认不开，进舞台也不强开
const LOW_MEM = ((navigator.deviceMemory || 8) <= 4) || ((navigator.hardwareConcurrency || 8) <= 4);

export const state = {
    coreUrl: null,
    ready: false,
    phase: 'card',      // card | phone | stage
    page: 'home',       // home | model | profile | settings（手机内页）
    fps: 0,
    room: !LOW_MEM,
    roomOff: false,     // 因为帧率太低被自动关掉
    lastMessage: null,
    emotion: '',
    modelUrl: 'vrm/aliechka.vrm',
    stats: null,
    lastErr: '',
    log: [],            // 传音记录 {me,text,t}
    voice: true,        // 她说话时念出来（口型由主程序跟着音频走）
    off: false,         // 手动关闭后不再占 GPU，右下角留一个小圆钮
};

const S = state;
let frame = null;
let styleDone = false;
let fpsTimer = null;

const $ = (id) => D.getElementById(id);

/* ============================== 样式 ============================== */

function injectStyle() {
    if (styleDone || D.getElementById('vrmt-style')) { styleDone = true; return; }
    const s = D.createElement('style');
    s.id = 'vrmt-style';
    s.textContent = `
#vrmt-root{position:fixed;inset:0;z-index:9998;pointer-events:none;
  --acc:#8a7bff;--acc2:#4f8cff;--card:#15171f;--line:rgba(255,255,255,.14);
  font:14px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans CJK SC",sans-serif;
  color:#e9eaf0;user-select:none;-webkit-user-select:none}
#vrmt-frame{position:fixed;border:0;background:#0b0d12;z-index:2;pointer-events:auto;
  transition:left .32s cubic-bezier(.2,.9,.2,1),top .32s cubic-bezier(.2,.9,.2,1),
             width .32s cubic-bezier(.2,.9,.2,1),height .32s cubic-bezier(.2,.9,.2,1),
             border-radius .32s,opacity .2s}
#vrmt-ui{position:fixed;inset:0;z-index:3;pointer-events:none}
#vrmt-ui button,#vrmt-ui .hit{pointer-events:auto}

/* ---------- 卡片态 ---------- */
#vrmt-card{position:absolute;right:12px;bottom:76px;width:${CARD_W}px;height:${CARD_H}px;
  transition:opacity .25s,transform .25s;transform-origin:bottom right}
#vrmt-card.off{opacity:0;transform:scale(.9);pointer-events:none}
/* 机身只画描边，不填底：底下的 iframe 要透出来 */
#vrmt-card .bezel{position:absolute;inset:0;border-radius:30px;border:5px solid #232838;
  background:transparent;
  box-shadow:0 16px 40px rgba(0,0,0,.55),inset 0 0 0 1px rgba(255,255,255,.08)}
#vrmt-card .screen{width:100%;height:100%;border-radius:26px;background:transparent;overflow:hidden}
#vrmt-card .notch{position:absolute;top:9px;left:50%;transform:translateX(-50%);
  width:46px;height:12px;border-radius:8px;background:#000;z-index:2}
#vrmt-card .sbar{position:absolute;top:2px;left:0;right:0;height:24px;z-index:2;
  display:flex;align-items:center;justify-content:space-between;padding:0 12px;
  font-size:10px;font-weight:600;color:#d6dae6;text-shadow:0 1px 2px #000}
#vrmt-card .foot{position:absolute;left:8px;right:8px;bottom:8px;z-index:2;
  display:flex;align-items:center;justify-content:space-between;gap:6px}
#vrmt-card .nm{font-size:10.5px;padding:3px 8px;border-radius:999px;color:#efeaff;
  background:rgba(20,16,38,.55);border:1px solid var(--line);
  -webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);white-space:nowrap;
  max-width:104px;overflow:hidden;text-overflow:ellipsis}
#vrmt-card .exp{width:28px;height:28px;border-radius:10px;border:1px solid var(--line);
  background:rgba(24,20,44,.62);color:#efeaff;font-size:14px;line-height:1;
  display:flex;align-items:center;justify-content:center;
  -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
#vrmt-card .exp:active{transform:scale(.92)}
#vrmt-card .home{position:absolute;left:50%;bottom:2px;transform:translateX(-50%);
  width:44px;height:3px;border-radius:2px;background:rgba(255,255,255,.32);z-index:2}
#vrmt-card .hit{position:absolute;inset:0;border-radius:30px;z-index:3}

/* ---------- 手机态 ---------- */
#vrmt-phone{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.94);
  width:${PHONE_W}px;height:${PHONE_H}px;max-width:96vw;max-height:calc(100dvh - 20px);
  opacity:0;pointer-events:none;transition:opacity .22s,transform .28s cubic-bezier(.2,.9,.2,1)}
#vrmt-phone.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
#vrmt-phone.on .dock button,#vrmt-phone.on .page{pointer-events:auto}
#vrmt-phone .bezel{position:absolute;inset:0;border-radius:52px;border:10px solid #23232e;
  background:transparent;
  box-shadow:0 30px 80px rgba(0,0,0,.65),inset 0 0 0 2px rgba(255,255,255,.06)}
#vrmt-phone .inner{position:relative;width:100%;height:100%;border-radius:44px;overflow:hidden;
  background:transparent}
#vrmt-phone .status{position:absolute;top:0;left:0;right:0;height:44px;z-index:4;
  display:flex;align-items:center;justify-content:space-between;padding:0 24px;
  color:#fff;font-size:14px;font-weight:600}
#vrmt-phone .island{position:absolute;left:50%;top:8px;transform:translateX(-50%);
  width:110px;height:28px;background:#000;border-radius:15px;z-index:4}
#vrmt-phone .slot{position:absolute;left:0;right:0;top:44px;bottom:0}
#vrmt-phone .dock{position:absolute;bottom:14px;left:16px;right:16px;height:74px;z-index:5;
  display:flex;align-items:center;justify-content:space-around;border-radius:28px;
  background:rgba(28,28,32,.72);border:1px solid rgba(255,255,255,.14);
  -webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);
  box-shadow:0 8px 32px rgba(0,0,0,.4)}
#vrmt-phone .dock button{width:56px;border:0;background:none;padding:0;cursor:pointer}
#vrmt-phone .dock i{display:flex;align-items:center;justify-content:center;
  width:46px;height:46px;margin:0 auto;border-radius:15px;font-size:22px;font-style:normal;
  box-shadow:0 4px 10px rgba(0,0,0,.3)}
#vrmt-phone .page{position:absolute;left:0;right:0;top:44px;bottom:0;z-index:3;
  overflow-y:auto;padding:6px 16px 104px;background:radial-gradient(120% 80% at 50% 0%,#1b1b34 0%,#0e0e14 45%,#000 100%);
  scrollbar-width:none;-webkit-overflow-scrolling:touch}
#vrmt-phone .page::-webkit-scrollbar{display:none}
#vrmt-phone .page.model{background:transparent;pointer-events:none;padding:0}

/* 手机内页通用 */
.ptitle{display:flex;align-items:center;margin:6px 0 18px;position:relative;height:30px}
.ptitle .back{position:absolute;left:0;color:var(--acc);font-size:15px;cursor:pointer;
  background:none;border:0;padding:4px 6px;font:inherit}
.ptitle b{flex:1;text-align:center;color:#fff;font-size:17px;font-weight:700}
.appgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:20px 6px;padding:2px 6px}
.app{text-align:center;cursor:pointer;background:none;border:0;color:inherit;font:inherit;padding:0}
.app i{display:flex;align-items:center;justify-content:center;width:58px;height:58px;margin:0 auto 7px;
  border-radius:16px;font-size:27px;font-style:normal;
  box-shadow:0 6px 14px rgba(0,0,0,.25),inset 0 1px 1px rgba(255,255,255,.35)}
.app span{font-size:11.5px;color:#e6e8ef}
.pcard{background:rgba(28,28,34,.72);border:1px solid rgba(255,255,255,.10);border-radius:22px;
  padding:16px;margin-bottom:14px}
.pcard h4{margin:0 0 8px;font-size:14px;color:#fff}
.pcard p{margin:0;font-size:12.5px;line-height:1.6;color:#9aa2b4}

/* 传音 */
.chatlist{display:flex;flex-direction:column;gap:9px;padding:2px 0 10px}
.msg{max-width:82%;padding:9px 12px;border-radius:16px;font-size:12.5px;line-height:1.55;
  white-space:pre-wrap;word-break:break-word}
.msg.her{align-self:flex-start;background:rgba(40,40,52,.92);color:#e9ebf3;border-bottom-left-radius:5px}
.msg.me{align-self:flex-end;background:linear-gradient(145deg,#7d6bf0,#5a3fbf);color:#fff;border-bottom-right-radius:5px}
.msg .tm{display:block;font-size:9.5px;opacity:.45;margin-top:3px}
#vrmt-phone .page.chat{display:flex;flex-direction:column}
#vrmt-phone .page.chat .chatlist{flex:1 1 auto;min-height:40px}
.chatbar{position:sticky;bottom:0;display:flex;gap:8px;padding:10px 0 4px;
  background:linear-gradient(to top,#0e0e14 72%,rgba(14,14,20,0))}
.chatbar input{flex:1;min-width:0;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);
  border-radius:999px;padding:10px 14px;font:inherit;font-size:12.5px;color:#fff;outline:none}
.chatbar button{border:0;border-radius:999px;padding:10px 16px;font:inherit;font-weight:600;
  font-size:12.5px;color:#fff;background:linear-gradient(145deg,#8a7bff,#5a3fbf);cursor:pointer}
/* 关闭后重新打开的小圆钮 */
#vrmt-pill{pointer-events:auto;position:fixed;right:12px;bottom:76px;z-index:10002;width:46px;height:46px;
  border-radius:50%;border:1px solid rgba(255,255,255,.18);color:#fff;font-size:19px;display:none;
  align-items:center;justify-content:center;background:rgba(20,20,30,.62);
  -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);cursor:pointer;
  box-shadow:0 6px 18px rgba(0,0,0,.35)}
#vrmt-root[data-off="1"] #vrmt-pill{display:flex}
#vrmt-root[data-off="1"] #vrmt-card,#vrmt-root[data-off="1"] #vrmt-phone{display:none!important}
#vrmt-root[data-off="1"] #vrmt-frame{display:none!important}
.statrow{display:flex;justify-content:space-between;align-items:baseline;font-size:12.5px;
  color:#9aa2b4;padding:5px 0;border-bottom:1px dashed rgba(255,255,255,.06)}
.statrow:last-child{border-bottom:0}
.statrow b{color:#fff;font-weight:600}
.pgobtn{display:block;width:100%;border:0;border-radius:16px;padding:13px;font:inherit;font-weight:700;
  color:#fff;cursor:pointer;background:linear-gradient(145deg,#8a7bff,#5a3fbf);
  box-shadow:0 8px 22px rgba(90,63,191,.45)}

/* 模型页浮层按钮 */
.md-float{position:absolute;left:16px;right:16px;bottom:100px;z-index:6;display:flex;
  justify-content:space-between;align-items:flex-end;gap:10px;pointer-events:none}
.md-float .who{pointer-events:none;font-size:11px;padding:3px 9px;border-radius:999px;
  color:#efeaff;background:rgba(20,16,38,.6);border:1px solid var(--line)}
.md-float .go{pointer-events:auto;border:0;border-radius:14px;padding:10px 16px;font:inherit;
  font-weight:600;font-size:13px;color:#fff;cursor:pointer;
  background:linear-gradient(145deg,#8a7bff,#5a3fbf);box-shadow:0 8px 20px rgba(90,63,191,.5)}
.md-float .go:active{transform:scale(.96)}

/* 舞台态关闭按钮 */
#vrmt-stage-close{pointer-events:auto;position:fixed;right:14px;top:calc(env(safe-area-inset-top) + 14px);
  z-index:10001;width:40px;height:40px;border-radius:50%;display:none;align-items:center;
  justify-content:center;border:1px solid rgba(255,255,255,.2);color:#fff;font-size:17px;
  background:rgba(12,14,20,.58);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
#vrmt-root[data-phase="stage"] #vrmt-stage-close{display:flex}

/* 她说的话 */
#vrmt-bubble{position:absolute;right:12px;bottom:432px;max-width:248px;z-index:7;
  background:rgba(20,20,28,.94);border:1px solid rgba(255,255,255,.14);border-radius:14px;
  padding:9px 12px;font-size:12.5px;line-height:1.55;color:#e9eaf0;
  opacity:0;transform:translateY(6px);transition:.26s;pointer-events:none;
  box-shadow:0 10px 24px rgba(0,0,0,.45)}
#vrmt-bubble.on{opacity:1;transform:none}
#vrmt-root[data-phase="phone"] #vrmt-bubble{right:auto;left:50%;bottom:auto;top:96px;
  transform:translateX(-50%) translateY(6px);max-width:300px}
#vrmt-root[data-phase="phone"] #vrmt-bubble.on{transform:translateX(-50%)}
#vrmt-root[data-phase="stage"] #vrmt-bubble{display:none}

/* 提示条 */
#vrmt-toast{position:fixed;left:50%;bottom:104px;transform:translateX(-50%) translateY(10px);
  z-index:10002;background:rgba(18,20,28,.92);color:#e9eaf0;font-size:12.5px;
  padding:9px 15px;border-radius:12px;border:1px solid rgba(255,255,255,.12);
  opacity:0;transition:.25s;pointer-events:none;max-width:80vw;text-align:center}
#vrmt-toast.on{opacity:1;transform:translateX(-50%) translateY(0)}
`;
    (D.head || D.body).appendChild(s);
    styleDone = true;
}

/* ============================== 骨架 ============================== */

function el(tag, attrs = {}, text = '') {
    const n = D.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text) n.textContent = text;
    return n;
}

function build() {
    const root = el('div', { id: 'vrmt-root', 'data-phase': 'card' });

    frame = el('iframe', {
        id: 'vrmt-frame',
        title: '看板娘',
        allow: 'autoplay; fullscreen',
        referrerpolicy: 'no-referrer',
    });
    const ui = el('div', { id: 'vrmt-ui' });

    // ---- 卡片 ----
    const card = el('div', { id: 'vrmt-card' });
    card.innerHTML = `
      <div class="bezel"><div class="screen"></div></div>
      <div class="notch"></div>
      <div class="sbar"><span class="clk">--:--</span><span>◐</span></div>
      <div class="foot"><span class="nm">${S.modelName || '看板娘'}</span><button class="exp" title="打开手机">⛶</button></div>
      <div class="home"></div>
      <div class="hit" title="打开手机"></div>`;
    card.querySelector('.hit').addEventListener('click', () => openPhone('model'));
    card.querySelector('.exp').addEventListener('click', (e) => { e.stopPropagation(); openPhone('model'); });

    // ---- 手机 ----
    const phone = el('div', { id: 'vrmt-phone' });
    phone.innerHTML = `
      <div class="bezel">
        <div class="inner">
          <div class="status"><span class="clk">--:--</span><span>◐ ▮</span></div>
          <div class="island"></div>
          <div class="slot"></div>
          <div class="page" id="vrmt-page"></div>
          <div class="dock">
            <button data-nav="home" title="桌面"><i style="background:linear-gradient(160deg,#8a7bff,#5a3fbf)">🏠</i></button>
            <button data-nav="model" title="模型"><i style="background:linear-gradient(160deg,#34C759,#1d9c46)">🪞</i></button>
            <button data-nav="close" title="收起"><i style="background:linear-gradient(160deg,#FF6A6A,#d13b3b)">✕</i></button>
          </div>
        </div>
      </div>`;
    // 关闭后重新打开
    const pill = el('button', { id: 'vrmt-pill', title: '重新打开看板娘' });
    pill.textContent = '🫧';
    pill.addEventListener('click', () => { startup(); });
    ui.appendChild(pill);

    phone.querySelectorAll('[data-nav]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const t = btn.dataset.nav;
            if (t === 'close') closePhone();
            else if (t === 'model') openPhone('model');
            else renderPage(t);
        });
    });

    const closeStage = el('button', { id: 'vrmt-stage-close', title: '回到手机' }, '✕');
    closeStage.addEventListener('click', closeStageView);

    const bubble = el('div', { id: 'vrmt-bubble' });
    const toast = el('div', { id: 'vrmt-toast' });

    ui.append(card, phone);
    root.append(frame, ui, bubble, closeStage, toast);
    D.body.appendChild(root);

    // iframe 里 WebGL 上下文丢了（手机显存不足）→ 退回手机页，别把整页拖死
    window.addEventListener('message', (ev) => {
        const d = ev.data || {};
        if (d.vrmt === 'ctxlost' && S.phase === 'stage') {
            setPhase('phone', 'model');
            toast('手机显存不够，已退回手机');
        }
    });

    // 出啥错都留个痕迹，手机上没法开控制台，靠设置页那一行排错
    window.addEventListener('error', (ev) => {
        S.lastErr = String((ev && (ev.message || ev.error)) || '');
        try { toast('插件出错：' + S.lastErr.slice(0, 60)); } catch (e) {}
    });
    window.addEventListener('unhandledrejection', (ev) => {
        const r = ev && ev.reason;
        S.lastErr = 'promise: ' + String((r && (r.message || r)) || '');
    });

    startClock();
}

/* ============================== 相位 / 布局 ============================== */

let ourPushes = 0;   // 我们压入的历史条数
let suppress = 0;    // 自己触发的 back，对应的 popstate 要忽略

function push() { try { HOST.history.pushState({ vrmt: 1 }, ''); ourPushes++; } catch (e) {} }
function back() { if (ourPushes > 0) { ourPushes--; suppress++; try { HOST.history.back(); } catch (e) {} } }

// 所有相位切换都走这里，保证渲染/沉浸/帧率看门狗不会漏
function setPhase(phase, page) {
    S.phase = phase;
    if (page) S.page = page;
    renderPhase();
    if (phase === 'phone') { renderPage(S.page); api('setImmersive', false); }
    if (phase === 'stage') { api('setImmersive', true); api('setRoom', S.room); startFpsWatch(); }
    if (phase === 'card') stopFpsWatch();
    layout();
}

function openPhone(page) {
    api('unlockAudio');                 // 必须在用户点击里调，手机浏览器才允许出声
    if (S.phase === 'card') push();
    setPhase('phone', page || 'home');
}

function closePhone() { setPhase('card'); back(); }

function openStage() {
    api('unlockAudio');
    if (S.phase !== 'stage') push();
    setPhase('stage', 'model');
}

function closeStageView() { setPhase('phone', 'model'); back(); }

function renderPhase() {
    const root = $('vrmt-root');
    if (!root) return;
    root.dataset.phase = S.phase;
    const card = $('vrmt-card');
    const phone = $('vrmt-phone');
    if (card) card.classList.toggle('off', S.phase !== 'card');
    if (phone) phone.classList.toggle('on', S.phase === 'phone' || S.phase === 'stage');
    if (phone) phone.style.opacity = S.phase === 'stage' ? '0' : '';
    if (phone) phone.style.pointerEvents = S.phase === 'stage' ? 'none' : '';
}

// iframe 摆位：永远从「占位元素」的实际矩形取坐标
function rectToFrame(r) {
    if (!frame) return;
    frame.style.left = r.left + 'px';
    frame.style.top = r.top + 'px';
    frame.style.width = r.width + 'px';
    frame.style.height = r.height + 'px';
}

function layout() {
    if (!frame) return;
    if (S.phase === 'stage') {
        frame.style.borderRadius = '0';
        rectToFrame({ left: 0, top: 0, width: HOST.innerWidth, height: HOST.innerHeight });
        return;
    }
    if (S.phase === 'phone') {
        const slot = $('vrmt-phone')?.querySelector('.slot');
        if (!slot) return;
        frame.style.borderRadius = '0 0 44px 44px';
        rectToFrame(slot.getBoundingClientRect());
        return;
    }
    const scr = $('vrmt-card')?.querySelector('.screen');
    if (!scr) return;
    frame.style.borderRadius = '26px';
    rectToFrame(scr.getBoundingClientRect());
}

/* ============================== 手机内页 ============================== */

function renderPage(page) {
    S.page = page;
    const box = $('vrmt-page');
    if (!box) return;
    box.className = 'page' + (page === 'model' ? ' model' : '') + (page === 'message' ? ' chat' : '');
    if (page === 'profile') { const st = api('stats'); if (st) S.stats = st; }
    if (page === 'settings') { const vi = api('voiceInfo'); if (vi) S.voiceInfo = vi; }
    const map = { home: pageHome, model: pageModel, message: pageMessage, profile: pageProfile, settings: pageSettings };
    box.innerHTML = (map[page] || pageHome)();
    box.scrollTop = page === 'message' ? box.scrollHeight : 0;
    box.querySelectorAll('[data-act]').forEach((b) => {
        b.addEventListener('click', () => {
            const a = b.dataset.act;
            if (a === 'stage') openStage();
            else if (a === 'home') renderPage('home');
            else if (a === 'model') renderPage('model');
            else if (a === 'message') renderPage('message');
            else if (a === 'send') sendFromPage();
            else if (a === 'profile') renderPage('profile');
            else if (a === 'settings') renderPage('settings');
            else if (a === 'toggle-room') toggleRoom();
            else if (a === 'toggle-card') toggleCard();
            else if (a === 'toggle-voice') toggleVoice();
            else if (a === 'try-voice') tryVoice();
            else if (a === 'voice') pickVoice(b.dataset.v);
            else if (a === 'shutdown') shutdown();
        });
    });
}

function pageHome() {
    const apps = [
        ['model', '🪞', '模型', 'linear-gradient(160deg,#A88BEB,#8B6FE0)'],
        ['message', '✉️', '传音', 'linear-gradient(160deg,#FF9A8B,#FF6A88)'],
        ['profile', '📇', '档案', 'linear-gradient(160deg,#4FACFE,#00C6FB)'],
        ['settings', '⚙️', '设置', 'linear-gradient(160deg,#B0B7C3,#8A94A6)'],
    ];
    const grid = apps.map((a) => `
      <button class="app" data-act="${a[0]}">
        <i style="background:${a[3]}">${a[1]}</i><span>${a[2]}</span></button>`).join('');
    return `
      <div class="pcard">
        <h4>${S.modelName || '看板娘'}</h4>
        <p>🪞 看模型预览，✉️ 翻聊天记录，📇 看她现在什么样；想进完整舞台（带房间、能跳舞）就点模型页下方的按钮。</p>
      </div>
      <div class="appgrid">${grid}</div>
      <div class="pcard" style="margin-top:18px">
        <h4>状态</h4>
        <p>渲染 ${S.fps ? S.fps.toFixed(0) + ' 帧/秒' : '—'} · 房间 ${S.room ? '开' : '关'} · 引擎 ${VERSION}</p>
        ${S.lastErr ? `<p style="color:#FF9F9F">上次错误：${String(S.lastErr).slice(0,120)}</p>` : ''}
      </div>`;
}

function pageModel() {
    return `
      <div class="md-float">
        <span class="who">${S.modelName || '看板娘'}</span>
        <button class="go" data-act="stage">进入舞台 ⤢</button>
      </div>`;
}

function pageProfile() {
    const st = S.stats || {};
    const fps = Number(st.fps || S.fps || 0);
    return `
      <div class="ptitle"><button class="back" data-act="home">‹ 桌面</button><b>档案</b></div>
      <div class="pcard">
        <h4>${esc(S.modelName || '看板娘')}</h4>
        <p>${esc(st.title || '')}${st.title ? '<br>' : ''}${esc(S.modelUrl || '')}</p>
      </div>
      <div class="pcard">
        <div class="statrow"><span>表情</span><b>${st.exprs != null ? st.exprs + ' 个' : '—'}</b></div>
        <div class="statrow"><span>动作 / 舞蹈</span><b>${st.acts != null ? st.acts + ' 个' : '—'}</b></div>
        <div class="statrow"><span>当前情绪</span><b>${esc(S.emotion || '平静')}</b></div>
        <div class="statrow"><span>语音</span><b>${S.voice ? '开' : '关'}${S.voiceInfo && S.voiceInfo.running ? ' · 已就绪' : ''}</b></div>
        <div class="statrow"><span>渲染</span><b>${fps ? fps.toFixed(0) + ' 帧/秒' : '—'}</b></div>
      </div>
      <div class="pcard">
        <h4>最近一句</h4>
        <p>${esc(S.lastMessage || '还没说话')}</p>
      </div>
      <button class="pgobtn" data-act="stage">去舞台看她 ⤢</button>`;
}

function pageMessage() {
    const rows = S.log.length
        ? S.log.map((m) => `
        <div class="msg ${m.me ? 'me' : 'her'}">${esc(m.text)}<span class="tm">${clockOf(m.t)}</span></div>`).join('')
        : '<div class="pcard"><p>还没有消息。她说话时这里自动记下来，你也可以在下面直接发一句。</p></div>';
    return `
      <div class="ptitle"><button class="back" data-act="home">‹ 桌面</button><b>传音</b></div>
      <div class="chatlist" id="vrmt-chat">${rows}</div>
      <div class="chatbar">
        <input id="vrmt-say" placeholder="说点什么…" autocomplete="off">
        <button data-act="send">发送</button>
      </div>`;
}

function pageSettings() {
    return `
      <div class="ptitle"><button class="back" data-act="home">‹ 桌面</button><b>设置</b></div>
      <div class="pcard">
        <h4>舞台房间</h4>
        <p>进舞台时默认开房间；低于 20 帧会自动关掉，省得卡成幻灯片。${LOW_MEM ? '（你这台手机会默认关着，进舞台更稳）' : ''}</p>
        <button data-act="toggle-room" style="margin-top:10px;border:0;border-radius:12px;padding:9px 14px;
          font:inherit;font-weight:600;background:${S.room ? '#34C759' : '#3a3f4d'};color:#fff;cursor:pointer">
          房间 ${S.room ? '开' : '关'}</button>
      </div>
      <div class="pcard">
        <h4>右下角卡片</h4>
        <p>关掉后只能从手机里看模型；下次打开酒馆恢复显示。</p>
        <button data-act="toggle-card" style="margin-top:10px;border:0;border-radius:12px;padding:9px 14px;
          font:inherit;font-weight:600;background:${S.cardHidden ? '#3a3f4d' : '#34C759'};color:#fff;cursor:pointer">
          卡片 ${S.cardHidden ? '关' : '开'}</button>
      </div>
      <div class="pcard">
        <h4>语音</h4>
        <p>她把消息念出来，口型跟着音频动。走本机 TTS（默认 127.0.0.1:8777），连不上自动退回系统语音。</p>
        <div style="display:flex;gap:8px;margin-top:10px">
          <button data-act="toggle-voice" style="flex:1;border:0;border-radius:12px;padding:9px 14px;
            font:inherit;font-weight:600;background:${S.voice ? '#34C759' : '#3a3f4d'};color:#fff;cursor:pointer">
            念出来 ${S.voice ? '开' : '关'}</button>
          <button data-act="try-voice" style="border:0;border-radius:12px;padding:9px 14px;
            font:inherit;font-weight:600;background:#3a3f4d;color:#fff;cursor:pointer">试听</button>
        </div>
        <p style="margin-top:8px">TTS 地址：${esc((S.voiceInfo && S.voiceInfo.base) || '—')}</p>
        <p style="margin-top:10px">音色</p>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">
          ${VOICES.map((v) => `<button data-act="voice" data-v="${v.id}"
            style="border:0;border-radius:11px;padding:8px 12px;font:inherit;font-size:12px;cursor:pointer;
            color:#fff;background:${(S.voiceInfo && S.voiceInfo.voice) === v.id ? '#34C759' : '#3a3f4d'}">${v.label}</button>`).join('')}
        </div>
        <p style="margin-top:8px;font-size:11.5px">离线音色不用联网，装不装 TTS 服务都能出声。</p>
      </div>
      <div class="pcard">
        <h4>传音</h4>
        <p>聊天记录只存在这台手机的这段会话里，刷新就清空。真正的历史在酒馆自己的聊天里。</p>
      </div>
      <div class="pcard">
        <h4>关掉她</h4>
        <p>彻底停掉渲染，省电省内存。右下角会留一个小圆钮，点它再打开。刷新页面不会自己回来。</p>
        <button data-act="shutdown" style="margin-top:10px;border:0;border-radius:12px;padding:9px 14px;
          font:inherit;font-weight:600;background:#d13b3b;color:#fff;cursor:pointer">关闭看板娘</button>
      </div>
      <div class="pcard"><h4>引擎</h4><p>v${VERSION} · ${S.coreUrl || '未找到主程序'}</p></div>`;
}

const VOICES = [
    { id: 'zh-CN-XiaoxiaoNeural', label: '晓晓（在线）' },
    { id: 'zh-CN-XiaoyiNeural', label: '晓伊（在线）' },
    { id: 'zh-CN-YunxiNeural', label: '云希（在线·男）' },
    { id: 'piper:zh_CN-huayan-medium', label: '花颜（离线）' },
];

const esc = (x) => String(x == null ? '' : x)
    .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clockOf = (t) => { const d = new Date(t || Date.now());
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); };

// 往酒馆聊天里发一句话（找到输入框→写值→点发送）
function hostSend(text) {
    try {
        const doc = HOST.document;
        const ta = doc.querySelector('#send_textarea');
        const btn = doc.querySelector('#send_but');
        if (!ta || !btn) return false;
        ta.focus();
        ta.value = text;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        btn.click();
        return true;
    } catch (e) { return false; }
}

function sendFromPage() {
    const inp = $('vrmt-say');
    if (!inp) return;
    const t = String(inp.value || '').trim();
    if (!t) return;
    inp.value = '';
    S.log.push({ me: true, text: t, t: Date.now() });
    if (!hostSend(t)) toast('不在酒馆里，这句没发出去');
    renderPage('message');
}

/* ============================== 与 iframe 通信 ============================== */

function api(name, arg) {
    const w = frame && frame.contentWindow;
    if (!w) return undefined;
    try {
        const v = w.__vrmViewer;
        if (v && typeof v[name] === 'function') return v[name](arg);
    } catch (e) { /* 跨源或未就绪 */ }
    return undefined;
}

function post(msg) {
    const w = frame && frame.contentWindow;
    if (!w) return;
    try { w.postMessage({ v: 1, id: String(Date.now()), ...msg }, '*'); } catch (e) {}
}


/* ============================== 宿主消息桥 ============================== */

const TAG_EMO = /\[(?:情绪|心情)[:：]\s*([^\]]{1,10})\]/;
const TAG_ACT = /\[(?:动作|motion)[:：]\s*([^\]]{1,14})\]/i;

let bubbleTimer = null;
function showBubble(text) {
    const b = $('vrmt-bubble');
    if (!b) return;
    const t = String(text).replace(/\s+\n/g, '\n').trim();
    b.textContent = t.length > 140 ? t.slice(0, 138) + '…' : t;
    b.classList.add('on');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => b.classList.remove('on'), 7000);
}

// 宿主每来一条角色消息 → 剥标签 → 表情 + 一次性动作 + 气泡
export function pushMessage(text) {
    if (!text) return;
    let t = String(text);
    const emo = (t.match(TAG_EMO) || [])[1];
    const act = (t.match(TAG_ACT) || [])[1];
    t = t.replace(/\[(?:情绪|心情|动作|motion|换装)[:：][^\]]*\]/gi, '').trim();
    if (emo) api('setExpression', emo.trim());
    if (act) api('playAction', act.trim());
    if (t) showBubble(t);
    if (t && S.voice) api('speak', t);
    S.lastMessage = t;
    S.emotion = emo || S.emotion;
}

// 只读宿主 DOM（比挂钩子稳，酒馆换版本也不容易坏）：只处理新增的消息
let seenMes = -1;
function watchHostChat() {
    setInterval(() => {
        try {
            const nodes = HOST.document.querySelectorAll('#chat .mes');
            if (seenMes < 0) { seenMes = nodes.length; return; }   // 首帧只记基线，不回放历史
            if (nodes.length < seenMes) seenMes = 0;                // 清过屏
            let added = 0;
            for (let i = seenMes; i < nodes.length; i++) {
                const el = nodes[i];
                const body = el.querySelector('.mes_text');
                const t = body ? (body.innerText || '').trim() : '';
                if (!t) continue;
                const me = el.classList.contains('is_user');
                S.log.push({ me, text: t, t: Date.now() });
                added++;
                if (!me) pushMessage(t);
            }
            if (S.log.length > 120) S.log.splice(0, S.log.length - 120);
            seenMes = nodes.length;
            if (added && S.phase === 'phone' && S.page === 'message') renderPage('message');
        } catch (e) { /* 不在酒馆里 */ }
    }, 900);
}

/* ============================== 帧率看门狗 ============================== */

function startFpsWatch() {
    stopFpsWatch();
    let warm = 0;
    fpsTimer = setInterval(() => {
        const f = Number(api('fps') || 0);
        if (f > 0) S.fps = f;
        warm++;
        // 预热两轮再判断，别把加载抖动当低帧
        if (warm > 2 && S.phase === 'stage' && S.room && !S.roomOff && f > 0 && f < 20) {
            S.room = false;
            S.roomOff = true;
            api('setRoom', false);
            toast('帧率 ' + f.toFixed(0) + '/秒，已自动关掉房间');
        }
    }, 2000);
}
function stopFpsWatch() { if (fpsTimer) clearInterval(fpsTimer); fpsTimer = null; }

function toggleRoom() {
    S.room = !S.room;
    S.roomOff = false;
    api('setRoom', S.room);
    renderPage('settings');
}

function toggleVoice() {
    S.voice = !S.voice;
    try { localStorage.setItem('vrmt_voice', S.voice ? '1' : '0'); } catch (e) {}
    if (S.voice) api('unlockAudio');
    renderPage('settings');
}

function pickVoice(v) {
    if (!v) return;
    api('setVoice', v);
    const vi = api('voiceInfo'); if (vi) S.voiceInfo = vi;
    toast('音色：' + ((VOICES.find((x) => x.id === v) || {}).label || v));
    renderPage('settings');
}

function tryVoice() {
    api('unlockAudio');
    const r = api('speak', '你好呀，我是' + (S.modelName || '看板娘') + '。这样说话你能听见吗？');
    const info = api('voiceInfo');
    if (info) S.voiceInfo = info;
    toast(r ? '正在念…' : '主程序没接上');
    renderPage('settings');
}

function toggleCard() {
    S.cardHidden = !S.cardHidden;
    const c = $('vrmt-card');
    if (c) c.style.display = S.cardHidden ? 'none' : '';
    if (S.cardHidden && S.phase === 'card') openPhone('home');
    renderPage('settings');
}

/* ============================== 杂项 ============================== */

function startClock() {
    const up = () => {
        const n = new Date();
        const t = ('0' + n.getHours()).slice(-2) + ':' + ('0' + n.getMinutes()).slice(-2);
        D.querySelectorAll('#vrmt-root .clk').forEach((e) => { e.textContent = t; });
    };
    up();
    setInterval(up, 15000);
}

let toastTimer = null;
function toast(msg) {
    const t = $('vrmt-toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
}

/* ============================== 启动 ============================== */

async function pickCoreUrl() {
    for (const url of CORE_CANDIDATES) {
        const abs = new URL(url.replace(/^\//, ''), originBase).href;
        try {
            const r = await fetch(abs, { method: 'HEAD' });
            if (r.ok) return abs;
        } catch (e) { /* 继续试下一个 */ }
    }
    return null;
}

// 加载主程序（关闭后重新打开也走这里）
async function bootCore() {
    if (!frame) return;
    if (!S.coreUrl) S.coreUrl = await pickCoreUrl();
    if (!S.coreUrl) {
        $('vrmt-toast') && toast('缺少主程序：把 vrm-core.html 放到 assets/vrm/ 下');
        frame.style.display = 'none';
        return;
    }
    frame.style.display = '';
    S.ready = false;
    // 主程序不会自己选模型，必须显式给一个；换模型改这里或 settings 里的 modelUrl
    const model = S.modelUrl || 'vrm/aliechka.vrm';
    const qs = 'vrm=' + encodeURIComponent(model) + '&mini=1&v=' + VERSION + '&r=' + Date.now();
    frame.src = S.coreUrl + (S.coreUrl.includes('?') ? '&' : '?') + qs;
    setTimeout(() => { if (S.phase === 'card') layout(); }, 300);
}

// 手动关掉：停渲染、撤 iframe，只留右下角小圆钮
export function shutdown() {
    S.off = true;
    try { localStorage.setItem('vrmt_off', '1'); } catch (e) {}
    stopFpsWatch();
    setPhase('card');
    const root = $('vrmt-root');
    if (root) root.dataset.off = '1';
    S.ready = false;
    try { HOST.history.replaceState(null, ''); ourPushes = 0; suppress = 0; } catch (e) {}
    ['vrmt-card', 'vrmt-phone'].forEach((id) => { const e = $(id); if (e) { e.style.visibility = 'hidden'; e.style.display = 'none'; } });
    if (frame) {
        try { frame.src = 'about:blank'; } catch (e) {}
        frame.style.display = 'none';
    }
    // 把页面内容也清掉：某些 WebView 会留着透明元素的上一帧（残影）
    const pg = $('vrmt-page');
    if (pg) pg.innerHTML = '';
    S.page = 'home';
    toast('看板娘已关闭 · 点右下角圆钮重新打开');
    console.log('[vrm-tavern] closed');
}

// 重新打开
export async function startup() {
    S.off = false;
    try { localStorage.setItem('vrmt_off', '0'); } catch (e) {}
    const root = $('vrmt-root');
    if (root) root.dataset.off = '0';
    ['vrmt-card', 'vrmt-phone'].forEach((id) => { const e = $(id); if (e) { e.style.display = ''; } });
    S.phase = 'card';
    await bootCore();
    setPhase('card');
    // 强制重绘一层，免得 WebView 留下关闭前那一帧的残影
    ['vrmt-phone', 'vrmt-card'].forEach((id) => {
        const e = $(id);
        if (!e) return;
        e.style.opacity = '';
        e.getBoundingClientRect();
    });
    layout();
    ['vrmt-card', 'vrmt-phone'].forEach((id) => {
        const e = $(id);
        if (e) requestAnimationFrame(() => { e.style.visibility = ''; });
    });
    toast('看板娘回来了');
}

export async function init() {
    if ($('vrmt-root')) return;
    injectStyle();
    S.cardHidden = false;
    try { if (localStorage.getItem('vrmt_voice') === '0') S.voice = false; } catch (e) {}
    try { if (localStorage.getItem('vrmt_off') === '1') S.off = true; } catch (e) {}
    S.modelName = 'アリエチカ';
    build();
    layout();

    if (S.off) {
        const root = $('vrmt-root');
        if (root) root.dataset.off = '1';
        if (frame) { frame.style.display = 'none'; try { frame.src = 'about:blank'; } catch (e) {} }
        console.log('[vrm-tavern] 上次被手动关闭，点右下角圆钮打开');
        HOST.addEventListener('resize', layout);
        return;
    }

    await bootCore();

    frame.addEventListener('load', () => {
        S.ready = true;
        setTimeout(() => {
            layout();
            api('goView', 'half');
            if (S.phase === 'stage') api('setImmersive', true);
        }, 300);
    });

    HOST.addEventListener('resize', layout);
    watchHostChat();
    HOST.addEventListener('popstate', () => {
        if (suppress > 0) { suppress--; return; }
        ourPushes = Math.max(0, ourPushes - 1);
        if (S.phase === 'stage') setPhase('phone', 'model');
        else if (S.phase === 'phone') setPhase('card');
    });

    console.log(`[vrm-tavern] shell ${VERSION} → ${S.coreUrl}`);
}
