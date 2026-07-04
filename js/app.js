/* ---------------- ICONS ---------------- */
const ICONS = {
  blade: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2 21 8.5 10 19.5 4 20l.5-6L14.5 2z"/><path d="M16 6l2 2"/></svg>',
  flask: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 2h6M10 2v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-3.5L14 8V2"/><path d="M7.5 15h9"/></svg>',
  shard: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linejoin="round"><path d="M12 2 20 12 12 22 4 12z"/><path d="M12 2v20M4 12h16"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linejoin="round"><path d="M12 3l8 3.5V12c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6.5L12 3z"/></svg>',
  key: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="4"/><path d="M11 11 21 21M17 21l-3-3M21 17l-3-3"/></svg>',
  flare: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round"><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/></svg>',
  coin: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5c0-1.4 1.3-2.5 3-2.5s3 1.1 3 2.5-1.3 2-3 2.5-3 1.1-3 2.5 1.3 2.5 3 2.5 3-1.1 3-2.5"/></svg>',
  cloak: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linejoin="round"><path d="M12 2 3 7v6c0 5 4 8 9 9 5-1 9-4 9-9V7l-9-5z"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-2h6l2 2h3v11H4z"/><circle cx="12" cy="13" r="3.2"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v4M9 22h6"/></svg>'
};
const RARITY_COLOR = { common:'#9fb8c4', rare:'#4de8ff', epic:'#c86bff', legendary:'#ffb454', unique:'#ff3b4e' };

const DEFAULT_INVENTORY = [
  { id:1, name:'Plasma Edge',      icon:'blade',  type:'weapon',     rarity:'epic',      qty:1,    desc:'A blade construct rendered in coherent light. Output scales with charge held.' },
  { id:2, name:'Nano Repair Vial', icon:'flask',  type:'consumable', rarity:'common',    qty:6,    desc:'Restores structural integrity on use. Single charge, consumed immediately.' },
  { id:3, name:'Ether Shard',      icon:'shard',  type:'material',   rarity:'rare',      qty:14,   desc:'Crystallized processing fragment. Used as a synthesis component.' },
  { id:4, name:'Guardian Core',    icon:'shield', type:'armor',      rarity:'epic',      qty:1,    desc:'Projects a directional barrier for a few seconds on activation.' },
  { id:5, name:'Data Key //07',    icon:'key',    type:'key',        rarity:'unique',    qty:1,    desc:'Grants access to a sealed instance gate. Cannot be discarded while a gate is active.' },
  { id:6, name:'Signal Flare',     icon:'flare',  type:'consumable', rarity:'common',    qty:3,    desc:'Marks a location on all nearby overlays for sixty seconds.' },
  { id:7, name:'Void Cell',        icon:'coin',   type:'currency',   rarity:'common',    qty:2140, desc:'Standard exchange unit. Stacks without limit.' },
  { id:8, name:'Ghost Cloak',      icon:'cloak',  type:'armor',      rarity:'legendary', qty:1,    desc:'Bends ambient light around the wearer for a short window.' },
  { id:9, name:'Holo-Capture Module', icon:'camera', type:'tool', action:'capture', rarity:'rare', qty:1, desc:'Captures the current camera view with a burned-in timestamp and stores it in the data log. Tap to activate.' },
  { id:10, name:'Vox-Log Recorder',   icon:'mic',    type:'tool', action:'voice',   rarity:'rare', qty:1, desc:'Listens for a short spoken memo and transcribes it to the data log. Needs microphone access.' },
];

let inventory = JSON.parse(JSON.stringify(DEFAULT_INVENTORY));
let hotbar = [9,10,1,2,null,null];

/* ---------------- render: hotbar ---------------- */
function renderHotbar(){
  const el = document.getElementById('hotbar');
  el.innerHTML = '';
  hotbar.forEach((itemId, i)=>{
    const item = inventory.find(x=>x.id===itemId);
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.innerHTML = `<span class="num">${i+1}</span>`;
    if(item){
      slot.style.setProperty('--slot-color', RARITY_COLOR[item.rarity]);
      slot.innerHTML += ICONS[item.icon] + (item.qty>1 ? `<span class="qty">${item.qty}</span>` : '');
    }
    slot.addEventListener('click', ()=> useHotbarSlot(i));
    el.appendChild(slot);
  });
}

