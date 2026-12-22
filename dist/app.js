import {songOptions,readSavedSong} from './song-picker.js';
import {writeChordLabel,namedChordAt,writeRomanNumeral} from './chord-labels.js';
import {chordHelp,mountChordHelp} from './chord-help.js';
import {chordMoveItems,chordDropPosition,moveChord,nextOpenBeat} from './chord-move.js';
import {assertCurrentNotebook,mountSaveLifecycle} from './autosave.js';
import {mountUpdateNotice} from './update-notice.js';
import {stepTempo} from './tempo.js';
import {withBeatGuides} from './beat-guides.js';
import {mountOutsideDismiss} from './dialogs.js';
import {musicSnapshot,restoreMusic,layoutSnapshot,restoreLayout} from './edit-history.js';
import {prepareProfiles,activeProfile,profileWelcome,addProfile,renameProfile,selectProfile,mergeOtherProfiles,removeProfile} from './profiles.js';
import {usesTouchControls,withoutShortcutHint} from './device.js';
import {chordPanelFrame,clampPanelFrame,mountPanelDragging} from './chord-panel.js';
import {ensurePracticeLayout,lockPracticeOrder,fitPracticeItem,practicePlaybackSelection,initialPracticeSelection,practiceZoom,practiceFitMode,addPracticePhrase,addPracticeText,removePracticeItem,movePracticeItem,resizePracticeItem,reflowPracticeItem,scalePracticeItem,practiceBoxScale,appendPracticeItem,tidyPracticePhrases,practiceDropPosition,practiceOrderedBoxes,reorderPracticePhrases,movePracticeOrder,practiceHeadingVisibility,setPracticeHeading} from './practice-layout.js';
import {mountPracticeGestures,mountPracticeReordering} from './practice-gestures.js';
import {WHITE_KEYS,pianoViewport,pianoOverview,overviewGrab,overviewScroll,highlightedPianoKeys} from './piano-range.js';
import {selectedPlayback,cursorPlayback} from './playback-state.js';
import {mountPhraseReordering,revealPhraseTab} from './phrase-tabs.js';
import {pageGeometry} from './page-layout.js';
import {appendBar,deleteBarAt,removeEmptiedBars,canDeleteBlankBar} from './bar-lifecycle.js';
import {organiseWorkspace,mountPlayback,organisePiano,placeSelectionSound,revealWorkspaceWhenReady} from './workspace.js';
import {controlMode,workspaceView,rememberControlMode,rememberWorkspaceView,pianoPanelSplit,pianoKeyWidth,keyboardAction,SHORTCUTS} from './controls.js';
import {songOrder,playingSequence,movePhrase,duplicatePhrase,removePhrase} from './song-structure.js';
import {validVoicing,captureVoicing,mergeVoicings,insertVoicing,pendingHandNotes} from './voicings.js';
import {editorScoreFit,editorScrollTarget} from './editor-layout.js';
import {watchEditorWidth,reflowLyricInputs} from './editor-viewport.js';
import {barLyric,setBarLyric,lyricFit,lyricBoxes,phraseLyricsVisible} from './bar-lyrics.js';
import {copyBarAfter,setRepeat,selectedBarRange} from './repeats.js';
import {chordChoices,builderQuality,defaultBuilderState,builderRoot} from './chord-builder.js';
import {colourChoices,explorerSettings,makeExplorer,makeCompactExplorer,explorerDraft,cycleExplorer,editExplorer,toggleExplorerColour,applyExploredChord,filterExplorer,colourPresent,autoPlaceExplorerDraft,placeExplorerEdit} from './chord-explorer.js';
import {snapInsertion,insertionPosition,insertionAtPoint,insertionLabel,adjacentInsertion,insertRest} from './insertion.js';
import {chordPitchAt,selectionBox,notesInBox,deleteMusicEvents,copyMusic,pasteMusic,clipboardText,parseMusicClipboard} from './editing.js';
import {rhythmGaps,validateRhythm,upgradeRhythm} from './score-model.js';
import {noteSymbol} from './notation.js';
import {ticks,TICKS,near,logicalEvent,insertEvent,resizeEvents,selectedItems,tripletEvents,tripletSelectionStatus,tieEvents,duplicateEvents,cursorAt,closeMeasureGaps,repairTieLinks} from './rhythm.js';
import {icon,iconButton,hydrateIcons} from './icons.js';
import {chordInversions,canInvertSelection,editorPhrase,pianoContext,toggleChordPitch,pianoEditNotes,choosePianoNote,entryPitches,keyboardLabel,keyboardPitch} from './editor-view.js';
import {durationInfo,KEYS,uid,midi,spell,pitchName,beats,makePhrase,recognise,transposed,validateSong,esc,geometry,phraseSVG,rebar,positionAt,pointToNote,keyLabel,removeBar,fitPhraseSpacing} from './music.js';
import {audition,stop,playback,setPlaybackTempo} from './audio.js';
import {download,exportPDF,safeName,cardHeight} from './pdf.js';
import {pageLayout,pagePhraseSVG,practicePiece,practiceHeading} from './page-layout.js';
import {commitSongDeletion,restoreNotebookSong,freshSong,hasContent,prepareNotebook,prepareStarterDraft,recoverLearningDrafts,prepareReadableNotebook} from './notebook.js';
const WRITTEN={written:true};
let playbackRun=0;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const STORAGE='music-phrasebook-users-v1',LEGACY_STORAGE='phrase-piano-v1';let storageOK=true,savedNotebook=null,startupStorageError=false;
try{const raw=localStorage.getItem(STORAGE)??localStorage.getItem(LEGACY_STORAGE);if(raw)savedNotebook=JSON.parse(raw);}catch{startupStorageError=true;}
let profileStore;try{profileStore=prepareProfiles(savedNotebook);}catch{startupStorageError=true;profileStore=prepareProfiles(null);}
let db=activeProfile(profileStore).notebook;
let storedNotebook=savedNotebook?JSON.stringify(db):null,lastSaveError=null;
db=prepareReadableNotebook(db);
db.voicings=Array.isArray(db.voicings)?db.voicings.filter(validVoicing):[];
db=prepareStarterDraft(prepareNotebook(db));try{db=recoverLearningDrafts(db,localStorage.getItem('piano-phrase-learning-v1'));}catch{}
activeProfile(profileStore).notebook=db;

let songId=db.active&&db.songs[db.active]?db.active:uid();let song=db.songs[songId]?.song||db.draft||freshSong();let selected={phrase:song.phrases[0]?.id,event:null},cursor={bar:0,beat:0,staff:0},duration=1,entryDuration=1,pianoNotes=[],entryDetails={chord:"",lyric:""},undo=[],redo=[],layoutUndo=[],layoutRedo=[],zoom=.85,loop=false,isPlaying=false,playing=null,toastTimer,saveTimer,activePage=0;
const pressedPianoKeys=new Map();let soundingPianoKeys=[];
let musicClipboard=null,playbackGeometry=new Map(),playbackSources=new Map(),selectedPractice=null,manualPageZoom=null,pageFitMode='auto',textLayoutEdit=null,layoutControlEdit=null;
let selectionSound=db.preferences?.selectionSound!==false,showBeatGuides=db.preferences?.beatGuides!==false;
let controlsMode=controlMode(db.preferences?.controlsMode),preferredPianoShare=Number.isFinite(db.preferences?.pianoShare)?db.preferences.pianoShare:.4,lyricsVisible=false;
const touchControls=usesTouchControls({maxTouchPoints:navigator.maxTouchPoints||0,coarsePointer:window.matchMedia?.('(any-pointer: coarse)').matches||false});
document.body.dataset.touch=String(touchControls);
function cleanTouchControls(){if(!touchControls)return;$('#shortcuts-btn').hidden=true;for(const el of $$('[title],[aria-label]'))for(const attr of ['title','aria-label']){const text=el.getAttribute(attr);if(text)el.setAttribute(attr,withoutShortcutHint(text).replace(/; Alt and arrow keys also move phrases/gi,''));}}
function showShortcuts(){
 if(touchControls)return;
 $('#shortcut-list').innerHTML='<table><tbody>'+SHORTCUTS.filter(row=>!row[2]||controlsMode==='expanded')
  .map(([key,label])=>`<tr><th scope="row"><kbd>${esc(key)}</kbd></th><td>${esc(label)}</td></tr>`).join('')+'</tbody></table>';
 $('#shortcuts-dialog').showModal();
}
function applyControlMode(){
 document.body.dataset.controls=controlsMode;
 const button=$('#controls-mode');
 button.setAttribute('aria-checked',controlsMode==='expanded');

 button.title=controlsMode==='compact'?'Show expanded controls':'Use compact controls';
 if(controlsMode==='compact'){
  selected.multiSelect=false;
  entryDuration=[4,2,1].includes(entryDuration)?entryDuration:1;if(!selectionItems().length)duration=entryDuration;
  builderOpen=moreOpen=false;
  for(const menu of $$('details[open]'))menu.open=false;
 }
}
function resizePiano(value=preferredPianoShare,persist=false){
 placeSelectionSound(document);
 const section=$('.piano-section'),keys=$('#piano'),body=$('#editor-body'),handle=$('#piano-resize');
 if(!section||!keys||!handle||!body.clientHeight)return;
 const style=getComputedStyle(section);
 const chrome=($('.piano-navigation')?.offsetHeight||0)+($('.piano-toolbar-scroll')?.offsetHeight||$('.piano-entry-toolbar').offsetHeight)+($('.piano-toolbar-hints')?.offsetHeight||0)+parseFloat(style.paddingTop)+parseFloat(style.paddingBottom)+3*parseFloat(style.rowGap);
 const narrow=window.innerWidth<=700,split=pianoPanelSplit(value,{bodyHeight:body.clientHeight,pianoChrome:chrome,divider:handle.offsetHeight,maxShare:narrow?.75:.6,minimumScore:narrow?120:0});
 const scroller=$('.keyboard-scroll'),availableWidth=scroller?.clientWidth||section.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
 const width=pianoKeyWidth(split.keyHeight,availableWidth);
 const ratio=scroller?.scrollWidth?((scroller.scrollLeft+scroller.clientWidth/2)/scroller.scrollWidth):.5;
 body.style.setProperty('--piano-panel-height',split.panelHeight+'px');body.style.setProperty('--piano-key-height',split.keyHeight+'px');body.style.setProperty('--piano-key-width',width+'px');
 const black=Math.max(22,Math.min(38,width/660*26));body.style.setProperty('--black-key-width',black+'px');body.style.setProperty('--black-key-half',black/2+'px');
 if(scroller)scroller.scrollLeft=Math.max(0,ratio*scroller.scrollWidth-scroller.clientWidth/2);updatePianoRange();
 handle.setAttribute('aria-valuemin',Math.round(split.minimumShare*100));handle.setAttribute('aria-valuemax',Math.round(split.maximumShare*100));handle.setAttribute('aria-valuenow',Math.round(split.share*100));handle.setAttribute('aria-valuetext',`${Math.round((1-split.share)*100)}% score, ${Math.round(split.share*100)}% piano`);
 if(persist){preferredPianoShare=split.share;db.preferences={...db.preferences,pianoShare:split.share};save();}
 positionExplorerPanel();requestAnimationFrame(()=>fitEditorScore());
}

function phrase(){return song.phrases.find(p=>p.id===selected.phrase)}function event(){return phrase()?.events.find(e=>e.id===selected.event)}
function selectionItems(){if(!selected.event||!phrase())return [];return selectedItems(phrase(),song,selected.events?.length?selected.events:[selected.event],WRITTEN);}
function selectionIds(){return selectionItems().map(e=>e.event.id);}
function notationSelection(){return {...selected,events:selectionItems().flatMap(e=>e.ids)};}
function clearSelection(){selected.multiSelect=false;delete selected.chord;selected.event=null;selected.events=[];selected.pitch=null;selected.emptyBar=null;duration=entryDuration;}
function syncSelection(){const items=selectionItems();selected.events=items.map(e=>e.event.id);selected.event=items[0]?.event.id||null;if(items.length!==1)selected.pitch=null;if(items.length){duration=items[0].length/TICKS;}else duration=entryDuration;}
function setSelection(ids,pitch=null){delete selected.chord;selected.emptyBar=null;selected.events=[...ids];selected.event=ids[0]||null;selected.pitch=pitch;syncSelection();const items=selectionItems();if(items.length>1&&!isPlaying)stop();if(items.length){const lane=items.some(i=>i.event.staff===cursor.staff)?cursor.staff:items[0].event.staff;cursor=snapInsertion(phrase(),song,cursorAt(Math.max(...items.filter(i=>i.event.staff===lane).map(i=>i.at+i.length))/TICKS,song,lane));}}
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3600);}
function sizeSongTitle(){
 const input=$('#song-title'),control=input?.closest('.song-title-control');if(!input||!control)return;
 const style=getComputedStyle(input),box=getComputedStyle(control),mirror=document.createElement('span');
 mirror.setAttribute('aria-hidden','true');mirror.style.cssText='position:fixed;left:-10000px;top:0;visibility:hidden;white-space:pre;pointer-events:none';mirror.style.font=style.font;mirror.style.letterSpacing=style.letterSpacing;mirror.textContent=input.value||input.placeholder;document.body.append(mirror);
 const padding=(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0),border=(parseFloat(box.borderLeftWidth)||0)+(parseFloat(box.borderRightWidth)||0),arrow=control.querySelector('.song-picker-arrow').getBoundingClientRect().width;
 const width=Math.ceil(mirror.getBoundingClientRect().width+padding+border+arrow+6);mirror.remove();control.style.setProperty('--song-title-width',width+'px');
}
$('#song-title').addEventListener('input',sizeSongTitle);window.addEventListener('resize',sizeSongTitle);document.fonts?.ready.then(sizeSongTitle);
function save(explicit=false){try{
 if(startupStorageError)throw Error('Existing browser storage could not be opened. Use Download file to keep your song before leaving.');
 const recent=localStorage.getItem(STORAGE),latest=recent?JSON.parse(recent):null;assertCurrentNotebook(latest,profileStore.activeProfile,storedNotebook);
 if(hasContent(song)||explicit||db.songs[songId]){const previous=latest?.profiles?.[profileStore.activeProfile]?.notebook?.songs?.[songId]??latest?.songs?.[songId];db.songs[songId]={song:structuredClone(song),updated:previous&&JSON.stringify(previous.song)===JSON.stringify(song)?previous.updated:Date.now()};db.active=songId;db.draft=null;}else{db.draft=structuredClone(song);db.active=null;}
 if(latest)mergeOtherProfiles(profileStore,latest);activeProfile(profileStore).notebook=db;
 const text=JSON.stringify(profileStore);if(text!==recent)localStorage.setItem(STORAGE,text);
 storedNotebook=JSON.stringify(db);storageOK=true;lastSaveError=null;$('#save-state').dataset.failed='false';$('#save-state').title='';$('#save-state').textContent='';renderSongPicker();return true;
 }catch(error){storageOK=false;$('#save-state').textContent='Not saved';const message=error.message?.startsWith('This notebook changed')?error.message:'Browser saving failed. Use Download file to keep your song before leaving.';if(lastSaveError!==message){lastSaveError=message;toast(message);}$('#save-state').dataset.failed='true';$('#save-state').title=message;return false;}}
function queueSave(){clearTimeout(saveTimer);save();}
function checkpoint(){stopPlayback();undo.push(musicSnapshot(song));if(undo.length>80)undo.shift();redo=[];}
function changed({editor=true,details=false,followCursor=false}={}){if(song.practiceLayout)ensurePracticeLayout(song);syncSelection();queueSave();renderPages();renderList();if(editor)renderEditor({follow:followCursor});if(details)renderDetails();renderHistory();}
function mutate(fn,options){const before={selected:structuredClone(selected),cursor:{...cursor},duration,entryDuration};checkpoint();try{fn();for(const p of song.phrases){upgradeRhythm(p);repairTieLinks(p.events,song);validateRhythm(p,song);}changed(options);return true;}catch(e){song=restoreMusic(song,undo.pop());selected=before.selected;cursor=before.cursor;duration=before.duration;entryDuration=before.entryDuration;toast(e.message);changed();return false;}}
function history(dir){let from=dir==='undo'?undo:redo,to=dir==='undo'?redo:undo;if(!from.length)return;stopPlayback();to.push(musicSnapshot(song));song=restoreMusic(song,from.pop());if(!phrase())selected={phrase:song.phrases[0]?.id,event:null};if(event())duration=event().duration;if(phrase())cursor=snapInsertion(phrase(),song,cursorAt(Math.min(cursor.bar*beats(song)+cursor.beat,phrase().bars*beats(song)),song,cursor.staff));changed({details:true});}
function layoutCheckpoint(){stopPlayback();layoutUndo.push(layoutSnapshot(song));lockPracticeOrder(song);if(layoutUndo.length>80)layoutUndo.shift();layoutRedo=[];}
function mutateLayout(fn,options={editor:false}){const before=structuredClone(song);layoutCheckpoint();try{fn();changed(options);return true;}catch(error){song=before;layoutUndo.pop();toast(error.message);changed(options);return false;}}
function layoutHistory(dir){const from=dir==='undo'?layoutUndo:layoutRedo,to=dir==='undo'?layoutRedo:layoutUndo;if(!from.length)return;stopPlayback();to.push(layoutSnapshot(song));restoreLayout(song,from.pop());textLayoutEdit=null;layoutControlEdit=null;changed({editor:false});}
function syncScoreActions(){for(const b of $$('[data-toolbar-action]'))b.disabled=$('#'+b.dataset.toolbarAction).disabled;}
function renderHistory(){$('#undo-btn').disabled=!undo.length;$('#redo-btn').disabled=!redo.length;$('#layout-undo').disabled=!layoutUndo.length;$('#layout-redo').disabled=!layoutRedo.length;syncScoreActions();}
function renderTempo(){const value=song.tempo;$('#practice-tempo').value=value;$('#tempo-slower').disabled=value<=20;$('#tempo-faster').disabled=value>=300;}
function previewNotes(pitches,options={}){return audition(pitches,{...options,enabled:selectionSound,selectionCount:selectionItems().length});}
function renderSongPicker(){
 const picker=$('#song-picker');if(!picker)return;
 const options=songOptions(db,songId,song),signature=JSON.stringify(options);
 if(picker.dataset.options!==signature){picker.innerHTML=options.map(o=>`<option value="${esc(o.id)}">${esc(o.label)}</option>`).join('');picker.dataset.options=signature;}
 picker.value=songId;
 const remove=$('#delete-song-btn');if(remove)remove.disabled=!db.songs[songId]&&!hasContent(song);
}
function renderDetails(){renderSongPicker();$('#song-title').value=song.title;$('#composer').value=song.composer;$('#key').value=song.key;$('#time').value=song.time.join('/');renderTempo();$('#settings-summary').textContent=keyLabel(song.key)+' · '+song.time.join('/');sizeSongTitle();}
function renderList(){const list=$('#phrase-list'),add=$('#add-phrase'),focused=document.activeElement===add,scroll=list.scrollLeft,previous=list.querySelector('[aria-pressed="true"]')?.dataset.select;list.innerHTML=song.phrases.map(p=>`<div class="phrase-tab"><button class="phrase-item ${p.id===selected.phrase?'active':''}" data-select="${p.id}" aria-pressed="${p.id===selected.phrase}" title="Hold and drag to reorder · double-tap to rename">${esc(p.name||'Phrase')}</button></div>`).join('');list.append(add);list.scrollLeft=scroll;if(focused)add.focus({preventScroll:true});$('#delete-phrase').disabled=!phrase();if(previous!==selected.phrase)revealPhraseTab(list,selected.phrase);}
let lastPhraseTap=null;
function renamePhrase(id){renamePhraseId=id;$('#rename-title').value=song.phrases.find(p=>p.id===id)?.name||'';$('#rename-dialog').showModal();$('#rename-title').focus();$('#rename-title').select();}


