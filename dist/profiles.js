import {uid} from './music.js';
const FORMAT='music-phrasebook-profiles';
export function emptyNotebook(){return {songs:{},active:null,voicings:[],uiVersion:2,unifiedVersion:1};}
export function prepareProfiles(saved){
 if(saved?.format===FORMAT){
  if(saved.version!==1||!saved.profiles||typeof saved.profiles!=='object'||Array.isArray(saved.profiles))throw Error('Invalid local user collection.');
  const state=structuredClone(saved),users=Object.values(state.profiles);
  if(state.removedProfiles!=null&&(!Array.isArray(state.removedProfiles)||state.removedProfiles.some(id=>typeof id!=='string')))throw Error('Invalid removed user list.');
  if(!users.length||users.length>50||users.some(p=>!p||typeof p.id!=='string'||!/^[-a-zA-Z0-9_]{1,100}$/.test(p.id)||state.profiles[p.id]!==p||typeof p.name!=='string'||!p.name.trim()||p.name.length>60||!p.notebook||!p.notebook.songs||typeof p.notebook.songs!=='object'||Array.isArray(p.notebook.songs)))throw Error('Invalid local user collection.');
  for(const id of state.removedProfiles||[])delete state.profiles[id];
  if(!Object.keys(state.profiles).length){const id=uid();state.profiles[id]={id,name:'My notebook',notebook:emptyNotebook()};}
  if(!state.profiles[state.activeProfile])state.activeProfile=Object.keys(state.profiles)[0];return state;
 }
 if(saved!=null&&(!saved.songs||typeof saved.songs!=='object'||Array.isArray(saved.songs)))throw Error('Invalid saved notebook.');
 const id=uid(),notebook=saved&&typeof saved.songs==='object'&&!Array.isArray(saved.songs)?structuredClone(saved):{songs:{},active:null,voicings:[]};
 return {format:FORMAT,version:1,activeProfile:id,profiles:{[id]:{id,name:'My notebook',notebook}}};
}
export function activeProfile(state){return state.profiles[state.activeProfile];}
// The initial automatic notebook has no chosen user name. Naming it preserves its music.
export function profileWelcome(state){
 const users=Object.values(state.profiles),current=activeProfile(state);
 const unnamed=users.length===1&&current.name==='My notebook'&&current.named!==true;
 return {greeting:unnamed?'Welcome!':'Welcome, '+current.name,unnamed,canSwitch:!unnamed,initial:unnamed?'':Array.from(current.name.trim())[0].toLocaleUpperCase(),users:users.map(({id,name})=>({id,name})),multiple:users.length>1};
}

function cleanName(state,name,except=null){
 const value=String(name).trim();if(!value||value.length>60)throw Error('Choose a user name of 1 to 60 characters.');
 if(Object.values(state.profiles).some(p=>p.id!==except&&p.name.toLocaleLowerCase()===value.toLocaleLowerCase()))throw Error('That user name already exists.');return value;
}
export function addProfile(state,name){
 if(Object.keys(state.profiles).length>=50)throw Error('This browser already has 50 users.');
 const value=cleanName(state,name),id=uid();state.profiles[id]={id,name:value,named:true,notebook:emptyNotebook()};return id;
}
export function renameProfile(state,id,name){if(!state.profiles[id])throw Error('Choose a user.');state.profiles[id].name=cleanName(state,name,id);state.profiles[id].named=true;}
// Persist the proposed switch before exposing its songs, so a failed write cannot lose a draft.
export function selectProfile(state,id,persist){
 if(!state.profiles[id])throw Error('Choose a user.');const before=state.activeProfile;state.activeProfile=id;
 try{persist(JSON.stringify(state));}catch(error){state.activeProfile=before;throw error;}return state.profiles[id].notebook;
}

// A second tab using another profile must not overwrite that profile's recent saves.
export function mergeOtherProfiles(state,latest){
 if(latest?.format!==FORMAT)return state;const incoming=prepareProfiles(latest),removed=[...new Set([...(state.removedProfiles||[]),...(incoming.removedProfiles||[])])];
 if(removed.includes(state.activeProfile))throw Error('This user was removed in another tab.');
 state.removedProfiles=removed;for(const id of removed)delete state.profiles[id];
 for(const [id,p]of Object.entries(incoming.profiles))if(id!==state.activeProfile&&!removed.includes(id))state.profiles[id]=structuredClone(p);return state;
}
export function removeProfile(state,id,persist){
 if(!state.profiles[id])throw Error('Choose a user.');
 const next=structuredClone(state);delete next.profiles[id];next.removedProfiles=[...new Set([...(next.removedProfiles||[]),id])];
 if(!Object.keys(next.profiles).length){const fresh=uid();next.profiles[fresh]={id:fresh,name:'My notebook',notebook:emptyNotebook()};}
 if(next.activeProfile===id)next.activeProfile=Object.keys(next.profiles)[0];
 persist(JSON.stringify(next));Object.assign(state,next);return state.profiles[state.activeProfile].notebook;
}
