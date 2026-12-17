// Interface preferences never change a song's notes or printed layout.
export function controlMode(value){return value==='expanded'?'expanded':'compact';}
export function workspaceView(mode,requested){return requested==='arrange'?'arrange':'create';}
export function rememberWorkspaceView(notebook,requested){const view=workspaceView(null,requested);notebook.preferences={...notebook.preferences,workspaceView:view};return view;}
export function rememberControlMode(notebook,value){const mode=controlMode(value);notebook.preferences={...notebook.preferences,controlsMode:mode};return mode;}
export function pianoKeyHeight(request,{bodyHeight=900,pianoChrome=180,minimumScore=120}={}){
 const ceiling=Math.max(64,Math.min(180,bodyHeight-pianoChrome-minimumScore-16));
 return Math.round(Math.max(64,Math.min(ceiling,Number.isFinite(request)?request:96)));
}
// Keep the original height-dependent key proportions. A full-width viewport
// reveals more keys rather than stretching a fixed two-octave span.
export function pianoKeyWidth(height,availableWidth){
 const narrow=availableWidth<700,base=narrow?540:660,start=narrow?80:96;
 const desired=base+Math.max(0,height-start)*(narrow?2.5:3.2);
 const originalWidth=Math.round(narrow?Math.min(790,desired):Math.min(980,availableWidth,desired));
 // On an extremely wide screen, fit the whole instrument if necessary.
 return Math.max(originalWidth,Math.ceil(availableWidth*15/52));
}
export const SHORTCUTS=[
 ['Enter','Add chosen note / chord, or finish editing'],
 ['Space','Play / stop'],
 ['1 / 2 / 3','Whole / half / quarter note'],
 ['4 / 5','Eighth / sixteenth note',true],
 ['.','Toggle dotted length',true],['R','Insert a rest'],
 ['D','Duplicate selection'],['Delete / Backspace','Delete selection'],
 ['Ctrl / ⌘ C · V','Copy · paste music'],['Ctrl / ⌘ Z','Undo'],
 ['Ctrl / ⌘ Shift Z · Ctrl Y','Redo'],['Ctrl / ⌘ S','Save song in this browser'],
 ['← / →','Move to previous / next insertion point'],
 ['↑ / ↓','Raise / lower selected pitch; Shift for an octave'],
 ['T','Triplet',true],['L','Tie selected matching notes',true],
 ['Escape','Stop; clear selection and chosen notes'],['?','Show keyboard shortcuts']
];
// Text fields, dialogs, IME composition and native button activation keep their
// own keys. Music shortcuts only apply in the editor unless explicitly global.
export function keyboardAction(e,{editing=false,dialog=false,nativeControl=false,inEditor=true,mode='expanded'}={}){
 if(e.defaultPrevented||e.isComposing||editing||dialog||e.altKey)return null;
 const k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey;
 if(mod){if(k==='s')return 'save';if(k==='z')return e.shiftKey?'redo':'undo';if(k==='y')return 'redo';return null;}
 if(k==='?')return 'shortcuts';
 if(k==='escape')return 'escape';
 if(nativeControl)return null;
 if(k===' ')return 'play';
 if(!inEditor)return null;
 if(k==='enter')return e.repeat?null:'add';

 if(/^[1-5]$/.test(k)&&(mode==='expanded'||Number(k)<=3))return 'duration:'+([4,2,1,.5,.25][Number(k)-1]);
 if(k==='.'&&mode==='expanded')return 'dot';if(k==='r')return e.repeat?null:'rest';
 if(k==='d')return e.repeat?null:'duplicate';
 if(k==='delete'||k==='backspace')return 'delete';
 if(k==='arrowleft'||k==='arrowright')return k==='arrowleft'?'previous':'next';
 if(k==='arrowup'||k==='arrowdown')return 'pitch:'+((k==='arrowup'?1:-1)*(e.shiftKey?12:1));
 if(mode==='expanded'&&k==='t')return 'triplet';
 if(mode==='expanded'&&k==='l')return 'tie';
 return null;
}

// The divider shares usable editor height between the score and piano. In a
// very short window, preserve key targets and let the existing pane scroll.
export function pianoPanelSplit(request,{bodyHeight,pianoChrome=100,divider=18,maxShare=.6,minimumScore=0}={}){
 const available=Math.max(0,bodyHeight-divider),denominator=Math.max(1,available);
 const minimumPanel=Math.min(available,pianoChrome+64);
 const maximumShare=Math.max(minimumPanel/denominator,Math.min(maxShare,(available-minimumScore)/denominator));
 const minimumShare=Math.min(maximumShare,Math.max(.4,minimumPanel/denominator));
 const share=Math.max(minimumShare,Math.min(maximumShare,Number.isFinite(request)?request:.4));
 const panelHeight=Math.min(available,Math.max(minimumPanel,Math.round(available*share)));
 return {share,panelHeight,keyHeight:Math.max(0,panelHeight-pianoChrome),scoreHeight:Math.max(0,available-panelHeight),minimumShare,maximumShare};
}
