import {TUNINGS,PITCH_NAMES,frequencyFor,noteName,centsFrom,tuningState,closestString,detectPitch} from './tuner-model.js';
import {createTunerMicrophone} from './tuner-microphone.js';
import {createTunerReference} from './tuner-reference.js';
const $=s=>document.querySelector(s),storageKey='music-phrasebook-tuning-v1';
let saved;try{saved=JSON.parse(localStorage.getItem(storageKey));}catch{}
let tuning=tuningState(saved),selected=null,detected=null,highlight=null,history=[],lastSignal=0,referenceString=null;
const preset=$('#tuning-preset');preset.innerHTML=TUNINGS.map(t=>`<option value="${t.id}">${t.name}</option>`).join('')+'<option value="custom">Custom tuning</option>';
function keepTuning(){
 try{localStorage.setItem(storageKey,JSON.stringify(tuning));$('#tuning-storage').textContent='Your tuning is saved on this browser.';}
 catch{$('#tuning-storage').textContent='Your tuning applies for this visit; browser storage is unavailable.';}
}
function showSelection(){
 $('#auto-string').setAttribute('aria-pressed',String(selected===null));
 document.querySelectorAll('[data-tune-string]').forEach((button,index)=>{button.setAttribute('aria-pressed',String(index===(selected??highlight)));});
}
function resetReading(){
 detected=null;history=[];highlight=null;$('#meter-needle').hidden=true;$('#heard-note').textContent='A4 reference · 440 Hz';$('#target-note').textContent=selected===null?'—':noteName(tuning.notes[selected]);$('#target-caption').textContent=selected===null?'Closest string':'Selected string';
 $('#tuning-meter').setAttribute('aria-valuenow','0');$('#tuning-meter').setAttribute('aria-valuetext','Waiting for a note');
 document.querySelectorAll('.in-tune').forEach(el=>el.classList.remove('in-tune'));showSelection();
}
function renderTuning(){
 reference.stop();
 preset.value=tuning.preset;
 const lowest=Math.min(...tuning.notes),range=Math.max(1,Math.max(...tuning.notes)-lowest);
 $('#reference-strings').innerHTML=tuning.notes.map((note,index)=>`<button type="button" class="reference-string${note<59?' wound':''}" data-play-string="${index}" aria-label="Play string ${tuning.notes.length-index}, ${noteName(note)}" style="--string-weight:${(1+3*(1-(note-lowest)/range)).toFixed(2)}px"><span class="string-number" aria-hidden="true">${tuning.notes.length-index}</span><span class="reference-note"><strong>${noteName(note)}</strong><small>${frequencyFor(note).toFixed(1)} Hz</small></span><span class="string-line" aria-hidden="true"></span><span class="string-anchor" aria-hidden="true"></span></button>`).join('');
 $('#string-targets').innerHTML=tuning.notes.map((note,index)=>`<button type="button" data-tune-string="${index}" aria-label="Tune string ${tuning.notes.length-index}, ${noteName(note)}" aria-pressed="false"><small>String ${tuning.notes.length-index}</small><strong>${noteName(note)}</strong><small>${frequencyFor(note).toFixed(1)} Hz</small></button>`).join('');
 $('#string-settings').innerHTML=tuning.notes.map((note,index)=>`<div class="string-setting"><span>String ${tuning.notes.length-index}</span><label>Note<select data-string-note="${index}" aria-label="Note for string ${tuning.notes.length-index}">${PITCH_NAMES.map((name,pc)=>`<option value="${pc}" ${pc===note%12?'selected':''} ${12*(Math.floor(note/12))+pc<21?'disabled':''}>${name}</option>`).join('')}</select></label><label>Octave<select data-string-octave="${index}" aria-label="Octave for string ${tuning.notes.length-index}">${Array.from({length:7},(_,octave)=>`<option value="${octave}" ${octave===Math.floor(note/12)-1?'selected':''} ${(octave+1)*12+note%12<21?'disabled':''}>${octave}</option>`).join('')}</select></label><button type="button" data-remove-string="${index}" aria-label="Remove string ${tuning.notes.length-index}" ${tuning.notes.length===1?'disabled':''}>×</button></div>`).join('');
 $('#add-string').disabled=tuning.notes.length>=12;selected=null;resetReading();keepTuning();
}
function readPitch(samples,rate){
 const result=detectPitch(samples,rate),now=performance.now();
 if(!result){if(now-lastSignal>900){resetReading();$('#tuning-feedback').textContent='Play one open string and let it ring.';}return;}
 lastSignal=now;
 if(history.length&&Math.abs(1200*Math.log2(result.frequency/history.at(-1)))>80)history=[];
 history.push(result.frequency);if(history.length>5)history.shift();const sorted=[...history].sort((a,b)=>a-b);detected=sorted[Math.floor(sorted.length/2)];
 const index=selected??closestString(detected,tuning.notes),target=tuning.notes[index],cents=centsFrom(detected,target),rounded=Math.round(cents),inTune=Math.abs(cents)<=5;
 highlight=index;$('#target-note').textContent=noteName(target);$('#target-caption').textContent=(selected===null?'Closest':'Selected')+' string · '+(tuning.notes.length-index);
 const heard=Math.round(69+12*Math.log2(detected/440));$('#heard-note').textContent='Hearing '+noteName(heard)+' · '+detected.toFixed(1)+' Hz';
 $('#meter-needle').hidden=false;$('#meter-needle').style.left=(50+Math.max(-50,Math.min(50,cents)))+'%';
 const feedback=inTune?'In tune':Math.abs(rounded)+' cents '+(cents<0?'flat — tune up':'sharp — tune down');$('#tuning-feedback').textContent=feedback;
 $('#tuning-meter').setAttribute('aria-valuenow',String(Math.max(-50,Math.min(50,rounded))));$('#tuning-meter').setAttribute('aria-valuetext',feedback);
 showSelection();document.querySelectorAll('[data-tune-string]').forEach((button,i)=>button.classList.toggle('in-tune',inTune&&i===index));
}
const reference=createTunerReference({AudioContext:window.AudioContext||window.webkitAudioContext,onState(state,note){
 const playing=state==='playing',starting=state==='starting';
 $('#reference-state').textContent=playing?`Playing string ${tuning.notes.length-referenceString} · ${noteName(note)}`:starting?'Starting sound…':state==='error'?note:'Tap a string to hear its note.';
 $('#reference-state').classList.toggle('error',state==='error');$('#stop-reference').disabled=!playing&&!starting;
 document.querySelectorAll('[data-play-string]').forEach((button,index)=>button.classList.toggle('playing',playing&&index===referenceString));
}});
const microphone=createTunerMicrophone({mediaDevices:navigator.mediaDevices,AudioContext:window.AudioContext||window.webkitAudioContext,onData:readPitch,requestFrame:fn=>requestAnimationFrame(fn),cancelFrame:id=>cancelAnimationFrame(id),onState(state,message){
 const listening=state==='listening',starting=state==='starting';$('#listen').textContent=listening?'Stop tuner':starting?'Cancel':'Start tuner';$('#mic-state').textContent=message;$('#mic-state').classList.toggle('error',state==='error');
 resetReading();$('#tuning-feedback').textContent=listening?'Play one open string and let it ring.':starting?'Waiting for microphone permission.':state==='error'?message:'Press Start tuner to listen.';
}});
function showMode(ear){
 reference.stop();microphone.stop();
 $('#ear-view').hidden=!ear;$('#microphone-view').hidden=ear;
 $('#ear-mode').setAttribute('aria-pressed',String(ear));$('#microphone-mode').setAttribute('aria-pressed',String(!ear));
}
$('#ear-mode').onclick=()=>showMode(true);$('#microphone-mode').onclick=()=>showMode(false);
$('#reference-strings').onclick=e=>{const button=e.target.closest('[data-play-string]');if(!button)return;referenceString=Number(button.dataset.playString);void reference.play(tuning.notes[referenceString]);};
$('#stop-reference').onclick=()=>reference.stop();
$('#listen').onclick=()=>microphone.running()?microphone.stop():void microphone.start();
$('#auto-string').onclick=()=>{selected=null;resetReading();};
$('#string-targets').onclick=e=>{const button=e.target.closest('[data-tune-string]');if(!button)return;selected=Number(button.dataset.tuneString);resetReading();};
preset.onchange=()=>{const match=TUNINGS.find(t=>t.id===preset.value);if(match){tuning={preset:match.id,notes:[...match.notes]};renderTuning();}else{tuning.preset='custom';keepTuning();}};
$('#string-settings').onchange=e=>{
 const index=Number(e.target.dataset.stringNote??e.target.dataset.stringOctave);if(!Number.isInteger(index)||!tuning.notes[index])return;
 const old=tuning.notes[index],pc=e.target.hasAttribute('data-string-note')?Number(e.target.value):old%12,octave=e.target.hasAttribute('data-string-octave')?Number(e.target.value):Math.floor(old/12)-1;
 tuning.notes[index]=Math.max(21,Math.min(95,(octave+1)*12+pc));tuning.preset='custom';renderTuning();
};
$('#string-settings').onclick=e=>{const button=e.target.closest('[data-remove-string]');if(!button||tuning.notes.length<=1)return;tuning.notes.splice(Number(button.dataset.removeString),1);tuning.preset='custom';renderTuning();};
$('#add-string').onclick=()=>{if(tuning.notes.length>=12)return;tuning.notes.push(Math.min(95,tuning.notes.at(-1)+5));tuning.preset='custom';renderTuning();};
function stopTuner(){reference.stop();microphone.stop();}
window.addEventListener('pagehide',stopTuner);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTuner();});
renderTuning();
