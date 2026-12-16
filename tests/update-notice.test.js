import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createUpdateCheck,mountUpdateNotice} from '../dist/update-notice.js';
const current='a'.repeat(64),next='b'.repeat(64),latest='c'.repeat(64);
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('release checks ignore current, malformed and unavailable releases, then recover',async()=>{
 let release={version:current};const notifications=[];
 const checker=createUpdateCheck({current,readRelease:async()=>{if(release instanceof Error)throw release;return release;},onUpdate:v=>notifications.push(v)});
 for(const value of [{version:current},{version:'not a release'},null,new Error('offline')]){release=value;await checker.check();}
 assert.deepEqual(notifications,[]);release={version:next};await checker.check();assert.deepEqual(notifications,[next]);
});
test('Later dismisses only that release and overlapping checks never duplicate the notice',async()=>{
 let resolve,reads=0;const notifications=[];
 const checker=createUpdateCheck({current,readRelease:()=>{reads++;return new Promise(r=>resolve=r);},onUpdate:v=>notifications.push(v)});
 const pending=checker.check();await checker.check();assert.equal(reads,1);resolve({version:next});await pending;
 checker.dismiss();const same=checker.check();resolve({version:next});await same;assert.deepEqual(notifications,[next]);
 const newer=checker.check();resolve({version:latest});await newer;assert.deepEqual(notifications,[next,latest]);
 checker.dispose();await checker.check();assert.equal(reads,3);
});

function fixture(beforeReload){
 const target=()=>{const events=new Map();return {hidden:true,disabled:false,textContent:'',addEventListener:(type,fn)=>events.set(type,fn),removeEventListener:type=>events.delete(type),fire:async type=>events.get(type)?.()};};
 const notice=target(),message=target(),refresh=target(),later=target(),doc=target(),win=target();
 const elements={'#update-notice':notice,'#update-message':message,'#update-refresh':refresh,'#update-later':later,'meta[name="app-release"]':{content:current}};
 doc.querySelector=selector=>elements[selector];doc.visibilityState='visible';
 let tick,reloads=0,reads=0,release={version:next};win.setInterval=fn=>(tick=fn,1);win.clearInterval=()=>tick=null;
 const dispose=mountUpdateNotice({document:doc,window:win,beforeReload,reload:()=>reloads++,readRelease:async()=>{reads++;return release;}});
 return {notice,message,refresh,later,doc,win,dispose,tick:()=>tick?.(),reloads:()=>reloads,reads:()=>reads,setRelease:value=>release=value};
}
test('Refresh waits for a successful save, and errors leave the page and notebook intact',async()=>{
 let result='Stop playback before refreshing.',saves=0;
 const h=fixture(()=>{saves++;if(result instanceof Error)throw result;return result;});await settle();assert.equal(h.notice.hidden,false);
 await h.refresh.fire('click');assert.equal(h.reloads(),0);assert.equal(h.message.textContent,result);
 result=false;await h.refresh.fire('click');assert.equal(h.reloads(),0);assert.match(h.message.textContent,/Download file/);
 result=new Error('storage full');await h.refresh.fire('click');assert.equal(h.reloads(),0);assert.equal(h.refresh.disabled,false);
 result=true;await h.refresh.fire('click');assert.equal(h.reloads(),1);assert.equal(saves,4);h.dispose();
});
test('automatic checks and Later never reload; returning online or to the tab checks again',async()=>{
 const h=fixture(()=>true);await settle();assert.equal(h.reads(),1);assert.equal(h.reloads(),0);
 await h.later.fire('click');assert.equal(h.notice.hidden,true);h.tick();await settle();assert.equal(h.notice.hidden,true);
 h.doc.visibilityState='hidden';h.tick();await h.doc.fire('visibilitychange');assert.equal(h.reads(),2);
 h.setRelease({version:latest});h.doc.visibilityState='visible';await h.doc.fire('visibilitychange');await settle();assert.equal(h.notice.hidden,false);
 await h.win.fire('online');await settle();await h.win.fire('pageshow');await settle();assert.equal(h.reads(),5);assert.equal(h.reloads(),0);h.dispose();
 h.tick();await h.win.fire('online');await settle();assert.equal(h.reads(),5);
});