function orderedPhrases(){return song.phrases.slice().sort((a,b)=>a.page-b.page||(Math.abs(a.y-b.y)<25?a.x-b.x:a.y-b.y));}
function practiceCropTransform(piece){return `translate(${-(piece.cropX??0)}px, ${-(piece.cropY??0)}px) scale(${piece.boxScaleX??1}, ${piece.boxScaleY??1})`;}
function practiceNotationMarkup(piece){return `<div class="practice-engraving" style="width:${piece.notationWidth/(piece.boxScaleX??1)}px;height:${piece.notationHeight*piece.scale/(piece.boxScaleY??1)}px;transform:${practiceCropTransform(piece)}">${pagePhraseSVG(piece,song)}</div>`;}
function practiceResizeHandles(p){return `<button type="button" class="layout-resize layout-resize-flow" data-layout-resize="flow" aria-label="Resize ${esc(p.name)}" title="Drag to resize the box and reflow bars"></button><button type="button" class="layout-resize layout-resize-scale-x" data-layout-resize="x" aria-label="Compress or restore ${esc(p.name)} horizontally" title="Drag left or right to compress or restore width"></button><button type="button" class="layout-resize layout-resize-scale-y" data-layout-resize="y" aria-label="Compress or restore ${esc(p.name)} vertically" title="Drag up or down to compress or restore height"></button>`;}
function practiceOverflowMarkup(piece){return `<span class="practice-overflow" ${piece.hiddenBelow?'':'hidden'} title="Music is hidden below this box. Drag the corner down to reveal it." aria-label="More music below. Resize the box to reveal it.">More music ↓</span>`;}
function practiceHeadingMarkup(){
 const h=practiceHeading(song);
 return `<header class="paper-heading"><div>${h.title!==null?`<h2>${esc(h.title)}</h2>`:''}${h.composer!==null&&h.composer?`<p>${esc(h.composer)}</p>`:''}</div><div class="paper-meta">${h.key!==null?`<div>${esc(h.key)}</div>`:''}${h.tempo!==null?`<div data-paper-tempo>${esc(h.tempo)}</div>`:''}</div></header>`;
}
function renderPages(){
  ensurePracticeLayout(song);for(const item of song.practiceLayout.items)fitPracticeItem(item,song);const pages=pageLayout(song),showFooter=practiceHeadingVisibility(song).footer;activePage=Math.min(activePage,pages.length-1);renderPageTools();renderTempo();
  $('#papers').innerHTML=pages.map((sheet,page)=>`<div class="paper-wrap" style="width:${794*zoom}px;height:${1123*zoom}px"><article class="paper" data-page="${sheet.logical}" style="transform:scale(${zoom})">${practiceHeadingMarkup()}<div class="phrase-layer">${sheet.pieces.map(piece=>{const p=piece.phrase,b=piece.box;return `<article class="phrase-card practice-phrase ${piece.sourceBoxId===selectedPractice?'active':''}" data-layout-item="${piece.sourceBoxId}" style="left:${b.x}px;top:${b.y}px;width:${b.width}px;height:${b.height}px;--practice-box-scale-x:${piece.boxScaleX??1};--practice-box-scale-y:${piece.boxScaleY??1}"><header class="card-header" ${piece.continuation?'':'data-layout-drag'}><div class="practice-card-heading"><span class="card-title">${esc(p.name||'Phrase')}${piece.continuation?' · continued':''}</span><button class="card-play" data-practice-play="${piece.sourceBoxId}" aria-label="Play ${esc(p.name)}">${icon('play')}</button></div></header><div class="page-notation" style="height:${b.height-(piece.headerHeight??35)}px">${practiceNotationMarkup(piece)}</div>${practiceOverflowMarkup(piece)}${piece.continuation?'':practiceResizeHandles(p)}</article>`;}).join('')}${sheet.texts.map(t=>`<article class="page-text-box ${t.id===selectedPractice?'active':''}" data-layout-item="${t.id}" style="left:${t.x}px;top:${t.y}px;width:${t.width}px;height:${t.height}px"><div class="text-box-handle" data-layout-drag aria-label="Move text box"></div><textarea class="practice-text" data-practice-text="${t.id}" maxlength="4000" aria-label="Practice page text" placeholder="Write a note…" style="font-size:${t.fontSize}px;font-weight:${t.bold?600:400};text-align:${t.align}">${esc(t.text)}</textarea><div class="practice-text-print" style="font-size:${t.fontSize}px;font-weight:${t.bold?600:400};text-align:${t.align}">${esc(t.text)}</div><button class="layout-resize" data-layout-resize aria-label="Resize text box"></button></article>`).join('')}</div>${showFooter?`<footer class="paper-footer"><span class="footer-mark">Music Phrasebook</span><span>${page+1} / ${pages.length}</span></footer>`:''}</article></div>` ).join('')+'<button id="practice-add-page" class="practice-add-page">Add page</button>';
 resizePracticeWorkspace();
}
function practiceItem(){return song.practiceLayout?.items.find(i=>i.id===selectedPractice);}
function resolvedPracticeFit(){return practiceFitMode(pageFitMode,window.innerWidth,window.innerHeight,touchControls);}
function renderPageTools(){
 const layout=ensurePracticeLayout(song),item=practiceItem(),text=item?.type==='text',phrase=item?.type==='phrase';
 $('#page-zoom').value=Math.round(zoom*100);$('#page-zoom-value').textContent=Math.round(zoom*100)+'%';
 const size=$('#layout-size'),slider=$('#layout-size-slider');size.disabled=slider.disabled=!text;size.value=text?item.fontSize:'';slider.value=text?item.fontSize:18;
 $('#page-zoom-fit').setAttribute('aria-pressed',String(manualPageZoom==null&&resolvedPracticeFit()==='page'));$('#page-zoom-width').setAttribute('aria-pressed',String(manualPageZoom==null&&resolvedPracticeFit()==='width'));
 const duplicateLabel=text?'Duplicate text box':'Duplicate phrase';$('#layout-duplicate').setAttribute('aria-label',duplicateLabel);$('#layout-duplicate').title=duplicateLabel;
 $('#layout-duplicate').disabled=!item;$('#layout-remove').disabled=!item;
 for(const id of ['layout-duplicate','layout-remove'])$('#'+id).classList.toggle('has-selection',!!item);
 const menu=$('#layout-spacing-menu');menu.querySelector('summary').setAttribute('aria-disabled',String(!phrase));if(!phrase)menu.open=false;
 menu.classList.toggle('has-selection',phrase);$('#layout-bar-spacing').disabled=!phrase;$('#layout-bar-spacing').value=Math.round((phrase?item.spacing:1)*100);$('#layout-spacing-value').textContent=$('#layout-bar-spacing').value+'%';
 const phraseCount=layout.items.filter(i=>i.type==='phrase').length;
 $('#layout-tidy').disabled=phraseCount===0;$('#layout-reorder').disabled=phraseCount<2;
 const heading=practiceHeadingVisibility(song);for(const field of $$('[data-practice-heading]'))field.checked=heading[field.dataset.practiceHeading];
if(!item)selectedPractice=null;syncPracticeTransport();
}
function selectPracticeItem(id,render=false){if(id!==selectedPractice){if(view==='arrange'&&isPlaying)stopPlayback();layoutControlEdit=null;textLayoutEdit=null;}selectedPractice=id;const item=practiceItem();if(item)activePage=item.page;if(render)renderPages();else{for(const node of $$('[data-layout-item]'))node.classList.toggle('active',node.dataset.layoutItem===id);renderPageTools();}}

function selectPagePhrase(id){
  selected={phrase:id,event:null};cursor={bar:0,beat:0,staff:0};clearPianoDraft();activePage=phrase()?.page??0;renderPages();renderList();renderEditor();
}
function editorWidth(){return Math.max(280,($('#editor').clientWidth||window.innerWidth-48)-48);}
function displayPhrase(p=phrase()){
 let source=p;
 if(explorerSession?.target&&explorerSession.phrase===p.id){source=structuredClone(p);const ids=explorerSession.targets?.length?explorerSession.targets:[explorerSession.target],ties=new Set(source.events.filter(e=>ids.includes(e.id)).map(e=>e.tieGroup).filter(Boolean));source.events=source.events.filter(e=>!ids.includes(e.id));for(const e of source.events)if(ties.has(e.tieGroup)){delete e.tieGroup;e.tieFrom=false;e.tieTo=false;}}
 return editorPhrase(source,{song,pending:pianoNotes,pendingHands:pendingHands(),cursor,duration});
}
function editorGeometry(p=phrase()){return geometry(displayPhrase(p),song,{maxWidth:editorWidth(),editSignatures:true,proportional:true});}
function currentBar(){return Math.min(phrase()?.bars-1||0,event()?.bar??cursor.bar);}
function renderTools(){
  const roman=$('#roman-numeral-btn');roman.disabled=!romanTarget();roman.title=roman.disabled?'Select a named chord':'Add or edit a Roman numeral';
  lyricsVisible=phraseLyricsVisible(phrase());$('#lyrics-toggle').setAttribute('aria-pressed',lyricsVisible);$('#lyrics-toggle').disabled=!phrase();$('#beat-guides-toggle').setAttribute('aria-pressed',showBeatGuides);document.body.dataset.lyrics=lyricsVisible?'edit':'view';$('#settings-panel').hidden=false;
  $('#settings-summary').textContent=keyLabel(song.key)+' · '+song.time.join('/');
  let p=phrase();const bar=currentBar();const range=repeatSelectionRange(),repeating=p?.repeat&&range.start===p.repeat.start&&range.end===p.repeat.end;$('#repeat-selection').disabled=!p;$('#repeat-selection').setAttribute('aria-pressed',String(!!repeating));$('#repeat-selection').title=(repeating?'Remove repeat: ':'Repeat: ')+'bars '+(range.start+1)+'–'+(range.end+1);$('#copy-bar-next').disabled=!p||p.bars>=32;$('#copy-bar-next').textContent='Copy bar '+(bar+1)+' to next';for(const [id,value] of [['repeat-from',p?.repeat?.start??0],['repeat-to',p?.repeat?.end??(p?.bars||1)-1]])$('#'+id).innerHTML=Array.from({length:p?.bars||1},(_,b)=>`<option value="${b}" ${b===value?'selected':''}>Bar ${b+1}</option>`).join('');$('#remove-repeat').disabled=!p?.repeat;$('#repeat-status').textContent=p?.repeat?'Bars '+(p.repeat.start+1)+'–'+(p.repeat.end+1)+' · play twice':'No repeat marked';$('#note-spacing').value=Math.round((p?.noteSpacing||1)*100);$('#spacing-value').textContent=$('#note-spacing').value+'%';$('#quick-clef').value=p?.clef||'treble';$('#bar-count').textContent=(p?.bars||0)+' '+(p?.bars===1?'bar':'bars');$('#remove-bar').disabled=!p||p.bars<=1;$('#add-bar').disabled=!p||p.bars>=32;syncScoreActions();hydrateIcons();
}
let editorRenderId=0;
function renderEditor({follow=false}={}){
  const revision=++editorRenderId,oldPane=$('.editor-stave-wrap'),oldView=oldPane?{phrase:oldPane.dataset.scorePhrase,top:oldPane.scrollTop,left:oldPane.scrollLeft}:null;
  playbackGeometry.clear();
  syncBuilderDefault();renderTools();let p=phrase();
  if(!p){$('#editor-body').innerHTML='<div class="empty-editor">Start with a blank stave.<button id="editor-add">Create a phrase</button></div>';return;}
  const scroll=$('.keyboard-scroll')?.scrollLeft||0,initialRange=centerPiano;
  const toolbarScroll=$('.piano-toolbar-scroll')?.scrollLeft||0,noteRowScroll=$('.piano-note-row')?.scrollLeft||0;
  let dp=displayPhrase(p),g=editorGeometry(p),e=event();
  const editTarget=pianoEditTarget(),items=selectionItems(),canInvert=canInvertSelection(items,selected.pitch),labelTarget=chordLabelTarget(),multiple=items.length>1,mixed=items.some(i=>i.length!==items[0]?.length);
  let canTie=false;try{if(items.length){tieEvents(structuredClone(p),song,selectionIds(),WRITTEN);canTie=true;}}catch{}
  const canTriplet=!items.length||tripletSelectionStatus(p,song,selectionIds(),WRITTEN).ok;
  const staccatoItems=items.filter(i=>i.event.pitches.length&&!i.event.tieFrom&&!i.event.tieTo),canStaccato=staccatoItems.length>0,allStaccato=canStaccato&&staccatoItems.every(i=>i.event.staccato===true);
  const durationText=mixed?'Mixed lengths':Number(duration.toFixed(3))+' '+(duration===1?'beat':'beats')+(durationInfo(duration).triplet?' · triplet':'');
  let gap,modelError;try{gap=rhythmGaps(p,song,cursor.staff)[0];}catch(err){modelError=err.message;}
  const context=pianoContext(p,{events:items.map(i=>i.event),pitch:selected.pitch,pending:pianoNotes,details:entryDetails,cursor});
  $('#phrase-options-content').replaceChildren();
  $('#editor-body').innerHTML=`
  <div class="editor-stave-wrap" data-score-phrase="${esc(p.id)}" tabindex="0" aria-label="Score · scroll through your bars"><div class="score-canvas"><div class="editor-stave" style="width:${g.width}px;height:${g.height}px">${withBeatGuides(phraseSVG(dp,song,pianoNotes.length?{event:'piano-preview'}:notationSelection(),playing,{maxWidth:editorWidth(),editSignatures:true,proportional:true}),g,dp,song,showBeatGuides)}${lyricsVisible?lyricInputs(g,p):''}</div><button id="score-add-bar" class="score-add-bar icon-button" aria-label="Add a bar at the end" title="Add a bar" ${p.bars>=32?'disabled':''}>${icon('plus')}</button><button id="score-remove-bar" class="score-remove-bar icon-button" aria-label="Delete last bar" title="Delete last bar (${p.bars}) · Undo restores it" ${p.bars<=1?'disabled':''}>${icon('minus')}</button></div></div>

  <div id="piano-resize" class="piano-resize" role="separator" aria-label="Resize piano" aria-orientation="horizontal" aria-valuemin="40" aria-valuemax="60" aria-valuenow="40" tabindex="0" title="Drag up for taller piano keys, down for more score"><span aria-hidden="true"></span></div>
  <section class="piano-section" aria-label="Piano keyboard"><div class="piano-entry-toolbar"><div class="piano-duration"><span>Note length</span><div class="duration-tools" role="group" aria-label="Note duration">${[[4,'Semibreve (whole)'],[2,'Minim (half)'],[1,'Crotchet (quarter)'],[.5,'Quaver (eighth)'],[.25,'Semiquaver (sixteenth)']].map(([v,label])=>`<button ${v<1?'data-expanded':''} data-duration="${v}" aria-label="${label} note" title="${label} note" aria-pressed="${!mixed&&durationInfo(duration).base===v}">${noteSymbol(v)}</button>`).join('')}<button id="dot-toggle" data-expanded aria-label="Dotted note" title="Dotted: adds half the note length" aria-pressed="${!mixed&&durationInfo(duration).dotted}" ${![4,2,1,.5,.25].includes(durationInfo(duration).base)?'disabled':''}>·</button><button id="staccato-toggle" data-expanded type="button" aria-label="Staccato" title="Staccato: shorten the sound without changing the note length" aria-pressed="${allStaccato}" ${canStaccato?'':'disabled'}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><ellipse cx="10" cy="13" rx="4.3" ry="3" transform="rotate(-20 10 13)" fill="currentColor"/><path d="M14 12V3" stroke="currentColor" stroke-width="1.7"/><circle cx="10" cy="20" r="1.7" fill="currentColor"/></svg></button>${iconButton('triplet-toggle','triplet',items.length?'Make a triplet from three selected notes':'Triplet: three notes in the time of two',`aria-pressed="${!mixed&&durationInfo(duration).triplet}" ${!canTriplet||![4,2,1,.5,.25].includes(durationInfo(duration).base)?'disabled':''}`)}${iconButton('tie-toggle','tie',items.length===1&&e?.tieGroup?'Remove tie':'Tie matching selected notes',`aria-pressed="${items.length===1&&Boolean(e?.tieGroup)}" ${canTie?'':'disabled'}`)}</div></div><button id="insert-rest" title="Add a rest using the chosen note length" aria-label="Add a rest" class="rest-button">𝄽</button><div class="edit-end-tools">${iconButton('multi-select','multi','Multi-select: tap notes or chords to select or deselect',`data-expanded ${controlsMode==='compact'?'hidden':''} aria-pressed="${Boolean(selected.multiSelect)}"`)}${iconButton('clear-selection','close','Clear selection',items.length||labelTarget?'':'disabled')}${iconButton('copy-notes','copy','Copy selection (Ctrl/⌘ C)',`data-expanded ${items.length?'':'disabled'}`)}${iconButton('paste-notes','paste','Paste at cursor (Ctrl/⌘ V)',`data-expanded ${musicClipboard?'':'disabled'}`)}${iconButton('duplicate-note','duplicate','Duplicate selection (D)',`data-expanded ${items.length?'':'disabled'}`)}${iconButton('delete-note','trash',labelTarget?'Delete chord name':items.length?'Delete selection':'Delete empty bar',labelTarget||items.length||canDeleteBlankBar(p,selected.emptyBar??currentBar())?'':'disabled')}</div></div>
  ${modelError?`<p class="selection-hint">${esc(modelError)}</p>`:''}${gap?`<div class="bar-rhythm"><button id="close-rhythm-gap" data-gap-bar="${gap.bar}" title="Close unwritten gaps in this bar and stave; keep explicit rests">Close gap in bar ${gap.bar+1}</button></div>`:''}
  <div class="piano-destination"><span>${esc(insertionLabel(p,song,cursor))}${p.clef==='grand'?' · '+(cursor.staff?'Bass stave':'Treble stave'):''}<span class="duration-detail"> · ${esc(durationText)}${items.length>1?' · '+items.length+' selected':''}</span></span><button id="selection-sound" class="selection-sound icon-button" type="button" aria-pressed="${selectionSound}" aria-label="${selectionSound?'Mute selection preview':'Enable selection preview'}" title="${selectionSound?'Mute selection preview':'Enable selection preview'}">${icon(selectionSound?'sound':'muted')}</button></div>
  <div class="piano-metadata" data-expanded aria-label="Chord name and notes"><label class="chord-name-field ${context.enabled?'':'inactive'}">Chord name<span class="chord-name-input-row"><input id="chord-name" aria-label="Chord name" placeholder="Name" maxlength="100" value="${esc(context.name)}" ${context.enabled?'':'disabled'}><button type="button" data-expanded data-chord-accidental="♭" aria-label="Insert flat" title="Flat" ${context.enabled?'':'disabled'}>♭</button><button type="button" data-expanded data-chord-accidental="♯" aria-label="Insert sharp" title="Sharp" ${context.enabled?'':'disabled'}>♯</button></span><span id="chord-suggestion" class="chord-suggestion" role="status" aria-live="polite">${chordSuggestion(pianoNotes.length?pianoNotes:e?.pitches||[],context.enabled)}</span></label><div class="piano-names" ${context.notes.length?'':'hidden'}><span class="field-label">Notes</span><span class="piano-note-list" id="piano-note-list" aria-live="polite">${esc(context.notes.length?context.notes.map(keyboardLabel).join(' · '):multiple?items.length+' selected':'No notes chosen')}</span></div></div>
  <div class="piano-header"><span class="piano-hint">${editTarget?selected.pitch!=null?'Tap a key to replace the selected note.':'Tap keys to add or remove chord notes.':'Tap keys to choose one or more notes.'}</span><div class="piano-main-tools">${iconButton('invert-chord-down','down','Invert chord down',canInvert?'':'disabled')}${iconButton('invert-chord-up','up','Invert chord up',canInvert?'':'disabled')}<details class="chord-builder chord-builder-main tool-popover" ${builderOpen?'open':''}><summary class="builder-trigger" aria-label="Chord">Chord</summary>${chordBuilderPanel()}</details></div></div><div class="keyboard-scroll"><div class="keyboard" id="piano"></div></div>
  <div class="piano-controls"><button id="insert-piano" class="primary add-piano" title="Add chosen notes or finish editing (Enter)" ${!pianoNotes.length&&!editTarget?'disabled':''}>${explorerSession?.target?'Apply':editTarget?'Done':icon('plus')+' Add'}</button></div><div class="piano-navigation"><div id="piano-overview" class="piano-overview" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="1000" aria-valuenow="0" aria-orientation="horizontal" aria-controls="piano" aria-label="Move along the 88-key piano">${pianoOverview()}</div></div>
</section>`;
  organisePiano(document);$('.piano-toolbar-scroll').scrollLeft=toolbarScroll;$('.piano-note-row').scrollLeft=noteRowScroll;cleanTouchControls();renderPiano();renderCursor();hydrateIcons($('#editor-body'));requestAnimationFrame(()=>{if(revision!==editorRenderId)return;resizePiano();if(initialRange){const scroller=$('.keyboard-scroll'),target=pianoEditTarget()?.pitches||pianoNotes,lowest=target.length?Math.min(...target.map(midi)):48;const index=Math.max(0,WHITE_KEYS.findIndex(n=>n>=lowest));scroller.scrollLeft=target.length?(index+.5)*scroller.scrollWidth/52-scroller.clientWidth/2:(WHITE_KEYS.indexOf(60)+.5)*scroller.scrollWidth/52-scroller.clientWidth/2;updatePianoRange();}fitEditorScore();const pane=$('.editor-stave-wrap');if(oldView?.phrase===p.id){pane.scrollTop=oldView.top;pane.scrollLeft=oldView.left;}if(follow||oldView?.phrase!==p.id)fitEditorScore(true);});if($('.keyboard-scroll')){const scroller=$('.keyboard-scroll');scroller.scrollLeft=centerPiano?WHITE_KEYS.indexOf(48)*(scroller.scrollWidth/52):scroll;centerPiano=false;updatePianoRange();}
}
let scoreObserver;
function fitEditorScore(follow=false){
  const pane=$('.editor-stave-wrap'),stave=$('.editor-stave'),canvas=$('.score-canvas');if(!pane||!stave||!canvas||!pane.clientHeight||!phrase())return;
  const g=editorGeometry(),bar=Math.min(phrase().bars-1,event()?.bar??cursor.bar),fit=editorScoreFit({...g,width:g.width+48},pane.clientWidth,pane.clientHeight,bar);
  stave.style.transform=`scale(${fit.scale})`;stave.style.transformOrigin='top left';canvas.style.width=fit.width+'px';canvas.style.height=fit.height+'px';
  const row=g.rows.at(-1),last=row?.bars.at(-1);if(last){const right=(last.x+last.width)*fit.scale+6;for(const [id,top] of [['score-add-bar',row.staffTops[0]*fit.scale-16],['score-remove-bar',(row.staffTops.at(-1)+40)*fit.scale+4]]){const button=$('#'+id);if(button){button.style.left=right+'px';button.style.top=top+'px';if(id==='score-remove-bar')canvas.style.height=Math.max(fit.height,top+36)+'px';}}canvas.style.width=Math.max(fit.width,right+40)+'px';}
  if(follow&&!document.activeElement?.matches('[data-bar-lyric]'))pane.scrollTop=editorScrollTarget(fit,pane.clientHeight,pane.scrollTop,cursor.staff);
  if(scoreObserver?.pane!==pane){scoreObserver?.disconnect();if(window.ResizeObserver){scoreObserver=new ResizeObserver(()=>fitEditorScore());scoreObserver.pane=pane;scoreObserver.observe(pane);}}
}
function renderCursor(){const p=phrase(),svg=$('.editor-stave svg');if(!p||!svg)return;
 svg.querySelector('.insertion-caret')?.remove();
 for(const rest of svg.querySelectorAll('[data-auto-rest]')){const active=selected.emptyBar!=null&&Number(rest.dataset.restBar)===selected.emptyBar;rest.classList.toggle('empty-bar-target',active);rest.setAttribute('aria-pressed',active);}
 const dp=displayPhrase(p),g=editorGeometry(p),{x,y}=insertionPosition(g,dp,song,cursor);
 const caret=`<g class="insertion-caret" aria-label="Insertion point"><path d="M${x} ${y-12}v64M${x-4} ${y+52}h8" fill="none" stroke="#398b76" stroke-width="1.7" pointer-events="none"/><g class="cursor-handle" data-cursor-handle role="button" aria-label="Drag insertion point" tabindex="0"><rect x="${x-4}" y="${y-12}" width="8" height="64" fill="transparent"/><rect x="${x-18}" y="${y-40}" width="36" height="30" fill="transparent"/><path d="M${x-6} ${y-24}l6 9 6-9z" fill="#398b76"/></g></g>`;
 // Keep chord names above the caret's generous touch target.
 const label=svg.querySelector('.chord-label');if(label)label.insertAdjacentHTML('beforebegin',caret);else svg.insertAdjacentHTML('beforeend',caret);
}


