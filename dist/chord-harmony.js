const mod=n=>(n%12+12)%12;
const qualities={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],'9':[0,4,7,10,14],maj9:[0,4,7,11,14],m9:[0,3,7,10,14],'13':[0,4,7,10,14,21],'6':[0,4,7,9],m6:[0,3,7,9],sus2:[0,2,7],sus4:[0,5,7],dim:[0,3,6],dim7:[0,3,6,9],'m7b5':[0,3,6,10],aug:[0,4,8]};
const natural={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
function rootOf(letter,accidental){return mod(natural[letter]+(accidental==='#'?1:accidental==='b'?-1:0));}
export function chordHarmony(label){
 const clean=String(label).trim().replace(/♭/g,'b').replace(/♯/g,'#').replace(/Δ/g,'maj').replace(/ø7?/g,'m7b5').replace(/°/g,'dim');
 const m=clean.match(/^([A-G])([b#]?)([^/]*)(?:\/([A-G])([b#]?))?$/);if(!m)return null;
 const quality=m[3].replace(/^min/,'m').replace(/^M(?=7|9)/,'maj');const intervals=qualities[quality];if(!intervals)return null;
 const root=rootOf(m[1],m[2]),bass=m[4]?rootOf(m[4],m[5]):root,pcs=[...new Set(intervals.map(i=>mod(root+i)))];
 // Extended chords may omit the fifth; 13ths may also omit the ninth.
 const required=intervals.filter(i=>!(intervals.length>4&&i===7)&&!(quality==='13'&&i===14)).map(i=>mod(root+i));
 return {root,bass,quality,pcs:[...new Set([...pcs,bass])],required:[...new Set([...required,bass])]};
}
