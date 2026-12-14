import {insertionPosition} from './insertion.js';

// One shared meter grid for both staves. Held notes keep their existing
// insertion rules, while their guides still show each beat of the bar.
export function beatGuides(g,p,s){
 const guides=[],unit=4/s.time[1];
 for(const row of g.rows)for(const bar of row.bars)for(let staff=0;staff<g.staves;staff++)for(let i=0;i<s.time[0];i++){
  const beat=i*unit,{x}=insertionPosition(g,p,s,{bar:bar.bar,beat,staff});
  guides.push({bar:bar.bar,beat,staff,x,y1:row.staffTops[staff]-6,y2:row.staffTops[staff]+46});
 }
 return guides;
}
export function withBeatGuides(svg,g,p,s,visible=true){
 if(!visible)return svg;
 const lines=beatGuides(g,p,s).map(b=>`<line class="beat-guide" vector-effect="non-scaling-stroke" data-guide-bar="${b.bar}" data-guide-beat="${b.beat}" data-guide-staff="${b.staff}" x1="${b.x}" x2="${b.x}" y1="${b.y1}" y2="${b.y2}"/>`).join('');
 return svg.replace('</style>',`</style><g class="beat-guides" aria-hidden="true" pointer-events="none" fill="none" stroke="#527e70" stroke-opacity=".55" stroke-width="1.25" stroke-dasharray="3 3">${lines}</g>`);
}
