// Keep exact saved tempos until the player chooses a speed change.
export function stepTempo(tempo,direction){return Math.max(20,Math.min(300,Number(tempo)+Math.sign(direction)*5));}
export function tempoDescription(tempo){
 if(tempo<50)return 'Very slow';
 if(tempo<80)return 'Slow';
 if(tempo<110)return 'Steady';
 if(tempo<150)return 'Lively';
 if(tempo<200)return 'Fast';
 return 'Very fast';
}
