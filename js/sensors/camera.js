/**
 * sensors/camera.js — owns the camera stream and the <video> element.
 * The <video> tag is the hardware boundary, not UI chrome, so it's fair
 * game for a sensor module to touch. Everything else (fallback banners,
 * error messages) is the renderer's job — this module just throws.
 */

let currentStream = null;
let currentFacing = 'environment';

export function getVideoElement(){
  return document.getElementById('cam');
}

export async function startCamera(){
  const video = getVideoElement();
  if(currentStream){ currentStream.getTracks().forEach(t=>t.stop()); }
  currentStream = await navigator.mediaDevices.getUserMedia({
    video:{ facingMode: currentFacing },
    audio:false,
  });
  video.srcObject = currentStream;
  return video;
}

export async function flipCamera(){
  currentFacing = currentFacing === 'environment' ? 'user' : 'environment';
  await startCamera();
  return currentFacing;
}

export function getFacing(){
  return currentFacing;
}
