/**
 * renderer.js — the only layer allowed to touch UI chrome DOM
 * (panels, buttons, hotbar, inventory grid, HUD text). It reads engine
 * state and subscribes to engine events to know when to redraw; it never
 * mutates engine state directly except by calling engine methods in
 * response to a real user action (click, slider drag, etc).
 *
 * The <video> element is the one exception — that's the camera sensor's
 * territory, not the renderer's, since it's a hardware boundary rather
 * than UI chrome. The renderer only reads its layout dimensions to map
 * detection boxes onto the screen.
 */

import { engine } from './engine.js';
import { getVideoElement, flipCamera } from './sensors/camera.js';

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
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v4M9 22h6"/></svg>',
};
const RARITY_COLOR = { common:'#9fb8c4', rare:'#4de8ff', epic:'#c86bff', legendary:'#ffb454', unique:'#ff3b4e' };
const PANEL_IDS = ['inventoryPanel','statusPanel','mapPanel','logPanel','settingsPanel'];

/* ---------------- ephemeral effects (not state, just animation) ---------------- */
export function showToast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
}

export function flashScreen(){
  const f = document.getElementById('shutterFlash');
  f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
}

export function setMicIndicator(active){
  document.getElementById('micIndicator').classList.toggle('live', !!active);
}

function flashHotbarSlot(i){
  const el = document.querySelectorAll('.hotbar .slot')[i];
  if(!el) return;
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
}

/* ---------------- hotbar ---------------- */
function renderHotbar(){
  const el = document.getElementById('hotbar');
  el.innerHTML = '';
  engine.hotbar.forEach((itemId, i)=>{
    const item = engine.inventory.find(x=>x.id===itemId);
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.innerHTML = `<span class="num">${i+1}</span>`;
    if(item){
      slot.style.setProperty('--slot-color', RARITY_COLOR[item.rarity]);
      slot.innerHTML += ICONS[item.icon] + (item.qty > 1 ? `<span class="qty">${item.qty}</span>` : '');
    }
    slot.addEventListener('click', ()=> engine.useHotbarSlot(i));
    el.appendChild(slot);
  });
}

/* ---------------- inventory ---------------- */
function renderInventory(){
  const grid = document.getElementById('invGrid');
  grid.innerHTML = '';
  const slots = 16;
  for(let i=0;i<slots;i++){
    const item = engine.inventory[i];
    const slot = document.createElement('div');
    if(item){
      slot.className = 'inv-slot';
      slot.style.setProperty('--slot-color', RARITY_COLOR[item.rarity]);
      slot.innerHTML = `<div class="rar"></div>${ICONS[item.icon]}${item.qty > 1 ? `<span class="qty">${item.qty}</span>` : ''}`;
      slot.addEventListener('click', ()=> openItemCard(item.id));
    } else {
      slot.className = 'inv-slot empty';
    }
    grid.appendChild(slot);
  }
}

function openItemCard(itemId){
  const item = engine.inventory.find(x=>x.id===itemId);
  if(!item) return;
  const card = document.getElementById('itemCard');
  const assignBtns = engine.hotbar.map((_,i)=>`<button class="mini-btn" data-slot="${i}">SLOT ${i+1}</button>`).join('');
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
    document.getElementById('popActivate').addEventListener('click', ()=>{
      engine.emit('run-tool', item.action);
      closeItemCard();
    });
  }
  card.querySelectorAll('[data-slot]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const slot = parseInt(btn.dataset.slot);
      engine.assignToHotbar(item.id, slot);
      showToast('ASSIGNED TO SLOT ' + (slot + 1));
      closeItemCard();
    });
  });
  document.getElementById('popClose').addEventListener('click', closeItemCard);
  document.getElementById('popDiscard').addEventListener('click', ()=>{
    const result = engine.discardItem(item.id);
    if(!result.ok){
      if(result.reason === 'key') showToast('CANNOT DISCARD — GATE KEY');
      else if(result.reason === 'tool') showToast('CANNOT DISCARD — CORE MODULE');
      return;
    }
    closeItemCard();
    showToast('DISCARDED: ' + result.item.name.toUpperCase());
  });
}
function closeItemCard(){ document.getElementById('itemPop').classList.remove('open'); }

/* ---------------- panels + hud visibility ---------------- */
function renderPanels(){
  PANEL_IDS.forEach(id=>{
    document.getElementById(id).classList.toggle('open', engine.openPanel === id);
  });
  document.getElementById('menuOrb').classList.remove('open');
  document.getElementById('radialMenu').classList.remove('open');
}

function renderHudVisibility(){
  document.getElementById('app').classList.toggle('hud-hidden', !engine.settings.hudVisible);
}

