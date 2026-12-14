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
 const q=s=>document.querySelector(s),tools=q('.piano-main-tools'),metadata=q('.piano-metadata');
 if(!tools||!metadata)return;
 const column=document.createElement('div');column.className='piano-chord-column';
 column.append(metadata.querySelector('.chord-name-field'));q('.piano-header').prepend(column);tools.classList.add('chord-toolbar-tools');q('#insert-rest').after(tools);
 const notes=metadata.querySelector('.piano-names');notes.classList.add('piano-inline-notes');q('.piano-header').append(notes);metadata.remove();
 placeSelectionSound(document);
 if(document.defaultView?.innerWidth<=700)q('.piano-entry-toolbar').append(q('.piano-controls'));
 q('.piano-destination').remove();
 const gap=q('.bar-rhythm');if(gap)q('#phrase-options-content').append(gap);
}
export function placeSelectionSound(document){
 const sound=document.querySelector('#selection-sound');if(!sound)return;
 const parent=document.querySelector('.piano-controls');if(sound.parentElement!==parent)parent.prepend(sound);
}
