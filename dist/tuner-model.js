export const TUNINGS=[
 {id:'guitar',name:'Guitar · standard',notes:[40,45,50,55,59,64]},
 {id:'bass',name:'Bass · standard',notes:[28,33,38,43]},
 {id:'ukulele',name:'Ukulele · standard',notes:[67,60,64,69]},
 {id:'violin',name:'Violin / mandolin · standard',notes:[55,62,69,76]}
];
export const PITCH_NAMES=['C','C♯ / D♭','D','D♯ / E♭','E','F','F♯ / G♭','G','G♯ / A♭','A','A♯ / B♭','B'];
const displayNames=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
export const frequencyFor=n=>440*2**((n-69)/12);
export const noteName=n=>displayNames[((n%12)+12)%12]+(Math.floor(n/12)-1);
export const centsFrom=(frequency,note)=>1200*Math.log2(frequency/frequencyFor(note));
export function validTuning(notes){return Array.isArray(notes)&&notes.length>=1&&notes.length<=12&&notes.every(n=>Number.isInteger(n)&&n>=21&&n<=95);}
export function tuningState(saved){
 if(!validTuning(saved?.notes))return {preset:'guitar',notes:[...TUNINGS[0].notes]};
 const preset=TUNINGS.find(t=>t.id===saved?.preset),notes=validTuning(saved?.notes)?[...saved.notes]:[...TUNINGS[0].notes];
 return {preset:preset&&JSON.stringify(preset.notes)===JSON.stringify(notes)?preset.id:'custom',notes};
}
export function closestString(frequency,notes){
 if(!Number.isFinite(frequency)||frequency<=0||!notes.length)return null;
 return notes.reduce((best,n,index)=>Math.abs(centsFrom(frequency,n))<Math.abs(centsFrom(frequency,notes[best]))?index:best,0);
}
// Once YIN has found the fundamental, refine its period at the original sample
// rate so short periods in high custom tunings retain useful cents accuracy.
function refineFrequency(samples,rate,coarse){
 const period=rate/coarse,padding=Math.max(2,Math.floor(rate/12000)*2),low=Math.max(2,Math.floor(period-padding)),high=Math.min(samples.length-3,Math.ceil(period+padding)),window=Math.min(4096,samples.length-high-1);
 if(window<32||high<=low)return coarse;
 const difference=new Float64Array(high+2);
 for(let lag=low-1;lag<=high+1;lag++){let sum=0;for(let i=0;i<window;i++){const delta=samples[i]-samples[i+lag];sum+=delta*delta;}difference[lag]=sum;}
 let best=low;for(let lag=low+1;lag<=high;lag++)if(difference[lag]<difference[best])best=lag;
 const left=difference[best-1],centre=difference[best],right=difference[best+1],denominator=2*(2*centre-left-right),offset=denominator?(right-left)/denominator:0;
 return rate/(best+Math.max(-1,Math.min(1,offset)));
}
// YIN's cumulative normalized difference rejects silence and non-periodic noise.
// Downsampling keeps low-string detection practical on phones without an FFT
// picking a strong overtone instead of the fundamental.
export function detectPitch(samples,sampleRate){
 if(!Number.isFinite(sampleRate)||sampleRate<8000||samples.length<512)return null;
 const factor=Math.max(1,Math.floor(sampleRate/12000)),rate=sampleRate/factor,length=Math.floor(samples.length/factor),data=new Float32Array(length);
 let mean=0;for(let i=0;i<length;i++){let sum=0;for(let j=0;j<factor;j++)sum+=samples[i*factor+j];data[i]=sum/factor;mean+=data[i];}mean/=length;
 let power=0;for(let i=0;i<length;i++){data[i]-=mean;power+=data[i]*data[i];}if(Math.sqrt(power/length)<.006)return null;
 const window=Math.floor(length/2),maxLag=Math.min(window-1,Math.ceil(rate/24)),minLag=Math.max(2,Math.floor(rate/2100)),difference=new Float64Array(maxLag+1);let total=0;
 for(let lag=1;lag<=maxLag;lag++){
  let sum=0;for(let i=0;i<window;i++){const delta=data[i]-data[i+lag];sum+=delta*delta;}
  total+=sum;difference[lag]=total?sum*lag/total:1;
 }
 for(let lag=minLag;lag<maxLag;lag++)if(difference[lag]<.12){
  while(lag+1<maxLag&&difference[lag+1]<difference[lag])lag++;
  const left=difference[lag-1],centre=difference[lag],right=difference[lag+1],denominator=2*(2*centre-left-right),offset=denominator?(right-left)/denominator:0;
  const frequency=rate/(lag+Math.max(-1,Math.min(1,offset)));
  return frequency>=24&&frequency<=2100?{frequency:refineFrequency(samples,sampleRate,frequency),confidence:1-centre}:null;
 }
 return null;
}
