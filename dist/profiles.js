import {uid} from './music.js';
const FORMAT='music-phrasebook-profiles';
export function emptyNotebook(){return {songs:{},active:null,voicings:[],uiVersion:2,unifiedVersion:1};}
export function prepareProfiles(saved){
 if(saved?.format===FORMAT){
  if(saved.version!==1||!saved.profiles||typeof saved.profiles!=='object'||Array.isArray(saved.profiles))throw Error('Invalid local user collection.');
  const state=structuredClone(saved),users=Object.values(state.profiles);
  if(!users.length||users.length>50||users.some(p=>!p||typeof p.id!=='string'||!/^[-a-zA-Z0-9_]{1,100}$/.test(p.id)||state.profiles[p.id]!==p||typeof p.name!=='string'||!p.name.trim()||p.name.length>60||!p.notebook||!p.notebook.songs||typeof p.notebook.songs!=='object'||Array.isArray(p.notebook.songs)))throw Error('Invalid local user collection.');
  if(!state.profiles[state.activeProfile])state.activeProfile=users[0].id;return state;
 }
 if(saved!=null&&(!saved.songs||typeof saved.songs!=='object'||Array.isArray(saved.songs)))throw Error('Invalid saved notebook.');
 const id=uid(),notebook=saved&&typeof saved.songs==='object'&&!Array.isArray(saved.songs)?structuredClone(saved):{songs:{},active:null,voicings:[]};
 return {format:FORMAT,version:1,activeProfile:id,profiles:{[id]:{id,name:'My notebook',notebook}}};
}
export function activeProfile(state){return state.profiles[state.activeProfile];}
function cleanName(state,name,except=null){
 const value=String(name).trim();if(!value||value.length>60)throw Error('Choose a user name of 1 to 60 characters.');
 if(Object.values(state.profiles).some(p=>p.id!==except&&p.name.toLocaleLowerCase()===value.toLocaleLowerCase()))throw Error('That user name already exists.');return value;
}
export function addProfile(state,name){
 if(Object.keys(state.profiles).length>=50)throw Error('This browser already has 50 users.');
 const value=cleanName(state,name),id=uid();state.profiles[id]={id,name:value,notebook:emptyNotebook()};return id;
}
export function renameProfile(state,id,name){if(!state.profiles[id])throw Error('Choose a user.');state.profiles[id].name=cleanName(state,name,id);}
// Persist the proposed switch before exposing its songs, so a failed write cannot lose a draft.
export function selectProfile(state,id,persist){
 if(!state.profiles[id])throw Error('Choose a user.');const before=state.activeProfile;state.activeProfile=id;
 try{persist(JSON.stringify(state));}catch(error){state.activeProfile=before;throw error;}return state.profiles[id].notebook;
}

// A second tab using another profile must not overwrite that profile's recent saves.
export function mergeOtherProfiles(state,latest){
 if(latest?.format!==FORMAT)return state;const incoming=prepareProfiles(latest);
 for(const [id,p]of Object.entries(incoming.profiles))if(id!==state.activeProfile)state.profiles[id]=structuredClone(p);return state;
}
