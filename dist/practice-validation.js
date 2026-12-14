export function validatePracticeLayout(song,validateSong){
 const layout=song.practiceLayout;if(layout==null)return;
 const id=v=>typeof v==='string'&&/^[-a-zA-Z0-9_]{1,100}$/.test(v),number=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
 if(!layout||layout.version!==1||!Number.isInteger(layout.pages)||layout.pages<1||layout.pages>30||!Array.isArray(layout.items)||layout.items.length>300||!Array.isArray(layout.omitted)||layout.omitted.length>150||layout.omitted.some(v=>!song.phrases.some(p=>p.id===v)))throw Error('Invalid practice layout.');
 const seen=new Set();for(const item of layout.items){
  if(!item||!id(item.id)||seen.has(item.id)||!['text','phrase'].includes(item.type)||!Number.isInteger(item.page)||item.page<0||item.page>=layout.pages||!number(item.x,0,700)||!number(item.y,0,850)||!number(item.width,item.type==='text'?80:160,700)||!number(item.height,item.type==='text'?32:90,850)||item.x+item.width>700.01||item.y+item.height>850.01)throw Error('Invalid practice object.');seen.add(item.id);
  if(item.type==='text'){
   if(typeof item.text!=='string'||item.text.length>4000||!number(item.fontSize,8,72)||typeof item.bold!=='boolean'||!['left','center','right'].includes(item.align))throw Error('Invalid practice text.');
  }else{
   if(!number(item.musicSize,.3,1.8)||!number(item.spacing,.25,1.4)||!Number.isInteger(item.barsPerLine)||item.barsPerLine<0||item.barsPerLine>8)throw Error('Invalid phrase box settings.');
   if(item.source){const source=item.source;if(item.phraseId!=null||typeof source.title!=='string'||source.title.length>200)throw Error('Invalid copied phrase.');
    validateSong({format:'phrase-piano',version:1,title:source.title,composer:'',key:source.key,time:source.time,tempo:source.tempo,pages:30,phrases:[source.phrase]});
   }else if(!song.phrases.some(p=>p.id===item.phraseId))throw Error('A practice phrase is missing.');
  }
 }
}
