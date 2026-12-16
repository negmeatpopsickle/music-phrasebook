import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chordVersions,makeExplorer,explorerDraft,cycleExplorer,editExplorer,resetExplorer,colourPitch,toggleExplorerColour,explorerSettings,applyExploredChord,filterExplorer,colourPresent,routeExplorerDraft,placeExplorerDraft,COLOUR_TONES} from '../dist/chord-explorer.js';
import {pianoOverview} from '../dist/piano-range.js';
import {CHORD_CHOICES} from '../dist/chord-builder.js';
import {freshSong} from '../dist/notebook.js';
import {spell,midi,validateSong,phraseSVG} from '../dist/music.js';
import {insertEvent,cursorAt} from '../dist/rhythm.js';
import {insertVoicing,pendingHandNotes} from '../dist/voicings.js';
import {playbackPlan} from '../dist/playback-state.js';
const state={root:0,quality:'maj7',octave:3};
const setup=()=>{const s=freshSong(),p=s.phrases[0];p.clef='grand';return[s,p];};
const add=(p,s,at,length=1,staff=0,notes=[60,64,67])=>insertEvent(p,s,cursorAt(at,s,staff),notes.map(n=>spell(n)),length).id;

test('one chord offers close, open, drop-2, shell, rootless and two-hand versions without changing inputs',()=>{
 const before=structuredClone(state),versions=chordVersions(state);
 for(const prefix of ['close-','open-','drop2-','shell-','rootless-','two-hand-'])assert.ok(versions.some(v=>v.id.startsWith(prefix)),prefix);
 assert.deepEqual(state,before);assert.ok(versions.every(v=>v.label==='Cmaj7'));
 const close=versions.filter(v=>v.id.startsWith('close-')||v.id.startsWith('open-')||v.id.startsWith('drop2-'));
 for(const v of close)assert.deepEqual([...new Set(v.notes.map(n=>midi(n)%12))].sort((a,b)=>a-b),[0,4,7,11]);
});

test('all supported chord types and piano registers produce safe, distinct suggestions',()=>{
 for(const octave of [2,3,5])for(const root of [0,1,6,11])for(const [quality] of CHORD_CHOICES){
  const versions=chordVersions({...state,root,quality,octave},'Db');assert.ok(versions.length>0);
  for(const v of versions)assert.ok(v.notes.every(n=>midi(n)>=21&&midi(n)<=108));
 }
 assert.ok(!chordVersions({...state,quality:'sus4'}).some(v=>v.id.startsWith('shell-')||v.id.startsWith('rootless-')));
});

test('cycling keeps arbitrary edits for each version, wraps both ways and resets to the starting version',()=>{
 const session=makeExplorer(state),base=structuredClone(explorerDraft(session)),custom=[...base.notes,spell(54),spell(74)];
 editExplorer(session,custom,undefined,'My colour chord');cycleExplorer(session,1);const next=structuredClone(explorerDraft(session));
 cycleExplorer(session,-1);assert.deepEqual(explorerDraft(session).notes,custom);assert.equal(explorerDraft(session).label,'My colour chord');assert.equal(explorerDraft(session).custom,true);
 resetExplorer(session);assert.deepEqual(explorerDraft(session),base);cycleExplorer(session,1);assert.deepEqual(explorerDraft(session),next);
 session.index=0;cycleExplorer(session,-1);assert.equal(session.index,session.versions.length-1);cycleExplorer(session,1);assert.equal(session.index,0);
});

test('plain colour tones add and remove freely, with the appropriate seventh for the chord type',()=>{
 assert.deepEqual(COLOUR_TONES.map(t=>t[0]),['4','7','9','11','13']);
 for(const [quality,seventh] of [['',59],['maj7',59],['m',58],['7',58],['dim7',57]])assert.equal(midi(colourPitch({...state,quality},'7')),seventh);
 const session=makeExplorer({...state,quality:'m7'}),base=structuredClone(explorerDraft(session));
 for(const tone of ['4','9','11','13']){toggleExplorerColour(session,tone);assert.equal(colourPresent(explorerDraft(session).notes,session.state,tone),true);toggleExplorerColour(session,tone);assert.deepEqual(explorerDraft(session).notes,base.notes);}
 assert.equal(colourPresent(base.notes,session.state,'7'),true);toggleExplorerColour(session,'7');assert.equal(colourPresent(explorerDraft(session).notes,session.state,'7'),false);
 assert.equal(explorerDraft(session).label,'Cm7');
});

