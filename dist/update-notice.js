export function createUpdateCheck({current,readRelease,onUpdate}){
 let checking=false,lastNotified=null,dismissed=null,disposed=false;
 return {
  async check(){
   if(checking||disposed||!current)return;
   checking=true;
   try{
    const release=await readRelease(),version=release?.version;
    if(!disposed&&typeof version==='string'&&/^[a-f0-9]{64}$/.test(version)&&version!==current&&version!==dismissed&&version!==lastNotified){lastNotified=version;onUpdate(version);}
   }catch{/* Offline and unavailable checks never interrupt practice. */}
   finally{checking=false;}
  },
  dismiss(){dismissed=lastNotified;},
  dispose(){disposed=true;}
 };
}

export function mountUpdateNotice({document,window,beforeReload,reload=()=>window.location.reload(),readRelease,interval=60_000}){
 const notice=document.querySelector('#update-notice'),message=document.querySelector('#update-message'),refresh=document.querySelector('#update-refresh'),later=document.querySelector('#update-later');
 const current=document.querySelector('meta[name="app-release"]')?.content;
 if(!notice||!current)return ()=>{};
 const defaultMessage='A new version is available.';
 const checker=createUpdateCheck({current,readRelease:readRelease||async function(){
  const controller=new AbortController(),timeout=window.setTimeout(()=>controller.abort(),8000);
  try{const response=await window.fetch(new URL('release.json',window.location.href),{cache:'no-store',signal:controller.signal});if(!response.ok)throw Error('Release check unavailable');return await response.json();}
  finally{window.clearTimeout(timeout);}
 },onUpdate(){message.textContent=defaultMessage;notice.hidden=false;}});
 const check=()=>{if(document.visibilityState!=='hidden')void checker.check();};
 const refreshPage=async()=>{
  refresh.disabled=true;
  try{
   const saved=await beforeReload();
   if(saved===true)reload();
   else message.textContent=typeof saved==='string'?saved:'Your song could not be saved. Use Download file before refreshing.';
  }catch{message.textContent='Your song could not be saved. Use Download file before refreshing.';}
  finally{refresh.disabled=false;}
 };
 const postpone=()=>{checker.dismiss();notice.hidden=true;};
 refresh.addEventListener('click',refreshPage);later.addEventListener('click',postpone);
 document.addEventListener('visibilitychange',check);window.addEventListener('online',check);window.addEventListener('pageshow',check);
 const timer=window.setInterval(check,interval);check();
 return ()=>{checker.dispose();window.clearInterval(timer);refresh.removeEventListener('click',refreshPage);later.removeEventListener('click',postpone);document.removeEventListener('visibilitychange',check);window.removeEventListener('online',check);window.removeEventListener('pageshow',check);};
}
