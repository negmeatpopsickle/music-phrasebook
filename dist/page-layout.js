import {practiceSource} from './practice-layout.js';
import {geometry,phraseSVG} from './music.js';
export const PAGE_CONTENT_HEIGHT=850;
export const PAGE_CONTENT_TOP=148;
export const PAGE_CONTENT_LEFT=47;
export const CARD_HEADER_HEIGHT=35;
// Print settings are independent of editor spacing. Shrinking notation also
// makes room for more bars on a line without changing the saved music.
export function pageNotation(p){
  const scale=p.pageScale??1;
  return {phrase:{...p,noteSpacing:p.pageSpacing??1},options:{maxWidth:p.width/scale,...(p.practiceBox?.barsPerLine?{barsPerLine:p.practiceBox.barsPerLine}:{})},scale};
}
export function pageGeometry(p,s){const spec=pageNotation(p);return geometry(spec.phrase,p.practiceScore?{...s,...p.practiceScore}:s,spec.options);}
export function pagePhraseSVG(piece,s){
  const spec=pageNotation(piece.phrase);
  return phraseSVG(spec.phrase,piece.score||s,null,null,{...spec.options,rowStart:piece.rowStart,rowEnd:piece.rowEnd});
}
export function practicePiece(box,song){
 const source=practiceSource(box,song);if(!source)return null;
 const {phrase:p,score}=source,spec=pageNotation(p),g=geometry(spec.phrase,score,spec.options),scale=Math.min(box.musicSize,box.width/g.width,(box.height-CARD_HEADER_HEIGHT)/g.height);
 return {phrase:p,score,box,practice:true,rowStart:0,rowEnd:g.rows.length,x:box.x,y:box.y,width:box.width,height:box.height,notationWidth:g.width*scale,notationHeight:g.height,scale,continuation:false};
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