let lastNoteTap=null,centerPiano=true,moreOpen=false,builderOpen=false,advancePiano=true,view='create',pianoSpelling='key';
const builderState=defaultBuilderState(song.key);let builderKey=song.key,builderSong=songId,explorerSession=null,explorerPanelPosition=null;
function syncBuilderDefault(){if(builderKey!==song.key||builderSong!==songId){if(explorerSession)clearPianoDraft();Object.assign(builderState,defaultBuilderState(song.key));builderKey=song.key;builderSong=songId;}}
function clearPianoDraft(){if(explorerSession){explorerSession=null;builderOpen=false;}pianoNotes=[];entryDetails={chord:'',lyric:''};}
function pianoPitch(n){return keyboardPitch(n,pianoSpelling==='flat'?'F':pianoSpelling==='sharp'?'C':song.key);}
function positionExplorerPanel(){
 const panel=$('.explorer-panel'),header=$('.builder-trigger');if(!panel||!header||!builderOpen||!explorerSession)return;
 if(typeof panel.showPopover==='function'){if(!panel.hasAttribute('popover'))panel.setAttribute('popover','manual');if(!panel.matches(':popover-open'))panel.showPopover();}
 const viewport={width:window.innerWidth,height:window.innerHeight},key=viewport.width+':'+viewport.height+':'+controlsMode;
 if(!explorerSession.panelFrame||explorerSession.panelFrame.key!==key){
  const original=explorerSession.panelFrame,manual=original?.manual?original:explorerPanelPosition,frame=chordPanelFrame(header.getBoundingClientRect(),viewport,controlsMode==='compact');
  explorerSession.panelFrame={...clampPanelFrame(manual?{...frame,left:manual.left,top:manual.top}:frame,viewport),key,manual:!!manual};
 }
 const frame=explorerSession.panelFrame;
 Object.assign(panel.style,{position:'fixed',margin:'0',left:frame.left+'px',top:frame.top+'px',right:'auto',bottom:'auto',width:frame.width+'px',height:frame.height+'px',maxHeight:'none',overflowY:frame.height<(controlsMode==='compact'?218:358)?'auto':'visible'});
}
mountPanelDragging(document,{viewport:()=>({width:window.innerWidth,height:window.innerHeight}),getFrame:()=>builderOpen?explorerSession?.panelFrame:null,move:frame=>{
 if(!explorerSession)return;explorerSession.panelFrame=frame;explorerPanelPosition=frame.manual?{left:frame.left,top:frame.top}:null;positionExplorerPanel();
}});
mountChordHelp(document);
function chordSuggestion(notes,enabled=true){
 const name=enabled?recognise(notes,song.key).split(' · ')[0]:'';
 return name?`<button id="use-chord" type="button" data-chord="${esc(name)}" aria-label="Possible name: ${esc(name)}. Use this chord name" title="Use ${esc(name)} as the chord name">${esc(name)}</button>`:'';
}
function refreshExplorerView(){
 const draft=explorerDraft(explorerSession),panel=$('.explorer-panel');
 if(!panel){renderEditor();return;}
 // Keep this panel, its focused control and the keyboard scroller alive.
 refreshStave();renderPiano();
 $('#chord-name').value=entryDetails.chord;
 const names=$('#piano-note-list');if(names)names.textContent=pianoNotes.map(keyboardLabel).join(' · ');
 $('.piano-inline-notes').hidden=!pianoNotes.length;
 const suggestion=$('#chord-suggestion');if(suggestion)suggestion.innerHTML=chordSuggestion(pianoNotes);
 $('#chord-root').value=builderState.root;$('#chord-quality').value=builderState.quality;
 const family=$('#chord-family');if(family){family.value=explorerSession.state.family;for(const option of family.options)option.disabled=option.value!=='all'&&!explorerSession.allVersions.some(v=>v.family===option.value);}
 if($('#chord-inversions'))$('#chord-inversions').checked=explorerSession.state.includeInversions;
 for(const button of $$('[data-builder-family]'))button.setAttribute('aria-pressed',String(button.dataset.builderFamily===explorerSession.state.family));
 $('#voicing-position').textContent='Octave '+draft.octave;
 const caption=$('.explorer-version');if(caption)caption.textContent=draft.name+(draft.custom?' · edited':'');
 for(const button of $$('[data-colour-tone]')){const on=colourPresent(pianoNotes,builderState,button.dataset.colourTone,song.key);button.setAttribute('aria-pressed',String(on));button.title=(on?'Remove':'Add')+' '+button.dataset.colourTone+'th';}
 $('#build-chord').disabled=$('#hear-built').disabled=!pianoNotes.length;
 $('#build-chord').textContent=explorerSession.target?'Apply':'Add';
 $('#insert-piano').disabled=!pianoNotes.length;
 positionExplorerPanel();
}
function builderEditTarget(){const events=selectionItems().map(i=>i.event),first=events[0];if(!first||events.some(e=>!e.pitches.length||e.bar!==first.bar||!near(e.beat,first.beat)||e.duration!==first.duration))return null;return {...first,ids:events.map(e=>e.id),pitches:[...new Map(events.flatMap(e=>e.pitches).map(n=>[midi(n),n])).values()].sort((a,b)=>midi(a)-midi(b))};}
function startExplorer(){
 if(explorerSession){builderOpen=true;return;}
 const target=builderEditTarget(),original={selected:structuredClone(selected),cursor:{...cursor},duration,entryDuration,pianoNotes:structuredClone(pianoNotes),entryDetails:structuredClone(entryDetails)};
 const notes=target?.pitches||pianoNotes,label=target?phrase().chords.find(c=>c.bar===target.bar&&near(c.beat,target.beat))?.text||recognise(notes,song.key)?.split(' · ')[0]||'':entryDetails.chord;
 if(notes.length)Object.assign(builderState,explorerSettings(label,notes,song.key));
 if(controlsMode==='compact'){builderState.quality=builderQuality(builderState.quality,controlsMode);builderState.includeInversions=false;}
 const session=(controlsMode==='compact'?makeCompactExplorer:makeExplorer)(builderState,song.key,notes.length?{notes,label,hands:target?undefined:entryDetails.hands}:null);
 explorerSession={...session,target:target?.id||null,targets:target?.ids||[],phrase:phrase().id,original};
 clearSelection();if(target){cursor={bar:target.bar,beat:target.beat,staff:target.staff};duration=target.duration;}
 builderOpen=true;stopPlayback();loadExplorerDraft(false);
}
function loadExplorerDraft(sound=true){
 if(!explorerSession)return;const draft=explorerDraft(explorerSession);builderState.octave=draft.octave;
 pianoNotes=structuredClone(draft.notes);entryDetails={...entryDetails,chord:draft.label};
 if(draft.hands)entryDetails.hands=structuredClone(draft.hands);else delete entryDetails.hands;
 if($('.explorer-panel')?.matches(':popover-open'))refreshExplorerView();else renderEditor();if(sound&&selectionSound&&pianoNotes.length){if(isPlaying)stopPlayback();previewNotes(pianoNotes,{replace:true}).catch(()=>toast('Tap Hear to start audio.'));}
}
function syncExplorerDraft(){if(explorerSession)editExplorer(explorerSession,pianoNotes,rawPendingHands(),entryDetails.chord);}
function rebuildExplorer(initial=null,sound=true){
 if(!explorerSession)startExplorer();
 const {target,targets,phrase:phraseId,original,panelFrame}=explorerSession;
 explorerSession={...(controlsMode==='compact'?makeCompactExplorer:makeExplorer)(builderState,song.key,initial),target,targets,phrase:phraseId,original,panelFrame};builderState.family=explorerSession.state.family;builderOpen=true;loadExplorerDraft(sound);
}
function cancelExplorer(render=true){
 if(!explorerSession)return;const original=explorerSession.original;explorerSession=null;builderOpen=false;stopPlayback();
 selected=original.selected;cursor=original.cursor;duration=original.duration;entryDuration=original.entryDuration;pianoNotes=original.pianoNotes;entryDetails=original.entryDetails;if(render){renderPages();renderEditor();}
}
function commitExplorer(){
 if(!explorerSession||!pianoNotes.length)return;
 syncExplorerDraft();const session=explorerSession,targets=session.targets?.length?session.targets:session.target,draft=session.target?placeExplorerEdit(explorerDraft(session),phrase(),targets,cursor.staff):autoPlaceExplorerDraft(explorerDraft(session),phrase().clef,cursor.staff);builderOpen=false;
 const ok=session.target?mutate(()=>{const p=phrase(),ids=applyExploredChord(p,song,session.targets?.length?session.targets:session.target,draft),end=Math.max(...p.events.filter(e=>ids.includes(e.id)).map(e=>e.bar*beats(song)+e.beat+e.duration));clearPianoDraft();moveCursor(nextOpenBeat(p,song,end));}):insertNotes(structuredClone(pianoNotes),false,true);
 if(!ok){explorerSession=session;builderOpen=true;loadExplorerDraft(false);}
 else previewNotes(draft.notes,{replace:true}).catch(()=>{});
}
function chordBuilderPanel(){
 const active=explorerSession,draft=active?explorerDraft(active):null,simple=controlsMode==='compact',family=active?.state.family||builderState.family||'full';
 const colours=colourChoices(controlsMode).map(([tone])=>{const on=colourPresent(pianoNotes,builderState,tone,song.key);return `<button type="button" data-colour-tone="${tone}" aria-pressed="${on}" title="${on?'Remove':'Add'} ${tone}">${tone}th</button>`;}).join('');
 const families=[['all','All suggestions'],['full','Full chord'],['two-hand','Split chord'],['shell','Shell'],['rootless','Rootless']];
 const choice=families.map(([value,name])=>`<option value="${value}" ${family===value?'selected':''} ${active&&value!=='all'&&!active.allVersions.some(v=>v.family===value)?'disabled':''}>${name}</option>`).join('');
 const voicing=simple?'':`<div class="explorer-family"><label>Voicing<select id="chord-family">${choice}</select></label><label class="inversions-option"><input id="chord-inversions" type="checkbox" ${active?.state.includeInversions||builderState.includeInversions?'checked':''}>Inversions</label></div>`;

 return `<div class="tool-panel builder-panel explorer-panel compact-explorer ${simple?'simple-explorer':''}"><button type="button" class="explorer-drag-handle" aria-label="Move chord window" title="Drag to move; arrow keys move the window"><span>Chord</span><span class="explorer-grip" aria-hidden="true">⋮⋮</span></button><div class="builder-grid explorer-start"><label>Root<select id="chord-root">${Array.from({length:12},(_,i)=>`<option value="${i}" ${Number(builderState.root)===i?'selected':''}>${esc(keyboardLabel(builderRoot(60+i,song.key,pianoSpelling)))}</option>`).join('')}</select></label><label>Type<select id="chord-quality">${chordChoices(controlsMode).map(([q,label])=>`<option value="${q}" ${builderState.quality===q?'selected':''}>${esc(label)}</option>`).join('')}</select></label></div>${voicing}<div class="explorer-cycle"><button id="previous-voicing" type="button">${simple?'Lower':'Previous'}</button><span id="voicing-position" role="status">Octave ${draft?.octave??builderState.octave}</span><button id="next-voicing" type="button">${simple?'Higher':'Next'}</button></div>${!simple?`<div class="explorer-version-row"><p class="explorer-version" aria-live="polite">${esc(draft?draft.name+(draft.custom?' · edited':''):'')}</p>${chordHelp(controlsMode)}</div>`:''}${!simple?`<div class="explorer-colours" role="group" aria-label="Optional colour tones"><span>Colour</span>${colours}</div>`: ''}<div class="builder-actions explorer-actions"><button id="hear-built" ${pianoNotes.length?'':'disabled'}>Hear</button><button id="build-chord" class="primary" ${pianoNotes.length?'':'disabled'}>${active?.target?'Apply':'Add'}</button></div></div>`;
}

function pianoEditTarget(){const items=selectionItems();return items.length===1&&event()?.pitches.length?event():null;}
function updateOverviewKeys(chosen=null){
 if(!chosen){const target=pianoEditTarget();chosen=(target?pianoEditNotes(target.pitches,selected.pitch):pianoNotes).map(midi);}
 const selectedKeys=highlightedPianoKeys(chosen,soundingPianoKeys,isPlaying),sounding=new Set(soundingPianoKeys),pressed=new Set(pressedPianoKeys.values());
 for(const key of $$('[data-overview-key]')){const n=Number(key.dataset.overviewKey);key.classList.toggle('chosen',selectedKeys.has(n));key.classList.toggle('sounding',sounding.has(n));key.classList.toggle('pressed',pressed.has(n));}
 for(const key of $$('#piano [data-key]')){const n=Number(key.dataset.key);key.classList.toggle('chosen',selectedKeys.has(n));key.classList.toggle('sounding',sounding.has(n));key.classList.toggle('pressed',pressed.has(n));}
}
function renderPiano(){const target=pianoEditTarget(),chosen=target?pianoEditNotes(target.pitches,selected.pitch):pianoNotes;const kb=$('#piano');if(!kb)return;let white=WHITE_KEYS.map(n=>keyboardPitch(n,'C'));kb.innerHTML=white.map(p=>`<button class="piano-white ${midi(p)===60?'middle-c':''} ${chosen.some(n=>midi(n)===midi(p))?'chosen':''}" data-key="${midi(p)}" aria-label="Piano ${pitchName(p)}" aria-pressed="${chosen.some(n=>midi(n)===midi(p))}">${keyboardLabel(p)}${midi(p)===60?'<small>Middle C</small>':''}</button>`).join('');white.slice(0,-1).forEach((p,i)=>{if([0,1,3,4,5].includes(p.step%7)){let n=midi(p)+1;kb.insertAdjacentHTML('beforeend',`<button class="piano-black ${chosen.some(p=>midi(p)===n)?'chosen':''}" data-key="${n}" aria-label="Piano ${esc(pitchName(pianoPitch(n)))}" aria-pressed="${chosen.some(p=>midi(p)===n)}" style="left:calc(${(i+1)/white.length*100}% - var(--black-key-half,13px))">${esc(keyboardLabel(pianoPitch(n)))}</button>`);}});updateOverviewKeys(chosen.map(midi));}
function selectPhrase(id){if(isPlaying)stopPlayback();selected={phrase:id,event:null};cursor={bar:0,beat:0,staff:0};clearPianoDraft();activePage=phrase()?.page||0;setView('create');renderPages();renderList();renderEditor();}
function selectEvent(id,pitch=null,{add=false,range=false}={}){const p=phrase(),e=p?.events.find(e=>e.id===id);if(!e)return;let ids=selectionIds();const item=selectedItems(p,song,[id],WRITTEN)[0],canonical=item?.event.id||id;
  if(range&&event()&&event().staff===e.staff){const a=selectedItems(p,song,[event().id],WRITTEN)[0].at,b=item.at;ids=[...new Set([...ids,...selectedItems(p,song,p.events.map(n=>n.id),WRITTEN).filter(i=>i.event.staff===e.staff&&i.at>=Math.min(a,b)&&i.at<=Math.max(a,b)).map(i=>i.event.id)])];}
  else if(add){ids=ids.includes(canonical)?ids.filter(i=>i!==canonical):[...ids,canonical];}else ids=[canonical];
  setSelection(ids,add||range?null:pitch);const keys=$('.keyboard-scroll'),at=e.pitches.length?WHITE_KEYS.findIndex(n=>n>=Math.min(...e.pitches.map(midi)))*keys.scrollWidth/52:null;if(at!=null&&(at<keys.scrollLeft||at>keys.scrollLeft+keys.clientWidth-keys.scrollWidth/52))centerPiano=true;clearPianoDraft();renderPages();renderEditor();if(selectionSound&&!isPlaying&&ids.includes(canonical)){const pitches=selected.pitch==null?e.pitches:e.pitches.slice(selected.pitch,selected.pitch+1);if(pitches.length)previewNotes(pitches,{replace:true}).catch(()=>toast('Audio could not start. Tap Play to try again.'));}}
