/**
 * sensors/speech.js — voice input, in two modes:
 *
 *  - "commands": continuous listening for short control phrases
 *    ("show the hud", "open inventory", "slot two"). Restarts itself
 *    automatically, since iOS Safari's continuous recognition tends to
 *    stop itself after a pause regardless of the `continuous` flag.
 *  - "dictation": one-shot, for a Vox-Log memo's actual transcript.
 *
 * Only one SpeechRecognition session runs at a time. Starting dictation
 * while command mode is active pauses command mode and resumes it after,
 * so the two never fight over the microphone.
 */

const SLOT_WORDS = { one:1, two:2, three:3, four:4, five:5, six:6,
  '1':1, '2':2, '3':3, '4':4, '5':5, '6':6 };

const COMMAND_PATTERNS = [
  { intent:'SHOW_HUD',        re:/show( the)?( hud| display| overlay)?$/ },
  { intent:'HIDE_HUD',        re:/hide( the)?( hud| display| overlay)?$/ },
  { intent:'OPEN_INVENTORY',  re:/(open|show)( the)? inventory|^inventory$/ },
  { intent:'OPEN_STATUS',     re:/(open|show)( the)? status|^status$/ },
  { intent:'OPEN_MAP',        re:/(open|show)( the)? map|^map$/ },
  { intent:'OPEN_LOG',        re:/(open|show)( the)?( data)? log|^log$/ },
  { intent:'OPEN_SETTINGS',   re:/(open|show)( the)?( settings|config)|^settings$/ },
  { intent:'CLOSE_PANEL',     re:/^close|go back|dismiss/ },
  { intent:'CAPTURE',         re:/take (a )?(photo|picture|snapshot)|^capture$/ },
  { intent:'CLEAR_LOG',       re:/clear( the)? log/ },
  { intent:'RESET_INVENTORY', re:/reset( the)? inventory/ },
];

export function parseCommand(text){
  const t = text.toLowerCase().trim();
  for(const { intent, re } of COMMAND_PATTERNS){
    if(re.test(t)) return { intent };
  }
  const slotMatch = t.match(/slot (\w+)/);
  if(slotMatch && SLOT_WORDS[slotMatch[1]]){
    return { intent:'USE_SLOT', slot: SLOT_WORDS[slotMatch[1]] - 1 };
  }
  return null;
}

function getSR(){
  return window.SpeechRecognition || window.webkitSpeechRecognition;
}

export function isSupported(){
  return !!getSR();
}

let recognition = null;
let mode = 'idle'; // 'idle' | 'commands' | 'dictation'
let handlers = { command:null, transcript:null, listeningChange:null };

export function setHandlers(next){
  handlers = { ...handlers, ...next };
}

function teardown(){
  if(recognition){
    recognition.onend = null;
    recognition.onerror = null;
    recognition.onresult = null;
    try{ recognition.stop(); } catch(err){}
    recognition = null;
  }
}

export function startCommandMode(){
  if(!isSupported()) return false;
  if(mode === 'commands') return true;
  teardown();
  mode = 'commands';

  recognition = new (getSR())();
  recognition.lang = 'en-US';
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (e)=>{
    const text = e.results[e.results.length - 1][0].transcript;
    const parsed = parseCommand(text);
    if(parsed && handlers.command) handlers.command(parsed, text);
  };
  recognition.onend = ()=>{
    // iOS Safari often ends continuous recognition on its own; restart
    // automatically as long as we're still supposed to be in command mode.
    if(mode === 'commands'){
      try{ recognition.start(); } catch(err){}
    } else if(handlers.listeningChange){
      handlers.listeningChange(false);
    }
  };
  recognition.onerror = ()=>{ /* onend follows and handles restart/cleanup */ };

  recognition.start();
  if(handlers.listeningChange) handlers.listeningChange(true);
  return true;
}

export function stopCommandMode(){
  if(mode !== 'commands') return;
  mode = 'idle';
  teardown();
  if(handlers.listeningChange) handlers.listeningChange(false);
}

export function startDictation(){
  if(!isSupported()) return false;
  const resumeCommandsAfter = mode === 'commands';
  teardown();
  mode = 'dictation';

  recognition = new (getSR())();
  recognition.lang = 'en-US';
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (e)=>{
    const text = e.results[0][0].transcript;
    if(handlers.transcript) handlers.transcript(text);
  };
  recognition.onend = ()=>{
    mode = 'idle';
    if(handlers.listeningChange) handlers.listeningChange(false);
    if(resumeCommandsAfter) startCommandMode();
  };
  recognition.onerror = ()=>{
    mode = 'idle';
    if(handlers.listeningChange) handlers.listeningChange(false);
  };

  recognition.start();
  if(handlers.listeningChange) handlers.listeningChange(true);
  return true;
}

export function getMode(){
  return mode;
}
