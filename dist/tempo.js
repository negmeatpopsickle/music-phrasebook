// Keep exact saved tempos until the player chooses a speed change.
export function stepTempo(tempo,direction){return Math.max(20,Math.min(300,Number(tempo)+Math.sign(direction)*5));}