function placePhrase(p){let page=Math.min(activePage,song.pages-1),others=song.phrases.filter(q=>q.id!==p.id&&q.page===page),bottom=others.reduce((a,q)=>Math.max(a,q.y+cardHeight(q,song)+24),0);p.x=0;p.y=bottom;p.page=page;if(bottom+cardHeight(p,song)>850){p.page=song.pages++;p.y=0;}activePage=p.page;}
function addPhrase(){if(pianoNotes.length||explorerSession){toast('Add or clear your chosen notes before starting a new phrase.');return;}mutate(()=>{if(song.phrases.length>=150)throw Error('This song has reached 150 phrases.');if(song.playOrder?.length>=300)throw Error('This song has reached 300 playing-order entries.');let p=makePhrase();p.name='Phrase '+(song.phrases.length+1);p.clef=phrase()?.clef||'treble';placePhrase(p);if(song.playOrder)song.playOrder.push({phrase:p.id,times:1});song.phrases.push(p);selected={phrase:p.id,event:null};cursor={bar:0,beat:0,staff:0};resetPiano();setView('create');});}
function chordLabelTarget(){const at=selected.chord;return at&&phrase()?.chords.find(c=>c.bar===at.bar&&near(c.beat,at.beat));}
// Harmony study is deliberately manual. Keep the entry window off the toolbar.
let romanEditorTarget=null;
function romanTarget(){
 if(pianoNotes.length||explorerSession||selectionItems().length>1||selected.pitch!=null)return null;
 return namedChordAt(phrase(),selected.chord||event()||cursor);
}
function openRomanDialog(at=romanTarget()){
 if(pianoNotes.length||explorerSession){toast('Add or clear your chosen notes before editing the Roman numeral.');return;}
 const p=phrase(),chord=namedChordAt(p,at);if(!chord){toast('Select a named chord first.');return;}
 romanEditorTarget={phrase:p.id,bar:chord.bar,beat:chord.beat};
 $('#stave-menu').open=false;$('#roman-context').textContent=chord.text+' · '+keyLabel(song.key);$('#roman-value').value=chord.roman||'';$('#roman-remove').disabled=!chord.roman;
 $('#roman-dialog').showModal();$('#roman-value').focus();$('#roman-value').select();
}
function saveRomanNumeral(value){
 const target=romanEditorTarget,p=song.phrases.find(p=>p.id===target?.phrase);
 if(!namedChordAt(p,target)){toast('This chord is no longer available.');$('#roman-dialog').close();return;}
 if(mutate(()=>writeRomanNumeral(p,target,value)))$('#roman-dialog').close();
}
$('#roman-numeral-btn').onclick=()=>openRomanDialog();
$('#roman-form').onsubmit=e=>{e.preventDefault();saveRomanNumeral($('#roman-value').value);};
$('#roman-remove').onclick=()=>saveRomanNumeral('');
$('#roman-dialog').addEventListener('close',()=>romanEditorTarget=null);
function romanAtElement(el){return {bar:Number(el.dataset.romanBar),beat:Number(el.dataset.romanBeat)};}

function selectChordLabel(at){clearPianoDraft();clearSelection();selected.chord={...at};cursor={...cursor,...at};renderEditor();$('#chord-name')?.focus();}
function noteAtCursor(){return phrase()?.events.find(e=>e.bar===cursor.bar&&Math.abs(e.beat-cursor.beat)<.001&&e.staff===cursor.staff);}
function moveCursor(at,staff=cursor.staff){const p=phrase();cursor=snapInsertion(p,song,cursorAt(at,song,staff));if(cursor.bar>=32)cursor={bar:31,beat:beats(song),staff};clearSelection();selected.pitch=null;}
function setDuration(v){entryDuration=v;if(selectionItems().length){mutate(()=>{setSelection(resizeEvents(phrase(),song,selectionIds(),v,{...WRITTEN,ripple:false}),selected.pitch);duration=v;});}else{duration=v;renderEditor();}}
function makeTriplet(){if(selectionItems().length){const status=tripletSelectionStatus(phrase(),song,selectionIds(),WRITTEN);if(!status.ok){toast(status.message);return;}mutate(()=>{const ids=tripletEvents(phrase(),song,selectionIds(),WRITTEN);entryDuration=phrase().events.find(e=>e.id===ids[0]).duration;setSelection(ids);selected.multiSelect=false;});}else{const info=durationInfo(duration);setDuration(info.base*(info.triplet?1:2/3));}}
function tieSelected(){if(!selectionItems().length)return;mutate(()=>{const ids=selectionIds();tieEvents(phrase(),song,ids,WRITTEN);setSelection(ids);selected.multiSelect=false;});}
function beginPianoEntry(){if(!phrase())return;cursor=snapInsertion(phrase(),song,cursor);clearSelection();}

function insertNotes(pitches,rest=false,advanceToGap=false){const p=phrase();if(!p)return false;const ok=mutate(()=>{cursor=snapInsertion(p,song,cursor);const savedAt={...cursor};const result=!rest&&pendingHands()?insertVoicing(p,song,cursor,duration,pendingVoicing()):rest?insertRest(p,song,cursor,duration):insertEvent(p,song,cursor,entryPitches([],pitches,'chord'),duration,{lyric:entryDetails.lyric});if(!rest&&entryDetails.chord.trim())writeChordName(savedAt,entryDetails.chord);clearPianoDraft();if(advanceToGap)moveCursor(nextOpenBeat(p,song,result.end));else if(advancePiano)moveCursor(result.end);else clearSelection();});if(ok&&pitches.length)previewNotes(pitches).catch(()=>toast('Audio couldn’t start. Try Play again.'));return ok;}
function commitPiano(){if(explorerSession){commitExplorer();return;}if(pianoEditTarget()){clearSelection();clearPianoDraft();renderPages();renderEditor();}else if(pianoNotes.length)insertNotes(structuredClone(pianoNotes));}
function duplicateSelected(){if(!selectionItems().length)return;mutate(()=>{const ids=duplicateEvents(phrase(),song,selectionIds(),selected.pitch,WRITTEN);clearPianoDraft();setSelection(ids);});}

function breakTies(ev){if(!ev?.tieGroup)return;for(let p of song.phrases)for(let e of p.events)if(e.tieGroup===ev.tieGroup){delete e.tieGroup;e.tieFrom=false;e.tieTo=false;}}
function removeEvent(){const p=phrase(),items=selectionItems(),e=event();if(!p)return;
 if(chordLabelTarget()){mutate(()=>{const at=selected.chord;p.chords=p.chords.filter(c=>c.bar!==at.bar||!near(c.beat,at.beat));clearSelection();clearPianoDraft();});return;}
 if(!items.length){const bar=selected.emptyBar??currentBar();if(canDeleteBlankBar(p,bar))mutate(()=>{removeBar(p,bar);cursor.bar=Math.min(bar,p.bars-1);cursor.beat=0;clearSelection();clearPianoDraft();});return;}
 mutate(()=>{const ids=new Set(items.flatMap(e=>e.ids));if(items.length===1&&selected.pitch!=null&&e.pitches.length>1){for(const n of p.events)if(ids.has(n.id))n.pitches.splice(selected.pitch,1);selected.pitch=null;}
 else{const bars=p.events.filter(n=>ids.has(n.id)).map(n=>n.bar);deleteMusicEvents(p,ids);const removed=removeEmptiedBars(p,bars);let bar=Math.min(...bars);bar-=removed.filter(b=>b<bar).length;cursor={bar:Math.max(0,Math.min(bar,p.bars-1)),beat:0,staff:items[0].event.staff};clearSelection();clearPianoDraft();}});
}

function shiftNotes(delta){const items=selectionItems();if(!items.length)return;const pitch=items.length===1?selected.pitch:null;if(items.some(e=>e.event.pitches.some((n,i)=>(pitch==null||i===pitch)&&(midi(n)+delta<21||midi(n)+delta>108)))){toast('That is outside the 88-key piano range.');return;}if(mutate(()=>{const ids=new Set(items.flatMap(e=>e.ids));for(const n of phrase().events)if(ids.has(n.id))n.pitches=n.pitches.map((p,i)=>(pitch==null||i===pitch)?spell(midi(p)+delta,song.key):p);}))previewNotes(selectionItems().flatMap(i=>pitch==null?i.event.pitches:i.event.pitches.slice(pitch,pitch+1)),{replace:true}).catch(()=>{});}
function invertSelectedChord(direction){
 let changes;try{changes=chordInversions(phrase(),selectionItems(),direction,selected.pitch);}catch(error){toast(error.message);return;}
 if(!changes.length)return;
 const updates=new Map(changes.flatMap(c=>c.ids.map(id=>[id,c.pitches])));
 if(mutate(()=>{for(const e of phrase().events)if(updates.has(e.id))e.pitches=structuredClone(updates.get(e.id));selected.pitch=null;}))previewNotes([...new Map(changes.flatMap(c=>c.pitches).map(n=>[midi(n),n])).values()],{replace:true}).catch(()=>{});
}
function repeatSelectionRange(){const p=phrase(),ids=new Set(selectionItems().flatMap(i=>i.ids));return selectedBarRange(p?.events.filter(e=>ids.has(e.id))||[],currentBar(),p?.bars||1);}
function writeChordName(at,text){writeChordLabel(phrase(),at,text);}
function setChord(text){if(!phrase())return;if(pianoNotes.length){entryDetails.chord=text.slice(0,100);renderEditor();}else if(selectionItems().length<=1)mutate(()=>writeChordName(event()||cursor,text));}
async function confirmAction(title,message,action,confirmText='Remove phrase'){
 $('#confirm-ok').textContent=confirmText;$('#confirm-cancel').textContent=confirmText==='Remove user'?'Cancel':'Keep it';$('#confirm-title').textContent=title;$('#confirm-message').textContent=message;$('#confirm-dialog').showModal();$('#confirm-ok').onclick=()=>{$('#confirm-dialog').close();action();};$('#confirm-cancel').onclick=()=>$('#confirm-dialog').close();}
function syncPracticeTransport(){
 const unavailable=view==='arrange'&&practiceItem()?.type!=='phrase';
 $('#play-all').disabled=unavailable&&!isPlaying;$('#return-start').disabled=$('#loop-btn').disabled=unavailable;
 if(!isPlaying)$('#play-all').title=view==='arrange'?(unavailable?'Select a phrase to play':'Play selected phrase (Space)'):'Play selected music or from the cursor (Space)';
}
function renderPlaybackButton(){
 const button=$('#play-all');button.innerHTML=icon(isPlaying?'stop':'play')+'<span>'+(isPlaying?'Stop':'Play')+'</span>';
 button.setAttribute('aria-pressed',String(isPlaying));button.setAttribute('aria-label',isPlaying?'Stop playback':'Play');button.title=isPlaying?'Stop playback (Space)':'Play selected music or from the cursor (Space)';syncPracticeTransport();

}
function stopPlayback(){playbackRun++;stop();soundingPianoKeys=[];playbackSources.clear();playbackGeometry.clear();$$('.sounding').forEach(el=>el.classList.remove('sounding'));$$('.playing-cursor').forEach(el=>el.remove());isPlaying=false;playing=null;renderPlaybackButton();updateOverviewKeys();}
function showPlaybackFrame(frame){
 const previous=playing;playing=frame;const active=new Set(frame?.events||[]),notesChanged=previous?.phrase!==frame?.phrase||previous?.events?.join(',')!==frame?.events?.join(',');
 if(notesChanged)for(const el of $$('[data-phrase] [data-event]'))el.classList.toggle('sounding',el.closest('[data-phrase]').dataset.phrase===frame?.phrase&&active.has(el.dataset.event));
 if(!frame){if(soundingPianoKeys.length){soundingPianoKeys=[];updateOverviewKeys();}$$('.playing-cursor').forEach(el=>el.remove());return;}
 const p=playbackSources.get(frame.phrase)||song.phrases.find(p=>p.id===frame.phrase);if(!p)return;if(notesChanged){soundingPianoKeys=p.events.filter(e=>active.has(e.id)).flatMap(e=>e.pitches.map(midi));updateOverviewKeys();}const score=p.practiceScore?{...song,...p.practiceScore}:song;
 for(const svg of $$(`svg[data-phrase="${p.id}"]`)){
  const editor=!!svg.closest('.editor-stave'),key=p.id+(editor?':edit:'+editorWidth():':page');let g=playbackGeometry.get(key);if(!g){g=editor?editorGeometry(p):pageGeometry(p,song);playbackGeometry.set(key,g);}if(!g.rows.some(r=>r.bars.some(b=>b.bar===frame.bar))){svg.querySelector('.playing-cursor')?.remove();continue;}const pos=positionAt(g,p,score,frame.bar,frame.beat),top=pos.row.staffTops[0]-12,bottom=pos.row.staffTops.at(-1)+52;
  let line=svg.querySelector('.playing-cursor');if(!line){line=document.createElementNS('http://www.w3.org/2000/svg','path');line.setAttribute('class','playing-cursor');line.setAttribute('pointer-events','none');line.setAttribute('stroke','#c48435');line.setAttribute('stroke-width','2');svg.append(line);}
  line.setAttribute('d',`M${pos.x} ${top}V${bottom}`);
 }
 for(const svg of $$('svg[data-phrase]'))if(svg.dataset.phrase!==p.id)svg.querySelector('.playing-cursor')?.remove();
}
async function playPhrases(phrases,range=null){
 if(!phrases.length){toast('Add a phrase first.');return;}stopPlayback();isPlaying=true;renderPlaybackButton();updateOverviewKeys();
 const run=playbackRun;
 playbackSources=new Map(phrases.map(p=>[p.id,p]));const sequence=phrases;
 try{await playback(song,phrases,()=>{},()=>{if(run!==playbackRun)return;if(loop&&isPlaying)playPhrases(sequence,range);else stopPlayback();},{range,onFrame:frame=>{if(run===playbackRun)showPlaybackFrame(frame);},onInterrupt:()=>{if(run===playbackRun){stopPlayback();toast('Audio was interrupted. Tap Play to restart.');}}});}
 catch{if(run===playbackRun){stopPlayback();toast('Audio could not start. Tap Play to try again.');}}
}

function openSong(id){clearTimeout(saveTimer);const next=readSavedSong(db,id,()=>save());if(!next)return false;clearPianoDraft();moreOpen=false;builderOpen=false;songId=id;song=next;selected={phrase:song.phrases[0]?.id,event:null};cursor={bar:0,beat:0,staff:0};undo=[];redo=[];layoutUndo=[];layoutRedo=[];selectedPractice=null;layoutControlEdit=null;textLayoutEdit=null;activePage=0;stopPlayback();renderDetails();changed();$('#songs-dialog').close();return true;}
function showSongs(){
  clearTimeout(saveTimer);save();
  const entries=Object.entries(db.songs).sort((a,b)=>b[1].updated-a[1].updated);
  $('#saved-songs').innerHTML=entries.map(([id,e])=>`<div class="saved-song"><div><strong>${esc(e.song.title||'Untitled song')}</strong><small>${e.song.phrases.length} ${e.song.phrases.length===1?'phrase':'phrases'} · ${new Date(e.updated).toLocaleDateString()}</small></div>${e.song.phrases[0]?phraseSVG(e.song.phrases[0],e.song):''}<div class="saved-song-actions"><button data-open-song="${esc(id)}">Open</button>${iconButton(null,"download","Download "+(e.song.title||"Untitled song"),`data-download-song="${esc(id)}"`)}<button data-delete-song="${esc(id)}" class="icon-button" aria-label="Delete ${esc(e.song.title||'Untitled song')}">${icon('trash')}</button></div></div>`).join('')||'<p class="saved-empty">Your saved ideas will appear here.<br>Start with a few notes, then give your phrase a name.</p>';
  if(db.deletedSong)$('#saved-songs').insertAdjacentHTML('afterbegin','<button id="restore-deleted-song">Undo song deletion</button>');
  if(Object.keys(db.unreadableSongs||{}).length)$('#saved-songs').insertAdjacentHTML('afterbegin','<p>Some songs need recovery. Their original data has been kept.</p><button id="download-unreadable-songs">Save recovery data</button>');
  if(!$('#songs-dialog').open)$('#songs-dialog').showModal();
}
// Both the title trash button and the saved-song manager use this path.
function requestSongDeletion(id,fromList=false){
 const current=id===songId,entry=db.songs[id];
 if(!entry&&(!current||!hasContent(song)))return;
 if(current&&(pianoNotes.length||explorerSession)){toast('Add or clear your chosen notes before deleting the song.');return;}
 const title=(current?song.title:entry.song.title)||'Untitled song';
 confirmAction('Delete this song?',`“${title}” will be removed from this profile. You can undo the most recent deletion in Manage saved songs.`,()=>deleteSavedSong(id,fromList),'Delete song');
}
function deleteSavedSong(id,fromList=false){
 clearTimeout(saveTimer);
 if(!save()||!db.songs[id])return false;
 const current=id===songId,previousId=songId,previousSong=song;
 // Save the deletion together with a fresh draft, so autosave cannot recreate
 // the deleted song. Do not reset the editor until the write succeeds.
 if(current){songId=uid();song=freshSong();}
 let committed=false;
 try{committed=commitSongDeletion(db,id,()=>save());}
 finally{if(!committed){songId=previousId;song=previousSong;renderSongPicker();}}
 if(!committed)return false;
 stopPlayback();
 if(current){selected={phrase:song.phrases[0].id,event:null};cursor={bar:0,beat:0,staff:0};undo=[];redo=[];layoutUndo=[];layoutRedo=[];selectedPractice=null;layoutControlEdit=null;textLayoutEdit=null;activePage=0;resetPiano();setView('create');renderDetails();changed();}
 if(fromList)showSongs();else toast('Song deleted. Undo song deletion in Manage saved songs.');
 return true;
}
function setView(next){next=workspaceView(controlsMode,next);const entering=next!==view,preferenceChanged=db.preferences?.workspaceView!==next;rememberWorkspaceView(db,next);if(entering&&isPlaying)stopPlayback();view=next;mountPlayback(document,next==='arrange');document.body.classList.toggle('arrange-view',next==='arrange');window.scrollTo(0,0);$('#editor').hidden=next!=='create';$('#arrangement').hidden=next!=='arrange';$('#create-view').setAttribute('aria-pressed',next==='create');$('#arrange-view').setAttribute('aria-pressed',next==='arrange');if(next==='arrange'){ensurePracticeLayout(song,true);if(entering||!selectedPractice)selectedPractice=initialPracticeSelection(song,selectedPractice,selected.phrase);fitPage();queueSave();}else{syncPracticeTransport();if(preferenceChanged)queueSave();}if(next!=='arrange')requestAnimationFrame(()=>{resizePiano();fitEditorScore(true);});}