function useHotbarSlot(i){
  const itemId = hotbar[i];
  const el = document.querySelectorAll('.hotbar .slot')[i];
  if(!itemId){ return; }
  const item = inventory.find(x=>x.id===itemId);
  if(!item) return;
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  if(item.type === 'tool'){
    runTool(item.action);
    return;
  }
  if(item.type === 'consumable'){
    item.qty -= 1;
    showToast('USED: ' + item.name.toUpperCase());
    if(item.qty <= 0){
      inventory = inventory.filter(x=>x.id!==item.id);
      hotbar[i] = null;
    }
    renderHotbar(); renderInventory();
  } else {
    showToast('ACTIVATED: ' + item.name.toUpperCase());
  }
}

/* ---------------- render: inventory ---------------- */
function renderInventory(){
  const grid = document.getElementById('invGrid');
  grid.innerHTML = '';
  const slots = 16;
  for(let i=0;i<slots;i++){
    const item = inventory[i];
    const slot = document.createElement('div');
    if(item){
      slot.className = 'inv-slot';
      slot.style.setProperty('--slot-color', RARITY_COLOR[item.rarity]);
      slot.innerHTML = `<div class="rar"></div>${ICONS[item.icon]}${item.qty>1 ? `<span class="qty">${item.qty}</span>`:''}`;
      slot.addEventListener('click', ()=> openItemCard(item.id));
    } else {
      slot.className = 'inv-slot empty';
    }
    grid.appendChild(slot);
  }
}

function openItemCard(itemId){
  const item = inventory.find(x=>x.id===itemId);
  if(!item) return;
  const card = document.getElementById('itemCard');
  const assignBtns = hotbar.map((_,i)=>`<button class="mini-btn" data-slot="${i}">SLOT ${i+1}</button>`).join('');
  const activateBtn = item.type === 'tool'
    ? `<button class="mini-btn settings-btn" id="popActivate" style="border-color:var(--accent); color:var(--accent); margin-bottom:10px;">ACTIVATE NOW</button>`
    : '';
  card.innerHTML = `
    <h3>${item.name}</h3>
    <div class="rarity-tag" style="color:${RARITY_COLOR[item.rarity]}">${item.rarity.toUpperCase()} · ${item.type.toUpperCase()} · x${item.qty}</div>
    <p>${item.desc}</p>
    ${activateBtn}
    <div class="label" style="font-size:9px; color:var(--text-dim); margin-bottom:6px; letter-spacing:1px;">ASSIGN TO HOTBAR</div>
    <div class="assign-row">${assignBtns}</div>
    <div class="action-row">
      <button class="mini-btn" id="popClose">CLOSE</button>
      <button class="mini-btn danger" id="popDiscard">DISCARD</button>
    </div>`;
  document.getElementById('itemPop').classList.add('open');
  if(item.type === 'tool'){
    document.getElementById('popActivate').addEventListener('click', ()=>{ runTool(item.action); closeItemCard(); });
  }
  card.querySelectorAll('[data-slot]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      hotbar[parseInt(btn.dataset.slot)] = item.id;
      renderHotbar();
      showToast('ASSIGNED TO SLOT ' + (parseInt(btn.dataset.slot)+1));
      closeItemCard();
    });
  });
  document.getElementById('popClose').addEventListener('click', closeItemCard);
  document.getElementById('popDiscard').addEventListener('click', ()=>{
    if(item.type === 'key'){ showToast('CANNOT DISCARD — GATE KEY'); return; }
    if(item.type === 'tool'){ showToast('CANNOT DISCARD — CORE MODULE'); return; }
    inventory = inventory.filter(x=>x.id!==item.id);
    hotbar = hotbar.map(id=> id===item.id ? null : id);
    renderInventory(); renderHotbar(); closeItemCard();
    showToast('DISCARDED: ' + item.name.toUpperCase());
  });
}
function closeItemCard(){ document.getElementById('itemPop').classList.remove('open'); }
document.getElementById('itemPop').addEventListener('click', (e)=>{ if(e.target.id==='itemPop') closeItemCard(); });

