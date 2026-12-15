// Screen controls reuse their existing DOM nodes and handlers; music and print
// layout are independent of this organisation.
export function organiseWorkspace(document,icon){
 const q=s=>document.querySelector(s),header=q('.app-header'),nav=header.querySelector('nav');
 const line=document.createElement('div');line.className='song-line';
 line.append(q('.title-area'),q('.view-switch'),q('.score-playback'));header.after(line);
 header.insertBefore(q('#controls-mode'),nav);q('#keep-btn').hidden=true;
 const help=q('#shortcuts-btn');help.dataset.icon='help';help.classList.add('corner-help');help.setAttribute('aria-label','Help and keyboard shortcuts');help.title='Help and keyboard shortcuts';document.body.append(help);

 for(const [id,name,label] of [['layout-add-phrase','music','Add phrase'],['layout-add-text','text','Add text'],['layout-undo','undo','Undo page formatting'],['layout-redo','redo','Redo page formatting'],['layout-tidy','tidy','Tidy phrases']]){
  const button=q('#'+id),caption=button.textContent;button.innerHTML=icon(name)+`<span class="practice-action-label">${caption}</span>`;button.setAttribute('aria-label',label);button.title=label;
 }
 for(const [id,name,label] of [['layout-duplicate','copy','Duplicate box'],['layout-remove','trash','Remove from page']]){const button=q('#'+id);button.innerHTML=icon(name);button.setAttribute('aria-label',label);button.title=label;}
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
export function mountPlayback(document,arrange){
 const menu=document.querySelector('#stave-menu');
 if(arrange){menu.open=false;document.querySelector('#spacing-menu').open=false;}
}
export function organisePiano(document){
 const q=s=>document.querySelector(s),section=q('.piano-section'),toolbar=q('.piano-entry-toolbar'),tools=q('.piano-main-tools'),metadata=q('.piano-metadata');
 if(!toolbar||!tools||!metadata)return;
 const scroll=document.createElement('div');scroll.className='piano-toolbar-scroll';scroll.setAttribute('aria-label','Piano controls');toolbar.before(scroll);scroll.append(toolbar);
 const left=document.createElement('div');left.className='piano-chord-column piano-toolbar-left';
 const field=metadata.querySelector('.chord-name-field'),notes=metadata.querySelector('.piano-names');notes.classList.add('piano-inline-notes');left.append(field,tools,notes);tools.classList.add('chord-toolbar-tools');
 const middle=document.createElement('div');middle.className='piano-toolbar-middle';middle.append(q('.piano-duration'),q('#insert-rest'));
 tools.append(q('#insert-piano'));placeChordSuggestion(field,tools);
 const actions=q('.piano-controls');actions.classList.add('piano-toolbar-actions');actions.append(q('#delete-note'),q('#selection-sound'));
 const advanced=document.createElement('div');advanced.className='piano-expanded-tools';advanced.setAttribute('data-expanded','');advanced.setAttribute('role','group');advanced.setAttribute('aria-label','Expanded piano controls');
 const rhythm=document.createElement('div');rhythm.className='expanded-duration-tools';
 rhythm.append(...middle.querySelectorAll('.duration-tools > [data-expanded],.duration-tools > #triplet-toggle,.duration-tools > #tie-toggle'));
 const edits=document.createElement('div');edits.className='expanded-edit-tools';
 edits.append(q('#multi-select'),q('#invert-chord-down'),q('#invert-chord-up'),q('#copy-notes'),q('#paste-notes'),q('#duplicate-note'));
 const chordTools=document.createElement('div');chordTools.className='expanded-chord-tools';
 chordTools.append(...field.querySelectorAll('[data-chord-accidental]'),tools.querySelector('.chord-builder'));
 advanced.append(chordTools,rhythm,edits);
 // Advanced controls occupy the bottom of the score area, never a blank row above the keys.
 q('#piano-resize').before(advanced);
 const parked=q('.edit-end-tools');parked.className='piano-hidden-controls';parked.hidden=true;
 toolbar.replaceChildren(left,middle,actions,parked);metadata.remove();
 const hints=document.createElement('div');hints.className='piano-toolbar-hints';hints.append(...section.querySelectorAll(':scope>.selection-hint'));section.append(hints);
 q('.piano-destination').remove();q('.piano-header').hidden=true;
 const gap=q('.bar-rhythm');if(gap)q('#phrase-options-content').append(gap);
}
// The chord field is detached while its controls are reorganised, so a
// document-wide lookup would return null and append() would print "null".
export function placeChordSuggestion(field,tools){
 const suggestion=field.querySelector('#chord-suggestion');
 if(suggestion)tools.append(suggestion);
}
export function placeSelectionSound(document){
 const sound=document.querySelector('#selection-sound'),parent=document.querySelector('.piano-controls');if(!sound||!parent)return;
 if(parent.classList.contains('piano-toolbar-actions')){if(parent.lastElementChild!==sound)parent.append(sound);}
 else if(sound.parentElement!==parent)parent.prepend(sound);
}
