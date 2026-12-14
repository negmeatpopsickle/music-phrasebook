// Screen controls reuse their existing DOM nodes and handlers; music and print
// layout are independent of this organisation.
export function organiseWorkspace(document,icon){
 const q=s=>document.querySelector(s),header=q('.app-header'),nav=header.querySelector('nav');
 const line=document.createElement('div');line.className='song-line';
 line.append(q('.title-area'),q('.score-playback'),q('.view-switch'));header.after(line);
 header.insertBefore(q('#controls-mode'),nav);q('#keep-btn').hidden=true;
 const help=q('#shortcuts-btn');help.dataset.icon='help';help.classList.add('corner-help');help.setAttribute('aria-label','Help and keyboard shortcuts');help.title='Help and keyboard shortcuts';document.body.append(help);
 const settingsButton=q('#settings-btn');settingsButton.removeAttribute('data-icon');settingsButton.classList.remove('icon-button');settingsButton.textContent='Song settings';settingsButton.setAttribute('aria-haspopup','dialog');settingsButton.setAttribute('aria-controls','song-settings-dialog');
 const files=q('#file-menu .menu');files.append(q('#song-order-btn'));
 q('.title-area').append(q('#save-state'));
 const toolbar=q('.editor-toolbar');
 q('.main-transport').insertBefore(q('#play-all'),q('#loop-btn'));


 toolbar.prepend(q('.phrase-tabs'));
 q('.bar-tools').hidden=true;
 const more=document.createElement('details');more.id='stave-menu';more.className='tool-popover stave-menu';
 more.innerHTML=`<summary class="icon-button" aria-label="Stave options" title="Stave options">${icon('more')}</summary><div class="tool-panel"><strong>Stave options</strong><label class="lyrics-switch">Lyrics<input type="checkbox" id="lyrics-toggle" role="switch"></label><div id="stave-score-options"></div><div id="phrase-options-content"></div></div>`;
 toolbar.append(more);
 const songSettings=document.createElement('section');songSettings.className='stave-control-group';songSettings.append(settingsButton);q('#stave-score-options').append(songSettings);
 for(const id of ['staff-menu','spacing-menu','repeat-menu']){
  const source=q('#'+id),group=document.createElement('section');group.id=id;group.className='stave-control-group';
  if(source.hasAttribute('data-expanded'))group.setAttribute('data-expanded','');
  group.append(...source.querySelector('.tool-panel').children);source.remove();q('#stave-score-options').append(group);
 }
 const settings=q('#settings-panel');settings.hidden=false;q('#song-settings-dialog').append(settings);
}
export function mountPlayback(document,arrange){
 const menu=document.querySelector('#stave-menu');
 document.querySelector('.editor-toolbar').append(menu);if(arrange)menu.open=false;
}
export function organisePiano(document){
 const q=s=>document.querySelector(s),section=q('.piano-section'),toolbar=q('.piano-entry-toolbar'),tools=q('.piano-main-tools'),metadata=q('.piano-metadata');
 if(!toolbar||!tools||!metadata)return;
 const scroll=document.createElement('div');scroll.className='piano-toolbar-scroll';scroll.setAttribute('aria-label','Piano controls');toolbar.before(scroll);scroll.append(toolbar);
 const left=document.createElement('div');left.className='piano-chord-column piano-toolbar-left';
 const field=metadata.querySelector('.chord-name-field'),notes=metadata.querySelector('.piano-names');notes.classList.add('piano-inline-notes');left.append(field,tools,notes);tools.classList.add('chord-toolbar-tools');
 const middle=document.createElement('div');middle.className='piano-toolbar-middle';middle.append(q('.piano-duration'),q('#insert-rest'),q('#multi-select'));
 const actions=q('.piano-controls');actions.classList.add('piano-toolbar-actions');actions.append(q('#insert-piano'),q('#hear-piano'),q('#clear-piano'),q('#copy-notes'),q('#paste-notes'),q('#delete-note'),q('#selection-sound'),q('#duplicate-note'));
 const parked=q('.edit-end-tools');parked.className='piano-hidden-controls';parked.hidden=true;
 toolbar.replaceChildren(left,middle,actions,parked);metadata.remove();
 const hints=document.createElement('div');hints.className='piano-toolbar-hints';hints.append(...section.querySelectorAll(':scope>.selection-hint'));section.append(hints);
 q('.piano-destination').remove();q('.piano-header').hidden=true;
 const gap=q('.bar-rhythm');if(gap)q('#phrase-options-content').append(gap);
}
export function placeSelectionSound(document){
 const sound=document.querySelector('#selection-sound'),parent=document.querySelector('.piano-controls');if(!sound||!parent)return;
 if(parent.classList.contains('piano-toolbar-actions')){const last=parent.querySelector('#duplicate-note');if(sound.nextElementSibling!==last)parent.insertBefore(sound,last);}
 else if(sound.parentElement!==parent)parent.prepend(sound);
}