/* ---------------- panels / radial menu ---------------- */
const panels = ['inventoryPanel','statusPanel','mapPanel','settingsPanel','logPanel'];
function closeAllPanels(){ panels.forEach(id=> document.getElementById(id).classList.remove('open')); }
function openPanel(id){
  const isOpen = document.getElementById(id).classList.contains('open');
  closeAllPanels();
  if(!isOpen) document.getElementById(id).classList.add('open');
}
document.querySelectorAll('[data-close]').forEach(btn=> btn.addEventListener('click', closeAllPanels));

const menuOrb = document.getElementById('menuOrb');
const radialMenu = document.getElementById('radialMenu');
menuOrb.addEventListener('click', ()=>{
  menuOrb.classList.toggle('open');
  radialMenu.classList.toggle('open');
});
document.querySelectorAll('.radial-btn').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    openPanel(btn.dataset.panel);
    menuOrb.classList.remove('open');
    radialMenu.classList.remove('open');
  });
});

/* ---------------- toast ---------------- */
let toastTimer;
function showToast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
}

/* ---------------- clock ---------------- */
function tickClock(){
  const d = new Date();
  document.getElementById('clock').textContent = d.toLocaleTimeString('en-GB');
}
setInterval(tickClock, 1000); tickClock();

/* ---------------- compass ---------------- */
const cardinals = ['N','30','60','E','120','150','S','210','240','W','300','330'];
function buildCompass(){
  const track = document.getElementById('compassTrack');
  let html = '';
  for(let rep=0; rep<3; rep++){
    cardinals.forEach(c=>{
      html += `<span class="${['N','E','S','W'].includes(c)?'card':''}">${c}</span>`;
    });
  }
  track.innerHTML = html;
}
buildCompass();
let heading = 0, orientationActive = false;
function setHeading(h){
  heading = h;
  document.getElementById('compassTrack').style.transform = `translateX(calc(-50% - ${h*1.1}px))`;
}
window.addEventListener('deviceorientationabsolute', e=>{ if(e.alpha!=null){ orientationActive=true; setHeading(e.alpha); }});
window.addEventListener('deviceorientation', e=>{ if(!orientationActive && e.alpha!=null){ setHeading(e.alpha); }});
setInterval(()=>{ if(!orientationActive){ setHeading((heading+0.4)%360); } }, 60);

/* ---------------- battery ---------------- */
if(navigator.getBattery){
  navigator.getBattery().then(b=>{
    const update = ()=> document.getElementById('battReadout').textContent = Math.round(b.level*100)+'%';
    update(); b.addEventListener('levelchange', update);
  });
}

/* ---------------- radar blips ---------------- */
function buildRadar(){
  const radar = document.getElementById('radar');
  for(let i=0;i<5;i++){
    const b = document.createElement('div');
    b.className = 'blip';
    const angle = Math.random()*Math.PI*2, r = 20+Math.random()*60;
    b.style.left = (90 + Math.cos(angle)*r) + 'px';
    b.style.top = (90 + Math.sin(angle)*r) + 'px';
    b.style.animationDelay = (Math.random()*2)+'s';
    radar.appendChild(b);
  }
}
buildRadar();

/* ---------------- object detection ---------------- */
let cocoModel = null;
let detectionEnabled = true;
let detectLoopHandle = null;

async function loadVisionModel(){
  try{
    showToast('LOADING VISION MODEL...');
    cocoModel = await cocoSsd.load({ base:'lite_mobilenet_v2' });
    showToast('VISION ONLINE');
    if(detectionEnabled) startDetectionLoop();
  } catch(err){
    console.error(err);
    showToast('VISION MODEL UNAVAILABLE');
    const banner = document.getElementById('permBanner');
    banner.innerHTML = `<b>VISION MODEL UNAVAILABLE</b> — couldn't load the detection model from the CDN. Check your internet connection and reload. Everything else still works.`;
    banner.classList.add('show');
  }
}

function startDetectionLoop(){
  if(detectLoopHandle || !cocoModel) return;
  detectLoopHandle = setInterval(runDetection, 450);
}
function stopDetectionLoop(){
  clearInterval(detectLoopHandle);
  detectLoopHandle = null;
  document.getElementById('detLayer').innerHTML = '';
}

