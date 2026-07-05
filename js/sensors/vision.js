/**
 * sensors/vision.js — object detection.
 * Emits raw predictions in video-pixel space via a callback; has no idea
 * how (or whether) they get drawn on screen. Coordinate mapping to the
 * displayed layout is the renderer's job, since that depends on CSS
 * layout the sensor shouldn't need to know about.
 */

import { getVideoElement } from './camera.js';

let cocoModel = null;
let running = false;
let timerHandle = null;

export async function loadModel(){
  cocoModel = await cocoSsd.load({ base:'lite_mobilenet_v2' });
  return cocoModel;
}

export function isModelLoaded(){
  return !!cocoModel;
}

/**
 * Self-scheduling loop: only queues the next detection after the current
 * one resolves, so a slow/thermal-throttled device skips frames instead
 * of piling up overlapping detect() calls. Also skips work entirely while
 * the tab is hidden.
 */
export function startDetectionLoop(onDetections, intervalMs = 450){
  if(running) return;
  running = true;

  const tick = async ()=>{
    if(!running) return;
    if(cocoModel && document.visibilityState === 'visible'){
      const video = getVideoElement();
      if(video.readyState >= 2 && video.style.display !== 'none'){
        try{
          const preds = await cocoModel.detect(video);
          onDetections(preds.filter(p=>p.score > 0.55).slice(0, 6));
        } catch(err){
          // transient detect() errors (e.g. video not ready) are safe to ignore
        }
      }
    }
    if(running) timerHandle = setTimeout(tick, intervalMs);
  };

  tick();
}

export function stopDetectionLoop(){
  running = false;
  clearTimeout(timerHandle);
  timerHandle = null;
}
