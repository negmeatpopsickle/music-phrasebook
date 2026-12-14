// A suspended history entry must not replace a notebook saved by a newer tab.
export function assertCurrentNotebook(latest,profileId,expected){
 if(latest?.format!=='music-phrasebook-profiles')return;
 const notebook=latest.profiles?.[profileId]?.notebook;
 if(expected!==null&&JSON.stringify(notebook)!==expected)throw Error('This notebook changed in another tab. Save a copy of your open song, then reload to see the latest songs.');
}

// Mobile browsers can freeze or discard a page without beforeunload.
export function mountSaveLifecycle({document,window,save}){
 const hidden=()=>{if(document.visibilityState==='hidden')save();};
 const flush=()=>save();
 const leaving=e=>{if(save()===false){e.preventDefault();e.returnValue='';}};
 document.addEventListener('visibilitychange',hidden);
 document.addEventListener('freeze',flush);
 window.addEventListener('pagehide',flush);
 window.addEventListener('beforeunload',leaving);
 return ()=>{document.removeEventListener('visibilitychange',hidden);document.removeEventListener('freeze',flush);window.removeEventListener('pagehide',flush);window.removeEventListener('beforeunload',leaving);};
}
