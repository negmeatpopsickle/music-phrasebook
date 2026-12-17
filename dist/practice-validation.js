import {PRACTICE_HEIGHT,PRACTICE_WIDTH,PRACTICE_TEXT_MIN_Y,PRACTICE_HEADING_FIELDS,PRACTICE_MIN_BOX_SCALE,PRACTICE_MAX_BOX_SCALE} from './practice-layout.js';
// Old percentage sliders multiplied by .01, so 140% became 1.4000000000000001.
const legacyMaximumSpacing=140*.01;
export function hasLegacyPracticeSpacing(song){
 const items=song?.practiceLayout?.items;
 return Array.isArray(items)&&items.some(item=>item?.type==='phrase'&&item.spacing===legacyMaximumSpacing);
}
export function validatePracticeLayout(song,validateSong){
 const layout=song.practiceLayout;if(layout==null)return;
 const id=v=>typeof v==='string'&&/^[-a-zA-Z0-9_]{1,100}$/.test(v),number=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
 if(!layout||layout.version!==1||!Number.isInteger(layout.pages)||layout.pages<1||layout.pages>30||!Array.isArray(layout.items)||layout.items.length>300||!Array.isArray(layout.omitted)||layout.omitted.length>150||layout.omitted.some(v=>!song.phrases.some(p=>p.id===v)))throw Error('Invalid practice layout.');
 if(layout.editorOrder!=null&&(!Array.isArray(layout.editorOrder)||layout.editorOrder.length>150||layout.editorOrder.some(v=>!id(v))||new Set(layout.editorOrder).size!==layout.editorOrder.length))throw Error('Invalid practice order.');
 if(layout.heading!=null&&(typeof layout.heading!=='object'||Array.isArray(layout.heading)||Object.entries(layout.heading).some(([field,value])=>!PRACTICE_HEADING_FIELDS.includes(field)||typeof value!=='boolean')))throw Error('Invalid practice heading.');
 const seen=new Set();for(const item of layout.items){
  const x=item?.type==='phrase'?(item.boxScaleX??item.boxScale??1):1,y=item?.type==='phrase'?(item.boxScaleY??item.boxScale??1):1;
  if(![x,y,...(item?.type==='phrase'&&item.boxScale!=null?[item.boxScale]:[])].every(v=>number(v,PRACTICE_MIN_BOX_SCALE,PRACTICE_MAX_BOX_SCALE)))throw Error('Invalid phrase box scale.');
  if(!item||!id(item.id)||seen.has(item.id)||!['text','phrase'].includes(item.type)||!Number.isInteger(item.page)||item.page<0||item.page>=layout.pages||!number(item.x,0,700)||!number(item.y,item.type==='text'?PRACTICE_TEXT_MIN_Y:0,PRACTICE_HEIGHT)||!number(item.width,item.type==='text'?80:160*x-.00001,700)||!number(item.height,item.type==='text'?32:90*y-.00001,PRACTICE_HEIGHT)||item.x+item.width>700.01||item.y+item.height>PRACTICE_HEIGHT+.01)throw Error('Invalid practice object.');seen.add(item.id);
  if(item.type==='text'){
   if(typeof item.text!=='string'||item.text.length>4000||!number(item.fontSize,8,72)||typeof item.bold!=='boolean'||!['left','center','right'].includes(item.align))throw Error('Invalid practice text.');
  }else{
   if(!number(item.musicSize,.3,1.8)||(!number(item.spacing,.25,1.4)&&item.spacing!==legacyMaximumSpacing)||!Number.isInteger(item.barsPerLine)||item.barsPerLine<0||item.barsPerLine>8)throw Error('Invalid phrase box settings.');
   if(item.manualSize!=null&&typeof item.manualSize!=='boolean')throw Error('Invalid manual phrase size.');
   if(item.flowHeight!=null&&!number(item.flowHeight,90*y-.00001,PRACTICE_HEIGHT))throw Error('Invalid reflow height.');
   if(item.cropX!=null&&!number(item.cropX,-PRACTICE_WIDTH,PRACTICE_WIDTH)||item.cropY!=null&&!number(item.cropY,-PRACTICE_HEIGHT,PRACTICE_HEIGHT))throw Error('Invalid phrase crop offset.');
   if(item.wrapWidth!=null&&!number(item.wrapWidth,160-.00001,item.boxScale==null&&item.boxScaleX==null?700:PRACTICE_WIDTH/PRACTICE_MIN_BOX_SCALE+.00001))throw Error('Invalid wrapping width.');
   const bars=item.source?.phrase.bars??song.phrases.find(p=>p.id===item.phraseId)?.bars;
   if(item.ranges!=null&&(!Array.isArray(item.ranges)||!item.ranges.length||item.ranges.length>8||item.ranges.some(r=>!r||!Number.isInteger(r.from)||!Number.isInteger(r.to)||r.from<0||r.to<r.from||r.to>=bars||!['left','right'].includes(r.align)||typeof r.label!=='string'||r.label.length>40)))throw Error('Invalid practice bar excerpts.');
   if(item.source){const source=item.source;if(item.phraseId!=null||typeof source.title!=='string'||source.title.length>200)throw Error('Invalid copied phrase.');
    validateSong({format:'phrase-piano',version:1,title:source.title,composer:'',key:source.key,time:source.time,tempo:source.tempo,pages:30,phrases:[source.phrase]});
   }else if(!song.phrases.some(p=>p.id===item.phraseId))throw Error('A practice phrase is missing.');
  }
 }
 // Only repair the exact old slider result, after the entire layout validates.
 for(const item of layout.items)if(item.type==='phrase'&&item.spacing===legacyMaximumSpacing)item.spacing=1.4;
}
