// Keep exact saved tempos until the player chooses a speed change.
export function stepTempo(tempo,direction){return Math.max(20,Math.min(300,Number(tempo)+Math.sign(direction)*5));}

// Beat position stays continuous when the rate changes. The initial audio lead
// remains fixed if the user changes tempo before the first note has sounded.
export function beatClock(tempo,origin=0){
 let anchorTime=origin,anchorBeat=0,bpm=tempo;
 const beatAt=time=>anchorBeat+(time-anchorTime)*bpm/60;
 return {
  beatAt,
  timeAt:beat=>anchorTime+(beat-anchorBeat)*60/bpm,
  setTempo(value,time){
   if(!Number.isFinite(value)||value<20||value>300)throw Error('Choose 20 to 300 BPM.');
   if(time>=anchorTime){anchorBeat=beatAt(time);anchorTime=time;}
   bpm=value;
  }
 };
}
