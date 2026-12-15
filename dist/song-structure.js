// Musical order is separate from the coordinates used to print phrases.
export function songOrder(song){
 const source=song.playOrder??song.phrases.slice().sort((a,b)=>a.page-b.page||(Math.abs(a.y-b.y)<25?a.x-b.x:a.y-b.y)).map(p=>({phrase:p.id,times:1}));
 return source.filter(row=>song.phrases.some(p=>p.id===row.phrase)).map(row=>({...row}));
}
export function playingSequence(song){return songOrder(song).flatMap(row=>Array.from({length:row.times},()=>song.phrases.find(p=>p.id===row.phrase)));}
export function moveOrder(song,index,direction){const rows=songOrder(song),next=index+direction;if(next<0||next>=rows.length)return;song.playOrder=rows;[rows[index],rows[next]]=[rows[next],rows[index]];}
// Reordering tabs moves their musical order, while keeping custom A4 positions.
export function movePhrase(song,id,index){
 const from=song.phrases.findIndex(p=>p.id===id);
 if(from<0||!Number.isInteger(index)||index<0||index>=song.phrases.length||from===index)return false;
 const rows=song.playOrder?songOrder(song):song.phrases.map(p=>({phrase:p.id,times:1}));
 const [p]=song.phrases.splice(from,1);song.phrases.splice(index,0,p);
 const moved=rows.filter(r=>r.phrase===id),rest=rows.filter(r=>r.phrase!==id);
 // Keep repeats and omissions from an explicitly arranged playing order.
 const next=song.phrases.slice(index+1).find(p=>rest.some(r=>r.phrase===p.id));
 const at=next?rest.findIndex(r=>r.phrase===next.id):rest.length;
 rest.splice(at,0,...moved);song.playOrder=rest;return true;
}
export function duplicatePhrase(song,id){const source=song.phrases.find(p=>p.id===id);if(!source)throw Error('Choose a phrase.');if(song.phrases.length>=150)throw Error('This song has reached 150 phrases.');const p=structuredClone(source),ties=new Map();p.id=crypto.randomUUID();p.name=(source.name+' · variation').slice(0,150);for(const e of p.events){e.id=crypto.randomUUID();if(e.tieGroup){if(!ties.has(e.tieGroup))ties.set(e.tieGroup,crypto.randomUUID());e.tieGroup=ties.get(e.tieGroup);}}song.phrases.push(p);return p;}
export function validateSongStructure(song){
 if(song.playOrder!=null&&(!Array.isArray(song.playOrder)||song.playOrder.length>300||song.playOrder.some(r=>!r||!song.phrases.some(p=>p.id===r.phrase)||!Number.isInteger(r.times)||r.times<1||r.times>8)))throw Error('Invalid song playing order.');
 for(const p of song.phrases)if(p.reminder!=null&&(typeof p.reminder!=='string'||p.reminder.length>400))throw Error('Invalid phrase reminder.');
}

// Removing a phrase also removes its occurrences in the playing order.
export function removePhrase(song,id){
 const index=song.phrases.findIndex(p=>p.id===id);if(index<0)return null;
 song.phrases.splice(index,1);
 if(song.playOrder)song.playOrder=song.playOrder.filter(row=>row.phrase!==id);
 return song.phrases[Math.min(index,song.phrases.length-1)]?.id??null;
}