function resetPiano(){Object.assign(builderState,defaultBuilderState(song.key));builderKey=song.key;builderSong=songId;duration=entryDuration=1;clearPianoDraft();centerPiano=true;}
function newSong(){if(pianoNotes.length||explorerSession){toast('Add or clear your chosen notes before starting a new song.');return false;}clearTimeout(saveTimer);if(!save())return false;songId=uid();song=freshSong();selected={phrase:song.phrases[0].id,event:null};cursor={bar:0,beat:0,staff:0};undo=[];redo=[];layoutUndo=[];layoutRedo=[];selectedPractice=null;layoutControlEdit=null;textLayoutEdit=null;activePage=0;resetPiano();stopPlayback();setView('create');renderDetails();changed();return true;}
$('#key').innerHTML=['Major','Minor'].map(group=>`<optgroup label="${group}">${Object.keys(KEYS).filter(k=>k.endsWith('m')===(group==='Minor')).map(k=>`<option value="${k}">${keyLabel(k)}</option>`).join('')}</optgroup>`).join('');
function setClef(clef){if(!phrase())return;const was=phrase().clef;mutate(()=>{phrase().clef=clef;cursor.staff=0;clearSelection();selected.pitch=null;});if(was==='grand'&&clef!=='grand'&&phrase().events.some(e=>e.staff===1))toast('Bass stave hidden. Its notes are kept and return when you select Treble & bass.');}
function addBar(){if(!phrase()||phrase().bars>=32)return;mutate(()=>{clearPianoDraft();clearSelection();cursor=appendBar(phrase(),cursor.staff);},{followCursor:true});}
function subtractBar(){if(!phrase()||phrase().bars<=1)return;const p=phrase(),bar=p.bars-1,hadContent=p.events.some(e=>e.bar===bar)||p.chords.some(c=>c.bar===bar)||barLyric(p,bar).trim();if(mutate(()=>{clearPianoDraft();clearSelection();cursor=deleteBarAt(p,bar,cursor.staff);},{followCursor:true})&&hadContent)toast('Bar '+(bar+1)+' removed. Undo restores it.');}
$('#add-bar').onclick=addBar;$('#remove-bar').onclick=subtractBar;
$('#quick-clef').onchange=()=>setClef($('#quick-clef').value);
for(const [id,field]of [['song-title','title'],['composer','composer']]){let editing=false;$('#'+id).addEventListener('input',e=>{if(!editing){checkpoint();editing=true;}song[field]=e.target.value;queueSave();renderHistory();});$('#'+id).addEventListener('change',()=>{editing=false;changed({editor:false});});}$('#key').addEventListener('change',()=>mutate(()=>song.key=$('#key').value));$('#time').addEventListener('change',()=>{let time=$('#time').value.split('/').map(Number);mutate(()=>song=rebar(song,time),{details:true});cursor={bar:0,beat:0,staff:0};selected.pitch=null;renderDetails();renderEditor();});
for(let [id,d]of [['transpose-up',1],['transpose-down',-1]])$('#'+id).onclick=()=>{if(song.phrases.some(p=>p.events.some(e=>e.pitches.some(n=>midi(n)+d<21||midi(n)+d>108)))){toast('A note would go beyond the piano range.');return;}mutate(()=>song=transposed(song,d),{details:true});toast(`Transposed to ${keyLabel(song.key)}.`);};
$('#undo-btn').onclick=()=>history('undo');$('#redo-btn').onclick=()=>history('redo');$('#new-btn').onclick=()=>{$('#file-menu').open=false;if(newSong())$('#song-title').focus();};$('#add-phrase').onclick=addPhrase;$('#help-btn').onclick=()=>{$('#file-menu').open=false;$('#help-dialog').showModal();};$$('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());$$('dialog').forEach(mountOutsideDismiss);$('#notebook-tab').onclick=()=>{$('#file-menu').open=false;showSongs();};
$('#create-view').onclick=()=>setView('create');$('#arrange-view').onclick=()=>setView('arrange');
function showSignatureMenu(anchor){
 const dialog=$('#signature-dialog'),key=$('#signature-key'),time=$('#signature-time');key.innerHTML=$('#key').innerHTML;key.value=song.key;time.innerHTML=$('#time').innerHTML;
 const meter=song.time.join('/');if(![...time.options].some(o=>o.value===meter))time.add(new Option(meter,meter));time.value=meter;
 dialog.showModal();const rect=anchor.getBoundingClientRect(),width=Math.min(340,window.innerWidth-16),height=dialog.offsetHeight;
 Object.assign(dialog.style,{margin:'0',left:Math.max(8,Math.min(rect.left,window.innerWidth-width-8))+'px',top:Math.max(8,Math.min(rect.bottom+8,window.innerHeight-height-8))+'px',width:width+'px'});
 (anchor.dataset.editSignature==='time'?time:key).focus({preventScroll:true});
}
$('#signature-form').onsubmit=e=>{e.preventDefault();const time=$('#signature-time').value.split('/').map(Number),key=$('#signature-key').value;
 if(mutate(()=>{if(time.join('/')!==song.time.join('/'))song=rebar(song,time);song.key=key;cursor={bar:0,beat:0,staff:0};clearSelection();clearPianoDraft();},{details:true}))$('#signature-dialog').close();
};
document.addEventListener('keydown',e=>{if(e.target.closest('[data-edit-signature]')&&['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();showSignatureMenu(e.target.closest('[data-edit-signature]'));}},true);


let editingProfile=null,namingCurrent=false;
function renderProfileWelcome(){
 const {greeting,users,canSwitch,initial}=profileWelcome(profileStore),picker=$('#profile-picker'),current=activeProfile(profileStore),list=$('#profile-picker-list');
 $('#profile-greeting').textContent=greeting;$('#profile-greeting').title=greeting;
 $('.profile-welcome').dataset.userSwitch=String(canSwitch);
 $('#profile-picker-arrow').hidden=!canSwitch;
 $('#profile-initial').textContent=initial;
 picker.setAttribute('aria-label',canSwitch?'Switch user · '+current.name:'Create a user');picker.title=canSwitch?'Switch user · '+current.name:'Create a user';
 const signature=JSON.stringify([users,profileStore.activeProfile]);
 if(list.dataset.options!==signature){list.innerHTML=users.map(p=>`<button type="button" data-pick-profile="${esc(p.id)}" ${p.id===current.id?'aria-current="true"':''}>${esc(p.name)}</button>`).join('');list.dataset.options=signature;}
}
function renderProfiles(){
 renderProfileWelcome();
 const current=profileStore.activeProfile;
 $('#local-users').innerHTML=Object.values(profileStore.profiles).map(p=>`<div class="local-user"><button type="button" data-local-user="${p.id}" aria-pressed="${p.id===current}"><strong>${esc(p.name)}</strong><small>${Object.keys(p.notebook.songs).length} songs${p.id===current?' · Current':''}</small></button><button type="button" data-rename-user="${p.id}" aria-label="Rename ${esc(p.name)}">Rename</button><button type="button" class="danger" data-remove-user="${p.id}" aria-label="Remove ${esc(p.name)}">Remove</button></div>`).join('');
 $('#users-btn').textContent=profileWelcome(profileStore).unnamed?'Create a user':'Users · '+activeProfile(profileStore).name;$('#user-view-label').textContent='View for '+activeProfile(profileStore).name;$('#user-controls-mode').value=controlsMode;
}
function loadLocalUser(id){
 if(id===profileStore.activeProfile){$('#users-dialog').close();return;}
 if(pianoNotes.length||explorerSession){toast('Add or clear your chosen notes before switching users.');return;}
 clearTimeout(saveTimer);if(!save()){toast('Use Download file before switching users; browser saving is unavailable.');return;}
 try{db=selectProfile(profileStore,id,text=>localStorage.setItem(STORAGE,text));}catch{toast('Could not switch users. Your current songs are still open.');return;}
 openActiveNotebook();
}
function openActiveNotebook(){
 pressedPianoKeys.clear();loop=false;$('#loop-btn').setAttribute('aria-pressed','false');
 storedNotebook=JSON.stringify(activeProfile(profileStore).notebook);lastSaveError=null;
 db=prepareStarterDraft(prepareReadableNotebook(activeProfile(profileStore).notebook));activeProfile(profileStore).notebook=db;
 stopPlayback();musicClipboard=null;selectedPractice=null;textLayoutEdit=null;manualPageZoom=null;pageFitMode='auto';lastPhraseTap=null;lyricEditTarget=null;spacingEdit=false;clearPianoDraft();moreOpen=builderOpen=false;
 songId=db.active&&db.songs[db.active]?db.active:uid();song=structuredClone(db.songs[songId]?.song||db.draft||freshSong());selected={phrase:song.phrases[0]?.id,event:null};cursor={bar:0,beat:0,staff:0};undo=[];redo=[];layoutUndo=[];layoutRedo=[];selectedPractice=null;layoutControlEdit=null;textLayoutEdit=null;activePage=0;
 selectionSound=db.preferences?.selectionSound!==false;showBeatGuides=db.preferences?.beatGuides!==false;controlsMode=controlMode(db.preferences?.controlsMode);applyControlMode();preferredPianoShare=db.preferences?.pianoShare??.4;resetPiano();setView(db.preferences?.workspaceView);renderDetails();renderList();renderHistory();renderEditor();fitPage();save();renderProfiles();$('#users-dialog').close();
}
function openUsers(nameCurrent=false){
 $('#file-menu').open=false;$('.profile-welcome').open=false;namingCurrent=nameCurrent;editingProfile=nameCurrent?profileStore.activeProfile:null;
 $('#user-name').value='';$('#user-form-title').textContent='Create a user';$('#user-submit').textContent='Create user';
 renderProfiles();$('#users-dialog').showModal();if(nameCurrent)$('#user-name').focus();
}
$('#users-btn').onclick=()=>openUsers(profileWelcome(profileStore).unnamed);
$('#profile-picker').onclick=e=>{if(profileWelcome(profileStore).unnamed){e.preventDefault();openUsers(true);}};
$('#profile-picker-list').onclick=e=>{const pick=e.target.closest('[data-pick-profile]');if(!pick)return;$('.profile-welcome').open=false;loadLocalUser(pick.dataset.pickProfile);};
$('#create-user-quick').onclick=()=>{openUsers(profileWelcome(profileStore).unnamed);$('#user-name').focus();};
$('.profile-welcome').addEventListener('keydown',e=>{if(e.key==='Escape'&&$('.profile-welcome').open){e.preventDefault();e.stopPropagation();$('.profile-welcome').open=false;$('#profile-picker').focus();}});
$('#local-users').onclick=e=>{const remove=e.target.closest('[data-remove-user]');if(remove){requestRemoveUser(remove.dataset.removeUser);return;}const choose=e.target.closest('[data-local-user]'),rename=e.target.closest('[data-rename-user]');if(choose){loadLocalUser(choose.dataset.localUser);return;}if(rename){namingCurrent=false;editingProfile=rename.dataset.renameUser;$('#user-name').value=profileStore.profiles[editingProfile].name;$('#user-form-title').textContent='Rename user';$('#user-submit').textContent='Save name';$('#user-name').focus();$('#user-name').select();}};
function requestRemoveUser(id){
 clearTimeout(saveTimer);if(!save()){toast('Use Download file first; browser saving is unavailable.');return;}
 const user=profileStore.profiles[id];if(!user)return;const count=Object.keys(user.notebook.songs).length,last=Object.keys(profileStore.profiles).length===1;
 confirmAction('Remove '+user.name+'?',`This removes this user's notebook, including ${count} saved ${count===1?'song':'songs'} and their voicings. Save any songs you want to keep first.${last?' A fresh notebook will open afterwards.':''}`,()=>{
  const wasActive=profileStore.activeProfile===id;
  try{removeProfile(profileStore,id,text=>localStorage.setItem(STORAGE,text));db=activeProfile(profileStore).notebook;editingProfile=null;namingCurrent=false;$('#user-name').value='';$('#user-form-title').textContent='Create a user';$('#user-submit').textContent='Create user';if(wasActive)openActiveNotebook();else renderProfiles();toast('User removed.');}
  catch{db=activeProfile(profileStore).notebook;toast('Could not remove the user. Their songs are unchanged.');}
 },'Remove user');
}
window.addEventListener('storage',e=>{
 if(e.key!==STORAGE||!e.newValue)return;
 try{const latest=prepareProfiles(JSON.parse(e.newValue));if(latest.removedProfiles?.includes(profileStore.activeProfile)){profileStore=latest;openActiveNotebook();toast('This user was removed in another tab.');}else{mergeOtherProfiles(profileStore,latest);renderProfiles();}}catch{}
});
$('#user-form').onsubmit=e=>{e.preventDefault();if(!editingProfile&&(pianoNotes.length||explorerSession)){toast('Add or clear your chosen notes before creating a user.');return;}clearTimeout(saveTimer);if(!save()){toast('Browser saving is unavailable. Use Download file first.');return;}
 const before=structuredClone(profileStore);
 try{if(editingProfile){renameProfile(profileStore,editingProfile,$('#user-name').value);localStorage.setItem(STORAGE,JSON.stringify(profileStore));editingProfile=null;$('#user-name').value='';$('#user-form-title').textContent='Create a user';$('#user-submit').textContent='Create user';renderProfiles();if(namingCurrent)$('#users-dialog').close();namingCurrent=false;}
 else{const id=addProfile(profileStore,$('#user-name').value);localStorage.setItem(STORAGE,JSON.stringify(profileStore));loadLocalUser(id);}}
 catch(error){profileStore=before;db=activeProfile(profileStore).notebook;toast(error.message||'Could not save this user.');}
};
$('#about-btn').onclick=()=>{$('#file-menu').open=false;$('#about-dialog').showModal();};
$('#keep-btn').onclick=()=>{clearTimeout(saveTimer);if(!song.title.trim()){if(save(true)){toast('Song saved. Give it a name to find it easily.');$('#song-title').focus();}}else if(save(true))toast('Saved. You can reopen it in Saved songs.');else toast('Browser saving is unavailable. Use Download file to keep your song.');};
$('#play-all').onclick=()=>{
 if(isPlaying){stopPlayback();return;}
 if(view==='arrange'){const phrases=practicePlaybackSelection(song,selectedPractice);if(phrases.length)playPhrases(phrases);return;}
 const p=phrase(),range=view==='create'&&p?(selectedPlayback(p,song,selectionItems(),selected.pitch)||cursorPlayback(p,song,cursor)):null;
 if(range?.cursor&&range.from>=range.to){toast('The cursor is at the end. Use Return to start to play again.');return;}
 playPhrases(p?[p]:[],range);
};
$('#return-start').onclick=()=>{stopPlayback();if(view==='arrange'){if(practiceItem()?.type==='phrase')$('[data-layout-item="'+selectedPractice+'"]')?.scrollIntoView({block:'nearest',inline:'nearest'});return;}if(view==='create'&&phrase()){clearPianoDraft();moveCursor(0);renderPages();renderEditor({follow:true});}};
$('#loop-btn').onclick=()=>{loop=!loop;$('#loop-btn').setAttribute('aria-pressed',loop);};
function downloadSong(source){download(new Blob([JSON.stringify({...source,voicings:db.voicings},null,2)],{type:'application/json'}),safeName(source.title)+'.music-phrasebook.json');toast('Song file downloaded. Upload it on your other device.');}
$('#save-btn').onclick=()=>{save();downloadSong(song);};
$('#pdf-btn').onclick=async()=>{const b=$('#pdf-btn');b.disabled=true;b.setAttribute('aria-busy','true');b.setAttribute('aria-label','Making PDF…');b.title='Making PDF…';try{await exportPDF(song);toast('Your PDF is ready.');}catch(e){toast(e.message||'PDF export failed.');}finally{b.disabled=false;b.removeAttribute('aria-busy');b.setAttribute('aria-label','Export to PDF');b.title='Export to PDF';}};
$('#open-btn').onclick=$('#manage-upload-btn').onclick=()=>{$('#open-file').click();};$('#open-file').onchange=async e=>{const f=e.target.files[0];if(!f)return;if($('#songs-dialog').open)$('#songs-dialog').close();try{if(f.size>3*1024*1024)throw Error('That file is too large. Choose a song file under 3 MB.');let s=validateSong(JSON.parse(await f.text()));const collection=mergeVoicings(db.voicings,s.voicings||[]);delete s.voicings;for(const p of s.phrases){upgradeRhythm(p);validateRhythm(p,s);}if(!save())throw Error('Use Download file to keep your open song before uploading another.');songId=uid();song=structuredClone(s);db.voicings=collection;selected={phrase:song.phrases[0]?.id,event:null};cursor={bar:0,beat:0,staff:0};undo=[];redo=[];layoutUndo=[];layoutRedo=[];selectedPractice=null;layoutControlEdit=null;textLayoutEdit=null;activePage=0;stopPlayback();setView('create');clearPianoDraft();renderDetails();changed();toast('Song opened.');}catch(err){toast(err instanceof SyntaxError?'That file isn’t a valid song file.':err.message);}e.target.value='';};
document.addEventListener('click',e=>{if(e.target.closest('#download-unreadable-songs')){download(new Blob([JSON.stringify(db.unreadableSongs,null,2)],{type:'application/json'}),'music-phrasebook-recovery.json');return;}const signature=e.target.closest('[data-edit-signature]');if(signature){showSignatureMenu(signature);return;}let b=e.target.closest('button');if(b?.dataset.rename){renamePhraseId=b.dataset.rename;$('#rename-title').value=song.phrases.find(p=>p.id===renamePhraseId)?.name||'';$('#rename-dialog').showModal();$('#rename-title').focus();$('#rename-title').select();return;}if(b?.dataset.select){const id=b.dataset.select,now=performance.now(),again=lastPhraseTap?.id===id&&now-lastPhraseTap.time<500;lastPhraseTap={id,time:now};if(again){lastPhraseTap=null;renamePhrase(id);}else if(selected.phrase!==id)selectPhrase(id);return;}if(b?.dataset.downloadSong){const entry=db.songs[b.dataset.downloadSong];if(entry)downloadSong(entry.song);return;}if(b?.dataset.deleteSong){requestSongDeletion(b.dataset.deleteSong,true);return;}if(b?.id==='restore-deleted-song'){restoreNotebookSong(db);save();showSongs();return;}if(b?.dataset.openSong){openSong(b.dataset.openSong);setView('create');clearPianoDraft();return;}if(b?.dataset.play){playPhrases([song.phrases.find(p=>p.id===b.dataset.play)]);return;}let card=e.target.closest('[data-card]');if(card&&!e.target.closest('[data-drag]')){selectPagePhrase(card.dataset.card);return;}let page=e.target.closest('[data-page]');if(page)activePage=Number(page.dataset.page);
if(!b)return;if(b.dataset.chordAccidental){const input=$('#chord-name');if(!input||input.disabled)return;const from=input.selectionStart??input.value.length,to=input.selectionEnd??from;if(input.value.length-(to-from)>=100)return;input.setRangeText(b.dataset.chordAccidental,from,to,'end');input.focus();input.dispatchEvent(new Event('input',{bubbles:true}));return;}let p=phrase();if(b.dataset.builderFamily){syncExplorerDraft();builderState.family=b.dataset.builderFamily;filterExplorer(explorerSession,builderState.family,builderState.includeInversions);loadExplorerDraft();return;}if(b.dataset.colourTone){if(!explorerSession)startExplorer();syncExplorerDraft();toggleExplorerColour(explorerSession,b.dataset.colourTone);loadExplorerDraft();return;}if(b.id==='editor-add'){addPhrase();return;}if(!p)return;
if(b.dataset.duration){const items=selectionItems(),same=items.every(i=>i.length===items[0]?.length);setDuration(Number(b.dataset.duration)*(same&&controlsMode==='expanded'&&durationInfo(duration).dotted?1.5:same&&controlsMode==='expanded'&&durationInfo(duration).triplet?2/3:1));return;}if(b.id==='dot-toggle'){const info=durationInfo(duration);setDuration(info.base*(info.dotted?1:1.5));return;}if(b.id==='staccato-toggle'){const p=phrase(),ids=new Set(selectionIds()),notes=p.events.filter(e=>ids.has(e.id)&&e.pitches.length&&!e.tieFrom&&!e.tieTo);if(notes.length){const enable=!notes.every(e=>e.staccato===true);mutate(()=>{for(const e of notes){if(enable)e.staccato=true;else delete e.staccato;}});}return;}if(b.id==='triplet-toggle'){makeTriplet();return;}if(b.dataset.shift)shiftNotes(Number(b.dataset.shift));if(b.dataset.key){if(event()&&selected.pitch!=null){const note=event(),index=selected.pitch,n=pianoPitch(Number(b.dataset.key));if(note.pitches.some((p,i)=>i!==index&&midi(p)===midi(n))){toast('That pitch is already in this chord.');return;}mutate(()=>note.pitches[index]=n);previewNotes([n],{replace:true}).catch(()=>{});return;}if(pianoEditTarget()){const target=pianoEditTarget(),n=pianoPitch(Number(b.dataset.key));let pitches;try{pitches=toggleChordPitch(target.pitches,n);}catch(error){toast(error.message);return;}mutate(()=>target.pitches=pitches);previewNotes(pitches,{replace:true}).catch(()=>{});return;}if(!pianoNotes.length)beginPianoEntry();let n=pianoPitch(Number(b.dataset.key));pianoNotes=choosePianoNote(pianoNotes,n,'chord');if(!pianoNotes.length&&!explorerSession)clearPianoDraft();syncExplorerDraft();previewNotes(explorerSession?pianoNotes:[n],{replace:!!explorerSession}).catch(()=>{});if(explorerSession)refreshExplorerView();else renderEditor();}

if(b.dataset.nudge){let dir=b.dataset.nudge;mutate(()=>{if(dir==='up')p.y=Math.max(0,p.y-24);if(dir==='down')p.y=Math.min(850-cardHeight(p,song),p.y+24);if(dir==='left')p.x=Math.max(0,p.x-24);if(dir==='right')p.x=Math.min(700-p.width,p.x+24);});}
switch(b.id){case'multi-select':selected.multiSelect=!selected.multiSelect;lastNoteTap=null;if(selected.multiSelect)selected.pitch=null;renderPages();renderEditor();break;case'invert-chord-down':invertSelectedChord(-1);break;case'invert-chord-up':invertSelectedChord(1);break;case'repeat-selection':{const range=repeatSelectionRange();mutate(()=>{if(p.repeat?.start===range.start&&p.repeat?.end===range.end)delete p.repeat;else setRepeat(p,range.start,range.end);});break;}case'copy-bar-next':mutate(()=>{const bar=copyBarAfter(p,song,currentBar());cursor={bar,beat:0,staff:cursor.staff};clearSelection();clearPianoDraft();});break;case'set-repeat':mutate(()=>setRepeat(p,Number($('#repeat-from').value),Number($('#repeat-to').value)));break;case'remove-repeat':mutate(()=>delete p.repeat);break;case'selection-sound':selectionSound=!selectionSound;db.preferences={...db.preferences,selectionSound};if(!selectionSound&&!isPlaying)stop();save();b.setAttribute('aria-pressed',selectionSound);b.setAttribute('aria-label',selectionSound?'Mute selection preview':'Enable selection preview');b.title=b.getAttribute('aria-label');b.innerHTML=icon(selectionSound?'sound':'muted');break;case'close-rhythm-gap':mutate(()=>{cursor=closeMeasureGaps(p,song,Number(b.dataset.gapBar),cursor.staff);clearPianoDraft();clearSelection();});break;case'score-add-bar':addBar();break;case'score-remove-bar':subtractBar();break;case'play-phrase':playPhrases([p]);break;case'duplicate-phrase':makeVariation(p.id);break;case'delete-phrase':confirmAction('Remove this phrase?',`“${p.name}” will be removed. You can undo this.`,()=>mutate(()=>{selected={phrase:removePhrase(song,p.id),event:null};cursor={bar:0,beat:0,staff:0};resetPiano();activePage=phrase()?.page??0;}));break;case'delete-note':removeEvent();break;case'insert-rest':beginPianoEntry();insertNotes([],true);break;case'clear-selection':clearSelection();renderPages();renderEditor();break;case'tie-toggle':tieSelected();break;case'duplicate-note':duplicateSelected();break;case'copy-notes':copySelection();break;case'paste-notes':if(musicClipboard)pasteAtCursor(musicClipboard);break;case'set-extra-chord':setChord($('#extra-chord').value);break;case'set-chord':setChord($('#chord-name').value);break;case'use-chord':setChord(b.dataset.chord);break;case'insert-piano':commitPiano();break;case'hear-built':audition(pianoNotes,{replace:true}).catch(()=>{});break;case'previous-voicing':if(!explorerSession)startExplorer();syncExplorerDraft();cycleExplorer(explorerSession,-1);loadExplorerDraft();break;case'next-voicing':if(!explorerSession)startExplorer();syncExplorerDraft();cycleExplorer(explorerSession,1);loadExplorerDraft();break;case'voicings-btn':showVoicings();break;case'build-chord':commitExplorer();break;}
});
$('#editor-body').addEventListener('toggle',e=>{if(!e.target.isConnected)return;if(e.target.matches('.phrase-more'))moreOpen=e.target.open;if(e.target.matches('.chord-builder')){builderOpen=e.target.open;if(!builderOpen){if(explorerSession){cancelExplorer();return;}const panel=e.target.querySelector('.explorer-panel');if(panel?.matches(':popover-open'))panel.hidePopover();}if(builderOpen&&!explorerSession)startExplorer();else if(builderOpen)positionExplorerPanel();}},true);
let lyricEditTarget=null;
function lyricInputs(g,p){return `<div class="stave-lyrics">${lyricBoxes(g,p).map(box=>`<input class="bar-lyric-input" data-bar-lyric="${box.bar}" aria-label="Lyrics for bar ${box.bar+1}" placeholder="Lyrics…" maxlength="2000" value="${esc(box.text)}" style="left:${box.x}px;top:${box.y}px;width:${box.width}px;height:${box.height}px;font-size:${lyricFit(box.text,box.width-10).fontSize}px;letter-spacing:${lyricFit(box.text,box.width-10).spacing}px">`).join('')}</div>`;}
function refreshStave(){playbackGeometry.clear();const p=phrase(),stave=$('.editor-stave');if(!p||!stave)return;const g=editorGeometry(p);stave.style.width=g.width+'px';stave.style.height=g.height+'px';stave.querySelector('svg').outerHTML=withBeatGuides(phraseSVG(displayPhrase(p),song,pianoNotes.length?{event:'piano-preview'}:notationSelection(),playing,{maxWidth:editorWidth(),editSignatures:true,proportional:true}),g,displayPhrase(p),song,showBeatGuides);reflowLyricInputs(stave,lyricBoxes(g,p));renderCursor();fitEditorScore();}
$('#editor-body').addEventListener('input',e=>{
  const id=e.target.id,isBar=e.target.matches('[data-bar-lyric]');if(!isBar&&id!=='chord-name')return;
  const p=phrase(),n=event();if(!p)return;
  if((pianoNotes.length||explorerSession)&&!isBar){entryDetails.chord=e.target.value;syncExplorerDraft();return;}
  if(lyricEditTarget!==e.target){checkpoint();lyricEditTarget=e.target;}
  if(isBar){setBarLyric(p,Number(e.target.dataset.barLyric),e.target.value);const fit=lyricFit(e.target.value,e.target.clientWidth-10);e.target.style.fontSize=fit.fontSize+'px';e.target.style.letterSpacing=fit.spacing+'px';}
  else{writeChordName(n||selected.chord||cursor,e.target.value);}
  queueSave();renderPages();refreshStave();if(id==='chord-name'&&selected.chord){const button=$('#delete-note');button.disabled=!chordLabelTarget();button.setAttribute('aria-label','Delete chord name');button.title='Delete chord name';}renderHistory();
});
$('#editor-body').addEventListener('focusout',e=>{if(e.target.matches('[data-bar-lyric]'))lyricEditTarget=null;});
document.addEventListener('change',e=>{let p=phrase(),v=e.target.value,id=e.target.id;if(!p)return;switch(id){case'chord-family':syncExplorerDraft();builderState.family=v;filterExplorer(explorerSession,v,builderState.includeInversions);builderState.family=explorerSession.state.family;loadExplorerDraft();break;case'chord-inversions':syncExplorerDraft();builderState.includeInversions=e.target.checked;filterExplorer(explorerSession,builderState.family,builderState.includeInversions);loadExplorerDraft();break;case'chord-root':builderState.root=Number(v);rebuildExplorer();break;case'chord-quality':builderState.quality=v;rebuildExplorer();break;case'chord-name':lyricEditTarget=null;break;case'phrase-bars':if(p.events.some(e=>e.bar>=Number(v))||p.chords.some(c=>c.bar>=Number(v))){toast('Remove the notes and chord labels in those bars first.');renderEditor();}else mutate(()=>p.bars=Number(v));break;case'phrase-clef':setClef(v);break;case'phrase-page':mutate(()=>{p.page=v==='new'?song.pages++:Number(v);activePage=p.page;});break;case'phrase-width':mutate(()=>{p.width=Number(v);p.x=Math.min(p.x,700-p.width);p.y=Math.max(0,Math.min(p.y,850-Math.min(850,cardHeight(p,song))));});break;}});
function locationOnStave(evt,svg,p){const {x,y}=svgPoint(evt,svg),g=editorGeometry(p),loc=pointToNote(g,p,song,x,y,durationInfo(duration).triplet?durationInfo(duration).base*2/3:Math.min(durationInfo(duration).base,.5));return {bar:loc.bar,beat:loc.beat,staff:loc.staff,pitch:{step:loc.step,alter:0}};}
let gesture=null;
function svgPoint(evt,svg){const point=svg.createSVGPoint();point.x=evt.clientX;point.y=evt.clientY;const mapped=point.matrixTransform(svg.getScreenCTM().inverse());return {x:mapped.x,y:mapped.y};}

function noteTargets(svg){return [...svg.querySelectorAll('.note:not(.pending-note)')].map(el=>{let heads=[...el.querySelectorAll('[data-head-x][data-head-y]')].map(h=>({x:Number(h.dataset.headX),y:Number(h.dataset.headY)}));if(!heads.length){const b=el.querySelector('.vf-stavenote')?.getBBox();if(b)heads=[{x:b.x+b.width/2,y:b.y+b.height/2}];}return {id:el.dataset.event,heads};});}
function startStaveGesture(e,tapOnly=false){
  if(e.target.closest('[data-bar-lyric],#score-add-bar,#score-remove-bar,[data-edit-signature],[data-roman-bar]'))return;
  const svg=e.target.closest('.editor-stave svg')||e.target.closest('.editor-stave-wrap')?.querySelector('svg');if(!svg||e.button!==0)return;if(e.target.closest('[data-cursor-handle]')&&!tapOnly){e.preventDefault();const capture=svg.closest('.editor-stave-wrap');capture.setPointerCapture(e.pointerId);gesture={kind:'cursor',svg,pointer:e.pointerId,p:phrase().id};return;}if(e.pointerType==='touch'&&!tapOnly&&!e.target.closest('[data-event],[data-chord-bar]')){gesture={kind:'touch',startEvent:e,startX:e.clientX,startY:e.clientY,moved:false,pointer:e.pointerId};return;}if(!tapOnly)e.preventDefault();if(e.target.closest('[data-event^="piano-preview"]'))return;
  const p=phrase(),chord=e.target.closest('[data-chord-bar]');
  if(chord){const at={bar:Number(chord.dataset.chordBar),beat:Number(chord.dataset.chordBeat)},target=p.events.find(n=>n.pitches.length&&n.bar===at.bar&&near(n.beat,at.beat)&&n.staff===0)||p.events.find(n=>n.pitches.length&&n.bar===at.bar&&near(n.beat,at.beat));if(selected.multiSelect){if(target){const click={id:target.id,tapPitch:null,add:true,range:false};if(tapOnly)commitStaveClick(click,p);else beginSelectionBox(e,svg,p,click,true);}return;}if(target&&!tapOnly){beginChordDrag(e,svg,p,target,{label:at});return;}selectChordLabel(at);return;}
  const el=e.target.closest('[data-event]'),autoRest=e.target.closest('[data-auto-rest]'),loc=locationOnStave(e,svg,p),add=selected.multiSelect||e.ctrlKey||e.metaKey||e.shiftKey,range=e.shiftKey;
  const spot=svgPoint(e,svg),restGlyph=autoRest&&e.target.closest('.vf-stavenote');let click={blankBar:autoRest?Number(autoRest.dataset.restBar):null,restDuration:null,cursor:restGlyph?{bar:Number(autoRest.dataset.restBar),beat:Number(autoRest.dataset.restBeat),staff:Number(autoRest.dataset.restStaff)}:insertionAtPoint(editorGeometry(p),p,song,spot.x,spot.y)};
  if(el){const ev=p.events.find(n=>n.id===el.dataset.event),heads=[...el.querySelectorAll('.head[data-pitch]')].map(h=>({x:Number(h.dataset.headX),y:Number(h.dataset.headY),pitch:Number(h.dataset.pitch)})),hitPitch=chordPitchAt(heads,spot),doubleTap=!add&&lastNoteTap?.id===ev.id&&performance.now()-lastNoteTap.time<550&&Math.hypot(spot.x-lastNoteTap.x,spot.y-lastNoteTap.y)<10;
    lastNoteTap={id:ev.id,time:performance.now(),...spot};const tapPitch=doubleTap?hitPitch:null;
    click={id:ev.id,tapPitch,add,range};
    if(e.altKey&&!tapOnly&&!selected.multiSelect){let pitch=doubleTap?tapPitch:selected.event===ev.id&&selected.pitch!=null&&hitPitch!=null?hitPitch:null;setSelection([ev.id],pitch);gesture={kind:'note',p:p.id,id:ev.id,pitch,tapPitch,add:false,range:false,startX:e.clientX,startY:e.clientY,origin:structuredClone(ev),loc,svg,pointer:e.pointerId,moved:false};svg.setPointerCapture(e.pointerId);return;}
    if(!tapOnly&&!add){beginChordDrag(e,svg,p,ev,click);return;}
  }
  if(tapOnly){commitStaveClick(click,p);return;}
  beginSelectionBox(e,svg,p,click,add);
}
function beginSelectionBox(e,svg,p,click,add){
 gesture={kind:'box',p:p.id,svg,startX:e.clientX,startY:e.clientY,origin:svgPoint(e,svg),targets:noteTargets(svg),base:add?selectionIds():[],click,pointer:e.pointerId,moved:false,ids:[]};svg.setPointerCapture(e.pointerId);
}
function beginChordDrag(e,svg,p,origin,click){
 gesture={kind:'chord-drag',p:p.id,id:origin.id,origin:structuredClone(origin),click,svg,g:editorGeometry(p),items:chordMoveItems(p,song,origin.id),startX:e.clientX,startY:e.clientY,pointer:e.pointerId,touch:e.pointerType==='touch',moved:false};
 svg.setPointerCapture(e.pointerId);
}
function showChordDrag(a,position,p){
 const size=beats(song),delta=position.bar*size+position.beat-a.origin.bar*size-a.origin.beat,ids=new Set(a.items.flatMap(i=>i.ids));
 for(const source of p.events.filter(n=>ids.has(n.id))){
  const el=a.svg.querySelector(`[data-event="${source.id}"]`);if(!el)continue;
  const from=insertionPosition(a.g,p,song,source),at=Math.max(0,source.bar*size+source.beat+delta),to=insertionPosition(a.g,p,song,cursorAt(at,song,source.staff));
  el.classList.add('dragging-chord');el.setAttribute('transform',`translate(${to.x-from.x} ${to.row.staffTops[source.staff]-from.row.staffTops[source.staff]})`);
 }
 for(const label of a.svg.querySelectorAll('[data-chord-bar],[data-roman-bar]')){
  const at={bar:Number(label.dataset.chordBar??label.dataset.romanBar),beat:Number(label.dataset.chordBeat??label.dataset.romanBeat),staff:0};if(!a.items.some(i=>near(i.at/TICKS,at.bar*size+at.beat)))continue;
  const from=insertionPosition(a.g,p,song,at),to=insertionPosition(a.g,p,song,cursorAt(Math.max(0,at.bar*size+at.beat+delta),song));
  label.classList.add('dragging-chord');label.setAttribute('transform',`translate(${to.x-from.x} ${to.row.staffTops[0]-from.row.staffTops[0]})`);
 }
 const to=insertionPosition(a.g,p,song,position);let guide=a.svg.querySelector('.chord-drop-guide');
 if(!guide){guide=document.createElementNS('http://www.w3.org/2000/svg','path');guide.setAttribute('class','chord-drop-guide');a.svg.append(guide);}
 guide.setAttribute('d',`M${to.x} ${to.row.staffTops[0]-14}V${to.row.staffTops.at(-1)+54}`);
}
$('#editor-body').addEventListener('pointerdown',startStaveGesture);
$('#editor-body').addEventListener('click',e=>{const roman=e.target.closest('[data-roman-bar]');if(roman){e.preventDefault();openRomanDialog(romanAtElement(roman));}});
function commitStaveClick(click,p){if(click.id)selectEvent(click.id,click.tapPitch,{add:click.add,range:click.range});else if(!selected.multiSelect){cursor=snapInsertion(p,song,click.cursor);clearPianoDraft();clearSelection();selected.emptyBar=canDeleteBlankBar(p,click.blankBar)?click.blankBar:null;if(click.restDuration)duration=entryDuration=click.restDuration;renderPages();renderEditor();}}
$('#papers').addEventListener('pointerdown',e=>{let handle=e.target.closest('[data-drag]');if(!handle||e.button!==0)return;e.preventDefault();let p=song.phrases.find(p=>p.id===handle.dataset.drag),card=handle.closest('[data-card]');gesture={kind:'card',p:p.id,startX:e.clientX,startY:e.clientY,origin:{x:p.x,y:p.y},card,handle,pointer:e.pointerId,moved:false};handle.setPointerCapture(e.pointerId);});
document.addEventListener('pointermove',e=>{if(!gesture||gesture.pointer!==e.pointerId)return;let a=gesture;
if(a.kind==='cursor'){e.preventDefault();const pos=svgPoint(e,a.svg);cursor=insertionAtPoint(editorGeometry(),phrase(),song,pos.x,pos.y);clearSelection();clearPianoDraft();renderCursor();return;}
if(a.kind==='chord-drag'){
 const dx=e.clientX-a.startX,dy=e.clientY-a.startY;
 if(!a.moved){if(a.touch&&Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){gesture=null;if(a.svg.hasPointerCapture(e.pointerId))a.svg.releasePointerCapture(e.pointerId);return;}if(Math.abs(dx)<6)return;a.moved=true;lastNoteTap=null;stopPlayback();clearPianoDraft();clearSelection();}
 e.preventDefault();const p=phrase();a.next=chordDropPosition(a.g,p,song,svgPoint(e,a.svg),a.origin);showChordDrag(a,a.next,p);return;
}
if(a.kind==='touch'){if(Math.hypot(e.clientX-a.startX,e.clientY-a.startY)>8)a.moved=true;return;}
if(a.kind==='box'){if(Math.abs(e.clientX-a.startX)+Math.abs(e.clientY-a.startY)<5&&!a.moved)return;a.moved=true;const box=selectionBox(a.origin,svgPoint(e,a.svg));a.ids=[...new Set([...a.base,...notesInBox(a.targets,box)])];let rect=a.svg.querySelector('.selection-marquee');if(!rect){rect=document.createElementNS('http://www.w3.org/2000/svg','rect');rect.setAttribute('class','selection-marquee');a.svg.append(rect);}for(const[k,v]of Object.entries(box))rect.setAttribute(k,v);a.svg.querySelectorAll('.note:not(.pending-note)').forEach(el=>el.classList.toggle('selected',a.ids.includes(el.dataset.event)));return;}
if(a.add)return;let p=song.phrases.find(p=>p.id===a.p),dx=e.clientX-a.startX,dy=e.clientY-a.startY;if(Math.abs(dx)+Math.abs(dy)<5&&!a.moved)return;a.moved=true;if(a.kind==='card'){let x=Math.round((a.origin.x+dx/zoom)/12)*12,y=Math.round((a.origin.y+dy/zoom)/12)*12;a.next={x:Math.max(0,Math.min(700-p.width,x)),y:Math.max(0,Math.min(850-Math.min(850,cardHeight(p,song)),y))};a.card.style.left=a.next.x+'px';a.card.style.top=a.next.y+'px';}else{let loc=locationOnStave(e,a.svg,p),delta=loc.pitch.step-a.loc.pitch.step;a.next={bar:a.pitch==null?loc.bar:a.origin.bar,beat:a.pitch==null?loc.beat:a.origin.beat,staff:a.origin.staff,pitches:a.origin.pitches.map((n,i)=>a.pitch==null||i===a.pitch?{step:n.step+delta,alter:n.alter}:n)};let note=a.svg.querySelector(`[data-event="${a.id}"]`);if(note){let g=editorGeometry(p),from=positionAt(g,p,song,a.origin.bar,a.origin.beat,a.origin.staff),to=positionAt(g,p,song,loc.bar,loc.beat,a.origin.staff),nx=to.x-from.x,dy=to.y-from.y;if(a.pitch==null)note.setAttribute('transform',`translate(${nx} ${dy-delta*5})`);else{let head=note.querySelector(`[data-pitch="${a.pitch}"]`);if(head)head.closest('.head-shape').style.translate=`0px ${-delta*5}px`;}}}});
document.addEventListener('pointerup',e=>{if(!gesture||gesture.pointer!==e.pointerId)return;let a=gesture;gesture=null;if(a.kind==='cursor'){renderPages();renderEditor();return;}if(a.kind==='touch'){if(!a.moved)startStaveGesture(a.startEvent,true);return;}let p=song.phrases.find(p=>p.id===a.p);if(a.kind==='chord-drag'){if(a.moved&&a.next){mutate(()=>{const result=moveChord(p,song,a.id,a.next);clearPianoDraft();setSelection(result.ids);});}else if(a.click.label)selectChordLabel(a.click.label);else commitStaveClick(a.click,p);return;}if(a.kind==='box'){if(a.moved){clearPianoDraft();if(a.ids.length)setSelection(a.ids);else clearSelection();renderPages();renderEditor();}else commitStaveClick(a.click,p);return;}if(a.kind==='card'){if(a.moved)mutate(()=>Object.assign(p,a.next));else selectPagePhrase(p.id);}else if(a.moved){let n=a.next,ev=p.events.find(e=>e.id===a.id);let clash=p.events.some(e=>e.id!==ev.id&&e.bar===n.bar&&e.staff===n.staff&&e.beat<n.beat+ev.duration-.001&&e.beat+e.duration>n.beat+.001);if(n.bar>=32||n.beat+ev.duration>beats(song)||clash||n.pitches.some(p=>midi(p)<21||midi(p)>108)){toast('That move overlaps another note, bar line, or piano limit.');renderEditor();}else mutate(()=>{breakTies(ev);p.bars=Math.max(p.bars,n.bar+1);Object.assign(ev,n);ev.tieFrom=false;ev.tieTo=false;});}else selectEvent(a.id,a.tapPitch,{add:a.add,range:a.range});});
document.addEventListener('pointercancel',()=>{if(!gesture)return;const touch=gesture.kind==='touch';gesture=null;if(!touch){renderPages();renderEditor();}});
document.addEventListener('keydown',e=>{
 const editing=e.target.matches('input,textarea,select')||e.target.isContentEditable,dialog=!!document.querySelector('dialog[open]');
 if(editing||dialog){clearTimeout(pasteTimer);return;}
 if(view==='arrange'&&practiceItem()&&!e.ctrlKey&&!e.metaKey){
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const item=practiceItem(),step=e.shiftKey?10:2;mutateLayout(()=>movePracticeItem(item,item.x+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0),item.y+(e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0)),{editor:false});return;}
  if(['Delete','Backspace'].includes(e.key)){e.preventDefault();$('#layout-remove').click();return;}
 }
 const key=e.key.toLowerCase();
 if(view==='create'&&(e.ctrlKey||e.metaKey)&&key==='c'){if(selectionItems().length)copySelection();return;}
 if(view==='create'&&(e.ctrlKey||e.metaKey)&&key==='v'){clearTimeout(pasteTimer);pasteTimer=setTimeout(()=>{if(musicClipboard)pasteAtCursor(musicClipboard);},80);return;}
 const action=keyboardAction(e,{editing,dialog,inEditor:view==='create',mode:controlsMode,nativeControl:!e.target.closest('#piano')&&!!e.target.closest('button,summary,[role="separator"],.editor-stave [data-event],.editor-stave [data-auto-rest]')&&['Enter',' '].includes(e.key)});
 if(!action)return;e.preventDefault();
 if(action==='shortcuts'){showShortcuts();return;}if(action==='save'){$('#keep-btn').click();return;}
 if(action==='undo'||action==='redo'){(view==='arrange'?layoutHistory:history)(action);return;}
 if(action==='play'){if(isPlaying)stopPlayback();else $('#play-all').click();return;}
 if(action==='escape'){if(explorerSession){cancelExplorer();return;}stopPlayback();clearPianoDraft();clearSelection();for(const el of $$('details[open]'))el.open=false;builderOpen=moreOpen=false;renderEditor();return;}
 if(action==='add'){commitPiano();return;}
  if(action.startsWith('duration:')){setDuration(Number(action.split(':')[1]));return;}
 if(action==='dot'){$('#dot-toggle')?.click();return;}if(action==='rest'){$('#insert-rest')?.click();return;}
 if(action==='triplet'){$('#triplet-toggle')?.click();return;}if(action==='tie'){$('#tie-toggle')?.click();return;}
 if(action==='duplicate'){duplicateSelected();return;}if(action==='delete'){removeEvent();return;}
 if((action==='previous'||action==='next')&&phrase()){cursor=adjacentInsertion(phrase(),song,cursor,action==='previous'?-1:1);clearSelection();clearPianoDraft();renderPages();renderEditor({follow:true});return;}
 if(action.startsWith('pitch:'))shiftNotes(Number(action.split(':')[1]));
});
function setControlsMode(value){controlsMode=rememberControlMode(db,value);if(explorerSession)cancelExplorer(false);applyControlMode();renderEditor();save();renderProfiles();}
$('#controls-mode').onclick=()=>setControlsMode(controlsMode==='compact'?'expanded':'compact');
$('#user-controls-mode').onchange=e=>setControlsMode(e.target.value);
$('#shortcuts-btn').onclick=showShortcuts;cleanTouchControls();
let pianoResize=null;
$('#editor-body').addEventListener('pointerdown',e=>{const handle=e.target.closest('#piano-resize');if(!handle||e.button!==0)return;e.preventDefault();handle.focus({preventScroll:true});handle.setPointerCapture(e.pointerId);pianoResize={pointer:e.pointerId,y:e.clientY,height:$('.piano-section').offsetHeight,available:$('#editor-body').clientHeight-handle.offsetHeight,handle};document.body.classList.add('resizing-piano');});
document.addEventListener('pointermove',e=>{if(pianoResize?.pointer!==e.pointerId)return;e.preventDefault();resizePiano((pianoResize.height+pianoResize.y-e.clientY)/pianoResize.available);});
function finishPianoResize(e){if(pianoResize?.pointer!==e.pointerId)return;resizePiano(Number($('#piano-resize').getAttribute('aria-valuenow'))/100,true);pianoResize=null;document.body.classList.remove('resizing-piano');}
document.addEventListener('pointerup',finishPianoResize);document.addEventListener('pointercancel',finishPianoResize);
$('#editor-body').addEventListener('keydown',e=>{if(e.target.id!=='piano-resize')return;if(['ArrowUp','ArrowDown','Home'].includes(e.key)){e.preventDefault();e.stopPropagation();resizePiano(e.key==='Home'?.4:Number(e.target.getAttribute('aria-valuenow'))/100+(e.key==='ArrowUp'?.025:-.025),true);}});
mountSaveLifecycle({document,window,save});
function fitPage(){
 const area=$('#arrangement'),papers=$('#papers');resizePracticeWorkspace();
 const style=getComputedStyle(papers),horizontal=(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0),vertical=(parseFloat(style.paddingTop)||0)+(parseFloat(style.paddingBottom)||0);
 const width=papers.clientWidth?papers.clientWidth-horizontal:Math.min(982,window.innerWidth-30);
 const height=papers.clientHeight?papers.clientHeight-vertical:Math.max(280,window.innerHeight-area.getBoundingClientRect().top-$('.practice-toolbar').offsetHeight-40);
 zoom=manualPageZoom??practiceZoom(width,height,resolvedPracticeFit());renderPages();
}
watchEditorWidth(window,()=>{fitPage();refreshStave();resizePiano();});
window.addEventListener('resize',()=>resizePiano());
organiseWorkspace(document,icon);$('#delete-song-btn').onclick=()=>{$('#file-menu').open=false;requestSongDeletion(songId);};$('#beat-guides-toggle').onclick=()=>{showBeatGuides=!showBeatGuides;$('#beat-guides-toggle').setAttribute('aria-pressed',showBeatGuides);db.preferences={...db.preferences,beatGuides:showBeatGuides};save();refreshStave();};$('#lyrics-toggle').onclick=()=>{if(phrase())mutate(()=>phrase().showLyrics=!phraseLyricsVisible(phrase()));};applyControlMode();renderDetails();renderList();renderHistory();renderEditor();setView(db.preferences?.workspaceView);fitPage();save();renderProfiles();

$('#editor-body').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.target.id==='chord-name'||e.target.matches('[data-bar-lyric]'))){e.preventDefault();e.stopPropagation();e.target.blur();lyricEditTarget=null;}});