async function runDetection(){
  if(!cocoModel || !detectionEnabled) return;
  const video = document.getElementById('cam');
  if(video.readyState < 2 || video.style.display === 'none') return;
  let predictions;
  try{ predictions = await cocoModel.detect(video); } catch(e){ return; }
  renderDetections(predictions.filter(p=>p.score>0.55).slice(0,6));
}

function renderDetections(preds){
  const layer = document.getElementById('detLayer');
  const video = document.getElementById('cam');
  const cw = video.clientWidth, ch = video.clientHeight;
  const vw = video.videoWidth, vh = video.videoHeight;
  if(!vw || !vh){ return; }
  const scale = Math.max(cw/vw, ch/vh);
  const offsetX = (cw - vw*scale) / 2;
  const offsetY = (ch - vh*scale) / 2;
  layer.innerHTML = '';
  preds.forEach(p=>{
    const [x,y,w,h] = p.bbox;
    const box = document.createElement('div');
    box.className = 'det-box';
    box.style.left = (x*scale + offsetX) + 'px';
    box.style.top = (y*scale + offsetY) + 'px';
    box.style.width = (w*scale) + 'px';
    box.style.height = (h*scale) + 'px';
    box.innerHTML = `<span class="det-label">${p.class.toUpperCase()} · ${(p.score*100).toFixed(0)}%</span>`;
    box.addEventListener('click', (e)=>{ e.stopPropagation(); lockOnBox(box, p); });
    layer.appendChild(box);
  });
}

function lockOnBox(box, p){
  const rect = box.getBoundingClientRect();
  const scanFx = document.getElementById('scanFx');
  const ring = document.getElementById('scanRing');
  const label = document.getElementById('scanLabel');
  scanFx.style.left = (rect.left + rect.width/2) + 'px';
  scanFx.style.top = (rect.top + rect.height/2) + 'px';
  ring.classList.remove('go'); void ring.offsetWidth; ring.classList.add('go');
  label.textContent = `LOCKED: ${p.class.toUpperCase()} · ${(p.score*100).toFixed(0)}%`;
  label.classList.remove('go'); void label.offsetWidth; label.classList.add('go');
  showToast('TARGET LOCK: ' + p.class.toUpperCase());
}

/* ---------------- tools: capture + voice memo + data log ---------------- */

/* -- persistent storage (IndexedDB) -- */
const DB_NAME = 'aegis-hud';
const DB_VERSION = 1;
const STORE_NAME = 'log';
let dbPromise = null;

function openDB(){
  if(dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject)=>{
    if(!window.indexedDB){ reject(new Error('IndexedDB unsupported')); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = ()=>{
      const db = req.result;
      if(!db.objectStoreNames.contains(STORE_NAME)){
        db.createObjectStore(STORE_NAME, { keyPath:'id' });
      }
    };
    req.onsuccess = ()=> resolve(req.result);
    req.onerror = ()=> reject(req.error);
  });
  return dbPromise;
}
async function dbPut(entry){
  const db = await openDB();
  return new Promise((resolve, reject)=>{
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(entry);
    tx.oncomplete = ()=> resolve();
    tx.onerror = ()=> reject(tx.error);
  });
}
async function dbDelete(id){
  const db = await openDB();
  return new Promise((resolve, reject)=>{
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = ()=> resolve();
    tx.onerror = ()=> reject(tx.error);
  });
}
async function dbClear(){
  const db = await openDB();
  return new Promise((resolve, reject)=>{
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = ()=> resolve();
    tx.onerror = ()=> reject(tx.error);
  });
}
async function dbGetAll(){
  const db = await openDB();
  return new Promise((resolve, reject)=>{
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = ()=> resolve(req.result || []);
    req.onerror = ()=> reject(req.error);
  });
}

const MAX_LOG_ENTRIES = 200;
let dataLog = [];

async function loadLogFromStorage(){
  try{
    const entries = await dbGetAll();
    entries.sort((a,b)=> (b.ts||0) - (a.ts||0));
    dataLog = entries;
  } catch(err){
    console.error('Could not read stored log', err);
  }
  renderLog();
}

function runTool(action){
  if(action === 'capture') captureSnapshot();
  else if(action === 'voice') toggleVoiceMemo();
}

function flashScreen(){
  const f = document.getElementById('shutterFlash');
  f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
}

