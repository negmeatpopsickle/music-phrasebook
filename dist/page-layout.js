import {practiceSource} from './practice-layout.js';
import {geometry,phraseSVG} from './music.js';
export const PAGE_CONTENT_HEIGHT=850;
export const PAGE_CONTENT_TOP=148;
export const PAGE_CONTENT_LEFT=47;
export const CARD_HEADER_HEIGHT=35;
// A practice box determines notation size and wrapping. Old music-size and
// bars-per-line fields remain readable in backups, but no longer compete.
const fitCache=new WeakMap();
function fitPracticeNotation(p,s){
 const box=p.practiceBox,score=p.practiceScore?{...s,...p.practiceScore}:s;
 const key=JSON.stringify([p.id,p.name,box.width,box.height,box.spacing,p.clef,p.bars,p.events,p.chords,p.lyrics,p.barLyrics,p.showLyrics,p.reminder,p.repeat,score.key,score.time]);
 const cached=fitCache.get(p.events);if(cached?.key===key)return cached.spec;
 const phrase={...p,noteSpacing:box.spacing},make=scale=>{const options={maxWidth:box.width/scale,fillWidth:true};return {phrase,options,scale,geometry:geometry(phrase,score,options)};};
 const fits=spec=>spec.geometry.width*spec.scale<=box.width+.001&&spec.geometry.height*spec.scale<=box.height-CARD_HEADER_HEIGHT+.001;
 let best=make(1);
 if(!fits(best)){let low=.01,high=1;best=make(low);for(let i=0;i<10;i++){const candidate=make((low+high)/2);if(fits(candidate)){best=candidate;low=candidate.scale;}else high=candidate.scale;}}
 fitCache.set(p.events,{key,spec:best});return best;
}
export function pageNotation(p,s){
 if(p.practiceBox&&s)return fitPracticeNotation(p,s);
 const scale=p.pageScale??1;
 return {phrase:{...p,noteSpacing:p.pageSpacing??1},options:{maxWidth:p.width/scale},scale};
}
export function pageGeometry(p,s){const spec=pageNotation(p,s);return spec.geometry||geometry(spec.phrase,p.practiceScore?{...s,...p.practiceScore}:s,spec.options);}
export function pagePhraseSVG(piece,s){
 const spec=piece.spec||pageNotation(piece.phrase,piece.score||s);
 return phraseSVG(spec.phrase,piece.score||s,null,null,{...spec.options,rowStart:piece.rowStart,rowEnd:piece.rowEnd});
}
export function practicePiece(box,song){
 const source=practiceSource(box,song);if(!source)return null;
 const {phrase:p,score}=source,spec=pageNotation(p,score),g=spec.geometry,scale=spec.scale;
 return {phrase:p,score,spec,box,practice:true,rowStart:0,rowEnd:g.rows.length,x:box.x,y:box.y,width:box.width,height:box.height,notationWidth:g.width*scale,notationHeight:g.height,scale,continuation:false};
}
// Every piece contains complete systems. Overflow continues on another A4 sheet.
export function pageLayout(song){
  if(song.practiceLayout){
    return Array.from({length:song.practiceLayout.pages},(_,logical)=>({logical,texts:song.practiceLayout.items.filter(i=>i.type==='text'&&i.page===logical),pieces:song.practiceLayout.items.filter(i=>i.type==='phrase'&&i.page===logical).flatMap(box=>{
      const piece=practicePiece(box,song);return piece?[piece]:[];
    })}));
  }
  const pages=[];
  for(let logical=0;logical<song.pages;logical++){
    const sheets=[{logical,pieces:[]}];
    const phrases=song.phrases.filter(p=>p.page===logical).sort((a,b)=>a.y-b.y||a.x-b.x);
    for(const p of phrases){
      const spec=pageNotation(p),g=geometry(spec.phrase,song,spec.options),widthScale=Math.min(spec.scale,p.width/g.width);let sheet=0,y=p.y,start=0;
      while(start<g.rows.length){
        if(!sheets[sheet])sheets[sheet]={logical,pieces:[]};
        const current=sheets[sheet];let overlap=true;
        while(overlap){overlap=false;for(const q of current.pieces){if(p.x<q.x+q.width&&p.x+g.width*widthScale>q.x&&y<q.y+q.height&&y+CARD_HEADER_HEIGHT+g.rows[start].height*widthScale>q.y){y=q.y+q.height+18;overlap=true;}}}
        if(y+CARD_HEADER_HEIGHT+g.rows[start].height*widthScale>PAGE_CONTENT_HEIGHT&&y>0){sheet++;y=0;continue;}
        let scale=widthScale;
        if(g.rows[start].height*scale+CARD_HEADER_HEIGHT>PAGE_CONTENT_HEIGHT)scale=Math.min(scale,(PAGE_CONTENT_HEIGHT-CARD_HEADER_HEIGHT)/g.rows[start].height);
        let end=start+1;
        while(end<g.rows.length&&y+CARD_HEADER_HEIGHT+(g.rows[end].y+g.rows[end].height-g.rows[start].y)*scale<=PAGE_CONTENT_HEIGHT)end++;
        const notationHeight=g.rows[end-1].y+g.rows[end-1].height-g.rows[start].y;
        current.pieces.push({phrase:p,rowStart:start,rowEnd:end,x:p.x,y,width:g.width*scale,height:CARD_HEADER_HEIGHT+notationHeight*scale,notationHeight,scale,continuation:start>0});
        start=end;if(start<g.rows.length){sheet++;y=0;}
      }
    }
    pages.push(...sheets);
  }
  return pages;
}
