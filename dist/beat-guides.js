import {insertionStops,insertionPosition} from './insertion.js';
import {TICKS,ticks} from './score-model.js';

// One mark per written beat: quarter notes in 4/4, eighth notes in 6/8.
// Occupied beats interpolate between legal insertion boundaries; held notes
// retain their existing editing rules.
export function beatGuides(g,p,s){
 const guides=[],unit=4/s.time[1];
 for(const row of g.rows)for(const bar of row.bars)for(let staff=0;staff<g.staves;staff++){
  const stops=insertionStops(p,s,bar.bar,staff).map(t=>({beat:t/TICKS,x:insertionPosition(g,p,s,{bar:bar.bar,beat:t/TICKS,staff}).x}));
  for(let i=0;i<s.time[0];i++){
   const beat=i*unit,left=stops.findLast(stop=>ticks(stop.beat)<=ticks(beat))||stops[0],right=stops.find(stop=>ticks(stop.beat)>=ticks(beat))||stops.at(-1);
   const x=left.beat===right.beat?left.x:left.x+(right.x-left.x)*(beat-left.beat)/(right.beat-left.beat);
   guides.push({bar:bar.bar,beat,staff,x,y1:row.staffTops[staff]-6,y2:row.staffTops[staff]+46});
  }
 }
 return guides;
}
export function withBeatGuides(svg,g,p,s,visible=true){
 if(!visible)return svg;
 const lines=beatGuides(g,p,s).map(b=>`<line class="beat-guide" vector-effect="non-scaling-stroke" data-guide-bar="${b.bar}" data-guide-beat="${b.beat}" data-guide-staff="${b.staff}" x1="${b.x}" x2="${b.x}" y1="${b.y1}" y2="${b.y2}"/>`).join('');
 return svg.replace('</style>',`</style><g class="beat-guides" aria-hidden="true" pointer-events="none" fill="none" stroke="#527e70" stroke-opacity=".55" stroke-width="1.25" stroke-dasharray="3 3">${lines}</g>`);
}
