export function songOptions(book,currentId,currentSong){
 const entries=new Map(Object.entries(book.songs).map(([id,entry])=>[id,{id,title:entry.song.title.trim()||'Untitled song'}]));
 entries.set(currentId,{id:currentId,title:currentSong.title.trim()||'Untitled song'});
 const sorted=[...entries.values()].sort((a,b)=>a.title.localeCompare(b.title,undefined,{sensitivity:'base',numeric:true})||a.id.localeCompare(b.id));
 const totals=new Map(),seen=new Map();for(const entry of sorted)totals.set(entry.title,(totals.get(entry.title)||0)+1);
 return sorted.map(({id,title})=>{const number=(seen.get(title)||0)+1;seen.set(title,number);return {id,label:title+(totals.get(title)>1?' · '+number:'')};});
}
// Do not change the open song until its current contents are safely stored.
export function readSavedSong(book,id,saveCurrent){
 if(!Object.hasOwn(book.songs,id)||saveCurrent()!==true)return null;
 if(!Object.hasOwn(book.songs,id))return null;
 return structuredClone(book.songs[id].song);
}
