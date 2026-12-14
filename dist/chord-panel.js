export function chordPanelFrame(anchor,viewport,compact=false){
 const width=Math.min(440,Math.max(160,viewport.width-16)),height=compact?320:328;
 const left=Math.max(8,Math.min(anchor.left,viewport.width-width-8));
 const above=anchor.top-height-8,below=anchor.bottom+8;
 const top=above>=8?above:below+height<=viewport.height-8?below:Math.max(8,(viewport.height-height)/2);
 return {left,top,width,height};
}
