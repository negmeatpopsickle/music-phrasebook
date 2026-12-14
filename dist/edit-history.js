import {ensurePracticeLayout} from './practice-layout.js';
// Page formatting and the music have separate undo boundaries.
export function musicSnapshot(song){const {practiceLayout,...music}=song;return JSON.stringify(music);}
export function restoreMusic(song,snapshot){const restored=JSON.parse(snapshot);if(song.practiceLayout)restored.practiceLayout=structuredClone(song.practiceLayout);return restored;}
export function layoutSnapshot(song){return JSON.stringify(ensurePracticeLayout(song));}
export function restoreLayout(song,snapshot){
 song.practiceLayout=JSON.parse(snapshot);
 const layout=song.practiceLayout;
 // A music phrase created since this snapshot stays in the notebook, off page.
 for(const p of song.phrases)if(!layout.items.some(i=>i.phraseId===p.id)&&!layout.omitted.includes(p.id))layout.omitted.push(p.id);
 ensurePracticeLayout(song);return layout;
}