function captureSnapshot(){
  const video = document.getElementById('cam');
  if(video.style.display === 'none' || !video.videoWidth){
    showToast('NO CAMERA FEED TO CAPTURE');
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const timeStr = new Date().toLocaleString();
  ctx.font = Math.round(canvas.width * 0.018) + 'px monospace';
  ctx.fillStyle = 'rgba(77,232,255,0.9)';
  ctx.textBaseline = 'bottom';
  ctx.fillText('AEGIS CAPTURE · ' + timeStr, 16, canvas.height - 16);
  const dataUrl = canvas.toDataURL('image/png');
  addLogEntry({ type:'photo', time:timeStr, dataUrl });
  flashScreen();
  showToast('CAPTURE SAVED TO LOG');
}

let recognition = null;
let recognizing = false;
function toggleVoiceMemo(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){
    showToast('VOICE INPUT NOT SUPPORTED HERE');
    return;
  }
  if(recognizing){
    recognition && recognition.stop();
    return;
  }
  recognition = new SR();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognizing = true;
  document.getElementById('micIndicator').classList.add('live');
  showToast('LISTENING...');
  recognition.onresult = (e)=>{
    const text = e.results[0][0].transcript;
    addLogEntry({ type:'voice', time:new Date().toLocaleString(), text });
    showToast('MEMO LOGGED');
  };
  recognition.onerror = (e)=>{ showToast('VOICE ERROR: ' + (e.error||'UNKNOWN').toUpperCase()); };
  recognition.onend = ()=>{
    recognizing = false;
    document.getElementById('micIndicator').classList.remove('live');
  };
  recognition.start();
}

async function addLogEntry(entry){
  entry.ts = Date.now();
  entry.id = entry.ts + '-' + Math.random().toString(16).slice(2,8);
  dataLog.unshift(entry);
  renderLog();
  try{
    await dbPut(entry);
  } catch(err){
    console.error('IndexedDB write failed', err);
    showToast('COULD NOT SAVE TO DEVICE STORAGE');
  }
  if(dataLog.length > MAX_LOG_ENTRIES){
    const overflow = dataLog.slice(MAX_LOG_ENTRIES);
    dataLog = dataLog.slice(0, MAX_LOG_ENTRIES);
    for(const e of overflow){ try{ await dbDelete(e.id); } catch(err){} }
    renderLog();
  }
}

async function deleteLogEntry(id){
  dataLog = dataLog.filter(e=>e.id !== id);
  renderLog();
  try{ await dbDelete(id); } catch(err){ console.error(err); }
}

function escapeHtml(str){
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function renderLog(){
  const body = document.getElementById('logBody');
  if(dataLog.length === 0){
    body.innerHTML = '<div class="log-empty">No entries yet. Activate Holo-Capture or Vox-Log from the hotbar or inventory to add one.</div>';
  } else {
    body.innerHTML = dataLog.map((e)=>{
      if(e.type === 'photo'){
        return `<div class="log-entry" data-id="${e.id}">
          <img src="${e.dataUrl}" class="log-thumb" alt="capture">
          <div class="log-meta">
            <div class="log-time">${e.time}</div>
            <div class="log-type">CAPTURE</div>
            <div style="display:flex; gap:6px;">
              <a class="mini-btn" href="${e.dataUrl}" download="aegis-capture-${e.id}.png">SAVE</a>
              <button class="mini-btn danger log-del" data-id="${e.id}">DELETE</button>
            </div>
          </div>
        </div>`;
      }
      return `<div class="log-entry" data-id="${e.id}">
        <div class="log-meta" style="width:100%;">
          <div class="log-time">${e.time}</div>
          <div class="log-type">VOICE MEMO</div>
          <div class="log-text">${escapeHtml(e.text)}</div>
          <div style="display:flex; gap:6px; margin-top:4px;">
            <button class="mini-btn log-copy" data-id="${e.id}">COPY TEXT</button>
            <button class="mini-btn danger log-del" data-id="${e.id}">DELETE</button>
          </div>
        </div>
      </div>`;
    }).join('');
  }
  body.querySelectorAll('.log-del').forEach(btn=>{
    btn.addEventListener('click', ()=> deleteLogEntry(btn.dataset.id));
  });
  body.querySelectorAll('.log-copy').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const entry = dataLog.find(e=>e.id === btn.dataset.id);
      if(entry && navigator.clipboard){
        navigator.clipboard.writeText(entry.text).then(()=> showToast('COPIED TO CLIPBOARD'));
      }
    });
  });
  updateStorageInfo();
}