test('a selected or prepared chord remains its own first version and settings follow flat chord names',()=>{
 const notes=[spell(49,'Db'),spell(53),spell(60)],initial={notes,label:'D♭maj7'},settings=explorerSettings(initial.label,notes,'C'),session=makeExplorer(settings,'C',initial);
 assert.equal(settings.root,1);assert.equal(settings.quality,'maj7');assert.deepEqual(explorerDraft(session).notes,notes);
 explorerDraft(session).notes.pop();assert.equal(notes.length,3);assert.equal(session.versions[0].notes.length,3);
});

test('applying a custom chord changes only its pitches and label while preserving rhythm, lyrics and later music',()=>{
 const [s,p]=setup(),id=add(p,s,0,1),later=add(p,s,4,2),bass=add(p,s,0,2,1,[48]);p.events.find(e=>e.id===id).lyric='Keep me';
 const before=structuredClone(p),session=makeExplorer(state);editExplorer(session,[spell(61),spell(65),spell(71),spell(78)],undefined,'My chord');
 applyExploredChord(p,s,id,explorerDraft(session));
 const e=p.events.find(e=>e.id===id);assert.deepEqual(e.pitches.map(midi),[61,65,71,78]);assert.equal(e.duration,1);assert.equal(e.lyric,'Keep me');
 for(const keep of [later,bass])assert.deepEqual(p.events.find(e=>e.id===keep),before.events.find(e=>e.id===keep));
 assert.equal(p.chords.find(c=>c.bar===0&&c.beat===0).text,'My chord');validateSong(JSON.parse(JSON.stringify(s)));assert.ok(phraseSVG(p,s).length>100);
 assert.ok(playbackPlan(s,[p]).events.some(n=>n.pitches.some(p=>midi(p)===78)));
});

test('two-hand versions accept extra colour notes, insert with hands intact, and reject collisions atomically',()=>{
 const session=makeExplorer(state);session.index=session.versions.findIndex(v=>v.id==='two-hand-0');toggleExplorerColour(session,'11');const draft=explorerDraft(session);
 assert.ok(draft.hands.find(g=>g.staff===0).pitches.some(n=>midi(n)===65));
 const [s,p]=setup(),id=add(p,s,0),bass=add(p,s,0,2,1,[48]),before=structuredClone(p);
 assert.throws(()=>applyExploredChord(p,s,id,draft),/overlap/i);assert.deepEqual(p,before);
 p.events=p.events.filter(e=>e.id!==bass);applyExploredChord(p,s,id,draft);assert.ok(p.events.some(e=>e.staff===1));validateSong(s);
 const [newSong,newPhrase]=setup(),v={id:'try',name:'Try',chord:draft.label,reminder:'',notes:draft.hands.flatMap(g=>g.pitches.map(n=>({...n,hand:g.staff===1?'left':'right'})))};
 insertVoicing(newPhrase,newSong,cursorAt(0,newSong),1,v);validateSong(newSong);assert.equal(newPhrase.events.length,2);
});

test('replacing one tied segment safely detaches that sustain without changing its neighbours',()=>{
 const [s,p]=setup(),id=add(p,s,3,2),continuation=p.events.find(e=>e.tieFrom),before=structuredClone(continuation),draft=explorerDraft(makeExplorer(state));
 applyExploredChord(p,s,id,draft);const kept=p.events.find(e=>e.id===continuation.id);
 assert.deepEqual(kept.pitches,before.pitches);assert.equal(kept.duration,before.duration);assert.equal(kept.tieFrom,false);assert.equal(kept.tieTo,false);assert.equal(kept.tieGroup,undefined);validateSong(s);
});

test('full major chords include the tonic octave and two hands gives root/fifth below a triad',()=>{
 const versions=chordVersions({...state,quality:''}),full=versions.find(v=>v.id==='close-0'),both=versions.find(v=>v.id==='two-hand-0');
 assert.deepEqual(full.notes.map(midi),[48,52,55,60]);assert.deepEqual(both.hands.find(g=>g.staff===1).pitches.map(midi),[36,43]);assert.deepEqual(both.hands.find(g=>g.staff===0).pitches.map(midi),[48,52,55]);
 const seventh=chordVersions(state).find(v=>v.id==='close-0');assert.ok(seventh.notes.some(n=>midi(n)===59));
});

