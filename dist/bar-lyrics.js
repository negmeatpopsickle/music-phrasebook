export function phraseLyricsVisible(p){
 if(typeof p?.showLyrics==='boolean')return p.showLyrics;
 return Boolean(p&&(p.lyrics?.trim()||p.barLyrics?.some(t=>t?.trim())||p.events?.some(e=>e.lyric?.trim())));
}
// Bar lyrics have fixed geometry; older note and phrase lyrics remain readable.
export function barLyric(p,bar){
  if(typeof p.barLyrics?.[bar]==='string')return p.barLyrics[bar];
  return [...p.events.filter(e=>e.bar===bar&&e.lyric).sort((a,b)=>a.beat-b.beat||a.staff-b.staff).map(e=>e.lyric),...(bar===0&&p.lyrics?[p.lyrics]:[])].join(' ').slice(0,2000);
}
export function setBarLyric(p,bar,text){
  if(!Number.isInteger(bar)||bar<0||bar>=p.bars)throw Error('Choose a bar for these lyrics.');
  p.barLyrics??=[];while(p.barLyrics.length<=bar)p.barLyrics.push(null);p.barLyrics[bar]=String(text).replace(/[\r\n]+/g,' ').slice(0,2000);
  for(const e of p.events)if(e.bar===bar)e.lyric='';if(bar===0)p.lyrics='';
}
export function lyricFit(text,width){
  const count=[...text].length,base=14,natural=[...text].reduce((w,c)=>w+(c===' '?4.5:/[il1.,'!]/.test(c)?4:/[MW]/.test(c)?12:7.5),0);
  if(!count)return {fontSize:base,spacing:1.2,length:0};
  const spacing=Math.max(0,Math.min(1.2,(width-natural)/Math.max(1,count-1)));
  const fontSize=natural>width?Math.max(8,base*width/natural):base;
  return {fontSize,spacing,length:Math.min(width,natural*fontSize/base+Math.max(0,count-1)*spacing)};
}
export function lyricBoxes(g,p){return g.rows.flatMap(row=>row.bars.map(bar=>({bar:bar.bar,x:bar.x+7,y:row.lyricY-18,width:bar.width-14,height:30,text:barLyric(p,bar.bar)})));}
