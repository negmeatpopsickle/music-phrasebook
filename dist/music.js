import {distinctChordLabels,validRomanNumeral} from './chord-labels.js';
import {validatePracticeLayout} from './practice-validation.js';
import {validateSongStructure} from './song-structure.js';
import {barLyric,lyricFit,phraseLyricsVisible} from './bar-lyrics.js';
import {withVisibleGaps} from './score-model.js';
import {VF,ScoreContext,staveAt,engravedNote,placeNote,drawNote,notationLead,beamGroupAt,notationExtents} from './engraving.js';
import {BASE_DURATIONS,NOTE_DURATIONS,durationInfo,validDuration,near,retimePhrase,tupletGroups,cursorAt} from './rhythm.js';
export {BASE_DURATIONS,NOTE_DURATIONS,durationInfo} from './rhythm.js';
export const LETTERS=['C','D','E','F','G','A','B'];
export const NAT=[0,2,4,5,7,9,11];
export const KEYS={Cb:-7,Gb:-6,Db:-5,Ab:-4,Eb:-3,Bb:-2,F:-1,C:0,G:1,D:2,A:3,E:4,B:5,'F#':6,'C#':7,Abm:-7,Ebm:-6,Bbm:-5,Fm:-4,Cm:-3,Gm:-2,Dm:-1,Am:0,Em:1,Bm:2,'F#m':3,'C#m':4,'G#m':5,'D#m':6,'A#m':7};
export const mod=(a,b)=>((a%b)+b)%b;
export const uid=()=>crypto.randomUUID();
export function keyMap(key){let m=Array(7).fill(0),n=KEYS[key]??0;const order=n<0?[6,2,5,1,4,0,3]:[3,0,4,1,5,2,6];for(let i=0;i<Math.abs(n);i++)m[order[i]]=Math.sign(n);return m;}
export function midi(p){return (Math.floor(p.step/7)+1)*12+NAT[mod(p.step,7)]+p.alter;}
export function spell(n,key='C'){let map=keyMap(key),best=null,score=1e9;for(let step=Math.floor(n/12-1)*7-7;step<Math.floor(n/12-1)*7+15;step++){let a=n-midi({step,alter:0});if(Math.abs(a)>2)continue;let v=Math.abs(a-map[mod(step,7)])*3+Math.abs(a)*.1;if((KEYS[key]??0)<0&&a>0)v+=.3;if((KEYS[key]??0)>=0&&a<0)v+=.3;if(v<score){score=v;best={step,alter:a};}}return best;}
export function pitchName(p){return LETTERS[mod(p.step,7)]+(['𝄫','♭','','♯','𝄪'][p.alter+2]??'')+Math.floor(p.step/7);}
export function beats(song){return song.time[0]*4/song.time[1];}
export function makePhrase(index=0){return {id:uid(),name:'New phrase',bars:2,clef:'grand',page:0,x:0,y:index*250,width:700,lyrics:'',events:[],chords:[]};}
export function emptySong(){return {format:'phrase-piano',version:1,title:'Untitled song',composer:'',key:'C',time:[4,4],tempo:80,pages:1,phrases:[makePhrase()]};}
export function demoSong(){let s=emptySong();s.title='A little room for music';s.composer='Your piano notebook';let p=s.phrases[0];p.name='A gentle ii–V–I';p.bars=4;p.chords=[{bar:0,beat:0,text:'Dm9'},{bar:1,beat:0,text:'G13'},{bar:2,beat:0,text:'Cmaj9'}];p.lyrics='An original practice idea · Try the melody, then add the bass stave.';[[62,64,65,69],[67,65,64,62],[64,67,71,74],[72,71,67,64]].forEach((ns,b)=>ns.forEach((n,j)=>p.events.push({id:uid(),bar:b,beat:j,duration:1,staff:0,pitches:[spell(n)],lyric:''})));[[50,57,60,64],[43,53,59,64],[48,55,59,62],[48,55,59,64]].forEach((ns,b)=>p.events.push({id:uid(),bar:b,beat:0,duration:4,staff:1,pitches:ns.map(n=>spell(n)),lyric:''}));let p2=makePhrase(1);p2.name='Your next idea';p2.bars=2;p2.y=365;p2.lyrics='Tap a stave to begin. Each phrase can be its own little discovery.';s.phrases.push(p2);return s;}
const CHORDS=[['maj9',[0,4,7,11,14]],['9',[0,4,7,10,14]],['m9',[0,3,7,10,14]],['13',[0,4,7,10,14,21]],['maj7',[0,4,7,11]],['7',[0,4,7,10]],['m7',[0,3,7,10]],['m7♭5',[0,3,6,10]],['dim7',[0,3,6,9]],['6',[0,4,7,9]],['m6',[0,3,7,9]],['sus2',[0,2,7]],['sus4',[0,5,7]],['dim',[0,3,6]],['aug',[0,4,8]],['',[0,4,7]],['m',[0,3,7]]];
export function recognise(pitches,key='C'){if(pitches.length<3)return '';let ns=[...new Set(pitches.map(p=>mod(midi(p),12)))],bass=Math.min(...pitches.map(midi));let results=[];for(let root of ns){for(let [name,ints]of CHORDS){let pcs=[...new Set(ints.map(i=>mod(i,12)))];if(pcs.length===ns.length&&pcs.every(i=>ns.includes(mod(root+i,12)))){let pn=pitchName(spell(root+60,key)).replace(/-?\d+$/,'');let suffix=mod(bass,12)===root?'':'/'+pitchName(spell(bass,key)).replace(/-?\d+$/,'');results.push(pn+name+suffix);}}}return results.join(' · ');}
export function invertChord(pitches,inversion=0){
  if(!Number.isInteger(inversion)||inversion<0||inversion>=pitches.length)throw Error('Choose a bass note in this chord.');
  const bass=midi(pitches[inversion]),notes=structuredClone(pitches);
  for(const n of notes)while(midi(n)<bass)n.step+=7;
  notes.sort((a,b)=>midi(a)-midi(b));
  if(notes.some(n=>midi(n)<21||midi(n)>108))throw Error('This inversion is outside the piano range. Choose a lower octave.');
  return notes;
}
export function chordPitches(root,quality,key='C',inversion=0){
  const ints=CHORDS.find(c=>c[0]===quality)?.[1]??[0,4,7],base=typeof root==='number'?spell(root,key):root;
  const degrees=quality==='sus2'?[0,1,4]:quality==='sus4'?[0,3,4]:['6','m6'].includes(quality)?[0,2,4,5]:[0,2,4,6,8,12];
  const notes=ints.map((n,i)=>{const step=base.step+degrees[i],alter=midi(base)+n-midi({step,alter:0});if(Math.abs(alter)>2)throw Error('Choose the other spelling of this root.');return {step,alter};});
  return invertChord(notes,inversion);
}
export function transposeLabel(text,delta,key){return text.replace(/(^|\/)([A-G])([#b♯♭]?)/g,(_,pre,l,a)=>{let n=NAT[LETTERS.indexOf(l)]+(a==='#'||a==='♯'?1:a==='b'||a==='♭'?-1:0);return pre+pitchName(spell(60+mod(n+delta,12),key)).replace(/-?\d+$/,'');});}
export function transposed(song,delta){let s=structuredClone(song),base=NAT[LETTERS.indexOf(s.key[0])]+(s.key.includes('#')?1:s.key.includes('b')?-1:0);let pc=mod(base+delta,12);let options=Object.keys(KEYS).filter(k=>k.endsWith('m')===s.key.endsWith('m')).filter(k=>mod(NAT[LETTERS.indexOf(k[0])]+(k.includes('#')?1:k.includes('b')?-1:0),12)===pc);s.key=options.sort((a,b)=>Math.abs(KEYS[a])-Math.abs(KEYS[b]))[0];for(let p of s.phrases){for(let e of p.events)e.pitches=e.pitches.map(n=>spell(midi(n)+delta,s.key));for(let c of p.chords){c.text=transposeLabel(c.text,delta,s.key);}}return s;}
export function validateSong(s){if(!s||s.format!=='phrase-piano'||s.version!==1)throw Error('Choose a Music Phrasebook file (.json).');if(typeof s.title!=='string'||s.title.length>200||typeof s.composer!=='string'||s.composer.length>200)throw Error('The title or composer is invalid.');if(!(s.key in KEYS)||!Array.isArray(s.time)||![2,4,8,16].includes(s.time[1])||!Number.isInteger(s.time[0])||s.time[0]<1||s.time[0]>16||!Number.isFinite(s.tempo)||s.tempo<20||s.tempo>300)throw Error('Invalid song settings.');if(!Number.isInteger(s.pages)||s.pages<1||s.pages>30||!Array.isArray(s.phrases)||s.phrases.length>150)throw Error('This song has too many pages or phrases.');let ids=new Set();for(let p of s.phrases){if(typeof p.id!=='string'||!/^[-a-zA-Z0-9_]{1,100}$/.test(p.id)||ids.has(p.id))throw Error('Invalid phrase IDs.');ids.add(p.id);if(p.showLyrics!=null&&typeof p.showLyrics!=='boolean')throw Error('Invalid lyric visibility.');if(p.noteSpacing!=null&&(!Number.isFinite(p.noteSpacing)||p.noteSpacing<.45||p.noteSpacing>1.4))throw Error('Invalid note spacing.');if(p.pageSpacing!=null&&(!Number.isFinite(p.pageSpacing)||p.pageSpacing<.45||p.pageSpacing>1.4))throw Error('Invalid A4 spacing.');if(p.pageScale!=null&&(!Number.isFinite(p.pageScale)||p.pageScale<.5||p.pageScale>1.4))throw Error('Invalid A4 notation size.');if(p.barLyrics!=null&&(!Array.isArray(p.barLyrics)||p.barLyrics.length>32||p.barLyrics.some(t=>t!==null&&(typeof t!=='string'||t.length>2000))))throw Error('Invalid bar lyrics.');if(p.repeat!=null&&(!Number.isInteger(p.repeat.start)||!Number.isInteger(p.repeat.end)||p.repeat.start<0||p.repeat.end<p.repeat.start||p.repeat.end>=p.bars))throw Error('Invalid repeat passage.');if(typeof p.name!=='string'||p.name.length>150||typeof p.lyrics!=='string'||p.lyrics.length>2000||!['grand','treble','bass','alto','tenor'].includes(p.clef)||!Number.isInteger(p.bars)||p.bars<1||p.bars>32||!Number.isInteger(p.page)||p.page<0||p.page>=s.pages||![p.x,p.y,p.width].every(Number.isFinite)||p.x<0||p.y<0||p.width<320||p.width>700||p.x+p.width>701||p.y>850)throw Error('Invalid phrase layout.');if(!Array.isArray(p.events)||p.events.length>1024||!Array.isArray(p.chords)||p.chords.length>128)throw Error('Invalid phrase notes.');let eventIds=new Set();for(let e of p.events){if(typeof e.id!=='string'||!/^[-a-zA-Z0-9_]{1,100}$/.test(e.id)||eventIds.has(e.id))throw Error('Invalid note IDs.');eventIds.add(e.id);if(e.staccato!=null&&typeof e.staccato!=='boolean')throw Error('Invalid staccato articulation.');if(!Number.isInteger(e.bar)||e.bar<0||e.bar>=p.bars||!Number.isFinite(e.beat)||Math.abs(e.beat*24-Math.round(e.beat*24))>.00001||e.beat<0||e.beat>=beats(s)||!validDuration(e.duration)||e.beat+e.duration>beats(s)+.000001||![0,1].includes(e.staff)||!Array.isArray(e.pitches)||e.pitches.length>16||typeof e.lyric!=='string'||e.lyric.length>200)throw Error('Invalid note timing.');for(let n of e.pitches)if(!Number.isInteger(n.step)||!Number.isInteger(n.alter)||n.alter< -2||n.alter>2||midi(n)<21||midi(n)>108)throw Error('Invalid pitch.');}for(let c of p.chords)if(!Number.isInteger(c.bar)||c.bar<0||c.bar>=p.bars||!Number.isFinite(c.beat)||c.beat<0||c.beat>=beats(s)||typeof c.text!=='string'||c.text.length>100||!validRomanNumeral(c.roman))throw Error('Invalid chord label.');}validateSongStructure(s);validatePracticeLayout(s,validateSong);return s;}
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Notation uses physical-sized units. Short phrases keep their natural width.
export function keyLabel(key){return key.endsWith('m')?key.slice(0,-1).replace(/b/g,'♭').replace(/#/g,'♯')+' minor':key.replace(/b/g,'♭').replace(/#/g,'♯')+' major';}
export function textWidth(text,size=14){return [...String(text)].reduce((w,c)=>w+(c===' '?size*.36:/[il1.,]/.test(c)?size*.4:/[MW]/.test(c)?size*.9:size*.66),0);}
export function textLines(text,maxWidth,size=13){if(!text)return [];let lines=[];for(let para of String(text).split('\n')){let line='';for(let word of para.split(/\s+/)){if(line&&textWidth(line+' '+word,size)>maxWidth){lines.push(line);line='';}while(textWidth(word,size)>maxWidth&&word.length>1){let cut=Math.max(1,Math.floor(maxWidth/(size*.66)));if(line){lines.push(line);line='';}lines.push(word.slice(0,cut));word=word.slice(cut);}line+=(line?' ':'')+word;}lines.push(line);}return lines;}
export function visibleEvents(p){return p.events.filter(e=>p.clef==='grand'||e.staff===0);}
function barTimes(p,s,bar){
  return [...new Set([0,beats(s),...visibleEvents(p).filter(e=>e.bar===bar&&!e.id.startsWith('piano-preview')).map(e=>e.beat),...p.chords.filter(c=>c.bar===bar).map(c=>c.beat)])].sort((a,b)=>a-b);
}
function phraseSpacing(p,s,maxWidth,left,options={}){
  const slots=options.proportional?Math.max(...Array.from({length:p.bars},(_,bar)=>{const times=barTimes(p,s,bar);return beats(s)/Math.min(...times.slice(1).map((t,i)=>t-times[i]));})):Math.max(...Array.from({length:p.bars},(_,bar)=>barTimes(p,s,bar).length-1));
  // At 100%, equal meters have the same baseline bar width. More attacks
  // subdivide that space evenly, expanding only for readable glyphs or labels.
  let minimum=28;
  for(const c of p.chords)minimum=Math.max(minimum,Math.min(152,Math.max(textWidth(c.text,14),textWidth(c.roman||'',12)))+18);
  const scale=Number.isFinite(p.noteSpacing)?p.noteSpacing:1,available=maxWidth-left-12;
  const spacing=Math.max(20,28*scale,Math.min(minimum*scale,(available-31)/slots));
  const width=Math.max(Math.min(Math.max(100,beats(s)*60)*scale,available),31+slots*spacing);
  return {width,slots,labelWidth:Math.max(24,(width-31)/slots-18)};
}
function barMetrics(p,s,bar,width,options={}){
  const times=barTimes(p,s,bar),spacing=(width-31)/(times.length-1);
  const points=times.map((beat,i)=>({beat,x:options.proportional?19+(width-31)*beat/beats(s):i===times.length-1?width-12:19+i*spacing}));
  return {bar,width,points};
}
// Chord charts need space for each actual onset, not a phrase-wide maximum.
function practiceBarMetrics(p,s,bar,available){
 const times=barTimes(p,s,bar),km=keyMap(s.key),gaps=times.slice(0,-1).map((beat,i)=>{
  const labels=p.chords.filter(c=>c.bar===bar&&near(c.beat,beat)),notes=visibleEvents(p).filter(e=>e.bar===bar&&near(e.beat,beat));
  const accidental=Math.max(0,...notes.map(e=>e.pitches.filter(n=>n.alter!==km[mod(n.step,7)]).length));
  const minimum=Math.max(28+Math.min(3,accidental)*7,...labels.map(c=>Math.min(160,Math.max(textWidth(c.text,14),textWidth(c.roman||'',12)))+12));
  return {minimum,ideal:Math.max(minimum,(times[i+1]-beat)*40*(p.noteSpacing??1))};
 });
 const minimum=gaps.reduce((a,g)=>a+g.minimum,0),ideal=gaps.reduce((a,g)=>a+g.ideal,0),room=Math.max(minimum,available-31),ratio=ideal>minimum?Math.min(1,(room-minimum)/(ideal-minimum)):0;
 let x=19;const points=times.map((beat,i)=>{const point={beat,x};if(gaps[i])x+=gaps[i].minimum+(gaps[i].ideal-gaps[i].minimum)*ratio;return point;});
 return {bar,width:x+12,points};
}
function labelAvailableWidth(c,row,g){
 if(!g.practiceSpacing)return row.labelWidth??g.labelWidth;
 const bar=row.bars.find(b=>b.bar===c.bar),at=interpolate(bar.points,c.beat),next=bar.points.find(p=>p.beat>c.beat)?.x??bar.width-12;
 return Math.max(24,next-at-12);
}
function labelLines(c,row,g){return textLines(c.text,labelAvailableWidth(c,row,g),14);}
function interpolate(points,beat){for(let i=1;i<points.length;i++){if(beat<=points[i].beat){const a=points[i-1],b=points[i];return a.x+(b.x-a.x)*(beat-a.beat)/(b.beat-a.beat);}}return points.at(-1).x;}
export function geometry(p,s,options={}){
  try{p=withVisibleGaps(p,s);}catch{}
  const maxWidth=Math.max(options.practiceSpacing?160:280,options.maxWidth||p.width||700),left=Math.max(71+Math.abs(KEYS[s.key]||0)*8,...(p.clef==='grand'?['treble','bass']:[p.clef]).map(c=>notationLead(c,s.key,s.time)));
  const {width:barWidth,labelWidth,slots}=phraseSpacing(p,s,maxWidth,left,options);
  const staves=p.clef==='grand'?2:1,rows=[];let row={index:0,bars:[],width:left+12};
  const ranges=options.barRanges?.length?options.barRanges:[{from:0,to:p.bars-1}];
  for(const range of ranges){if(row.bars.length){rows.push(row);row={index:rows.length,bars:[],width:left+12};}row.align=range.align;row.caption=range.label;
  for(let b=range.from;b<=range.to;b++){let metric=options.practiceSpacing?practiceBarMetrics(p,s,b,maxWidth-left-12):barMetrics(p,s,b,barWidth,options);if(row.bars.length&&(options.barsPerLine?row.bars.length>=options.barsPerLine:row.width+metric.width+12>maxWidth)){rows.push(row);row={index:rows.length,bars:[],width:left+12,align:range.align};}metric.x=row.width-12;metric.row=row.index;row.bars.push(metric);row.width=metric.x+metric.width+12;}
  }
  if(row.bars.length)rows.push(row);
  const contentWidth=Math.max(...rows.map(r=>r.width),200);
  for(const r of rows)if(r.align==='right'){const offset=contentWidth-r.width;r.startX=offset;for(const b of r.bars)b.x+=offset;r.width=contentWidth;}
  // Justify systems after wrapping: only positions change, not glyphs.
  if(options.fillWidth)for(const r of rows){
    if(r.bars.length<(options.minimumFillBars??1))continue;
    const extra=Math.max(0,maxWidth-r.width)/r.bars.length;let x=left;
    r.bars=r.bars.map(b=>{const width=b.width+extra,ratio=(width-31)/(b.width-31),metric={...b,width,points:b.points.map(p=>({...p,x:19+(p.x-19)*ratio}))};metric.x=x;metric.row=r.index;x+=metric.width;return metric;});r.width=x+12;
    r.labelWidth=Math.max(24,(barWidth+extra-31)/slots-18);
  }
  let y=0;
  for(const r of rows){
    r.y=y;const indices=r.bars.map(b=>b.bar),es=visibleEvents(p).filter(e=>indices.includes(e.bar)&&!e.id.startsWith('piano-preview'));
    const chordLineCount=Math.max(1,...p.chords.filter(c=>indices.includes(c.bar)).map(c=>labelLines(c,r,{labelWidth,practiceSpacing:options.practiceSpacing}).length));
    const extents=Array.from({length:staves},(_,staff)=>{const entries=r.bars.flatMap(bar=>es.filter(e=>e.staff===staff&&e.bar===bar.bar).sort((a,b)=>a.beat-b.beat).map(e=>({event:{...e,info:e.measureRest?{base:4,dotted:false,triplet:false}:durationInfo(e)},x:bar.x+interpolate(bar.points,e.beat)})));return notationExtents(entries,p.clef==='grand'?(staff?'bass':'treble'):p.clef,s.time,tupletGroups(entries.filter(i=>!i.event.implicitGap).map(i=>i.event),s));});
    const romanRoom=distinctChordLabels(p.chords).some(c=>indices.includes(c.bar)&&c.roman?.trim())?14:0;
    r.top=y+(es.some(e=>durationInfo(e).triplet)?20:0)+Math.max(42,18+chordLineCount*16+extents[0].above)+romanRoom;
    r.hasNoteLyrics=phraseLyricsVisible(p)&&es.some(e=>e.lyric);r.bassLyrics=false;
    r.phraseLyrics=phraseLyricsVisible(p)&&r.index===0?textLines(p.lyrics,Math.max(100,r.width-left-25),13):[];
    r.staffTops=[r.top];
    if(staves===2){
      r.staffTops.push(Math.max(r.top+108,r.top+extents[0].below+42+extents[1].above));
      r.lyricY=(r.top+extents[0].below+r.staffTops[1]-extents[1].above)/2+3;
      r.height=r.staffTops[1]-y+extents[1].below+32;
    }else{r.lyricY=r.top+extents[0].below+28;r.height=r.lyricY-y+28;}
    r.phraseLyricY=r.lyricY;
    r.reminderLines=r.index===rows.length-1?textLines(p.reminder||'',Math.max(100,r.width-30),12):[];r.reminderY=y+r.height+8;if(r.reminderLines.length)r.height+=r.reminderLines.length*16+12;
    y+=r.height+20;
  }
  return {gap:10,top:rows[0]?.top||48,left,width:Math.max(...rows.map(r=>r.width),200),height:Math.max(90,y-20),staves,rows,maxWidth,labelWidth,practiceSpacing:!!options.practiceSpacing};
}
export function positionAt(g,p,s,bar,beat,staff=0){const r=g.rows.find(r=>r.bars.some(b=>b.bar===bar))||g.rows[0],b=r.bars.find(b=>b.bar===bar)||r.bars[0];return {x:b.x+interpolate(b.points,beat),y:r.staffTops[Math.min(staff,r.staffTops.length-1)],row:r,bar:b};}
export function staffAtPoint(g,y){
  let best={row:g.rows[0],staff:0},distance=Infinity;
  for(const row of g.rows)for(const [staff,top] of row.staffTops.entries()){const d=Math.abs(y-(top+20));if(d<distance){distance=d;best={row,staff};}}
  return best;
}
export function pointToNote(g,p,s,x,y,unit=.5){
  const {row:r,staff}=staffAtPoint(g,y);
  let b=r.bars.find(b=>x<b.x+b.width)||r.bars.at(-1),local=x-b.x,beat=0;
  for(let i=1;i<b.points.length;i++){let a=b.points[i-1],n=b.points[i];if(local<=n.x){beat=a.beat+(n.beat-a.beat)*(local-a.x)/(n.x-a.x);break;}beat=n.beat;}
  beat=Math.max(0,Math.min(beats(s),Math.round(beat/unit)*unit));
  const step=bottomStep(p.clef,staff)+Math.round((r.staffTops[staff]+40-y)/5);
  return {...cursorAt(b.bar*beats(s)+beat,s,staff),step};
}
export function bottomStep(clef,staff=0){return clef==='grand'?(staff===0?30:18):({treble:30,bass:18,alto:24,tenor:22}[clef]??30);}
export function phraseSVG(p,s,selected=null,play=null,options={}){
  try{p=withVisibleGaps(p,s);}catch{}
  const g=geometry(p,s,options),ctx=new ScoreContext(),drawn=new Map(),eventRows=new Map(),allBeams=[],allTuplets=[];
  for(const row of g.rows){
    if(row.caption)ctx.out.push(`<text x="${15+(row.startX||0)}" y="${row.y+14}" font-family="Georgia, Times New Roman, serif" font-size="13" fill="#56645b">${esc(row.caption)}</text>`);
    const staves=[];
    for(let staff=0;staff<g.staves;staff++){
      const y=row.staffTops[staff],clef=p.clef==='grand'?(staff?'bass':'treble'):p.clef,stave=staveAt(15+(row.startX||0),y,row.width-27-(row.startX||0),clef,s.key,s.time,row.index===0);staves.push(stave);
      stave.setEndBarType(row.bars.at(-1).bar===p.bars-1&&p.repeat?.end!==p.bars-1?VF.Barline.type.END:VF.Barline.type.SINGLE);stave.setContext(ctx).draw();
      if(options.editSignatures)for(const modifier of stave.getModifiers()){
        const category=modifier.getCategory(),kind=category==='KeySignature'?'key':category==='TimeSignature'?'time':null;if(!kind)continue;
        const label=kind==='key'?'Edit key signature: '+keyLabel(s.key):'Edit time signature: '+s.time.join('/'),x=modifier.getX()-8,width=Math.max(32,modifier.getWidth()+16);
        ctx.out.push(`<g class="signature-button" data-edit-signature="${kind}" role="button" tabindex="0" aria-label="${esc(label)}"><title>${esc(label)}</title><rect x="${x}" y="${y-10}" width="${width}" height="60" rx="4" fill="transparent" stroke="none"/></g>`);
      }

      for(const bar of row.bars.slice(0,-1)){ctx.beginPath().moveTo(bar.x+bar.width,y).lineTo(bar.x+bar.width,y+40).stroke();}
      const entries=[];
      for(const bar of row.bars){const accidentalState={},km=keyMap(s.key);
        for(const e of p.events.filter(e=>e.staff===staff&&e.bar===bar.bar).sort((a,b)=>a.beat-b.beat)){
          const info=e.measureRest?{base:4,dotted:false,triplet:false}:durationInfo(e),note=engravedNote(e,clef,info),preview=e.id.startsWith('piano-preview');
          note.sorted.forEach((pitch,i)=>{const expected=accidentalState[pitch.step]??km[mod(pitch.step,7)];if(pitch.alter!==expected){note.addModifier(new VF.Accidental(['bb','b','n','#','##'][pitch.alter+2]),i);if(!preview)accidentalState[pitch.step]=pitch.alter;}});
          placeNote(note,stave,positionAt({...g,rows:[row]},p,s,e.bar,e.beat,staff).x,ctx);drawn.set(e.id,note);eventRows.set(e.id,row);entries.push({e,note,info,preview});
        }
      }
      // Only complete musical groups receive a bracket, including rest-led
      // groups and older scores containing mixed triplet note values.
      for(const group of tupletGroups(entries.filter(i=>!i.preview&&!i.e.implicitGap).map(i=>i.e),s)){
        allTuplets.push(new VF.Tuplet(group.map(e=>drawn.get(e.id)),{num_notes:3,notes_occupied:2,bracketed:true,ratioed:false}));
      }
      let beam=[];const flushBeam=()=>{if(beam.length>1)allBeams.push(new VF.Beam(beam.map(i=>i.note),true));beam=[];};
      for(const item of entries.filter(i=>!i.preview)){const prev=beam.at(-1),at=item.e.bar*beats(s)+item.e.beat;if(item.info.base>.5||!item.e.pitches.length||item.e.implicitGap){flushBeam();continue;}if(prev&&(prev.e.bar!==item.e.bar||beamGroupAt(prev.e.beat,s.time)!==beamGroupAt(item.e.beat,s.time)||!near(prev.e.bar*beats(s)+prev.e.beat+prev.e.duration,at)))flushBeam();beam.push(item);}flushBeam();
      for(const {e,note,info}of entries){const x=positionAt({...g,rows:[row]},p,s,e.bar,e.beat,staff).x,isSelected=e.id===selected?.event||selected?.events?.includes(e.id),cl=(e.implicitGap?'implicit-gap':'note')+(e.id.startsWith('piano-preview')?' pending-note':'')+(isSelected?' selected'+(selected?.pitch!=null?' pitch-selection':''):'')+(play?.phrase===p.id&&(play?.event===e.id||play?.events?.includes(e.id))?' sounding':'');
        if(e.implicitGap){
          const pending=p.events.some(n=>n.id.startsWith('piano-preview')&&n.staff===staff&&n.bar===e.bar&&n.beat<e.beat+e.duration&&n.beat+n.duration>e.beat);if(pending)continue;
          if(e.measureRest){const b=row.bars.find(b=>b.bar===e.bar);placeNote(note,stave,b.x+b.width/2,ctx);}
          const restX=note.getAbsoluteX()+note.getGlyphWidth()/2;
          ctx.out.push(`<g class="implicit-gap ${e.internalGap?'internal-rest':'remaining-rest'}" data-auto-rest="true" data-rest-bar="${e.bar}" data-rest-beat="${e.beat}" data-rest-staff="${staff}" data-rest-duration="${e.duration}" data-measure-rest="${Boolean(e.measureRest)}" tabindex="0" role="button" aria-label="Write here, unfilled time in bar ${e.bar+1}, beat ${Number((e.beat+1).toFixed(3))}"><title>Automatic rest — choose notes on the piano to fill this time</title><rect class="auto-rest-hit" x="${restX-14}" y="${y-15}" width="28" height="75" fill="transparent"/>`);drawNote(note,ctx,true);ctx.out.push('</g>');continue;
        }
        ctx.out.push(`<g class="${cl}" data-event="${esc(e.id)}" data-staff="${staff}" tabindex="0" role="button" aria-pressed="${Boolean(isSelected)}" aria-label="${esc(e.pitches.length?e.pitches.map(pitchName).join(' '):'Rest')}, bar ${e.bar+1}, beat ${Number((e.beat+1).toFixed(3))}${info.dotted?', dotted':''}${info.triplet?', triplet':''}${e.staccato&&e.pitches.length&&!e.tieFrom&&!e.tieTo?', staccato':''}"><rect class="note-hit" x="${x-13}" y="${Math.min(y-28,...note.getYs().map(y=>y-10))}" width="28" height="${Math.max(99,...note.getYs().map(n=>n-y+55))}" fill="transparent"/>`);
        ctx.selectedPitch=isSelected?selected?.pitch:null;drawNote(note,ctx);ctx.selectedPitch=null;
        if(e.staccato===true&&e.pitches.length&&!e.tieFrom&&!e.tieTo){const ys=note.getYs(),below=note.getStemDirection()===1;let dotY=below?Math.max(...ys)+8:Math.min(...ys)-8;const line=(dotY-y)/10;if(line>=-.2&&line<=4.2&&Math.abs(line-Math.round(line))<.32)dotY+=below?5:-5;ctx.out.push(`<circle class="staccato-dot" cx="${x}" cy="${dotY}" r="2" fill="${isSelected?'#288d84':'#111'}"/>`);}
        ctx.out.push('</g>');

      }
    }
    if(p.repeat)for(const bar of row.bars)for(const y of row.staffTops){
      for(const [which,match] of [['start',bar.bar===p.repeat.start],['end',bar.bar===p.repeat.end]])if(match){
        const x=which==='start'?bar.x:bar.x+bar.width-3,dir=which==='start'?1:-1;
        ctx.out.push(`<g class="repeat-barline" data-repeat="${which}" stroke="#111" fill="#111"><path d="M${x} ${y}v40" stroke-width="3"/><path d="M${x+dir*5} ${y}v40" stroke-width="1"/><circle cx="${x+dir*11}" cy="${y+15}" r="1.7"/><circle cx="${x+dir*11}" cy="${y+25}" r="1.7"/></g>`);
      }
    }
    if(staves.length===2)new VF.StaveConnector(staves[0],staves[1]).setType(VF.StaveConnector.type.BRACE).setContext(ctx).draw();
    for(const c of distinctChordLabels(p.chords).filter(c=>row.bars.some(b=>b.bar===c.bar))){const x=positionAt({...g,rows:[row]},p,s,c.bar,c.beat).x,lines=labelLines(c,row,g),y=row.top-25-(lines.length-1)*16-(c.roman?.trim()?14:0);ctx.out.push(`<text x="${x-3}" y="${y}" class="chord-label${selected?.chord?.bar===c.bar&&near(selected.chord.beat,c.beat)?' chord-label-selected':''}" role="button" tabindex="0" aria-label="Edit chord name ${esc(c.text)}" data-chord-bar="${c.bar}" data-chord-beat="${c.beat}">${lines.map((l,i)=>`<tspan x="${x-3}" dy="${i?16:0}">${esc(l)}</tspan>`).join('')}</text>`);
      if(c.roman?.trim()){const available=labelAvailableWidth(c,row,g),fit=textWidth(c.roman,12)>available?` textLength="${available}" lengthAdjust="spacingAndGlyphs"`:'';ctx.out.push(`<text x="${x-3}" y="${row.top-25}" class="roman-label" role="button" tabindex="0" aria-label="Edit Roman numeral ${esc(c.roman)}" data-roman-bar="${c.bar}" data-roman-beat="${c.beat}"${fit}>${esc(c.roman)}</text>`);}
    }
    row.reminderLines.forEach((text,i)=>ctx.out.push(`<text x="18" y="${row.reminderY+i*16}" class="practice-reminder" font-family="Georgia, Times New Roman, serif" font-size="12" fill="#56645b">${esc(text)}</text>`));
    for(const bar of row.bars){const text=phraseLyricsVisible(p)?barLyric(p,bar.bar):'';if(text){const width=bar.width-22,fit=lyricFit(text,width);ctx.out.push(`<text x="${bar.x+bar.width/2}" y="${row.lyricY}" text-anchor="middle" class="lyric bar-lyric" data-lyric-bar="${bar.bar}" style="font-size:${fit.fontSize}px;letter-spacing:${fit.spacing}px" ${fit.length>=width-1?`textLength="${width}" lengthAdjust="spacingAndGlyphs"`:''}>${esc(text)}</text>`);}}

  }
  for(const beam of allBeams){ctx.out.push('<g class="engraved-beam">');beam.setContext(ctx).draw();ctx.out.push('</g>');}
  for(const tuplet of allTuplets){ctx.out.push('<g class="tuplet-number">');tuplet.setContext(ctx).draw();ctx.out.push('</g>');}
  for(const e of visibleEvents(p).filter(e=>e.tieTo)){const next=p.events.find(n=>n.staff===e.staff&&n.tieGroup===e.tieGroup&&n.tieFrom&&near(n.bar*beats(s)+n.beat,e.bar*beats(s)+e.beat+e.duration)),first=drawn.get(e.id),last=drawn.get(next?.id);if(!first||!last)continue;const indices=first.sorted.map((_,i)=>i),targetIndices=first.sorted.map(a=>last.sorted.findIndex(b=>midi(a)===midi(b))),pairs=eventRows.get(e.id)===eventRows.get(next.id)?[[first,last]]:[[first,undefined],[undefined,last]];for(const[a,b]of pairs){ctx.out.push('<g class="tie">');new VF.StaveTie({first_note:a,last_note:b,first_indices:indices,last_indices:targetIndices}).setContext(ctx).draw();ctx.out.push('</g>');}}
  let y0=0,height=g.height;if(options.rowStart!=null){const start=g.rows[options.rowStart],end=g.rows[(options.rowEnd??g.rows.length)-1];y0=start.y;height=end.y+end.height-y0;}
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${y0} ${g.width} ${height}" width="${g.width}" height="${height}" class="notation"${options.rowStart!=null?' style="overflow:hidden"':''} data-engraver="VexFlow-Bravura" data-phrase="${esc(p.id)}" aria-label="${esc(p.name)} musical stave"><style>.notation .note{cursor:grab}.notation .implicit-gap{cursor:pointer}.notation .implicit-gap .auto-rest-hit{pointer-events:all}.notation .pending-note{opacity:.42}.notation .pending-note,.notation .pending-note *{pointer-events:none}.notation .head-paper{pointer-events:all}.notation .selected:not(.pitch-selection) .vf-stavenote path[fill]:not([fill="none"]),.notation .sounding .vf-stavenote path[fill]:not([fill="none"]){fill:#288d84}.notation .selected:not(.pitch-selection) .vf-stavenote path[stroke]:not([stroke="none"]),.notation .sounding .vf-stavenote path[stroke]:not([stroke="none"]){stroke:#288d84}.notation .selected .active-pitch path[fill]:not([fill="none"]){fill:#288d84}.notation .selected .active-pitch path[stroke]:not([stroke="none"]){stroke:#288d84}.notation .chord-label{font:600 14px Georgia, Times New Roman, serif;fill:#25776f;cursor:pointer}.notation .roman-label{font:italic 12px Georgia, Times New Roman, serif;fill:#56645b;cursor:pointer}.notation .lyric{font:13px Georgia, Times New Roman, serif;fill:#56645b}.notation .note-hit{pointer-events:all}</style>${ctx}</svg>`;
}
export function rebar(song,time){const s=structuredClone(song);s.time=time;for(const p of s.phrases){const words=p.barLyrics?Array.from({length:p.bars},(_,bar)=>barLyric(p,bar)):null,repeat=p.repeat?{...p.repeat}:null;retimePhrase(p,song,s);if(words){p.barLyrics=Array(p.bars).fill(null);words.forEach((text,bar)=>{const target=Math.floor(bar*beats(song)/beats(s));if(text&&target<p.bars)p.barLyrics[target]=[p.barLyrics[target],text].filter(Boolean).join(' ').slice(0,2000);});}if(repeat)p.repeat={start:Math.min(p.bars-1,Math.floor(repeat.start*beats(song)/beats(s))),end:Math.min(p.bars-1,Math.ceil((repeat.end+1)*beats(song)/beats(s))-1)};}return s;}
export function removeBar(p,index){
  if(p.bars<=1||index<0||index>=p.bars)return false;
  const groups=new Set(p.events.filter(e=>e.bar===index&&e.tieGroup).map(e=>e.tieGroup));
  p.events=p.events.filter(e=>e.bar!==index).map(e=>{let n={...e,bar:e.bar>index?e.bar-1:e.bar};if(groups.has(e.tieGroup)){n.tieFrom=false;n.tieTo=false;delete n.tieGroup;}return n;});
  if(p.barLyrics)p.barLyrics.splice(index,1);if(p.repeat){if(p.repeat.start===index&&p.repeat.end===index)delete p.repeat;else{if(p.repeat.start>index)p.repeat.start--;if(p.repeat.end>=index)p.repeat.end--;}}
  p.chords=p.chords.filter(c=>c.bar!==index).map(c=>({...c,bar:c.bar>index?c.bar-1:c.bar}));p.bars--;return true;
}

// Largest readable spacing that fits the phrase on a single system. Font size
// stays fixed; dense chord names wrap using the existing label measurements.
export function fitPhraseSpacing(p,s,maxWidth){
  let low=.45,high=1;
  if(geometry({...p,noteSpacing:low},s,{maxWidth}).rows.length>1)return low;
  for(let i=0;i<16;i++){const mid=(low+high)/2;if(geometry({...p,noteSpacing:mid},s,{maxWidth}).rows.length===1)low=mid;else high=mid;}
  return Math.floor(low*100)/100;
}
