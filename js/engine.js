/**
 * engine.js — state + business logic.
 * No DOM references anywhere in this file, on purpose. This is the layer
 * that should still make sense if the "screen" someday isn't a phone
 * browser at all. It only knows about data and emits events when that
 * data changes; it never reaches out and draws anything.
 */

import { dbGetAll, dbPut, dbDelete, dbClear } from './storage.js';

export const DEFAULT_INVENTORY = [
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

const DEFAULT_HOTBAR = [9,10,1,2,null,null];
const MAX_LOG_ENTRIES = 200;

export const PANELS = ['inventoryPanel','statusPanel','mapPanel','logPanel','settingsPanel'];

class Engine extends EventTarget {
  constructor(){
    super();
    this.inventory = JSON.parse(JSON.stringify(DEFAULT_INVENTORY));
    this.hotbar = [...DEFAULT_HOTBAR];
    this.dataLog = [];
    this.detections = []; // raw video-pixel-space predictions; renderer maps to screen space
    this.openPanel = null;
    this.settings = {
      theme: 'cyan',
      hudOpacity: 1,
      objectScanEnabled: true,
      scanlinesEnabled: true,
      hudVisible: true,
      voiceCommandsEnabled: false,
    };
  }

  emit(type, detail){ this.dispatchEvent(new CustomEvent(type, { detail })); }

  /* ---------------- log ---------------- */
  async loadLog(){
    try{
      const entries = await dbGetAll();
      entries.sort((a,b)=> (b.ts||0) - (a.ts||0));
      this.dataLog = entries;
    } catch(err){
      console.error('Could not read stored log', err);
    }
    this.emit('log-changed');
  }

  async addLogEntry(entry){
    entry.ts = Date.now();
    entry.id = entry.ts + '-' + Math.random().toString(16).slice(2,8);
    this.dataLog.unshift(entry);
    this.emit('log-changed');
    try{
      await dbPut(entry);
    } catch(err){
      console.error('IndexedDB write failed', err);
      this.emit('toast', 'COULD NOT SAVE TO DEVICE STORAGE');
    }
    if(this.dataLog.length > MAX_LOG_ENTRIES){
      const overflow = this.dataLog.slice(MAX_LOG_ENTRIES);
      this.dataLog = this.dataLog.slice(0, MAX_LOG_ENTRIES);
      for(const e of overflow){ try{ await dbDelete(e.id); } catch(err){} }
      this.emit('log-changed');
    }
  }

  async deleteLogEntry(id){
    this.dataLog = this.dataLog.filter(e=>e.id !== id);
    this.emit('log-changed');
    try{ await dbDelete(id); } catch(err){ console.error(err); }
  }

  async clearLog(){
    this.dataLog = [];
    this.emit('log-changed');
    try{ await dbClear(); } catch(err){ console.error(err); }
    this.emit('toast', 'LOG CLEARED');
  }

  /* ---------------- inventory / hotbar ---------------- */
  useHotbarSlot(i){
    const itemId = this.hotbar[i];
    if(!itemId) return;
    const item = this.inventory.find(x=>x.id===itemId);
    if(!item) return;
    this.emit('hotbar-flash', i);
    if(item.type === 'tool'){
      this.emit('run-tool', item.action);
      return;
    }
    if(item.type === 'consumable'){
      item.qty -= 1;
      this.emit('toast', 'USED: ' + item.name.toUpperCase());
      if(item.qty <= 0){
        this.inventory = this.inventory.filter(x=>x.id!==item.id);
        this.hotbar[i] = null;
      }
      this.emit('inventory-changed');
      this.emit('hotbar-changed');
    } else {
      this.emit('toast', 'ACTIVATED: ' + item.name.toUpperCase());
    }
  }

  assignToHotbar(itemId, slot){
    this.hotbar[slot] = itemId;
    this.emit('hotbar-changed');
  }

  discardItem(itemId){
    const item = this.inventory.find(x=>x.id===itemId);
    if(!item) return { ok:false, reason:'not-found' };
    if(item.type === 'key') return { ok:false, reason:'key' };
    if(item.type === 'tool') return { ok:false, reason:'tool' };
    this.inventory = this.inventory.filter(x=>x.id!==itemId);
    this.hotbar = this.hotbar.map(id=> id===itemId ? null : id);
    this.emit('inventory-changed');
    this.emit('hotbar-changed');
    return { ok:true, item };
  }

  resetInventory(){
    this.inventory = JSON.parse(JSON.stringify(DEFAULT_INVENTORY));
    this.hotbar = [...DEFAULT_HOTBAR];
    this.emit('inventory-changed');
    this.emit('hotbar-changed');
    this.emit('toast', 'INVENTORY RESET');
  }

  /* ---------------- detections ---------------- */
  setDetections(preds){
    this.detections = preds;
    this.emit('detections-changed');
  }

  /* ---------------- settings ---------------- */
  setTheme(theme){ this.settings.theme = theme; this.emit('settings-changed'); }
  setOpacity(v){ this.settings.hudOpacity = v; this.emit('settings-changed'); }
  setObjectScanEnabled(on){ this.settings.objectScanEnabled = on; this.emit('settings-changed'); }
  setScanlinesEnabled(on){ this.settings.scanlinesEnabled = on; this.emit('settings-changed'); }
  setVoiceCommandsEnabled(on){ this.settings.voiceCommandsEnabled = on; this.emit('settings-changed'); }

  setHudVisible(v){
    this.settings.hudVisible = v;
    if(!v) this.openPanel = null;
    this.emit('settings-changed');
    this.emit('panel-changed');
  }
  toggleHud(){ this.setHudVisible(!this.settings.hudVisible); }

  /* ---------------- panels ---------------- */
  openPanelByName(name){
    if(!this.settings.hudVisible) this.setHudVisible(true);
    this.openPanel = (this.openPanel === name) ? null : name;
    this.emit('panel-changed');
  }
  closeAllPanels(){
    this.openPanel = null;
    this.emit('panel-changed');
  }
}

export const engine = new Engine();
