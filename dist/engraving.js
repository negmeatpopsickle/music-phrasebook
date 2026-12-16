import './vendor/vexflow-bravura.js';
export const VF=globalThis.Vex.Flow;
// A small SVG RenderContext keeps VexFlow's engraving identical on screen,
// in exported PDFs and in Node checks. All musical outlines come from Bravura.
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=v=>Number(Number(v).toFixed(3));
const attrs=a=>Object.entries(a).filter(([,v])=>v!=null).map(([k,v])=>`${k}="${escape(v)}"`).join(' ');
export class ScoreContext extends VF.RenderContext {
 constructor(){super();this.out=[];this.state={fill:'#111',stroke:'#111',width:1,cap:'butt',dash:[],font:{family:'Georgia',size:12}};this.stack=[];this.path='';this.groups=[];this.note=null;this.headIndex=0;}
 clear(){this.out=[];return this;} setFont(f,size,weight,style){this.state.font=typeof f==='object'?{...f}:{family:f,size,weight,style};return this;}getFont(){return `${this.state.font.size||12}px ${this.state.font.family||'Georgia'}`;}
 setFillStyle(v){this.state.fill=v;return this;}setStrokeStyle(v){this.state.stroke=v;return this;}setBackgroundFillStyle(v){this.state.background=v;return this;}setLineWidth(v){this.state.width=v;return this;}setLineCap(v){this.state.cap=v;return this;}setLineDash(v){this.state.dash=v;return this;}setShadowColor(){return this;}setShadowBlur(){return this;}
 save(){this.stack.push(structuredClone(this.state));return this;}restore(){if(this.stack.length)this.state=this.stack.pop();return this;}
 beginPath(){this.path='';this.arcPath=false;return this;}moveTo(x,y){this.path+=`M${n(x)} ${n(y)}`;return this;}lineTo(x,y){this.path+=`L${n(x)} ${n(y)}`;return this;}bezierCurveTo(a,b,c,d,x,y){this.path+=`C${[a,b,c,d,x,y].map(n).join(' ')}`;return this;}quadraticCurveTo(a,b,x,y){this.path+=`Q${[a,b,x,y].map(n).join(' ')}`;return this;}closePath(){this.path+='Z';return this;}
 arc(x,y,r,start,end,anticlockwise=false){const span=end-start;const parts=Math.max(1,Math.ceil(Math.abs(span)/Math.PI));for(let i=0;i<parts;i++){const a=start+span*i/parts,b=start+span*(i+1)/parts;if(i===0){if(!this.path)this.moveTo(x+r*Math.cos(a),y+r*Math.sin(a));else this.lineTo(x+r*Math.cos(a),y+r*Math.sin(a));}this.arcPath=true;this.path+=`A${n(r)} ${n(r)} 0 0 ${anticlockwise?0:1} ${n(x+r*Math.cos(b))} ${n(y+r*Math.sin(b))}`;}return this;}
 fill(extra={}){this.out.push(`<path ${attrs({class:this.arcPath?(this.automaticRest?'automatic-rest-dot':'augmentation-dot'):null,d:this.path,fill:this.state.fill,stroke:'none',...extra})}/>`);return this;}
 stroke(){this.out.push(`<path ${attrs({d:this.path,fill:'none',stroke:this.state.stroke,'stroke-width':n(this.state.width),'stroke-linecap':this.state.cap,'stroke-dasharray':this.state.dash.length?this.state.dash.join(' '):null})}/>`);return this;}
 rect(x,y,w,h){this.path+=`M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;return this;}fillRect(x,y,w,h){this.beginPath().rect(x,y,w,h).fill();return this;}clearRect(x,y,w,h){this.save().setFillStyle(this.state.background||'white').fillRect(x,y,w,h).restore();return this;}
 measureText(text){const size=parseFloat(this.state.font.size)||12;return {width:String(text).length*size*.57,height:size};}fillText(text,x,y){this.out.push(`<text ${attrs({x:n(x),y:n(y),fill:this.state.fill,'font-family':this.state.font.family||'Georgia','font-size':this.state.font.size||12,'font-style':this.state.font.style,'font-weight':this.state.font.weight})}>${escape(text)}</text>`);return this;}
 openGroup(cls,id){let cl='vf-'+(cls||'group'),extra={};if(cls==='notehead'&&this.note){const i=this.headIndex++,head=this.note.noteHeads[i],e=this.note.event;cl+=' head-shape';extra['data-pitch']=e?.pitches?.indexOf(this.note.sorted[i]);if(head){const x=head.getAbsoluteX(),y=head.getY(),w=head.getWidth();extra['data-head-x']=n(x+w/2);extra['data-head-y']=n(y);extra['data-head-width']=n(w);}extra['data-glyph']=head?.glyph_code;cl+=!e?.pitches?.length?' rest':this.note.hollow?' head hollow':' head';if(extra['data-pitch']===this.selectedPitch)cl+=' active-pitch';}
 this.out.push(`<g ${attrs({class:cl,...extra})}>`);if(extra['data-head-x']!=null)this.out.push(`<ellipse class="head-paper" cx="${extra['data-head-x']}" cy="${extra['data-head-y']}" rx="${n(extra['data-head-width']/2+1)}" ry="5" fill="${this.note?.hollow&&this.note.event?.pitches?.length?'none':'white'}" pointer-events="all"/>`);this.groups.push(cls);return {setAttribute(){}};}
 closeGroup(){this.groups.pop();this.out.push('</g>');}add(){return this;}resize(){return this;}scale(x,y){this.out.push(`<g transform="scale(${n(x)} ${n(y)})">`);return this;}toString(){return this.out.join('');}
}
export function staveAt(x,top,width,clef,key,time,first=true){const stave=new VF.Stave(x,top-40,width,{left_bar:true,right_bar:false});stave.setStyle({strokeStyle:'#444',lineWidth:.7});stave.addClef(clef);if(key)stave.addKeySignature(key);if(first&&time)stave.addTimeSignature(time.join('/'));return stave;}
export function engravedNote(e,clef,info){const codes={4:'w',2:'h',1:'q',.5:'8',.25:'16',.125:'32',.0625:'64'},base=codes[info.base];if(!base)throw Error('Unsupported musical duration.');const sorted=e.pitches.slice().sort((a,b)=>a.step-b.step),names=['c','d','e','f','g','a','b'];const keys=sorted.length?sorted.map(p=>`${names[((p.step%7)+7)%7]}/${Math.floor(p.step/7)}`):[clef==='bass'?'d/3':clef==='alto'?'c/4':clef==='tenor'?'a/3':'b/4'];const note=new VF.StaveNote({clef,keys,duration:base+(info.dotted?'d':'')+(sorted.length?'':'r'),auto_stem:true});if(info.dotted)VF.Dot.buildAndAttach([note],{all:true});note.addToModifierContext(new VF.ModifierContext());note.event=e;note.sorted=sorted;note.hollow=info.base>=2;return note;}
export function placeNote(note,stave,x,context){note.setStave(stave);const tick=new VF.TickContext().addTickable(note).preFormat().setX(0);tick.setX(x-note.getAbsoluteX()-note.getGlyphWidth()/2);note.setContext(context);return note;}
export function drawNote(note,context,automaticRest=false){context.note=automaticRest?null:note;context.automaticRest=automaticRest;context.headIndex=0;note.draw();context.note=null;context.automaticRest=false;}
export function engravedSymbol(base){const ctx=new ScoreContext(),e={pitches:[{step:34,alter:0}],duration:base},note=engravedNote(e,'treble',{base,dotted:false});const stave=staveAt(0,base===4?2:10,40,'treble',null,null);note.setStemDirection(1).setStemLength(26);placeNote(note,stave,13,ctx);drawNote(note,ctx);return `<svg class="note-symbol" viewBox="0 0 36 42" aria-hidden="true">${ctx}</svg>`;}
export function notationLead(clef,key,time){return staveAt(15,0,600,clef,key,time).getNoteStartX()+6;}
export function checkTripletTiming(base){const notes=Array.from({length:3},()=>engravedNote({pitches:[{step:28,alter:0}]},'treble',{base}));new VF.Tuplet(notes,{num_notes:3,notes_occupied:2});const voice=new VF.Voice({num_beats:base*2,beat_value:4}).addTickables(notes);if(!voice.isComplete())throw Error('The triplet does not fill its expected musical time.');return true;}

export function beamGroupAt(beat,time){const groups=VF.Beam.getDefaultBeamGroups(time.join('/')).map(f=>f.value()*4);let at=0;for(let i=0;i<128;i++){const end=at+groups[i%groups.length];if(beat<end-.000001)return i;at=end;}return 128;}

// Measure the same stems, beams and tuplet brackets used by the score before
// placing lyric fields between staves. Positions are relative to staff line 0.
export function notationExtents(entries,clef,time,groups=[]){
 const ctx=new ScoreContext(),stave=staveAt(15,0,1200,clef,null,null),notes=new Map();
 for(const {event:e,x} of entries){const note=engravedNote(e,clef,e.info);placeNote(note,stave,x,ctx);notes.set(e.id,note);}
 let beam=[];const flush=()=>{if(beam.length>1)new VF.Beam(beam.map(e=>notes.get(e.id)),true);beam=[];};
 for(const {event:e} of entries){const prev=beam.at(-1);if(e.info.base>.5||!e.pitches.length||e.implicitGap){flush();continue;}if(prev&&(prev.bar!==e.bar||beamGroupAt(prev.beat,time)!==beamGroupAt(e.beat,time)||Math.abs(prev.beat+prev.duration-e.beat)>1e-6))flush();beam.push(e);}flush();
 let above=14,below=40;
 for(const note of notes.values()){for(const y of note.getYs()){above=Math.max(above,6-y);below=Math.max(below,y+6);}if(note.hasStem()){const ext=note.getStemExtents();above=Math.max(above,3-Math.min(ext.topY,ext.baseY));below=Math.max(below,Math.max(ext.topY,ext.baseY)+3);}}
 for(const group of groups){const tuplet=new VF.Tuplet(group.map(e=>notes.get(e.id)),{num_notes:3,notes_occupied:2,bracketed:true,ratioed:false});above=Math.max(above,10-tuplet.getYPosition());}
 return {above,below};
}