async function updateStorageInfo(){
  const el = document.getElementById('logStorageInfo');
  if(!el) return;
  let sizeText = '';
  if(navigator.storage && navigator.storage.estimate){
    try{
      const est = await navigator.storage.estimate();
      const usedMB = (est.usage/1048576).toFixed(1);
      sizeText = ` · ~${usedMB} MB on this device`;
    } catch(e){}
  }
  el.textContent = `${dataLog.length} ENTRIES${sizeText}`;
}

/* ---------------- settings ---------------- */
document.querySelectorAll('.swatch').forEach(sw=>{
  sw.addEventListener('click', ()=>{
    document.body.setAttribute('data-theme', sw.dataset.theme);
    document.querySelectorAll('.swatch').forEach(s=>s.classList.remove('active'));
    sw.classList.add('active');
  });
});
document.getElementById('opacitySlider').addEventListener('input', e=>{
  document.documentElement.style.setProperty('--hud-opacity', (e.target.value/100));
});
function wireToggle(id, onChange){
  const t = document.getElementById(id);
  t.addEventListener('click', ()=>{ t.classList.toggle('on'); onChange(t.classList.contains('on')); });
}
wireToggle('toggleObjectScan', on=>{
  detectionEnabled = on;
  if(on){ startDetectionLoop(); } else { stopDetectionLoop(); }
});
wireToggle('toggleScanlines', on=>{ document.getElementById('scanlinesLayer').style.display = on ? 'block' : 'none'; });

document.getElementById('btnReset').addEventListener('click', ()=>{
  inventory = JSON.parse(JSON.stringify(DEFAULT_INVENTORY));
  hotbar = [9,10,1,2,null,null];
  renderInventory(); renderHotbar();
  showToast('INVENTORY RESET');
});
document.getElementById('btnClearLog').addEventListener('click', async ()=>{
  dataLog = [];
  renderLog();
  try{ await dbClear(); } catch(err){ console.error(err); }
  showToast('LOG CLEARED');
});

document.getElementById('btnCalibrate').addEventListener('click', ()=>{
  if(typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function'){
    DeviceOrientationEvent.requestPermission().then(state=>{
      showToast(state === 'granted' ? 'COMPASS LINKED' : 'PERMISSION DENIED');
    }).catch(()=> showToast('PERMISSION DENIED'));
  } else {
    showToast('COMPASS AUTO-LINKED');
  }
});

/* ---------------- camera ---------------- */
let currentFacing = 'environment';
let currentStream = null;
async function startCamera(){
  const video = document.getElementById('cam');
  const banner = document.getElementById('permBanner');
  try{
    if(currentStream){ currentStream.getTracks().forEach(t=>t.stop()); }
    currentStream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode: currentFacing }, audio:false });
    video.srcObject = currentStream;
    video.style.display = 'block';
    document.getElementById('fallbackBg').style.display = 'none';
    banner.classList.remove('show');
  } catch(err){
    video.style.display = 'none';
    document.getElementById('fallbackBg').style.display = 'block';
    banner.innerHTML = `<b>CAMERA UNAVAILABLE</b> — running in simulation mode (${err.name}). Camera access needs a secure context: open this file over <b>https</b> or <b>localhost</b>, then grant permission when prompted.`;
    banner.classList.add('show');
  }
}
document.getElementById('btnFlipCam').addEventListener('click', ()=>{
  currentFacing = currentFacing === 'environment' ? 'user' : 'environment';
  startCamera();
  showToast('CAMERA: ' + (currentFacing==='user' ? 'FRONT' : 'REAR'));
});

/* ---------------- init ---------------- */
renderHotbar();
renderInventory();
loadLogFromStorage();
startCamera();
loadVisionModel();
if(navigator.storage && navigator.storage.persist){
  navigator.storage.persist().then(granted=>{
    console.log('Persistent storage granted:', granted);
  }).catch(()=>{});
}