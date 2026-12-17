import {wrapPracticeText} from './practice-layout.js';
import {pageLayout,pageGeometry,pagePhraseSVG,PAGE_CONTENT_TOP,PAGE_CONTENT_LEFT,practiceHeading} from './page-layout.js';
async function loadImage(src){return new Promise((resolve,reject)=>{let i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('Could not render a music phrase.'));i.src=src;});}
async function base64File(url){let b=await(await fetch(url)).arrayBuffer(),a=new Uint8Array(b),s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s);}
function wrap(ctx,text,x,y,maxWidth,lineHeight,maxLines){let paragraphs=text.split('\n'),line='',count=0;for(let para of paragraphs){for(let word of para.split(' ')){if(ctx.measureText(line+' '+word).width>maxWidth&&line){ctx.fillText(line,x,y);y+=lineHeight;count++;line=word;if(count>=maxLines)return;}else line+=(line?' ':'')+word;}ctx.fillText(line,x,y);y+=lineHeight;line='';if(++count>=maxLines)return;}}
export function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
export async function exportPDF(song){
  await document.fonts.ready;
  const font=await base64File('./music.ttf'),images=[],pages=pageLayout(song);
  const heading=practiceHeading(song);
  for(let page=0;page<pages.length;page++){
    const canvas=document.createElement('canvas');canvas.width=1588;canvas.height=2246;
    const ctx=canvas.getContext('2d');ctx.scale(2,2);ctx.fillStyle='#fff';ctx.fillRect(0,0,794,1123);
    ctx.fillStyle='#2d4239';ctx.font='27px Display';if(heading.title!==null)ctx.fillText(heading.title,47,77);
    ctx.fillStyle='#7a8e7c';ctx.font='12px UI';if(heading.composer!==null)ctx.fillText(heading.composer,47,heading.title!==null?98:77);
    ctx.font='10px UI';ctx.textAlign='right';if(heading.key!==null)ctx.fillText(heading.key,747,heading.tempo!==null?83:98);if(heading.tempo!==null)ctx.fillText(heading.tempo,747,98);ctx.textAlign='left';
    for(const piece of pages[page].pieces){
      const p=piece.phrase,x=PAGE_CONTENT_LEFT+piece.x,y=PAGE_CONTENT_TOP+piece.y,factorX=piece.boxScaleX??1,factorY=piece.boxScaleY??1,headerHeight=piece.headerHeight??35;
      ctx.save();ctx.beginPath();ctx.rect(x,y,piece.width,piece.height);ctx.clip();
      ctx.save();ctx.scale(factorX,factorY);ctx.fillStyle='#8a9981';ctx.font='12px UI';ctx.fillText(p.name+(piece.continuation?' (continued)':''),x/factorX+8,y/factorY+20);ctx.restore();
      let svg=pagePhraseSVG(piece,song).replace('<style>',`<style>@font-face{font-family:Music;src:url(data:font/ttf;base64,${font})}`);
      const image=await loadImage('data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(svg))));
      ctx.save();ctx.beginPath();ctx.rect(x,y+headerHeight,piece.width,piece.height-headerHeight);ctx.clip();ctx.drawImage(image,x-(piece.cropX??0),y+headerHeight-(piece.cropY??0),piece.notationWidth??piece.width,piece.notationHeight*piece.scale);ctx.restore();ctx.restore();
    }
    for(const text of pages[page].texts||[]){
      const x=PAGE_CONTENT_LEFT+text.x,y=PAGE_CONTENT_TOP+text.y;ctx.save();ctx.beginPath();ctx.rect(x,y,text.width,text.height);ctx.clip();ctx.fillStyle='#243b31';ctx.font=`${text.bold?'600 ':''}${text.fontSize}px UI`;ctx.textAlign=text.align;
      const lines=wrapPracticeText(text.text,text.width-12,value=>ctx.measureText(value).width),left=text.align==='center'?x+text.width/2:text.align==='right'?x+text.width-6:x+6;
      lines.forEach((line,i)=>ctx.fillText(line,left,y+6+text.fontSize*.85+i*text.fontSize*1.35));ctx.restore();
    }
    if(heading.footer){ctx.fillStyle='#9ca994';ctx.font='16px Display';ctx.fillText('Music Phrasebook',47,1090);
    ctx.font='9px UI';ctx.textAlign='right';ctx.fillText(`${page+1} / ${pages.length}`,747,1090);ctx.textAlign='left';}
    images.push({data:atob(canvas.toDataURL('image/jpeg',.95).split(',')[1]),width:canvas.width,height:canvas.height});
  }
  download(new Blob([buildPDF(images)],{type:'application/pdf'}),safeName(song.title)+'.pdf');
}
export function safeName(s){return(s||'piano-song').replace(/[^\p{L}\p{N}\s._-]/gu,'').trim().replace(/\s+/g,'-').slice(0,100)||'piano-song';}
export function cardHeight(p,s){const g=pageGeometry(p,s);return 35+g.height*Math.min(p.pageScale??1,p.width/g.width);}
// A self-contained PDF 1.4 writer. Each A4 page is an embedded 192-dpi image.
export function buildPDF(images){let parts=[],offset=0,offsets=[0],objects=[],enc=new TextEncoder();const add=x=>{let b=typeof x==='string'?enc.encode(x):x;parts.push(b);offset+=b.length;};objects.push('<< /Type /Catalog /Pages 2 0 R >>');objects.push(`<< /Type /Pages /Count ${images.length} /Kids [${images.map((_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`);images.forEach((img,i)=>{let n=3+i*3;objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im${i} ${n+1} 0 R >> >> /Contents ${n+2} 0 R >>`);objects.push({head:`<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.data.length} >>`,data:Uint8Array.from(img.data,c=>c.charCodeAt(0))});let content=`q\n595.28 0 0 841.89 0 0 cm\n/Im${i} Do\nQ`;objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);});add('%PDF-1.4\n');objects.forEach((o,i)=>{offsets.push(offset);add(`${i+1} 0 obj\n`);if(typeof o==='string')add(o);else{add(o.head+'\nstream\n');add(o.data);add('\nendstream');}add('\nendobj\n');});let xref=offset;add(`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`);for(let n of offsets.slice(1))add(String(n).padStart(10,'0')+' 00000 n \n');add(`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);let result=new Uint8Array(offset),pos=0;for(let b of parts){result.set(b,pos);pos+=b.length;}return result;}
