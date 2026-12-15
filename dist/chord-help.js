export function chordHelp(mode='expanded'){
 const compact=mode==='compact',title=compact?'Meet your chord':'Type, voicing &amp; inversion';
 const copy=compact?`<p><strong>Chord type — what kind?</strong> A chord is a few notes played together. Major and minor are two kinds of chord. Try both and listen to how the sound changes.</p><p><strong>Voicing — how shall we play it?</strong> We can play the notes close together, spread them out, or share them between two hands. These are different ways to play a chord.</p><p><strong>Inversion — which note is at the bottom?</strong> Play C–E–G. Now play E–G–C, with the C higher up. It is still a C major chord, with a different note at the bottom.</p><p><strong>Try it together.</strong> Choose a chord and tap Hear. Tap Next, then Hear again. Each version is another way to play your chord. What can you hear changing?</p>`:`<p><strong>Chord type</strong> is the interval recipe: major, minor, dominant seventh and so on. C–E–G is C major; changing E to E♭ makes C minor.</p><p><strong>Voicing</strong> is how you arrange the notes: their octaves, spacing, which notes you include and how you share them between hands. A full chord includes its chord tones; a shell keeps a few defining tones; a rootless voicing leaves out the root.</p><p><strong>Inversion</strong> describes which chord member is lowest. C–E–G is root position, E–G–C is first inversion and G–C–E is second inversion. The chord stays C major.</p><p>For rootless voicings, the builder cycles arrangements of the remaining notes. If another hand or instrument plays the root below, the whole harmony can still be in root position.</p>`;
 return `<div class="chord-help"><button type="button" class="chord-help-trigger" aria-label="${compact?'About chords and different ways to play them':'About chord types, voicings and inversions'}" aria-expanded="false" aria-controls="chord-education"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .3c0 1.7-2.5 1.9-2.5 3.7"/><circle cx="12" cy="16.7" r=".8" fill="currentColor" stroke="none"/></svg></button><div id="chord-education" class="chord-education" role="region" aria-labelledby="chord-education-title" hidden><div class="chord-education-heading"><strong id="chord-education-title">${title}</strong><button type="button" class="chord-help-close" aria-label="Close chord explanation">×</button></div><div class="chord-education-copy">${copy}</div></div></div>`;
}

// Delegate so rebuilding the editor never leaves handlers on detached controls.
export function mountChordHelp(root){
 let current=null,pinned=false,timer;
 const cancelTimer=()=>clearTimeout(timer);
 const close=(restoreFocus=false)=>{
  cancelTimer();if(!current)return;
  const help=current;current=null;pinned=false;
  help.querySelector('.chord-education').hidden=true;
  const trigger=help.querySelector('.chord-help-trigger');trigger.setAttribute('aria-expanded','false');
  if(restoreFocus)trigger.focus({preventScroll:true});
 };
 const open=help=>{
  cancelTimer();if(current!==help){close();current=help;}
  help.querySelector('.chord-education').hidden=false;
  help.querySelector('.chord-help-trigger').setAttribute('aria-expanded','true');
 };
 root.addEventListener('pointerover',e=>{
  const help=e.target.closest('.chord-help');if(!help||e.pointerType!=='mouse')return;
  cancelTimer();if(e.target.closest('.chord-help-trigger'))open(help);
 });
 root.addEventListener('pointerout',e=>{
  if(!current||pinned||e.pointerType!=='mouse'||!current.contains(e.target)||current.contains(e.relatedTarget))return;
  timer=setTimeout(()=>close(),180);
 });
 root.addEventListener('click',e=>{
  const trigger=e.target.closest('.chord-help-trigger');
  if(trigger){const help=trigger.closest('.chord-help');if(current===help&&pinned)close();else{open(help);pinned=true;}return;}
  if(e.target.closest('.chord-help-close'))close(true);
 });
 root.addEventListener('pointerdown',e=>{if(current&&!current.contains(e.target))close();},true);
 root.addEventListener('focusout',e=>{if(current&&current.contains(e.target)&&!current.contains(e.relatedTarget))close();});
 root.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&current&&!current.isConnected)close();
  if(e.key==='Escape'&&current){e.preventDefault();e.stopImmediatePropagation();close(true);}
 },true);
}