$('#editor-body').addEventListener('keydown',e=>{const roman=e.target.closest('.editor-stave [data-roman-bar]');if(roman&&['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();openRomanDialog(romanAtElement(roman));return;}const chord=e.target.closest('.editor-stave [data-chord-bar]');if(chord&&['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();selectChordLabel({bar:Number(chord.dataset.chordBar),beat:Number(chord.dataset.chordBeat)});return;}const rest=e.target.closest('.editor-stave [data-auto-rest]');if(rest&&e.key==='Enter'){e.preventDefault();commitStaveClick({blankBar:Number(rest.dataset.restBar),cursor:{bar:Number(rest.dataset.restBar),beat:Number(rest.dataset.restBeat),staff:Number(rest.dataset.restStaff)},restDuration:rest.dataset.measureRest!=='true'?Number(rest.dataset.restDuration):null},phrase());return;}const el=e.target.closest('.editor-stave [data-event]');if(!el||!['Enter'].includes(e.key))return;e.preventDefault();selectEvent(el.dataset.event,null,{add:e.ctrlKey||e.metaKey,range:e.shiftKey});});

let pasteTimer,spacingEdit=false;
const typing=target=>target?.matches('input,textarea,select')||target?.isContentEditable;
function copySelection(){musicClipboard=copyMusic(phrase(),song,selectionIds(),selected.pitch);const button=$('#paste-notes');if(button)button.disabled=!musicClipboard;toast('Copied. Place the cursor, then Paste.');}
function pasteAtCursor(clip){if(!phrase())return;mutate(()=>{cursor=snapInsertion(phrase(),song,cursor);const result=pasteMusic(phrase(),song,cursor,clip);clearPianoDraft();setSelection(result.ids);});}
document.addEventListener('copy',e=>{if(view!=='create'||typing(e.target)||!selectionItems().length)return;copySelection();if(e.clipboardData&&musicClipboard){e.preventDefault();e.clipboardData.setData('text/plain',clipboardText(musicClipboard));}});
document.addEventListener('paste',e=>{if(view!=='create'||typing(e.target))return;clearTimeout(pasteTimer);const clip=parseMusicClipboard(e.clipboardData?.getData('text/plain'));if(clip){e.preventDefault();musicClipboard=clip;pasteAtCursor(clip);}});
$('#note-spacing').addEventListener('input',e=>{if(!phrase())return;if(!spacingEdit){checkpoint();spacingEdit=true;}phrase().noteSpacing=Number(e.target.value)/100;changed();});
$('#note-spacing').addEventListener('change',()=>{spacingEdit=false;});
$('#fit-line').onclick=()=>{if(!phrase())return;mutate(()=>phrase().noteSpacing=fitPhraseSpacing(phrase(),song,editorWidth()));if(editorGeometry().rows.length>1)toast('This phrase is too long for one readable line. Try fewer bars per phrase.');};
$('#reset-spacing').onclick=()=>{if(phrase())mutate(()=>delete phrase().noteSpacing);};
// Close icon panels before the next action, without rerendering the clicked
// control or interfering with text selection and native clipboard shortcuts.
document.addEventListener('pointerdown',e=>{
  if(e.target.closest('[data-chord-accidental]'))e.preventDefault();
  for(const menu of $$('details[open]'))if(!menu.contains(e.target)){if(menu.matches('.chord-builder')&&e.target.closest('[data-key],.chord-name-field,#chord-suggestion,#insert-piano,.piano-navigation'))continue;if(menu.matches('.chord-builder')&&explorerSession){cancelExplorer(false);requestAnimationFrame(()=>{const focused=document.activeElement,id=focused?.id,from=focused?.selectionStart,to=focused?.selectionEnd;renderPages();renderEditor();if(id){const replacement=document.getElementById(id);replacement?.focus({preventScroll:true});if(typeof from==='number')replacement?.setSelectionRange?.(from,to);}});}menu.open=false;if(menu.matches('.phrase-more'))moreOpen=false;if(menu.matches('.chord-builder')){builderOpen=false;const panel=menu.querySelector('.explorer-panel');if(panel?.matches(':popover-open'))panel.hidePopover();}}
},true);

function resizePracticeWorkspace(){
 if(view!=='arrange')return;const area=$('#arrangement');area.style.setProperty('--practice-height',Math.max(260,window.innerHeight-Math.max(0,area.getBoundingClientRect().top)-8)+'px');
}
window.addEventListener('scroll',resizePracticeWorkspace,{passive:true});window.addEventListener('resize',resizePracticeWorkspace);
$('#papers').addEventListener('click',e=>{if(e.target.closest('#practice-add-page')){const count=pageLayout(song).length;if(count>=30){toast('This practice layout has reached 30 pages.');return;}mutateLayout(()=>song.practiceLayout.pages=count+1,{editor:false});$('#papers .paper-wrap:last-of-type')?.scrollIntoView({block:'end'});}});
$('#layout-add-text').onclick=()=>{mutateLayout(()=>{selectedPractice=addPracticeText(song,activePage).id;},{editor:false});$(`[data-practice-text="${selectedPractice}"]`)?.focus();};
$('#layout-add-phrase').onclick=()=>{const choices=[{id:'current',title:'This song'},...Object.entries(db.songs).filter(([id])=>id!==songId).map(([id,e])=>({id,title:e.song.title||'Untitled song'}))];$('#practice-source-song').innerHTML=choices.map(c=>`<option value="${esc(c.id)}">${esc(c.title)}</option>`).join('');renderPracticeChoices();$('#practice-phrases-dialog').showModal();};
function practiceChoiceSong(){return $('#practice-source-song').value==='current'?song:db.songs[$('#practice-source-song').value]?.song;}
function renderPracticeChoices(){const source=practiceChoiceSong();$('#practice-phrase-choices').innerHTML=(source?.phrases||[]).map(p=>`<label class="practice-phrase-choice"><input type="checkbox" value="${p.id}"><span>${esc(p.name||'Phrase')}<small>${esc(keyLabel(source.key))} · ${source.time.join('/')}</small></span></label>`).join('')||'<p>This song has no phrases yet.</p>';}
$('#practice-source-song').onchange=renderPracticeChoices;
$('#practice-add-chosen').onclick=()=>{const source=practiceChoiceSong(),ids=$$('#practice-phrase-choices input:checked').map(i=>i.value);if(!ids.length){toast('Choose one or more phrases.');return;}if(mutateLayout(()=>{for(const id of ids){const p=source.phrases.find(p=>p.id===id);selectedPractice=addPracticePhrase(song,source,p).id;}},{editor:false}))$('#practice-phrases-dialog').close();};
$('#practice-new-phrase').onclick=()=>{if(mutateLayout(()=>{if(song.phrases.length>=150)throw Error('This song has reached 150 phrases.');const p=makePhrase();p.name='Phrase '+(song.phrases.length+1);p.clef='treble';song.phrases.push(p);ensurePracticeLayout(song);const item=song.practiceLayout.items.find(i=>i.phraseId===p.id);appendPracticeItem(song,item);selectedPractice=item.id;},{editor:false}))$('#practice-phrases-dialog').close();};
$('#layout-remove').onclick=()=>{if(practiceItem())mutateLayout(()=>{removePracticeItem(song,selectedPractice);selectedPractice=null;},{editor:false});};
$('#layout-duplicate').onclick=()=>{const item=practiceItem();if(item)mutateLayout(()=>{if(song.practiceLayout.items.length>=300)throw Error('This practice layout has reached 300 objects.');const copy=structuredClone(item);copy.id=uid();if(copy.type==='phrase')appendPracticeItem(song,copy);else movePracticeItem(copy,item.x+18,item.y+18);song.practiceLayout.items.push(copy);selectedPractice=copy.id;},{editor:false});};
$('#layout-tidy').onclick=()=>mutateLayout(()=>{tidyPracticePhrases(song);activePage=practiceItem()?.page??0;},{editor:false});
// Changes are staged in the order dialog and committed as one page-undo step.
let pendingPracticeOrder=[];
function renderPracticeOrder(focusId=null){
 const boxes=new Map(practiceOrderedBoxes(song).map(box=>[box.id,box])),list=$('#practice-order-list');
 list.innerHTML=pendingPracticeOrder.map((id,index)=>{
  const box=boxes.get(id),name=box?.source?.phrase.name||song.phrases.find(p=>p.id===box?.phraseId)?.name||'Phrase';
  return `<div class="practice-order-row" data-practice-order-id="${esc(id)}"><button type="button" class="icon-button practice-order-grip" data-order-grip aria-label="Drag ${esc(name)}" title="Drag to reorder">${icon('drag-handle')}</button><span>${esc(name)}</span><button type="button" class="icon-button" data-order-step="-1" aria-label="Move ${esc(name)} up" title="Move up" ${index===0?'disabled':''}>${icon('up')}</button><button type="button" class="icon-button" data-order-step="1" aria-label="Move ${esc(name)} down" title="Move down" ${index===pendingPracticeOrder.length-1?'disabled':''}>${icon('down')}</button></div>`;
 }).join('');
 if(focusId){const row=[...list.children].find(r=>r.dataset.practiceOrderId===focusId);row?.querySelector('[data-order-grip]')?.focus({preventScroll:true});row?.scrollIntoView({block:'nearest'});}
}
function stagePracticeOrder(id,index,focus=false){pendingPracticeOrder=movePracticeOrder(pendingPracticeOrder,id,index);renderPracticeOrder(focus?id:null);}
$('#layout-reorder').onclick=()=>{pendingPracticeOrder=practiceOrderedBoxes(song).map(box=>box.id);if(pendingPracticeOrder.length<2)return;renderPracticeOrder();$('#practice-order-dialog').showModal();};
$('#practice-order-list').onclick=e=>{const step=e.target.closest('[data-order-step]');if(!step)return;const id=step.closest('[data-practice-order-id]').dataset.practiceOrderId;stagePracticeOrder(id,pendingPracticeOrder.indexOf(id)+Number(step.dataset.orderStep),true);};
mountPracticeReordering($('#practice-order-list'),{move:stagePracticeOrder});
$('#practice-order-apply').onclick=()=>{
 const current=practiceOrderedBoxes(song).map(box=>box.id);
 if(JSON.stringify(current)===JSON.stringify(pendingPracticeOrder)){$('#practice-order-dialog').close();return;}
 if(mutateLayout(()=>{reorderPracticePhrases(song,pendingPracticeOrder);activePage=practiceItem()?.page??0;},{editor:false}))$('#practice-order-dialog').close();
};
$('#layout-heading-menu').addEventListener('change',e=>{const field=e.target.dataset.practiceHeading;if(field)mutateLayout(()=>setPracticeHeading(song,field,e.target.checked),{editor:false});});

$('#layout-spacing-menu').querySelector('summary').addEventListener('click',e=>{if(practiceItem()?.type!=='phrase')e.preventDefault();});
$('#layout-undo').onclick=()=>layoutHistory('undo');$('#layout-redo').onclick=()=>layoutHistory('redo');
$('#page-zoom').oninput=e=>{manualPageZoom=Number(e.target.value)/100;zoom=manualPageZoom;for(const wrap of $$('#papers .paper-wrap')){wrap.style.width=794*zoom+'px';wrap.style.height=1123*zoom+'px';wrap.querySelector('.paper').style.transform='scale('+zoom+')';}renderPageTools();};$('#page-zoom-fit').onclick=()=>{manualPageZoom=null;pageFitMode='page';fitPage();$('#papers').scrollLeft=0;};$('#page-zoom-width').onclick=()=>{manualPageZoom=null;pageFitMode='width';fitPage();$('#papers').scrollLeft=0;};
const practicePreviewSpecs=new WeakMap();
function previewPracticeItem(item,node=$(`[data-layout-item="${item.id}"]`)){
 if(!node)return;
 if(item.type==='text'){for(const text of node.querySelectorAll('.practice-text,.practice-text-print'))text.style.fontSize=item.fontSize+'px';return;}
 const key=JSON.stringify([item.wrapWidth??item.width/practiceBoxScale(item),item.spacing]),cached=practicePreviewSpecs.get(node);
 const spec=cached?.key===key?cached.spec:null;fitPracticeItem(item,song,spec);
 // The node is replaced on a music edit. Height-only moves can reuse its
 // engraving measurements; the new clipping rectangle still follows the drag.
 const piece=practicePiece(item,song,0,undefined,spec);if(!piece)return;
 practicePreviewSpecs.set(node,{key,spec:piece.spec});
 const notation=node.querySelector('.page-notation');node.style.width=piece.box.width+'px';node.style.height=piece.height+'px';notation.style.height=(piece.height-piece.headerHeight)+'px';node.style.setProperty('--practice-box-scale-x',piece.boxScaleX);node.style.setProperty('--practice-box-scale-y',piece.boxScaleY);
 const overflow=node.querySelector('.practice-overflow');if(overflow)overflow.hidden=!piece.hiddenBelow;
 // Rebuild only when the actual engraved systems change, rather
 // than on every pixel of a resize that leaves the bar positions unchanged.
 const signature=JSON.stringify([piece.rowStart,piece.rowEnd,piece.spec.geometry.width,piece.spec.geometry.rows]);if(node.dataset.previewSize===signature){const engraving=notation.querySelector('.practice-engraving');if(engraving)Object.assign(engraving.style,{width:piece.notationWidth/(piece.boxScaleX??1)+'px',height:(piece.notationHeight*piece.scale/(piece.boxScaleY??1))+'px',transform:practiceCropTransform(piece)});return;}node.dataset.previewSize=signature;
 notation.innerHTML=practiceNotationMarkup(piece);
}
$('#layout-size').onchange=e=>{const item=practiceItem(),raw=e.target.value;if(item?.type!=='text'||raw.trim()===''||!Number.isFinite(Number(raw))){renderPageTools();return;}const value=Math.max(8,Math.min(72,Math.round(Number(raw))));if(value===item.fontSize)renderPageTools();else mutateLayout(()=>{item.fontSize=value;},{editor:false});};
const textSizeSlider=$('#layout-size-slider');
function updatePracticeTextSize(e){const item=practiceItem();if(item?.type!=='text')return;const value=Number(e.target.value),token=item.id+':fontSize';if(value===item.fontSize)return;if(layoutControlEdit!==token){layoutCheckpoint();layoutControlEdit=token;}item.fontSize=value;$('#layout-size').value=value;previewPracticeItem(item);queueSave();renderHistory();}
textSizeSlider.oninput=updatePracticeTextSize;textSizeSlider.onchange=e=>{if(!layoutControlEdit)updatePracticeTextSize(e);layoutControlEdit=null;renderPageTools();};
const barSpacing=$('#layout-bar-spacing');
function updatePracticeSpacing(e){const item=practiceItem();if(item?.type!=='phrase')return;const token=item.id+':spacing';if(layoutControlEdit!==token){layoutCheckpoint();layoutControlEdit=token;}item.spacing=Number(e.target.value)/100;$('#layout-spacing-value').textContent=e.target.value+'%';previewPracticeItem(item);queueSave();renderHistory();}
barSpacing.oninput=updatePracticeSpacing;barSpacing.onchange=e=>{if(!layoutControlEdit)updatePracticeSpacing(e);layoutControlEdit=null;renderPages();};
$('#papers').addEventListener('click',e=>{const play=e.target.closest('[data-practice-play]');if(play){selectPracticeItem(play.dataset.practicePlay);const phrases=practicePlaybackSelection(song,selectedPractice);if(phrases.length)playPhrases(phrases);return;}const item=e.target.closest('[data-layout-item]');if(item)selectPracticeItem(item.dataset.layoutItem);else{selectPracticeItem(null);}});
$('#papers').addEventListener('focusin',e=>{if(e.target.matches('[data-practice-text]')){textLayoutEdit=null;selectPracticeItem(e.target.dataset.practiceText);}});
$('#papers').addEventListener('input',e=>{if(!e.target.matches('[data-practice-text]'))return;const item=song.practiceLayout.items.find(i=>i.id===e.target.dataset.practiceText);if(!item)return;if(textLayoutEdit!==item.id){layoutCheckpoint();textLayoutEdit=item.id;}item.text=e.target.value.slice(0,4000);e.target.parentElement.querySelector('.practice-text-print').textContent=item.text;queueSave();renderHistory();});
$('#papers').addEventListener('focusout',e=>{if(e.target.matches('[data-practice-text]'))textLayoutEdit=null;});
mountPracticeGestures($('#papers'),{zoom:()=>zoom,find:id=>song.practiceLayout?.items.find(i=>i.id===id),select:selectPracticeItem,preview:(item,dx,dy,resize,axis)=>{const copy=structuredClone(item);if(resize){if(copy.type==='phrase'&&axis==='flow')reflowPracticeItem(copy,item.width+dx,item.height+dy,song);else if(copy.type==='phrase'&&['x','y'].includes(axis))return scalePracticeItem(copy,axis,axis==='x'?dx:dy);else resizePracticeItem(copy,item.width+dx,item.height+dy);}else movePracticeItem(copy,item.x+dx,item.y+dy);return fitPracticeItem(copy,song);},drop:(item,point)=>fitPracticeItem(practiceDropPosition(item,point,$$('#papers .paper').map(p=>{const r=p.querySelector('.phrase-layer').getBoundingClientRect();return {page:Number(p.dataset.page),left:r.left,right:r.right,top:r.top,bottom:r.bottom};}),zoom),song),commit:(id,next)=>mutateLayout(()=>{if(next.page>=30)throw Error('Move this box within the first 30 editable pages.');song.practiceLayout.pages=Math.max(song.practiceLayout.pages,next.page+1);Object.assign(song.practiceLayout.items.find(i=>i.id===id),next);},{editor:false}),cancel:renderPages,onPreview:(item,node)=>previewPracticeItem(item,node)});

// A named phrase can occur more than once without moving its printed position.
function makeVariation(id,index=null){mutate(()=>{const rows=songOrder(song);if(rows.length>=300)throw Error('This song has reached 300 order entries.');const p=duplicatePhrase(song,id);placePhrase(p);const at=index??rows.findIndex(r=>r.phrase===id);rows.splice(at<0?rows.length:at+1,0,{phrase:p.id,times:1});song.playOrder=rows;selected={phrase:p.id,event:null};cursor={bar:0,beat:0,staff:0};clearPianoDraft();});}
$('#song-picker').onchange=e=>{
 const id=e.target.value;if(id===songId)return;
 if(pianoNotes.length||explorerSession){toast('Add or clear your chosen notes before switching songs.');renderSongPicker();return;}
 openSong(id);renderSongPicker();
};
$('#tuner-link').onclick=e=>{
 if(pianoNotes.length||explorerSession){e.preventDefault();toast('Add or clear your chosen notes before opening the tuner.');return;}
 if(!save()){e.preventDefault();return;}
 stopPlayback();$('#file-menu').open=false;
};
function changeTempo(value,checkpoint=true){
 if(value===song.tempo)return;
 if(checkpoint){undo.push(musicSnapshot(song));if(undo.length>80)undo.shift();redo=[];}
 song.tempo=value;setPlaybackTempo(value);queueSave();renderTempo();renderHistory();
 for(const meta of $$('[data-paper-tempo]'))meta.textContent=`♩ = ${song.tempo}`;
}
for(const [id,direction] of [['tempo-slower',-1],['tempo-faster',1]])$('#'+id).onclick=()=>changeTempo(stepTempo(song.tempo,direction));
$('#practice-tempo').onchange=e=>{const v=Number(e.target.value);if(!Number.isFinite(v)||v<20||v>300){e.target.value=song.tempo;toast('Choose 20 to 300 BPM.');return;}changeTempo(v);};

function rawPendingHands(){if(!entryDetails.hands)return undefined;return [0,1].map(staff=>({staff,pitches:pianoNotes.filter(n=>(entryDetails.hands.find(g=>g.pitches.some(p=>midi(p)===midi(n)))?.staff??cursor.staff)===staff)}));}
function pendingHands(){if(explorerSession){const targets=explorerSession.targets?.length?explorerSession.targets:explorerSession.target;return (explorerSession.target?placeExplorerEdit({notes:pianoNotes},phrase(),targets,cursor.staff):autoPlaceExplorerDraft({notes:pianoNotes},phrase().clef,cursor.staff)).hands;}return rawPendingHands();}
function pendingVoicing(){
 const notes=pendingHandNotes(pianoNotes,pendingHands(),phrase().clef,cursor.staff);
 return {id:uid(),name:entryDetails.chord||'Voicing',chord:entryDetails.chord||'',reminder:'',notes};
}
let voicingDraft=null;
function voicingNoteText(v){return ['left','right'].map(hand=>{const notes=v.notes.filter(n=>n.hand===hand);return notes.length?(hand==='left'?'Bass':'Treble')+': '+notes.map(pitchName).join(' · '):'';}).filter(Boolean).join(' / ');}
function renderVoicings(){const query=$('#voicing-search').value.toLowerCase();const found=db.voicings.filter(v=>(v.name+' '+v.chord+' '+v.reminder).toLowerCase().includes(query));
 $('#voicing-list').innerHTML=found.map(v=>`<article class="saved-voicing"><div><strong>${esc(v.name)}</strong><small>${esc(voicingNoteText(v))}</small>${v.reminder?`<p>${esc(v.reminder)}</p>`:''}</div><div class="voicing-actions"><button data-voicing-hear="${v.id}">Hear</button><button data-voicing-edit="${v.id}">Edit</button><button data-voicing-insert="${v.id}" class="primary" ${phrase()?'':'disabled'}>Insert</button></div></article>`).join('')||'<p>No voicings saved yet. Select a chord, or notes in both staves that start together, and save it here.</p>';
}
function showVoicings(){voicingDraft=null;$('#voicing-form').hidden=true;$('#voicing-search').value='';$('#capture-voicing').disabled=!selectionItems().length;renderVoicings();$('#voicings-dialog').showModal();}
function editVoicing(v){voicingDraft=structuredClone(v);$('#voicing-form').hidden=false;$('#voicing-name').value=v.name;$('#voicing-reminder').value=v.reminder;$('#voicing-capture-notes').textContent=voicingNoteText(v);$('#voicing-name').focus();}
$('#collection-menu').onclick=()=>{$('#file-menu').open=false;showVoicings();};
$('#capture-voicing').onclick=()=>{try{editVoicing(captureVoicing(phrase(),selectionItems(),selected.pitch));}catch(e){toast(e.message);}};
$('#voicing-cancel').onclick=()=>{$('#voicing-form').hidden=true;voicingDraft=null;};
$('#voicing-form').onsubmit=e=>{e.preventDefault();if(!voicingDraft)return;const v={...voicingDraft,name:$('#voicing-name').value.trim(),reminder:$('#voicing-reminder').value};if(!validVoicing(v)){toast('Give the voicing a name.');return;}const i=db.voicings.findIndex(n=>n.id===v.id);if(i>=0)db.voicings[i]=v;else if(db.voicings.length<500)db.voicings.push(v);else{toast('The collection has reached 500 voicings.');return;}save();$('#voicing-form').hidden=true;voicingDraft=null;renderVoicings();toast('Voicing saved.');};
$('#voicing-search').oninput=renderVoicings;
$('#voicing-list').onclick=e=>{const b=e.target.closest('button');if(!b)return;const id=b.dataset.voicingHear||b.dataset.voicingEdit||b.dataset.voicingInsert,v=db.voicings.find(v=>v.id===id);if(!v)return;
 if(b.dataset.voicingHear)audition(v.notes,{replace:true}).catch(()=>toast('Tap Play to start audio.'));
 if(b.dataset.voicingEdit)editVoicing(v);
 if(b.dataset.voicingInsert){const ok=mutate(()=>{cursor=snapInsertion(phrase(),song,cursor);const result=insertVoicing(phrase(),song,cursor,duration,v);clearPianoDraft();moveCursor(result.end);});if(ok){$('#voicings-dialog').close();toast('Voicing inserted with its saved stave positions.');}}
};

let renamePhraseId=null;
$('#rename-form').onsubmit=e=>{e.preventDefault();const p=song.phrases.find(p=>p.id===renamePhraseId);if(p)mutate(()=>p.name=$('#rename-title').value.trim()||'Phrase');$('#rename-dialog').close();};

function updatePianoRange(){
 const scroller=$('.keyboard-scroll'),overview=$('#piano-overview');if(!scroller||!overview)return;
 const v=pianoViewport(scroller.scrollLeft,scroller.clientWidth,scroller.scrollWidth),rect=overview.querySelector('.piano-viewport');rect.setAttribute('x',v.left*52);rect.setAttribute('width',v.size*52);overview.setAttribute('aria-valuenow',v.value);
 const first=WHITE_KEYS[Math.min(51,Math.floor(v.left*52))],last=WHITE_KEYS[Math.min(51,Math.ceil((v.left+v.size)*52)-1)];
 const description=pitchName(keyboardPitch(first,'C'))+' to '+pitchName(keyboardPitch(last,'C'));overview.setAttribute('aria-valuetext',description);overview.setAttribute('aria-label','Move along the 88-key piano; visible range '+description+'. Middle C is C4');
}
$('#editor-body').addEventListener('scroll',e=>{if(e.target.matches('.keyboard-scroll'))updatePianoRange();},true);
let overviewDrag=null;
$('#editor-body').addEventListener('pointerdown',e=>{const el=e.target.closest('#piano-overview');if(!el)return;e.preventDefault();el.setPointerCapture(e.pointerId);
 const scroller=$('.keyboard-scroll'),r=el.getBoundingClientRect(),v=pianoViewport(scroller.scrollLeft,scroller.clientWidth,scroller.scrollWidth),ratio=(e.clientX-r.left)/r.width;
 overviewDrag={pointer:e.pointerId,el,grab:overviewGrab(ratio,v)};moveOverview(e);
});
function moveOverview(e){if(!overviewDrag)return;const scroller=$('.keyboard-scroll'),r=overviewDrag.el.getBoundingClientRect(),size=scroller.clientWidth/scroller.scrollWidth;scroller.scrollLeft=overviewScroll((e.clientX-r.left)/r.width,overviewDrag.grab,size,scroller.scrollWidth);updatePianoRange();}
document.addEventListener('pointermove',e=>{if(overviewDrag?.pointer===e.pointerId)moveOverview(e);});
document.addEventListener('pointerup',e=>{if(overviewDrag?.pointer===e.pointerId)overviewDrag=null;});
document.addEventListener('pointercancel',()=>overviewDrag=null);
$('#editor-body').addEventListener('keydown',e=>{if(e.target.id!=='piano-overview')return;const scroller=$('.keyboard-scroll');if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();e.stopPropagation();scroller.scrollLeft=e.key==='Home'?0:e.key==='End'?scroller.scrollWidth:scroller.scrollLeft+(e.key==='ArrowRight'?1:-1)*scroller.scrollWidth/52;updatePianoRange();});

mountPhraseReordering($('#phrase-list'),{
 onStart:()=>{lastPhraseTap=null;},
 move:(id,index)=>{
  const from=song.phrases.findIndex(p=>p.id===id);if(from===index)return;
  if(mutate(()=>movePhrase(song,id,index),{editor:false})){
   const button=$$('[data-select]').find(b=>b.dataset.select===id);button?.focus({preventScroll:true});revealPhraseTab($('#phrase-list'),id);
   toast((song.phrases[index].name||'Phrase')+' moved to position '+(index+1)+'.');
  }
 }
});
$('#phrase-list').addEventListener('keydown',e=>{if(e.key==='F2'){const button=e.target.closest('[data-select]');if(button){e.preventDefault();renamePhrase(button.dataset.select);}}});

$('#editor-body').addEventListener('pointerdown',e=>{const key=e.target.closest('#piano [data-key]');if(!key)return;pressedPianoKeys.set(e.pointerId,Number(key.dataset.key));updateOverviewKeys();},true);
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{if(pressedPianoKeys.delete(e.pointerId))updateOverviewKeys();});


document.addEventListener('visibilitychange',()=>{if(document.hidden){pressedPianoKeys.clear();stopPlayback();}});
window.addEventListener('pagehide',()=>{pressedPianoKeys.clear();stopPlayback();});

mountUpdateNotice({document,window,beforeReload:()=>{
 if(isPlaying)return 'Stop playback before refreshing.';
 if(explorerSession||pianoNotes.length)return 'Add or clear your chosen notes before refreshing.';
 if(document.querySelector('dialog[open]'))return 'Finish or close the open window before refreshing.';
 if(gesture?.kind==='card'||document.body.classList.contains('layout-dragging'))return 'Finish moving the phrase before refreshing.';
 clearTimeout(saveTimer);
 return save()===true?true:'Your song could not be saved. Use Download file before refreshing.';
}});

// Show only the fully assembled first layout, after the initial sizing frame.
revealWorkspaceWhenReady(document);