/* ---------------- data log ---------------- */
function escapeHtml(str){
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function renderLog(){
  const body = document.getElementById('logBody');
  if(engine.dataLog.length === 0){
    body.innerHTML = '<div class="log-empty">No entries yet. Activate Holo-Capture or Vox-Log from the hotbar or inventory to add one.</div>';
  } else {
    body.innerHTML = engine.dataLog.map((e)=>{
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
    btn.addEventListener('click', ()=> engine.deleteLogEntry(btn.dataset.id));
  });
  body.querySelectorAll('.log-copy').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const entry = engine.dataLog.find(e=>e.id === btn.dataset.id);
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
      sizeText = ` · ~${(est.usage/1048576).toFixed(1)} MB on this device`;
    } catch(err){}
  }
  el.textContent = `${engine.dataLog.length} ENTRIES${sizeText}`;
}

/* ---------------- detections ---------------- */
function renderDetections(){
  const layer = document.getElementById('detLayer');
  const video = getVideoElement();
  const cw = video.clientWidth, ch = video.clientHeight;
  const vw = video.videoWidth, vh = video.videoHeight;
  layer.innerHTML = '';
  if(!vw || !vh) return;
  const scale = Math.max(cw/vw, ch/vh);
  const offsetX = (cw - vw*scale) / 2;
  const offsetY = (ch - vh*scale) / 2;
  engine.detections.forEach(p=>{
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

/* ---------------- ambient chrome: clock, compass, battery, radar ---------------- */
function tickClock(){
  document.getElementById('clock').textContent = new Date().toLocaleTimeString('en-GB');
}

const CARDINALS = ['N','30','60','E','120','150','S','210','240','W','300','330'];
function buildCompass(){
  const track = document.getElementById('compassTrack');
  let html = '';
  for(let rep=0; rep<3; rep++){
    CARDINALS.forEach(c=>{ html += `<span class="${['N','E','S','W'].includes(c)?'card':''}">${c}</span>`; });
  }
  track.innerHTML = html;
}
let heading = 0, orientationActive = false;
function setHeading(h){
  heading = h;
  document.getElementById('compassTrack').style.transform = `translateX(calc(-50% - ${h*1.1}px))`;
}
function initCompass(){
  buildCompass();
  window.addEventListener('deviceorientationabsolute', e=>{ if(e.alpha!=null){ orientationActive=true; setHeading(e.alpha); }});
  window.addEventListener('deviceorientation', e=>{ if(!orientationActive && e.alpha!=null){ setHeading(e.alpha); }});
  setInterval(()=>{ if(!orientationActive){ setHeading((heading+0.4)%360); } }, 60);
}
function initBattery(){
  if(navigator.getBattery){
    navigator.getBattery().then(b=>{
      const el = document.getElementById('battReadout');
      const update = ()=>{
        const pct = Math.round(b.level * 100);
        el.textContent = pct + '%';
        el.classList.toggle('low', pct < 20);
      };
      update(); b.addEventListener('levelchange', update);
    });
  }
}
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

/* ---------------- settings UI reflects engine state ---------------- */
function renderSettingsUI(){
  document.body.setAttribute('data-theme', engine.settings.theme);
  document.querySelectorAll('.swatch').forEach(sw=>{
    sw.classList.toggle('active', sw.dataset.theme === engine.settings.theme);
  });
  document.getElementById('opacitySlider').value = Math.round(engine.settings.hudOpacity * 100);
  document.documentElement.style.setProperty('--hud-opacity', engine.settings.hudOpacity);
  document.getElementById('toggleObjectScan').classList.toggle('on', engine.settings.objectScanEnabled);
  document.getElementById('toggleScanlines').classList.toggle('on', engine.settings.scanlinesEnabled);
  document.getElementById('scanlinesLayer').style.display = engine.settings.scanlinesEnabled ? 'block' : 'none';
  document.getElementById('toggleVoiceCommands').classList.toggle('on', engine.settings.voiceCommandsEnabled);
  document.getElementById('toggleHudVisible').classList.toggle('on', engine.settings.hudVisible);
}

/* ---------------- camera / vision status banners ---------------- */
export function onCameraReady(){
  const video = getVideoElement();
  video.style.display = 'block';
  document.getElementById('fallbackBg').style.display = 'none';
  document.getElementById('permBanner').classList.remove('show');
}
export function onCameraError(err){
  const video = getVideoElement();
  video.style.display = 'none';
  document.getElementById('fallbackBg').style.display = 'block';
  const banner = document.getElementById('permBanner');
  banner.innerHTML = `<b>CAMERA UNAVAILABLE</b> — running in simulation mode (${err.name}). Camera access needs a secure context: open this over <b>https</b> or <b>localhost</b>, then grant permission when prompted.`;
  banner.classList.add('show');
}
export function onVisionError(){
  const banner = document.getElementById('permBanner');
  banner.innerHTML = `<b>VISION MODEL UNAVAILABLE</b> — couldn't load the detection model from the CDN. Check your internet connection and reload. Everything else still works.`;
  banner.classList.add('show');
}

/* ---------------- wire static controls to engine actions ---------------- */
function wireControls(){
  document.getElementById('menuOrb').addEventListener('click', ()=>{
    document.getElementById('menuOrb').classList.toggle('open');
    document.getElementById('radialMenu').classList.toggle('open');
  });
  document.querySelectorAll('.radial-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      engine.openPanelByName(btn.dataset.panel);
      document.getElementById('menuOrb').classList.remove('open');
      document.getElementById('radialMenu').classList.remove('open');
    });
  });
  document.querySelectorAll('[data-close]').forEach(btn=>{
    btn.addEventListener('click', ()=> engine.closeAllPanels());
  });
  document.getElementById('itemPop').addEventListener('click', (e)=>{
    if(e.target.id === 'itemPop') closeItemCard();
  });

  document.querySelectorAll('.swatch').forEach(sw=>{
    sw.addEventListener('click', ()=> engine.setTheme(sw.dataset.theme));
  });
  document.getElementById('opacitySlider').addEventListener('input', e=>{
    engine.setOpacity(e.target.value / 100);
  });
  document.getElementById('toggleObjectScan').addEventListener('click', ()=>{
    engine.setObjectScanEnabled(!engine.settings.objectScanEnabled);
  });
  document.getElementById('toggleScanlines').addEventListener('click', ()=>{
    engine.setScanlinesEnabled(!engine.settings.scanlinesEnabled);
  });
  document.getElementById('toggleVoiceCommands').addEventListener('click', ()=>{
    engine.setVoiceCommandsEnabled(!engine.settings.voiceCommandsEnabled);
  });
  document.getElementById('toggleHudVisible').addEventListener('click', ()=>{
    engine.toggleHud();
  });
  document.getElementById('btnReset').addEventListener('click', ()=> engine.resetInventory());
  document.getElementById('btnClearLog').addEventListener('click', ()=> engine.clearLog());
  document.getElementById('btnCalibrate').addEventListener('click', ()=>{
    if(typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function'){
      DeviceOrientationEvent.requestPermission().then(state=>{
        showToast(state === 'granted' ? 'COMPASS LINKED' : 'PERMISSION DENIED');
      }).catch(()=> showToast('PERMISSION DENIED'));
    } else {
      showToast('COMPASS AUTO-LINKED');
    }
  });
  document.getElementById('btnFlipCam').addEventListener('click', async ()=>{
    const facing = await flipCamera();
    showToast('CAMERA: ' + (facing === 'user' ? 'FRONT' : 'REAR'));
  });
}

