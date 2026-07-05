/**
 * main.js — bootstrap and orchestration.
 * This is the one file allowed to know about every layer at once. It
 * wires sensor callbacks into engine mutations, and reacts to engine
 * events that require starting/stopping a sensor (e.g. toggling object
 * scan on/off). The engine and sensors never import each other directly.
 */

import { engine } from './engine.js';
import * as camera from './sensors/camera.js';
import * as vision from './sensors/vision.js';
import * as speech from './sensors/speech.js';
import * as renderer from './renderer.js';

function runCapture(){
  const video = camera.getVideoElement();
  if(video.style.display === 'none' || !video.videoWidth){
    engine.emit('toast', 'NO CAMERA FEED TO CAPTURE');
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
  engine.addLogEntry({ type:'photo', time:timeStr, dataUrl });
  renderer.flashScreen();
  engine.emit('toast', 'CAPTURE SAVED TO LOG');
}

function handleVoiceCommand(parsed){
  switch(parsed.intent){
    case 'SHOW_HUD':        engine.setHudVisible(true); engine.emit('toast', 'HUD VISIBLE'); break;
    case 'HIDE_HUD':        engine.setHudVisible(false); engine.emit('toast', 'HUD HIDDEN'); break;
    case 'OPEN_INVENTORY':  engine.openPanelByName('inventoryPanel'); break;
    case 'OPEN_STATUS':     engine.openPanelByName('statusPanel'); break;
    case 'OPEN_MAP':        engine.openPanelByName('mapPanel'); break;
    case 'OPEN_LOG':        engine.openPanelByName('logPanel'); break;
    case 'OPEN_SETTINGS':   engine.openPanelByName('settingsPanel'); break;
    case 'CLOSE_PANEL':     engine.closeAllPanels(); break;
    case 'CAPTURE':         runCapture(); break;
    case 'CLEAR_LOG':       engine.clearLog(); break;
    case 'RESET_INVENTORY': engine.resetInventory(); break;
    case 'USE_SLOT':        engine.useHotbarSlot(parsed.slot); break;
  }
}

async function init(){
  renderer.init();
  await engine.loadLog();

  try{
    await camera.startCamera();
    renderer.onCameraReady();
  } catch(err){
    renderer.onCameraError(err);
  }

  engine.emit('toast', 'LOADING VISION MODEL...');
  try{
    await vision.loadModel();
    engine.emit('toast', 'VISION ONLINE');
    if(engine.settings.objectScanEnabled){
      vision.startDetectionLoop(preds=> engine.setDetections(preds));
    }
  } catch(err){
    console.error(err);
    renderer.onVisionError();
  }

  speech.setHandlers({
    command: handleVoiceCommand,
    transcript: (text)=> engine.addLogEntry({ type:'voice', time:new Date().toLocaleString(), text }),
    listeningChange: (isListening)=> renderer.setMicIndicator(isListening),
  });

  engine.addEventListener('run-tool', (e)=>{
    if(e.detail === 'capture') runCapture();
    else if(e.detail === 'voice') speech.startDictation();
  });

  engine.addEventListener('settings-changed', ()=>{
    if(engine.settings.objectScanEnabled){
      vision.startDetectionLoop(preds=> engine.setDetections(preds));
    } else {
      vision.stopDetectionLoop();
      engine.setDetections([]);
    }
    if(engine.settings.voiceCommandsEnabled) speech.startCommandMode();
    else speech.stopCommandMode();
  });

  if(navigator.storage && navigator.storage.persist){
    navigator.storage.persist().catch(()=>{});
  }
}

document.addEventListener('DOMContentLoaded', init);