test('family and inversion filters preserve customised versions and rootless ninth highlighting across registers',()=>{
 const session=makeExplorer({...state,family:'rootless'});assert.ok(session.versions.every(v=>v.family==='rootless'&&!v.inversion));
 const base=explorerDraft(session);editExplorer(session,[...base.notes,spell(78)],base.hands,'My rootless chord');
 filterExplorer(session,'full',false);assert.ok(session.versions.every(v=>v.family==='full'&&!v.inversion));
 filterExplorer(session,'rootless',true);assert.ok(session.versions.length>1);assert.equal(explorerDraft(session).label,'My rootless chord');
 for(const version of session.versions)assert.equal(colourPresent(version.notes,state,'9'),true);
 assert.equal(colourPresent([spell(63,'Eb')],state,'9'),false);
});

test('two-hand routing preserves a single clef by default and fills both staves at the selected beat when requested',()=>{
 const draft=chordVersions({...state,quality:''}).find(v=>v.id==='two-hand-0');
 for(const clef of ['treble','bass']){
  const [s,p]=setup();p.clef=clef;const id=add(p,s,1,1,0),single=routeExplorerDraft(draft,clef,0,false);
  assert.equal(single.hands,undefined);applyExploredChord(p,s,id,single);assert.equal(p.clef,clef);assert.ok(p.events.every(e=>e.staff===0));
  const dual=routeExplorerDraft(draft,clef,0,true);applyExploredChord(p,s,id,dual);assert.equal(p.clef,'grand');assert.deepEqual(p.events.map(e=>[e.bar,e.beat,e.duration]),[[0,1,1],[0,1,1]]);assert.deepEqual(p.events.map(e=>e.staff).sort(),[0,1]);validateSong(s);
 }
 assert.ok(routeExplorerDraft(draft,'grand').hands);
});

test('88-key overview exposes every chromatic pitch and marks chosen white and black keys anywhere on the instrument',()=>{
 const html=pianoOverview([21,61,108]),keys=[...html.matchAll(/data-overview-key="(\d+)"/g)].map(m=>Number(m[1]));
 assert.equal(keys.length,88);assert.equal(new Set(keys).size,88);assert.deepEqual([...keys].sort((a,b)=>a-b),Array.from({length:88},(_,i)=>i+21));
 for(const pitch of [21,61,108])assert.match(html,new RegExp('class="[^"]*chosen[^"]*" data-overview-key="'+pitch+'"'));
});

test('the 88-key overview uses a softer resting Middle C and retains its chosen state',()=>{
 const middle=html=>html.match(/<rect[^>]*data-overview-key="60"[^>]*>/)[0];
 assert.match(middle(pianoOverview()),/fill="#d0e1e1"/);
 assert.doesNotMatch(middle(pianoOverview()),/chosen/);
 assert.match(middle(pianoOverview([60])),/class="[^"]*overview-middle-c chosen"/);
});

test('adding a two-hand voicing from a bass-only cursor preserves its right-hand notes when adding the second stave',()=>{
 const [s,p]=setup();p.clef='bass';const draft=chordVersions({...state,quality:''}).find(v=>v.id==='two-hand-0'),notes=pendingHandNotes(draft.notes,draft.hands,'bass');
 assert.deepEqual(notes.filter(n=>n.hand==='right').map(midi),[48,52,55]);assert.deepEqual(notes.filter(n=>n.hand==='left').map(midi),[36,43]);
 insertVoicing(p,s,cursorAt(1,s),1,{id:'both',name:'C',chord:'C',reminder:'',notes});assert.equal(p.clef,'grand');assert.deepEqual(p.events.map(e=>[e.beat,e.staff]),[[1,0],[1,1]]);validateSong(s);
 assert.ok(pendingHandNotes(draft.notes,undefined,'bass').every(n=>n.hand==='left'));
});

test('Previous and Next cycle registers with separate editable drafts and Reset returns to the starting octave and first shape',()=>{
 const session=makeExplorer({...state,family:'two-hand',octave:4}),original=structuredClone(explorerDraft(session));assert.equal(original.octave,4);
 const next=cycleExplorer(session,1);assert.equal(next.octave,5);assert.deepEqual(next.notes.map(midi),original.notes.map(n=>midi(n)+12));
 editExplorer(session,[...next.notes,spell(99)],next.hands,'Edited');cycleExplorer(session,-1);assert.equal(explorerDraft(session).octave,4);cycleExplorer(session,1);assert.equal(explorerDraft(session).label,'Edited');
 const reset=resetExplorer(session);assert.deepEqual(reset,original);assert.equal(session.state.octave,4);
 const lower=cycleExplorer(session,-1);assert.equal(lower.octave,3);assert.deepEqual(lower.notes.map(midi),original.notes.map(n=>midi(n)-12));
});