/* ---------------- gestures ---------------- */
function wireGestures(){
  let lastTapTime = 0;
  let lastTapX = 0, lastTapY = 0;
  const DOUBLE_TAP_MS = 350;
  const DOUBLE_TAP_DRIFT_PX = 40;

  document.getElementById('app').addEventListener('pointerup', (e)=>{
    // ignore taps on any interactive chrome — only bare camera view double-taps count
    if(e.target.closest('.panel, .hud-top, .hud-bottom, .item-pop, .radial-menu, .det-box')) return;

    const now = Date.now();
    const dx = Math.abs(e.clientX - lastTapX);
    const dy = Math.abs(e.clientY - lastTapY);
    const isDoubleTap = (now - lastTapTime < DOUBLE_TAP_MS) && dx < DOUBLE_TAP_DRIFT_PX && dy < DOUBLE_TAP_DRIFT_PX;

    if(isDoubleTap){
      engine.toggleHud();
      showToast(engine.settings.hudVisible ? 'HUD VISIBLE' : 'HUD HIDDEN');
      lastTapTime = 0; // consume the pair so a third tap starts fresh
    } else {
      lastTapTime = now;
      lastTapX = e.clientX;
      lastTapY = e.clientY;
    }
  });
}

/* ---------------- init ---------------- */
export function init(){
  buildRadar();
  initCompass();
  initBattery();
  setInterval(tickClock, 1000); tickClock();

  wireControls();
  wireGestures();

  engine.addEventListener('toast', e=> showToast(e.detail));
  engine.addEventListener('hotbar-changed', renderHotbar);
  engine.addEventListener('hotbar-flash', e=> flashHotbarSlot(e.detail));
  engine.addEventListener('inventory-changed', renderInventory);
  engine.addEventListener('log-changed', renderLog);
  engine.addEventListener('detections-changed', renderDetections);
  engine.addEventListener('panel-changed', renderPanels);
  engine.addEventListener('settings-changed', ()=>{ renderSettingsUI(); renderHudVisibility(); });

  renderHotbar();
  renderInventory();
  renderLog();
  renderPanels();
  renderSettingsUI();
  renderHudVisibility();
}
