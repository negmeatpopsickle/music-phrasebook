// Screen controls reuse their existing DOM nodes and handlers; music and print
// layout are independent of this organisation.
export function organiseWorkspace(document,icon){
 const q=s=>document.querySelector(s),header=q('.app-header'),nav=header.querySelector('nav');
 const line=document.createElement('div');line.className='song-line';
 // Practice is a shared view, and both modes use the same editable tempo.
 q('.view-switch').removeAttribute('data-expanded');
 for(const [id,glyph,label] of [['create-view','music','Edit'],['arrange-view','page','Practice']])q('#'+id).innerHTML=icon(glyph)+'<span>'+label+'</span>';
 q('.tempo-compact')?.remove();
 line.append(q('.title-area'),q('.view-switch'),q('.score-playback'));header.after(line);
 header.insertBefore(q('#controls-mode'),nav);q('#keep-btn').hidden=true;
 // The build writes the final markup; keep the unbuilt development shell usable too.
 if(!q('#delete-song-btn')){
  const button=document.createElement('button');button.id='delete-song-btn';button.type='button';button.className='icon-button';button.dataset.icon='trash';button.setAttribute('aria-label','Delete song');button.title='Delete song';button.disabled=true;q('#new-btn').after(button);
 }
 const pdf=q('#pdf-btn');q('.practice-zoom-controls').append(pdf);pdf.removeAttribute('data-expanded');pdf.setAttribute('aria-label','Export to PDF');pdf.title='Export to PDF';pdf.innerHTML=icon('download')+'<span class="practice-pdf-label">PDF</span>';
 const help=q('#shortcuts-btn');help.dataset.icon='help';help.classList.add('corner-help');help.setAttribute('aria-label','Help and keyboard shortcuts');help.title='Help and keyboard shortcuts';document.body.append(help);

 for(const [id,name,label] of [['layout-add-phrase','add-phrase','Add phrase'],['layout-add-text','text-box','Add text box'],['layout-undo','undo','Undo page formatting'],['layout-redo','redo','Redo page formatting'],['layout-tidy','tidy','Tidy phrases'],['layout-reorder','reorder-phrases','Reorder practice phrases']]){
  const button=q('#'+id),caption=button.textContent;button.innerHTML=icon(name)+`<span class="practice-action-label">${caption}</span>`;button.setAttribute('aria-label',label);button.title=label;
 }
 for(const [id,name,label] of [['layout-duplicate','copy','Duplicate phrase'],['layout-remove','trash','Delete from practice page']]){const button=q('#'+id);button.innerHTML=icon(name);button.setAttribute('aria-label',label);button.title=label;}
 document.addEventListener('pointerdown',event=>{
  const panel=q('.piano-expanded-tools'),toggle=q('#piano-tools-toggle');
  if(panel?.classList.contains('is-open')&&!panel.contains(event.target)&&!toggle?.contains(event.target)){
   panel.classList.remove('is-open');toggle?.setAttribute('aria-expanded','false');
  }
 },true);
 // The responsive layout depends only on viewport width, never the active mode.
 const widePiano=document.defaultView.matchMedia('(min-width:1250px)'),phonePiano=document.defaultView.matchMedia('(max-width:700px)');
 const placeTools=()=>placePianoAdvancedTools(q('.piano-entry-toolbar'),pianoToolbarLayout(document.defaultView.innerWidth));
 widePiano.addEventListener('change',placeTools);phonePiano.addEventListener('change',placeTools);
 const toolbar=q('.editor-toolbar');
 toolbar.prepend(q('.phrase-tabs'));
 q('.bar-tools').hidden=true;
 const more=document.createElement('details');more.id='stave-menu';more.className='tool-popover stave-menu';
 more.innerHTML=`<summary class="icon-button" aria-label="Stave options" title="Stave options">${icon('more')}</summary><div class="tool-panel"><div id="stave-score-options"></div><div id="phrase-options-content"></div></div>`;
 const quick=document.createElement('div');quick.className='stave-quick-tools';quick.setAttribute('role','group');quick.setAttribute('aria-label','Stave display');
 quick.innerHTML=`<button type="button" id="lyrics-toggle" data-expanded class="icon-button" data-icon="lyrics" aria-label="Lyrics" title="Lyrics" aria-pressed="false">${icon('lyrics')}</button><button type="button" id="beat-guides-toggle" data-expanded class="icon-button" data-icon="beats" aria-label="Beat guides" title="Beat guides" aria-pressed="true">${icon('beats')}</button>`;
 const repeat=document.createElement('button');repeat.id='repeat-selection';repeat.className='icon-button';repeat.setAttribute('data-expanded','');repeat.setAttribute('aria-label','Repeat selected bars');repeat.title='Repeat selected bars';repeat.innerHTML=icon('bar-repeat');
 const advanced=document.createElement('div');advanced.className='stave-expanded-tools';advanced.setAttribute('data-reserve-expanded','');advanced.setAttribute('role','group');advanced.setAttribute('aria-label','Expanded stave controls');
 advanced.append(...quick.children,q('#spacing-menu'),repeat);quick.append(more);toolbar.append(advanced,q('.history'),quick);
 const settings=q('#settings-panel');settings.hidden=false;q('#stave-menu>.tool-panel').prepend(settings);
 const oldRepeat=q('#repeat-menu');q('#stave-menu>.tool-panel').append(q('#copy-bar-next'));oldRepeat.hidden=true;document.body.append(oldRepeat);
 for(const id of ['staff-menu']){
  const source=q('#'+id),group=document.createElement('section');group.id=id;group.className='stave-control-group';
  if(source.hasAttribute('data-expanded'))group.setAttribute('data-expanded','');
  group.append(...source.querySelector('.tool-panel').children);source.remove();q('#stave-score-options').append(group);
 }

}
// Initial editor sizing is queued before this frame. Visibility (rather than
// display:none) allows the normal layout measurements to take place offscreen.
export function revealWorkspaceWhenReady(document,requestFrame=fn=>document.defaultView.requestAnimationFrame(fn)){
 if(!document.body.hasAttribute('data-app-startup'))return;
 requestFrame(()=>{
  document.body.removeAttribute('data-app-startup');
  document.querySelector('#app-startup-status')?.remove();
 });
}
export function mountPlayback(document,arrange){
 const menu=document.querySelector('#stave-menu');
 if(arrange){menu.open=false;document.querySelector('#spacing-menu').open=false;}
}
export function organisePiano(document){
 const q=s=>document.querySelector(s),section=q('.piano-section'),toolbar=q('.piano-entry-toolbar'),tools=q('.piano-main-tools'),metadata=q('.piano-metadata');
 if(!toolbar||!tools||!metadata)return;
 const scroll=document.createElement('div');scroll.className='piano-toolbar-scroll';scroll.setAttribute('aria-label','Piano controls');toolbar.before(scroll);scroll.append(toolbar);
 const left=document.createElement('div');left.className='piano-chord-column piano-toolbar-left';
 const field=metadata.querySelector('.chord-name-field'),notes=metadata.querySelector('.piano-names'),builder=tools.querySelector('.chord-builder');
 const chordTools=document.createElement('div');chordTools.className='expanded-chord-tools';
 const inversions=document.createElement('div');inversions.className='piano-inversion-tools';inversions.setAttribute('role','group');inversions.setAttribute('aria-label','Chord inversions');
 // Capture controls from their original containers before detaching anything.
 // Inversion arrows are shared; only accidentals belong to expanded tools.
 appendPresent(chordTools,...field.querySelectorAll('[data-chord-accidental]'));
 appendPresent(inversions,tools.querySelector('#invert-chord-down'),tools.querySelector('#invert-chord-up'));
 tools.classList.add('chord-toolbar-tools');placeChordSuggestion(field,tools);
 notes.classList.add('piano-inline-notes');appendPresent(left,builder,inversions,field,tools,notes);
 left.setAttribute('role','group');left.setAttribute('aria-label','Chord entry');
 const middle=document.createElement('div');middle.className='piano-toolbar-middle';middle.setAttribute('role','group');middle.setAttribute('aria-label','Note lengths');
 middle.append(q('#insert-piano'),q('.piano-duration'),q('#insert-rest'));
 const rhythm=document.createElement('div');rhythm.className='expanded-duration-tools';
 rhythm.append(...middle.querySelectorAll('.duration-tools > [data-expanded],.duration-tools > #triplet-toggle,.duration-tools > #tie-toggle'));
 const actions=q('.piano-controls');actions.classList.add('piano-toolbar-actions');actions.setAttribute('role','group');actions.setAttribute('aria-label','Edit and sound');
 actions.append(q('#multi-select'),q('#delete-note'),q('#selection-sound'));
 const edits=document.createElement('div');edits.className='expanded-edit-tools';edits.setAttribute('role','group');edits.setAttribute('aria-label','Copy, paste and duplicate');
 appendPresent(edits,q('#copy-notes'),q('#paste-notes'),q('#duplicate-note'));
 const advanced=document.createElement('div');advanced.className='piano-expanded-tools';advanced.setAttribute('data-reserve-expanded','');advanced.setAttribute('role','group');advanced.setAttribute('aria-label','Expanded piano controls');
 for(const group of [chordTools,rhythm,edits]){group.classList.add('piano-inline-advanced');group.setAttribute('data-reserve-expanded','');}
 advanced.append(chordTools,rhythm,edits);
 const toggle=document.createElement('button');toggle.type='button';toggle.id='piano-tools-toggle';toggle.className='icon-button';toggle.dataset.icon='settings';toggle.setAttribute('aria-label','More piano tools');toggle.title='More piano tools';toggle.setAttribute('aria-controls','piano-advanced-panel');advanced.id='piano-advanced-panel';
 advanced.classList.toggle('is-open',false);toggle.setAttribute('aria-expanded',String(false));
 toggle.addEventListener('click',()=>{const open=advanced.classList.toggle('is-open');toggle.setAttribute('aria-expanded',String(open));});
 actions.prepend(toggle);
 // On expanded phones, note entry and the final trash/sound controls share a row; on desktop
 // the wrapper is display:contents and preserves the three-column layout.
 const parked=q('.edit-end-tools');parked.className='piano-hidden-controls';parked.hidden=true;
 const noteRow=document.createElement('div');noteRow.className='piano-note-row';noteRow.append(middle,actions);
 toolbar.replaceChildren(left,noteRow,advanced,parked);metadata.remove();
 placePianoAdvancedTools(toolbar,pianoToolbarLayout(document.defaultView.innerWidth));
 const hints=document.createElement('div');hints.className='piano-toolbar-hints';hints.append(...section.querySelectorAll(':scope>.selection-hint'));section.append(hints);
 q('.piano-destination').remove();q('.piano-header').hidden=true;
 const gap=q('.bar-rhythm');if(gap)q('#phrase-options-content').append(gap);
}
// Choose one arrangement per viewport. On phones the same groups are present
// in both modes; CSS collapses the extras in Compact and reveals them in Expanded.
export function pianoToolbarLayout(width){return width>=1250?'inline':width<=700?'stacked':'overlay';}
export function placePianoAdvancedTools(toolbar,layout){
 if(!toolbar||toolbar.dataset.pianoLayout===layout)return;
 const q=s=>toolbar.querySelector(s),left=q('.piano-toolbar-left'),middle=q('.piano-toolbar-middle'),actions=q('.piano-toolbar-actions'),panel=q('.piano-expanded-tools');
 const chord=q('.expanded-chord-tools'),rhythm=q('.expanded-duration-tools'),edits=q('.expanded-edit-tools'),toggle=q('#piano-tools-toggle');
 if(!left||!middle||!actions||!panel||!chord||!rhythm||!edits||!toggle)return;
 if(layout!=='overlay'){
  left.insertBefore(chord,q('.chord-toolbar-tools'));
  middle.append(rhythm);
  if(layout==='stacked')left.append(edits);
  else actions.prepend(edits);
 }else panel.append(chord,rhythm,edits);
 panel.classList.remove('is-open');toggle.setAttribute('aria-expanded','false');
 toolbar.dataset.pianoLayout=layout;
}
// The chord field is detached while its controls are reorganised, so a
// document-wide lookup would return null and append() would print "null".
export function appendPresent(parent,...nodes){parent.append(...nodes.filter(node=>node!=null));}
export function placeChordSuggestion(field,tools){
 const suggestion=field.querySelector('#chord-suggestion');
 if(suggestion)tools.append(suggestion);
}
export function placeSelectionSound(document){
 const sound=document.querySelector('#selection-sound'),parent=document.querySelector('.piano-controls');if(!sound||!parent)return;
 if(parent.classList.contains('piano-toolbar-actions')){if(parent.lastElementChild!==sound)parent.append(sound);}
 else if(sound.parentElement!==parent)parent.prepend(sound);
}
