var VRMTavern=(()=>{var I=Object.defineProperty;var V=Object.getOwnPropertyDescriptor;var X=Object.getOwnPropertyNames;var W=Object.prototype.hasOwnProperty;var Y=(t,e)=>{for(var r in e)I(t,r,{get:e[r],enumerable:!0})},G=(t,e,r,n)=>{if(e&&typeof e=="object"||typeof e=="function")for(let i of X(e))!W.call(t,i)&&i!==r&&I(t,i,{get:()=>e[i],enumerable:!(n=V(e,i))||n.enumerable});return t};var J=t=>G(I({},"__esModule",{value:!0}),t);var At={};Y(At,{init:()=>It,pushMessage:()=>q,shutdown:()=>O,startup:()=>P,state:()=>j});var Lt={},S="0.3.14",p=(()=>{try{let t=window.parent;if(t&&t!==window&&t.document&&t.document.body)return t}catch{}return window})(),m=p.document,K=(()=>{try{return p.location.origin+"/"}catch{return"/"}})(),Q=170,Z=344,tt=366,et=760,F=(()=>{try{return new URL("../",Lt.url).href}catch{return null}})(),ot=[...F?[F+"assets/vrm-core.html"]:[],"assets/vrm-core.html","/assets/vrm/core.html","/assets/vrm-core.html","/assets/vrm/web/vrm-core.html","/vrm-core.html"],M=(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4,j={coreUrl:null,ready:!1,phase:"card",page:"home",fps:0,room:!M,roomOff:!1,lastMessage:null,emotion:"",modelUrl:"vrm/aliechka.vrm",stats:null,lastErr:"",log:[],voice:!0,off:!1},o=j,a=null,A=!1,z=null,d=t=>m.getElementById(t);function rt(){if(A||m.getElementById("vrmt-style")){A=!0;return}let t=m.createElement("style");t.id="vrmt-style",t.textContent=`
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

/* ---------- \u5361\u7247\u6001 ---------- */
#vrmt-card{position:absolute;right:12px;bottom:76px;width:${Q}px;height:${Z}px;
  transition:opacity .25s,transform .25s;transform-origin:bottom right}
#vrmt-card.off{opacity:0;transform:scale(.9);pointer-events:none}
/* \u673A\u8EAB\u53EA\u753B\u63CF\u8FB9\uFF0C\u4E0D\u586B\u5E95\uFF1A\u5E95\u4E0B\u7684 iframe \u8981\u900F\u51FA\u6765 */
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

/* ---------- \u624B\u673A\u6001 ---------- */
#vrmt-phone{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.94);
  width:${tt}px;height:${et}px;max-width:96vw;max-height:calc(100dvh - 20px);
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

/* \u624B\u673A\u5185\u9875\u901A\u7528 */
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

/* \u4F20\u97F3 */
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
/* \u5173\u95ED\u540E\u91CD\u65B0\u6253\u5F00\u7684\u5C0F\u5706\u94AE */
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

/* \u6A21\u578B\u9875\u6D6E\u5C42\u6309\u94AE */
.md-float{position:absolute;left:16px;right:16px;bottom:100px;z-index:6;display:flex;
  justify-content:space-between;align-items:flex-end;gap:10px;pointer-events:none}
.md-float .who{pointer-events:none;font-size:11px;padding:3px 9px;border-radius:999px;
  color:#efeaff;background:rgba(20,16,38,.6);border:1px solid var(--line)}
.md-float .go{pointer-events:auto;border:0;border-radius:14px;padding:10px 16px;font:inherit;
  font-weight:600;font-size:13px;color:#fff;cursor:pointer;
  background:linear-gradient(145deg,#8a7bff,#5a3fbf);box-shadow:0 8px 20px rgba(90,63,191,.5)}
.md-float .go:active{transform:scale(.96)}

/* \u821E\u53F0\u6001\u5173\u95ED\u6309\u94AE */
#vrmt-stage-close{pointer-events:auto;position:fixed;right:14px;top:calc(env(safe-area-inset-top) + 14px);
  z-index:10001;width:40px;height:40px;border-radius:50%;display:none;align-items:center;
  justify-content:center;border:1px solid rgba(255,255,255,.2);color:#fff;font-size:17px;
  background:rgba(12,14,20,.58);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
#vrmt-root[data-phase="stage"] #vrmt-stage-close{display:flex}

/* \u5979\u8BF4\u7684\u8BDD */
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

/* \u63D0\u793A\u6761 */
#vrmt-toast{position:fixed;left:50%;bottom:104px;transform:translateX(-50%) translateY(10px);
  z-index:10002;background:rgba(18,20,28,.92);color:#e9eaf0;font-size:12.5px;
  padding:9px 15px;border-radius:12px;border:1px solid rgba(255,255,255,.12);
  opacity:0;transition:.25s;pointer-events:none;max-width:80vw;text-align:center}
#vrmt-toast.on{opacity:1;transform:translateX(-50%) translateY(0)}
`,(m.head||m.body).appendChild(t),A=!0}function u(t,e={},r=""){let n=m.createElement(t);for(let[i,g]of Object.entries(e))n.setAttribute(i,g);return r&&(n.textContent=r),n}function nt(){let t=u("div",{id:"vrmt-root","data-phase":"card"});a=u("iframe",{id:"vrmt-frame",title:"\u770B\u677F\u5A18",allow:"autoplay; fullscreen",referrerpolicy:"no-referrer"});let e=u("div",{id:"vrmt-ui"}),r=u("div",{id:"vrmt-card"});r.innerHTML=`
      <div class="bezel"><div class="screen"></div></div>
      <div class="notch"></div>
      <div class="sbar"><span class="clk">--:--</span><span>\u25D0</span></div>
      <div class="foot"><span class="nm">${o.modelName||"\u770B\u677F\u5A18"}</span><button class="exp" title="\u6253\u5F00\u624B\u673A">\u26F6</button></div>
      <div class="home"></div>
      <div class="hit" title="\u6253\u5F00\u624B\u673A"></div>`,r.querySelector(".hit").addEventListener("click",()=>$("model")),r.querySelector(".exp").addEventListener("click",c=>{c.stopPropagation(),$("model")});let n=u("div",{id:"vrmt-phone"});n.innerHTML=`
      <div class="bezel">
        <div class="inner">
          <div class="status"><span class="clk">--:--</span><span>\u25D0 \u25AE</span></div>
          <div class="island"></div>
          <div class="slot"></div>
          <div class="page" id="vrmt-page"></div>
          <div class="dock">
            <button data-nav="home" title="\u684C\u9762"><i style="background:linear-gradient(160deg,#8a7bff,#5a3fbf)">\u{1F3E0}</i></button>
            <button data-nav="model" title="\u6A21\u578B"><i style="background:linear-gradient(160deg,#34C759,#1d9c46)">\u{1FA9E}</i></button>
            <button data-nav="close" title="\u6536\u8D77"><i style="background:linear-gradient(160deg,#FF6A6A,#d13b3b)">\u2715</i></button>
          </div>
        </div>
      </div>`;let i=u("button",{id:"vrmt-pill",title:"\u91CD\u65B0\u6253\u5F00\u770B\u677F\u5A18"});i.textContent="\u{1FAE7}",i.addEventListener("click",()=>{P()}),e.appendChild(i),n.querySelectorAll("[data-nav]").forEach(c=>{c.addEventListener("click",()=>{let f=c.dataset.nav;f==="close"?it():f==="model"?$("model"):l(f)})});let g=u("button",{id:"vrmt-stage-close",title:"\u56DE\u5230\u624B\u673A"},"\u2715");g.addEventListener("click",st);let k=u("div",{id:"vrmt-bubble"}),C=u("div",{id:"vrmt-toast"});e.append(r,n),t.append(a,e,k,g,C),m.body.appendChild(t),window.addEventListener("message",c=>{(c.data||{}).vrmt==="ctxlost"&&o.phase==="stage"&&(b("phone","model"),C("\u624B\u673A\u663E\u5B58\u4E0D\u591F\uFF0C\u5DF2\u9000\u56DE\u624B\u673A"))}),window.addEventListener("error",c=>{o.lastErr=String(c&&(c.message||c.error)||"");try{C("\u63D2\u4EF6\u51FA\u9519\uFF1A"+o.lastErr.slice(0,60))}catch{}}),window.addEventListener("unhandledrejection",c=>{let f=c&&c.reason;o.lastErr="promise: "+String(f&&(f.message||f)||"")}),St()}var w=0,E=0;function R(){try{p.history.pushState({vrmt:1},""),w++}catch{}}function B(){if(w>0){w--,E++;try{p.history.back()}catch{}}}function b(t,e){o.phase=t,e&&(o.page=e),dt(),t==="phone"&&(l(o.page),s("setImmersive",!1)),t==="stage"&&(s("setImmersive",!0),s("setRoom",o.room),yt()),t==="card"&&T(),x()}function $(t){s("unlockAudio"),o.phase==="card"&&R(),b("phone",t||"home")}function it(){b("card"),B()}function at(){s("unlockAudio"),o.phase!=="stage"&&R(),b("stage","model")}function st(){b("phone","model"),B()}function dt(){let t=d("vrmt-root");if(!t)return;t.dataset.phase=o.phase;let e=d("vrmt-card"),r=d("vrmt-phone");e&&e.classList.toggle("off",o.phase!=="card"),r&&r.classList.toggle("on",o.phase==="phone"||o.phase==="stage"),r&&(r.style.opacity=o.phase==="stage"?"0":""),r&&(r.style.pointerEvents=o.phase==="stage"?"none":"")}function L(t){a&&(a.style.left=t.left+"px",a.style.top=t.top+"px",a.style.width=t.width+"px",a.style.height=t.height+"px")}function x(){if(!a)return;if(o.phase==="stage"){a.style.borderRadius="0",L({left:0,top:0,width:p.innerWidth,height:p.innerHeight});return}if(o.phase==="phone"){let e=d("vrmt-phone")?.querySelector(".slot");if(!e)return;a.style.borderRadius="0 0 44px 44px",L(e.getBoundingClientRect());return}let t=d("vrmt-card")?.querySelector(".screen");t&&(a.style.borderRadius="26px",L(t.getBoundingClientRect()))}function l(t){o.page=t;let e=d("vrmt-page");if(!e)return;if(e.className="page"+(t==="model"?" model":"")+(t==="message"?" chat":""),t==="profile"){let n=s("stats");n&&(o.stats=n)}if(t==="settings"){let n=s("voiceInfo");n&&(o.voiceInfo=n)}let r={home:H,model:lt,message:pt,profile:ct,settings:ft};e.innerHTML=(r[t]||H)(),e.scrollTop=t==="message"?e.scrollHeight:0,e.querySelectorAll("[data-act]").forEach(n=>{n.addEventListener("click",()=>{let i=n.dataset.act;i==="stage"?at():i==="home"?l("home"):i==="model"?l("model"):i==="message"?l("message"):i==="send"?gt():i==="profile"?l("profile"):i==="settings"?l("settings"):i==="toggle-room"?wt():i==="toggle-card"?Et():i==="toggle-voice"?kt():i==="try-voice"?$t():i==="voice"?zt(n.dataset.v):i==="shutdown"&&O()})})}function H(){let e=[["model","\u{1FA9E}","\u6A21\u578B","linear-gradient(160deg,#A88BEB,#8B6FE0)"],["message","\u2709\uFE0F","\u4F20\u97F3","linear-gradient(160deg,#FF9A8B,#FF6A88)"],["profile","\u{1F4C7}","\u6863\u6848","linear-gradient(160deg,#4FACFE,#00C6FB)"],["settings","\u2699\uFE0F","\u8BBE\u7F6E","linear-gradient(160deg,#B0B7C3,#8A94A6)"]].map(r=>`
      <button class="app" data-act="${r[0]}">
        <i style="background:${r[3]}">${r[1]}</i><span>${r[2]}</span></button>`).join("");return`
      <div class="pcard">
        <h4>${o.modelName||"\u770B\u677F\u5A18"}</h4>
        <p>\u{1FA9E} \u770B\u6A21\u578B\u9884\u89C8\uFF0C\u2709\uFE0F \u7FFB\u804A\u5929\u8BB0\u5F55\uFF0C\u{1F4C7} \u770B\u5979\u73B0\u5728\u4EC0\u4E48\u6837\uFF1B\u60F3\u8FDB\u5B8C\u6574\u821E\u53F0\uFF08\u5E26\u623F\u95F4\u3001\u80FD\u8DF3\u821E\uFF09\u5C31\u70B9\u6A21\u578B\u9875\u4E0B\u65B9\u7684\u6309\u94AE\u3002</p>
      </div>
      <div class="appgrid">${e}</div>
      <div class="pcard" style="margin-top:18px">
        <h4>\u72B6\u6001</h4>
        <p>\u6E32\u67D3 ${o.fps?o.fps.toFixed(0)+" \u5E27/\u79D2":"\u2014"} \xB7 \u623F\u95F4 ${o.room?"\u5F00":"\u5173"} \xB7 \u5F15\u64CE ${S}</p>
        ${o.lastErr?`<p style="color:#FF9F9F">\u4E0A\u6B21\u9519\u8BEF\uFF1A${String(o.lastErr).slice(0,120)}</p>`:""}
      </div>`}function lt(){return`
      <div class="md-float">
        <span class="who">${o.modelName||"\u770B\u677F\u5A18"}</span>
        <button class="go" data-act="stage">\u8FDB\u5165\u821E\u53F0 \u2922</button>
      </div>`}function ct(){let t=o.stats||{},e=Number(t.fps||o.fps||0);return`
      <div class="ptitle"><button class="back" data-act="home">\u2039 \u684C\u9762</button><b>\u6863\u6848</b></div>
      <div class="pcard">
        <h4>${h(o.modelName||"\u770B\u677F\u5A18")}</h4>
        <p>${h(t.title||"")}${t.title?"<br>":""}${h(o.modelUrl||"")}</p>
      </div>
      <div class="pcard">
        <div class="statrow"><span>\u8868\u60C5</span><b>${t.exprs!=null?t.exprs+" \u4E2A":"\u2014"}</b></div>
        <div class="statrow"><span>\u52A8\u4F5C / \u821E\u8E48</span><b>${t.acts!=null?t.acts+" \u4E2A":"\u2014"}</b></div>
        <div class="statrow"><span>\u5F53\u524D\u60C5\u7EEA</span><b>${h(o.emotion||"\u5E73\u9759")}</b></div>
        <div class="statrow"><span>\u8BED\u97F3</span><b>${o.voice?"\u5F00":"\u5173"}${o.voiceInfo&&o.voiceInfo.running?" \xB7 \u5DF2\u5C31\u7EEA":""}</b></div>
        <div class="statrow"><span>\u6E32\u67D3</span><b>${e?e.toFixed(0)+" \u5E27/\u79D2":"\u2014"}</b></div>
      </div>
      <div class="pcard">
        <h4>\u6700\u8FD1\u4E00\u53E5</h4>
        <p>${h(o.lastMessage||"\u8FD8\u6CA1\u8BF4\u8BDD")}</p>
      </div>
      <button class="pgobtn" data-act="stage">\u53BB\u821E\u53F0\u770B\u5979 \u2922</button>`}function pt(){return`
      <div class="ptitle"><button class="back" data-act="home">\u2039 \u684C\u9762</button><b>\u4F20\u97F3</b></div>
      <div class="chatlist" id="vrmt-chat">${o.log.length?o.log.map(e=>`
        <div class="msg ${e.me?"me":"her"}">${h(e.text)}<span class="tm">${ut(e.t)}</span></div>`).join(""):'<div class="pcard"><p>\u8FD8\u6CA1\u6709\u6D88\u606F\u3002\u5979\u8BF4\u8BDD\u65F6\u8FD9\u91CC\u81EA\u52A8\u8BB0\u4E0B\u6765\uFF0C\u4F60\u4E5F\u53EF\u4EE5\u5728\u4E0B\u9762\u76F4\u63A5\u53D1\u4E00\u53E5\u3002</p></div>'}</div>
      <div class="chatbar">
        <input id="vrmt-say" placeholder="\u8BF4\u70B9\u4EC0\u4E48\u2026" autocomplete="off">
        <button data-act="send">\u53D1\u9001</button>
      </div>`}function ft(){return`
      <div class="ptitle"><button class="back" data-act="home">\u2039 \u684C\u9762</button><b>\u8BBE\u7F6E</b></div>
      <div class="pcard">
        <h4>\u821E\u53F0\u623F\u95F4</h4>
        <p>\u8FDB\u821E\u53F0\u65F6\u9ED8\u8BA4\u5F00\u623F\u95F4\uFF1B\u4F4E\u4E8E 20 \u5E27\u4F1A\u81EA\u52A8\u5173\u6389\uFF0C\u7701\u5F97\u5361\u6210\u5E7B\u706F\u7247\u3002${M?"\uFF08\u4F60\u8FD9\u53F0\u624B\u673A\u4F1A\u9ED8\u8BA4\u5173\u7740\uFF0C\u8FDB\u821E\u53F0\u66F4\u7A33\uFF09":""}</p>
        <button data-act="toggle-room" style="margin-top:10px;border:0;border-radius:12px;padding:9px 14px;
          font:inherit;font-weight:600;background:${o.room?"#34C759":"#3a3f4d"};color:#fff;cursor:pointer">
          \u623F\u95F4 ${o.room?"\u5F00":"\u5173"}</button>
      </div>
      <div class="pcard">
        <h4>\u53F3\u4E0B\u89D2\u5361\u7247</h4>
        <p>\u5173\u6389\u540E\u53EA\u80FD\u4ECE\u624B\u673A\u91CC\u770B\u6A21\u578B\uFF1B\u4E0B\u6B21\u6253\u5F00\u9152\u9986\u6062\u590D\u663E\u793A\u3002</p>
        <button data-act="toggle-card" style="margin-top:10px;border:0;border-radius:12px;padding:9px 14px;
          font:inherit;font-weight:600;background:${o.cardHidden?"#3a3f4d":"#34C759"};color:#fff;cursor:pointer">
          \u5361\u7247 ${o.cardHidden?"\u5173":"\u5F00"}</button>
      </div>
      <div class="pcard">
        <h4>\u8BED\u97F3</h4>
        <p>\u5979\u628A\u6D88\u606F\u5FF5\u51FA\u6765\uFF0C\u53E3\u578B\u8DDF\u7740\u97F3\u9891\u52A8\u3002\u8D70\u672C\u673A TTS\uFF08\u9ED8\u8BA4 127.0.0.1:8777\uFF09\uFF0C\u8FDE\u4E0D\u4E0A\u81EA\u52A8\u9000\u56DE\u7CFB\u7EDF\u8BED\u97F3\u3002</p>
        <div style="display:flex;gap:8px;margin-top:10px">
          <button data-act="toggle-voice" style="flex:1;border:0;border-radius:12px;padding:9px 14px;
            font:inherit;font-weight:600;background:${o.voice?"#34C759":"#3a3f4d"};color:#fff;cursor:pointer">
            \u5FF5\u51FA\u6765 ${o.voice?"\u5F00":"\u5173"}</button>
          <button data-act="try-voice" style="border:0;border-radius:12px;padding:9px 14px;
            font:inherit;font-weight:600;background:#3a3f4d;color:#fff;cursor:pointer">\u8BD5\u542C</button>
        </div>
        <p style="margin-top:8px">TTS \u5730\u5740\uFF1A${h(o.voiceInfo&&o.voiceInfo.base||"\u2014")}</p>
        <p style="margin-top:10px">\u97F3\u8272</p>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">
          ${U.map(t=>`<button data-act="voice" data-v="${t.id}"
            style="border:0;border-radius:11px;padding:8px 12px;font:inherit;font-size:12px;cursor:pointer;
            color:#fff;background:${(o.voiceInfo&&o.voiceInfo.voice)===t.id?"#34C759":"#3a3f4d"}">${t.label}</button>`).join("")}
        </div>
        <p style="margin-top:8px;font-size:11.5px">\u79BB\u7EBF\u97F3\u8272\u4E0D\u7528\u8054\u7F51\uFF0C\u88C5\u4E0D\u88C5 TTS \u670D\u52A1\u90FD\u80FD\u51FA\u58F0\u3002</p>
      </div>
      <div class="pcard">
        <h4>\u4F20\u97F3</h4>
        <p>\u804A\u5929\u8BB0\u5F55\u53EA\u5B58\u5728\u8FD9\u53F0\u624B\u673A\u7684\u8FD9\u6BB5\u4F1A\u8BDD\u91CC\uFF0C\u5237\u65B0\u5C31\u6E05\u7A7A\u3002\u771F\u6B63\u7684\u5386\u53F2\u5728\u9152\u9986\u81EA\u5DF1\u7684\u804A\u5929\u91CC\u3002</p>
      </div>
      <div class="pcard">
        <h4>\u5173\u6389\u5979</h4>
        <p>\u5F7B\u5E95\u505C\u6389\u6E32\u67D3\uFF0C\u7701\u7535\u7701\u5185\u5B58\u3002\u53F3\u4E0B\u89D2\u4F1A\u7559\u4E00\u4E2A\u5C0F\u5706\u94AE\uFF0C\u70B9\u5B83\u518D\u6253\u5F00\u3002\u5237\u65B0\u9875\u9762\u4E0D\u4F1A\u81EA\u5DF1\u56DE\u6765\u3002</p>
        <button data-act="shutdown" style="margin-top:10px;border:0;border-radius:12px;padding:9px 14px;
          font:inherit;font-weight:600;background:#d13b3b;color:#fff;cursor:pointer">\u5173\u95ED\u770B\u677F\u5A18</button>
      </div>
      <div class="pcard"><h4>\u5F15\u64CE</h4><p>v${S} \xB7 ${o.coreUrl||"\u672A\u627E\u5230\u4E3B\u7A0B\u5E8F"}</p></div>`}var U=[{id:"zh-CN-XiaoxiaoNeural",label:"\u6653\u6653\uFF08\u5728\u7EBF\uFF09"},{id:"zh-CN-XiaoyiNeural",label:"\u6653\u4F0A\uFF08\u5728\u7EBF\uFF09"},{id:"zh-CN-YunxiNeural",label:"\u4E91\u5E0C\uFF08\u5728\u7EBF\xB7\u7537\uFF09"},{id:"piper:zh_CN-huayan-medium",label:"\u82B1\u989C\uFF08\u79BB\u7EBF\uFF09"}],h=t=>String(t??"").replace(/[&<>"]/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[e]),ut=t=>{let e=new Date(t||Date.now());return("0"+e.getHours()).slice(-2)+":"+("0"+e.getMinutes()).slice(-2)};function bt(t){try{let e=p.document,r=e.querySelector("#send_textarea"),n=e.querySelector("#send_but");return!r||!n?!1:(r.focus(),r.value=t,r.dispatchEvent(new Event("input",{bubbles:!0})),n.click(),!0)}catch{return!1}}function gt(){let t=d("vrmt-say");if(!t)return;let e=String(t.value||"").trim();e&&(t.value="",o.log.push({me:!0,text:e,t:Date.now()}),bt(e)||v("\u4E0D\u5728\u9152\u9986\u91CC\uFF0C\u8FD9\u53E5\u6CA1\u53D1\u51FA\u53BB"),l("message"))}function s(t,e){let r=a&&a.contentWindow;if(r)try{let n=r.__vrmViewer;if(n&&typeof n[t]=="function")return n[t](e)}catch{}}var mt=/\[(?:情绪|心情)[:：]\s*([^\]]{1,10})\]/,ht=/\[(?:动作|motion)[:：]\s*([^\]]{1,14})\]/i,N=null;function xt(t){let e=d("vrmt-bubble");if(!e)return;let r=String(t).replace(/\s+\n/g,`
`).trim();e.textContent=r.length>140?r.slice(0,138)+"\u2026":r,e.classList.add("on"),clearTimeout(N),N=setTimeout(()=>e.classList.remove("on"),7e3)}function q(t){if(!t)return;let e=String(t),r=(e.match(mt)||[])[1],n=(e.match(ht)||[])[1];e=e.replace(/\[(?:情绪|心情|动作|motion|换装)[:：][^\]]*\]/gi,"").trim(),r&&s("setExpression",r.trim()),n&&s("playAction",n.trim()),e&&xt(e),e&&o.voice&&s("speak",e),o.lastMessage=e,o.emotion=r||o.emotion}var y=-1;function vt(){setInterval(()=>{try{let t=p.document.querySelectorAll("#chat .mes");if(y<0){y=t.length;return}t.length<y&&(y=0);let e=0;for(let r=y;r<t.length;r++){let n=t[r],i=n.querySelector(".mes_text"),g=i?(i.innerText||"").trim():"";if(!g)continue;let k=n.classList.contains("is_user");o.log.push({me:k,text:g,t:Date.now()}),e++,k||q(g)}o.log.length>120&&o.log.splice(0,o.log.length-120),y=t.length,e&&o.phase==="phone"&&o.page==="message"&&l("message")}catch{}},900)}function yt(){T();let t=0;z=setInterval(()=>{let e=Number(s("fps")||0);e>0&&(o.fps=e),t++,t>2&&o.phase==="stage"&&o.room&&!o.roomOff&&e>0&&e<20&&(o.room=!1,o.roomOff=!0,s("setRoom",!1),v("\u5E27\u7387 "+e.toFixed(0)+"/\u79D2\uFF0C\u5DF2\u81EA\u52A8\u5173\u6389\u623F\u95F4"))},2e3)}function T(){z&&clearInterval(z),z=null}function wt(){o.room=!o.room,o.roomOff=!1,s("setRoom",o.room),l("settings")}function kt(){o.voice=!o.voice;try{localStorage.setItem("vrmt_voice",o.voice?"1":"0")}catch{}o.voice&&s("unlockAudio"),l("settings")}function zt(t){if(!t)return;s("setVoice",t);let e=s("voiceInfo");e&&(o.voiceInfo=e),v("\u97F3\u8272\uFF1A"+((U.find(r=>r.id===t)||{}).label||t)),l("settings")}function $t(){s("unlockAudio");let t=s("speak","\u4F60\u597D\u5440\uFF0C\u6211\u662F"+(o.modelName||"\u770B\u677F\u5A18")+"\u3002\u8FD9\u6837\u8BF4\u8BDD\u4F60\u80FD\u542C\u89C1\u5417\uFF1F"),e=s("voiceInfo");e&&(o.voiceInfo=e),v(t?"\u6B63\u5728\u5FF5\u2026":"\u4E3B\u7A0B\u5E8F\u6CA1\u63A5\u4E0A"),l("settings")}function Et(){o.cardHidden=!o.cardHidden;let t=d("vrmt-card");t&&(t.style.display=o.cardHidden?"none":""),o.cardHidden&&o.phase==="card"&&$("home"),l("settings")}function St(){let t=()=>{let e=new Date,r=("0"+e.getHours()).slice(-2)+":"+("0"+e.getMinutes()).slice(-2);m.querySelectorAll("#vrmt-root .clk").forEach(n=>{n.textContent=r})};t(),setInterval(t,15e3)}var _=null;function v(t){let e=d("vrmt-toast");e&&(e.textContent=t,e.classList.add("on"),clearTimeout(_),_=setTimeout(()=>e.classList.remove("on"),2600))}async function Ct(){for(let t of ot){let e=new URL(t.replace(/^\//,""),K).href;try{if((await fetch(e,{method:"HEAD"})).ok)return e}catch{}}return null}async function D(){if(!a)return;if(o.coreUrl||(o.coreUrl=await Ct()),!o.coreUrl){d("vrmt-toast")&&v("\u7F3A\u5C11\u4E3B\u7A0B\u5E8F\uFF1A\u628A vrm-core.html \u653E\u5230 assets/vrm/ \u4E0B"),a.style.display="none";return}a.style.display="",o.ready=!1;let t=o.modelUrl||"vrm/aliechka.vrm",e="vrm="+encodeURIComponent(t)+"&mini=1&v="+S+"&r="+Date.now();a.src=o.coreUrl+(o.coreUrl.includes("?")?"&":"?")+e,setTimeout(()=>{o.phase==="card"&&x()},300)}function O(){o.off=!0;try{localStorage.setItem("vrmt_off","1")}catch{}T(),b("card");let t=d("vrmt-root");t&&(t.dataset.off="1"),o.ready=!1;try{p.history.replaceState(null,""),w=0,E=0}catch{}if(["vrmt-card","vrmt-phone"].forEach(r=>{let n=d(r);n&&(n.style.visibility="hidden",n.style.display="none")}),a){try{a.src="about:blank"}catch{}a.style.display="none"}let e=d("vrmt-page");e&&(e.innerHTML=""),o.page="home",v("\u770B\u677F\u5A18\u5DF2\u5173\u95ED \xB7 \u70B9\u53F3\u4E0B\u89D2\u5706\u94AE\u91CD\u65B0\u6253\u5F00"),console.log("[vrm-tavern] closed")}async function P(){o.off=!1;try{localStorage.setItem("vrmt_off","0")}catch{}let t=d("vrmt-root");t&&(t.dataset.off="0"),["vrmt-card","vrmt-phone"].forEach(e=>{let r=d(e);r&&(r.style.display="")}),o.phase="card",await D(),b("card"),["vrmt-phone","vrmt-card"].forEach(e=>{let r=d(e);r&&(r.style.opacity="",r.getBoundingClientRect())}),x(),["vrmt-card","vrmt-phone"].forEach(e=>{let r=d(e);r&&requestAnimationFrame(()=>{r.style.visibility=""})}),v("\u770B\u677F\u5A18\u56DE\u6765\u4E86")}async function It(){if(!d("vrmt-root")){rt(),o.cardHidden=!1;try{localStorage.getItem("vrmt_voice")==="0"&&(o.voice=!1)}catch{}try{localStorage.getItem("vrmt_off")==="1"&&(o.off=!0)}catch{}if(o.modelName="\u30A2\u30EA\u30A8\u30C1\u30AB",nt(),x(),o.off){let t=d("vrmt-root");if(t&&(t.dataset.off="1"),a){a.style.display="none";try{a.src="about:blank"}catch{}}console.log("[vrm-tavern] \u4E0A\u6B21\u88AB\u624B\u52A8\u5173\u95ED\uFF0C\u70B9\u53F3\u4E0B\u89D2\u5706\u94AE\u6253\u5F00"),p.addEventListener("resize",x);return}await D(),a.addEventListener("load",()=>{o.ready=!0,setTimeout(()=>{x(),s("goView","half"),o.phase==="stage"&&s("setImmersive",!0)},300)}),p.addEventListener("resize",x),vt(),p.addEventListener("popstate",()=>{if(E>0){E--;return}w=Math.max(0,w-1),o.phase==="stage"?b("phone","model"):o.phase==="phone"&&b("card")}),console.log(`[vrm-tavern] shell ${S} \u2192 ${o.coreUrl}`)}}return J(At);})();
