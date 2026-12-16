import {esc} from './music.js';
// One optical grid, one line weight; musical signs follow engraved notation.
// Solid shapes are conventional noteheads, repeat dots and transport signs.
const dot=(x,y,r=1.15)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
const note=(x,y)=>`<ellipse cx="${x}" cy="${y}" rx="3.1" ry="1.85" transform="rotate(-20 ${x} ${y})" fill="currentColor" stroke="none"/>`;
const paths={
 restart:'<path d="M5 5v14"/><path d="M19 5 8 12l11 7z"/>',
 // A speech bubble containing a single typographic apostrophe for lyrics.
 lyrics:'<path d="M4 4.5h16v12H10l-5 4v-4H4z"/><path d="M11 7h3v2.4c0 1.8-1 3.2-2.7 4.1l-.7-1.1c1-.6 1.5-1.3 1.5-2H11z" fill="currentColor" stroke="none"/>',
 beats:'<path d="M6 3v18M12 3v18M18 3v18" stroke-dasharray="3 3"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9 8a3 3 0 0 1 6 1c0 2-3 2-3 4"/>'+dot(12,17,.8),
 muted:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6"/>',
 sound:'<path d="M3 9h4l5-4v14l-5-4H3zM15 8a5 5 0 0 1 0 8M18 5a9 9 0 0 1 0 14"/>',
 tempo:'<path d="M9 3h6l6 18H3zM12 18l5-13M10 18h4"/>',
 keyboard:'<rect x="3" y="6" width="18" height="12"/><path d="M6 10h1m3 0h1m3 0h1m3 0h1M6 13h1m3 0h1m3 0h1m3 0h1M8 16h8"/>',
 spacing:'<ellipse cx="5.4" cy="11.2" rx="3.3" ry="2.25" transform="rotate(-20 5.4 11.2)" fill="currentColor" stroke="none"/><ellipse cx="17.6" cy="11.2" rx="3.3" ry="2.25" transform="rotate(-20 17.6 11.2)" fill="currentColor" stroke="none"/><path d="M8.2 10.5V2.5M20.4 10.5V2.5" stroke-width="1.3"/><path d="M3 19h18M6.5 15.5 3 19l3.5 3.5m11-7L21 19l-3.5 3.5"/>',
 multi:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5M8 12l3 3 5-6"/>',
 tie:note(5,8)+note(19,8)+'<path d="M3 12c4 7 14 7 18 0-5 5-13 5-18 0Z" fill="currentColor" stroke="none"/>',
 triplet:'<path d="M3 15v-5h5m8 0h5v5"/><text x="12" y="14" text-anchor="middle" fill="currentColor" stroke="none" font-size="12" font-family="Georgia,serif">3</text>',
 duplicate:'<path d="M8 8H3V3h13v5M3 8v8h5"/><rect x="8" y="8" width="13" height="13"/><path d="M11 14.5h7m-3.5-3.5v7"/>',
 paste:'<path d="M8 5H5v16h14V5h-3M8 3h8v5H8zM8 12h8M8 16h6"/>',
 folder:'<path d="M3 6h7l2 3h9v11H3z"/>',
 new:'<path d="M13 3H5v18h14V9zM13 3v6h6M8 14.5h8M12 11v7"/>',
 save:'<path d="M4 3h13l3 3v15H4zM8 3v6h8V3M8 21v-8h8v8"/>',
 more:dot(5,12,1.3)+dot(12,12,1.3)+dot(19,12,1.3),
 plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
 play:'<path d="M8 5 19 12 8 19z"/>',stop:'<rect x="6" y="6" width="12" height="12"/>',
 'bar-repeat':'<path d="M12 3v18"/><path d="M16 3v18" stroke-width="3"/>'+dot(7.5,9,1.3)+dot(7.5,15,1.3),
 repeat:'<path d="M3 10V6h17m-4-4 4 4-4 4M21 14v4H4m4-4-4 4 4 4"/>',
 pen:'<path d="m4 20 1-5L16 4l4 4L9 19zM14 6l4 4"/>',
 section:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4M9 8l6 4-6 4z"/>',
 select:'<path d="M5 3l14 10-7 1-3 7z"/>',
 erase:'<path d="m3 13 10-10 8 8-10 10H7zM7 9l8 8M11 21h10"/>',
 undo:'<path d="M8 5 3 10l5 5M3 10h11a6 6 0 0 1 0 12" transform="translate(0 -1)"/>',
 redo:'<path d="m16 5 5 5-5 5M21 10H10a6 6 0 0 0 0 12" transform="translate(0 -1)"/>',
 piano:'<rect x="3" y="5" width="18" height="14"/><path d="M9 5v14m6-14v14"/><path d="M7.5 5h3v8h-3zm6 0h3v8h-3z" fill="currentColor" stroke="none"/>',
 // A five-line stave with barlines and a hanging whole-measure rest.
 'add-phrase':'<path d="M3 5h18M3 8.5h18M3 12h18M3 15.5h18M3 19h18" stroke-width="1"/><path d="M3 5v14M21 5v14"/><rect x="9" y="8.5" width="6" height="3" fill="currentColor" stroke="none"/>',
 'reorder-phrases':'<path d="M3 7h10M3 12h10M3 17h10M17 8V3m-3 3 3-3 3 3M17 16v5m-3-3 3 3 3-3"/>',
 'drag-handle':'<path d="M5 8h14M5 12h14M5 16h14"/>',
 'page-heading':'<rect x="4" y="3" width="16" height="18"/><path d="M7 7h10M7 10h6" stroke-width="1.8"/><path d="M7 14h10M7 17h10" stroke-opacity=".5"/>',
 'text-box':'<rect x="3" y="5" width="18" height="14"/><path d="m6 15 3-7 3 7M7 12.5h4M14.5 9h3.5m-3.5 3.5h3.5m-3.5 3.5h3.5"/>',
 text:'<path d="M4 6h16M4 10h12M4 14h16M4 18h10"/>',
 eye:'<path d="M2 12Q12-2 22 12 12 26 2 12z"/><circle cx="12" cy="12" r="3"/>',
 staff:'<path d="M3 4h18M3 8h18M3 12h18M3 16h18M3 20h18" stroke-width=".8"/>'+note(11,16)+'<path d="M13.7 15.5V5" stroke-width="1.15"/>',
 settings:'<path d="M5 3v5m0 4v9M12 3v10m0 4v4M19 3v3m0 4v11"/><path d="M2 8h6v4H2zm7 5h6v4H9zm7-7h6v4h-6z"/>',
 page:'<rect x="5" y="3" width="14" height="18"/><path d="M8 8h8M8 12h8M8 16h5"/>',
 music:note(6,18)+note(17.6,15.5)+'<path d="M8.7 17.4V5.5l11.6-2.5v12" stroke-width="1.15"/><path d="M8.7 5.5 20.3 3v3L8.7 8.5Z" fill="currentColor" stroke="none"/>',
 position:'<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
 next:'<path d="M5 5 16 12 5 19zM19 5v14"/>',
 up:'<path d="m6 14 6-6 6 6"/>',down:'<path d="m6 10 6 6 6-6"/>',
 trash:'<path d="M3 6h18M9 6V3h6v3M5.5 6l1 15h11l1-15M10 10v7m4-7v7"/>',
 copy:'<rect x="8" y="8" width="13" height="13"/><path d="M16 8V3H3v13h5"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
 tidy:'<path d="M4 4h16v4H4zM4 11h16v4H4zM4 18h16v3H4z"/>'
};
export function icon(name){return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${paths[name]||paths.more}</svg>`;}
export function iconButton(id,name,label,attrs=''){return `<button ${id?`id="${id}"`:''} class="icon-button" data-icon="${name}" aria-label="${esc(label)}" title="${esc(label)}" ${attrs}>${icon(name)}</button>`;}
export function hydrateIcons(root=document){root.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);el.classList.add('icon-button');});}