test('existing chosen notes transpose coherently when browsing octaves and reset restores the original notes',()=>{
 const notes=[spell(61,'Db'),spell(65),spell(68)],session=makeExplorer({...state,root:1,quality:'',octave:4},'Db',{notes,label:'D♭'}),original=structuredClone(explorerDraft(session));
 assert.equal(original.name,'Your chord');assert.equal(original.octave,4);const next=cycleExplorer(session,1);assert.equal(next.octave,5);assert.deepEqual(next.notes.map(midi),notes.map(n=>midi(n)+12));assert.deepEqual(resetExplorer(session).notes,notes);
});

test('shell suggestions contain root, third and seventh and fill both hands at one position',()=>{
 for(const [quality,pcs] of [['',[0,4,11]],['m',[0,3,10]],['7',[0,4,10]],['maj7',[0,4,11]],['dim7',[0,3,9]]]){
  const draft=chordVersions({...state,quality}).find(v=>v.id==='shell-0');assert.deepEqual(draft.notes.map(n=>midi(n)%12),pcs);
  assert.equal(draft.hands.find(g=>g.staff===1).pitches.length,1);assert.equal(draft.hands.find(g=>g.staff===0).pitches.length,2);
  const [s,p]=setup(),id=add(p,s,1),both=placeExplorerDraft(draft,'both');applyExploredChord(p,s,id,both);
  assert.deepEqual(p.events.map(e=>[e.beat,e.staff]).sort((a,b)=>a[1]-b[1]),[[1,0],[1,1]]);validateSong(s);
 }
});

test('hand placement remains independent of register, adds the required stave, and preserves existing music',()=>{
 for(const octave of [2,3,4,5])for(const clef of ['treble','bass'])for(const placement of ['right','left','both']){
  const draft=chordVersions({...state,quality:'',octave}).find(v=>v.id==='two-hand-0'),before=structuredClone(draft),placed=placeExplorerDraft(draft,placement);
  assert.deepEqual(placed.notes,draft.notes);assert.deepEqual(draft,before);
  const s=freshSong(),p=s.phrases[0];p.clef=clef;const id=add(p,s,1),later=add(p,s,3),keep=structuredClone(p.events.find(e=>e.id===later));
  applyExploredChord(p,s,id,placed);assert.equal(p.clef,placement==='both'||placement==='left'&&clef==='treble'||placement==='right'&&clef==='bass'?'grand':clef);
  const unchanged=p.events.find(e=>e.id===later);assert.deepEqual(unchanged.pitches,keep.pitches);assert.equal(unchanged.beat,keep.beat);
  const applied=p.events.filter(e=>e.beat===1);assert.equal(applied.length,placement==='both'?2:1);assert.deepEqual(applied.flatMap(e=>e.pitches.map(midi)).sort((a,b)=>a-b),draft.notes.map(midi));validateSong(s);
 }
});

test('compact builder offers only major/minor triads at different octaves, ignoring advanced voicings',async()=>{
 const {makeCompactExplorer}=await import('../dist/chord-explorer.js');
 for(const [quality,expected] of [['maj7',[0,4,7]],['m9',[0,3,7]]]){
  const session=makeCompactExplorer({...state,quality,includeInversions:true,family:'rootless',inversion:2});
  assert.equal(session.state.includeInversions,false);assert.equal(session.versions.length,4);
  for(const version of session.versions){assert.equal(version.inversion,0);assert.deepEqual(version.notes.map(n=>midi(n)%12),expected);}
  const before=explorerDraft(session).notes.map(midi);cycleExplorer(session,1);assert.deepEqual(explorerDraft(session).notes.map(midi),before.map(n=>n+12));
 }
});
test('compact builder opens the exact selected chord, then replaces it in place after changing quality',async()=>{
 const {makeCompactExplorer}=await import('../dist/chord-explorer.js'),[s,p]=setup(),notes=[64,67,72].map(n=>spell(n));
 const id=add(p,s,1,2,0,[64,67,72]),following=add(p,s,3,1,0,[74]);
 const initial=makeCompactExplorer({...state,quality:'',octave:4},'C',{notes,label:'C/E'});
 assert.deepEqual(explorerDraft(initial).notes,notes);assert.equal(explorerDraft(initial).label,'C/E');
 const updated=makeCompactExplorer({...initial.state,quality:'m'});
 applyExploredChord(p,s,id,explorerDraft(updated));
 const edited=p.events.find(e=>e.id===id);assert.deepEqual(edited.pitches.map(midi),[60,63,67]);assert.equal(edited.beat,1);assert.equal(edited.duration,2);
 assert.equal(p.events.find(e=>e.id===following).beat,3);validateSong(s);
});
