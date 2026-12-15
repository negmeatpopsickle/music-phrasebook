export function createTunerMicrophone({mediaDevices,AudioContext,onData,onState,requestFrame,cancelFrame}){
 let active=null,token=0;
 function clean(session){
  if(!session)return;if(session.frame!=null)cancelFrame(session.frame);
  for(const track of session.stream?.getTracks()||[])track.stop();
  session.source?.disconnect();session.analyser?.disconnect();
  if(session.context?.state!=='closed')try{Promise.resolve(session.context?.close()).catch(()=>{});}catch{}
 }
 function stop(message='Microphone off'){
  token++;const previous=active;active=null;clean(previous);onState('stopped',message);
 }
 async function start(){
  if(active)return false;
  if(!mediaDevices?.getUserMedia||!AudioContext){onState('error','This browser cannot use the microphone here. Open the tuner over HTTPS in Chrome, Safari or Firefox.');return false;}
  const id=++token,session={frame:null,stream:null,source:null,analyser:null,context:null};active=session;onState('starting','Allow microphone access to start tuning.');
  try{
   session.context=new AudioContext();await session.context.resume();
   if(id!==token)return false;
   const stream=await mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
   if(id!==token){for(const track of stream.getTracks())track.stop();return false;}
   session.stream=stream;session.source=session.context.createMediaStreamSource(stream);session.analyser=session.context.createAnalyser();session.analyser.fftSize=8192;session.analyser.smoothingTimeConstant=0;session.source.connect(session.analyser);
   for(const track of stream.getTracks())track.addEventListener?.('ended',()=>{if(active===session)stop('Microphone disconnected. Press Start to try again.');},{once:true});
   const samples=new Float32Array(session.analyser.fftSize);let last=-Infinity;
   const frame=time=>{
    if(active!==session||id!==token)return;
    if(time-last>=50){last=time;session.analyser.getFloatTimeDomainData(samples);onData(samples,session.context.sampleRate);}
    session.frame=requestFrame(frame);
   };
   onState('listening','Listening');session.frame=requestFrame(frame);return true;
  }catch(error){
   if(id!==token)return false;active=null;clean(session);
   const message=['NotAllowedError','PermissionDeniedError'].includes(error.name)?'Microphone access was not allowed. Enable it in your browser’s site settings, then press Start again.':error.name==='NotFoundError'?'No microphone was found. Connect one and try again.':'The microphone could not start. Check that it is available, then try again.';
   onState('error',message);return false;
  }
 }
 return {start,stop,running:()=>active!==null};
}
