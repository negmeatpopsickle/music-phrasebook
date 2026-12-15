import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareProfiles,activeProfile,profileWelcome,renameProfile,addProfile,selectProfile} from '../dist/profiles.js';
test('the first welcome names the existing notebook rather than abandoning its saved songs',()=>{
 const state=prepareProfiles({songs:{keep:{song:{title:'Keep this song'}}},active:'keep',voicings:[],draft:{title:'Draft'}});
 const id=state.activeProfile,book=structuredClone(activeProfile(state).notebook);
 assert.deepEqual(profileWelcome(state),{greeting:'Welcome!',unnamed:true,canSwitch:false,initial:'',users:[{id,name:'My notebook'}],multiple:false});
 renameProfile(state,id,'Robert');
 assert.deepEqual(activeProfile(state).notebook,book);
 assert.equal(state.activeProfile,id);
 assert.equal(profileWelcome(prepareProfiles(JSON.parse(JSON.stringify(state)))).greeting,'Welcome, Robert');
 assert.equal(profileWelcome(state).unnamed,false);assert.equal(profileWelcome(state).canSwitch,true);assert.equal(profileWelcome(state).initial,'R');
});
test('multiple named users have a switcher and retain separate saved songs',()=>{
 const state=prepareProfiles(null),first=state.activeProfile;renameProfile(state,first,'Robert');
 activeProfile(state).notebook.songs.keep={song:{title:'Robert song'}};
 const second=addProfile(state,'Anna');
 assert.deepEqual(profileWelcome(state).users,[{id:first,name:'Robert'},{id:second,name:'Anna'}]);
 assert.equal(profileWelcome(state).multiple,true);
 let saved;selectProfile(state,second,text=>saved=text);
 assert.equal(profileWelcome(state).greeting,'Welcome, Anna');assert.equal(profileWelcome(state).initial,'A');assert.deepEqual(activeProfile(state).notebook.songs,{});
 const restored=prepareProfiles(JSON.parse(saved));selectProfile(restored,first,()=>{});
 assert.equal(profileWelcome(restored).greeting,'Welcome, Robert');assert.ok(activeProfile(restored).notebook.songs.keep);
});
test('an explicitly chosen My notebook name is not mistaken for an anonymous user',()=>{
 const state=prepareProfiles(null);renameProfile(state,state.activeProfile,'My notebook');
 assert.equal(profileWelcome(state).greeting,'Welcome, My notebook');assert.equal(profileWelcome(state).unnamed,false);
});
