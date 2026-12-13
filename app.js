'use strict';
const el = id => document.getElementById(id);
const show = (id,msg) => { el(id).textContent = msg; };
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) show('mode','独立窗口');
let installEvent;
window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();
  installEvent=e;
});
el('install').onclick=async()=>{
  if (installEvent) {
    const event=installEvent;
    installEvent=null;
    try { await event.prompt(); return; } catch { /* 使用菜单指引 */ }
  }
  el('guide').hidden=!el('guide').hidden;
};
el('focus').onclick=()=>el('speech').focus();
window.addEventListener('pagehide',()=>{el('speech').value='';});
let started = false;
function switchView(space) {
  el('circle').toggleAttribute('hidden',space);
  el('cube').hidden=!space;
  el('flat').setAttribute('aria-pressed',String(!space));
  el('space').setAttribute('aria-pressed',String(space));
  show('figure',space?'拖动旋转':'x² + y² = 9');
  if (space && !started) {
    started=true;
    setupCube(el('cube'),el('engine'));
  }
  if (!space) show('engine','SVG · 等比例');
  else if (el('cube').dataset.engine) show('engine',el('cube').dataset.engine);
}
el('space').onclick=()=>switchView(true);
el('flat').onclick=()=>{
  if (!el('cube').hidden) el('cube').dataset.engine=el('engine').textContent;
  switchView(false);
};

function storage(write) {
  const fail=()=>show('record','本机读写失败，请检查存储权限与空间。');
  try {
    const request=indexedDB.open('math-m0-synthetic',1);
    request.onblocked=()=>show('record','请先关闭其他测试窗口');
    request.onerror=fail;
    request.onupgradeneeded=()=>request.result.createObjectStore('samples');
    request.onsuccess=()=>{
      const db=request.result;
      db.onversionchange=()=>db.close();
      try {
        const tx=db.transaction('samples',write?'readwrite':'readonly');
        const store=tx.objectStore('samples');
        const sample={id:'M0-03',radius:3};
        const op=write?store.put(sample,1):store.get(1);
        tx.onabort=fail;
        tx.oncomplete=()=>{
          if (write) show('record','已保存 M0-03 · 圆半径 3');
          else if (op.result===undefined) show('record','暂无样本');
          else if (op.result.id===sample.id && op.result.radius===sample.radius) show('record','已读回 M0-03 · 圆半径 3');
          else show('record','样本校验失败');
        };
      } catch { fail(); } finally { db.close(); }
    };
  } catch { fail(); }
}
el('save').onclick=()=>storage(true);
el('read').onclick=()=>storage(false);

async function initOffline() {
  if (!isSecureContext || !('serviceWorker' in navigator)) {
    show('offline','此环境无法注册离线服务，请核查 HTTPS 和浏览器支持。');
    show('update','更新不可用'); return;
  }
  const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
  const waiting='新版已就绪，请关闭全部测试窗口后重开';
  const watched=new WeakSet();
  function watch(worker) {
    if (!worker || watched.has(worker)) return;
    watched.add(worker);
    show('update','正在校验资源…');
    const status=()=>{
      if (worker.state==='redundant') show('update',reg.active?'更新未通过，保留当前版本':'首次安装失败');
      if (worker.state==='installed' && reg.active) show('update',waiting);
      if (worker.state==='activated') show('update','当前版本可用');
    };
    worker.addEventListener('statechange',status);
    status();
  }
  reg.addEventListener('updatefound',()=>watch(reg.installing));
  watch(reg.installing);
  async function check() {
    if (reg.waiting) { show('update',waiting); return; }
    if (reg.installing) { watch(reg.installing); return; }
    el('check').disabled=true;
    show('update','检查中…');
    try {
      await reg.update();
      if (reg.waiting) show('update',waiting);
      else if (reg.installing) watch(reg.installing);
      else if (el('update').textContent==='检查中…') show('update','未发现新版');
    } catch { show('update','检查失败，保留当前版本'); }
    finally { el('check').disabled=false; }
  }
  el('check').onclick=check;
  const deadline=setTimeout(()=>show('offline','离线状态未确认，请联网重试'),10000);
  const active=(await navigator.serviceWorker.ready).active;
  const channel=new MessageChannel();
  channel.port1.onmessage=({data})=>{
    clearTimeout(deadline);
    show('offline',data.ready && data.release===document.body.dataset.release?
      '离线资源已就绪 · 版本 '+data.release:'版本或缓存未就绪，请关闭后联网重开');
    channel.port1.close();
  };
  active.postMessage('verify',[channel.port2]);
  el('check').disabled=false;
  if (reg.waiting) show('update',waiting);
  else if (navigator.onLine && !reg.installing) await check();
  else if (!reg.installing) show('update','离线使用中');
}
initOffline().catch(()=>{
  show('offline','离线服务不可用，请检查网络与权限。');
  show('update','未确认更新');
});
