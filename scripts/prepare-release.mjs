import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync,copyFileSync} from 'node:fs';
import {join,relative} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

// Keep file actions in the correct places in the published HTML. Applying
// these changes again to an already built page must be a no-op.
export function prepareSongActionsMarkup(html){
 // Remove obsolete text actions from older source shells.
 html=html.replace(/<button id="open-btn">(?:Open a saved song|Upload file)<\/button>/,'').replace(/<button id="save-btn">(?:Save a copy|Download file)<\/button>/,'');
 if(!html.includes('id="delete-song-btn"'))html=html.replace(/(<button id="new-btn"[^>]*><\/button>)/,'$1<button id="delete-song-btn" type="button" class="icon-button" data-icon="trash" aria-label="Delete song" title="Delete song" disabled></button>');
 if(!html.includes('id="open-btn"'))html=html.replace(/(<button id="delete-song-btn"[^>]*><\/button>)/,'$1<button id="open-btn" type="button" class="icon-button" data-icon="upload" aria-label="Upload file" title="Upload file"></button><button id="save-btn" type="button" class="icon-button" data-icon="download" aria-label="Download file" title="Download file"></button>');
 if(!html.includes('id="manage-upload-btn"'))html=html.replace(/(<dialog id="songs-dialog"><div class="dialog-heading"><h2>Saved songs<\/h2>)/,'$1<button id="manage-upload-btn" type="button" class="icon-button" data-icon="upload" aria-label="Upload file" title="Upload file"></button>');
 const oldPDF='<button id="pdf-btn" data-expanded>Export PDF</button>';
 if(html.includes(oldPDF)&&html.includes('<button id="layout-tidy">'))html=html.replace(oldPDF,'').replace(/(<button id="layout-tidy"[^>]*>[\s\S]*?<\/button>)/,'$1<button id="pdf-btn" type="button" aria-label="Export to PDF" title="Export to PDF">PDF</button>');
 return html.replace('Save a copy includes your voicings','Download file includes your voicings').replace('Save a copy and Open a saved song move music between devices.','Download file and Upload file move music between devices.').replace('Use Save a copy to transfer an editable song','Use Download file to transfer an editable song');
}

// Keep the deployable page free of obsolete controls. The original source
// shell is also used for development, so make this build transform idempotent.
export function prepareStartupMarkup(html){
 html=prepareSongActionsMarkup(html);
 html=html.replace(/<div class="tempo-compact">[\s\S]*?<\/div>/g,'');
 // The shared transport uses actual DOM/tab order: Loop, Return, Play.
 html=html.replace(/(<button id="return-start"[^>]*>[\s\S]*?<\/button>)(\s*)(<button id="loop-btn"[^>]*>[\s\S]*?<\/button>)/,'$3$2$1');
 if(!html.includes('<script type="module" src="app.js"></script>')||html.includes('id="app-startup-style"'))return html;
 const style=`<style id="app-startup-style">
body[data-app-startup]>:not(#app-startup-status){visibility:hidden!important;opacity:0!important;pointer-events:none!important}
#app-startup-status{position:fixed;inset:0;z-index:10000;display:grid;place-content:center;gap:12px;padding:24px;text-align:center;background:#f7f8f5;color:#2d6555;font:16px/1.5 Georgia,"Times New Roman",serif}
body:not([data-app-startup])>#app-startup-status,#app-startup-retry[hidden]{display:none!important}
#app-startup-status a{color:inherit;text-decoration:underline}
</style><noscript><style>#app-startup-message{display:none}</style></noscript>`;
 const status=`<div id="app-startup-status" role="status" aria-live="polite"><span id="app-startup-message">Opening Music Phrasebook…</span><span id="app-startup-retry" hidden>Taking longer than expected. <a href="">Refresh page</a> if needed.</span><noscript>Enable JavaScript and refresh the page to open Music Phrasebook.</noscript></div>
<script id="app-startup-watch">window.setTimeout(function(){var retry=document.getElementById('app-startup-retry');if(retry)retry.hidden=false;},12000);</script>`;
 return html.replace('<head>','<head>'+style).replace('<body>','<body data-app-startup>'+status);
}

// Every deployment gets a content fingerprint, even without a package version bump.
export function prepareRelease(root){
 const directory=join(root,'dist'),indexPath=join(directory,'index.html');
 copyFileSync(join(root,'LICENSE.txt'),join(directory,'licence.txt'));
 const {version:label}=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
 const index=prepareStartupMarkup(readFileSync(indexPath,'utf8').replace(/<meta name="app-release" content="[^"]*">/g,''));
 const paths=[];
 function visit(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory())visit(path);else if(entry.isFile()&&path!==join(directory,'release.json'))paths.push(path);}}
 visit(directory);
 const hash=createHash('sha256').update(label+'\0');
 for(const path of paths.sort()){hash.update(relative(directory,path).replaceAll('\\','/')+'\0');hash.update(path===indexPath?index:readFileSync(path));hash.update('\0');}
 const version=hash.digest('hex');
 writeFileSync(indexPath,index.replace('<head>',`<head><meta name="app-release" content="${version}">`));
 writeFileSync(join(directory,'release.json'),JSON.stringify({version,label})+'\n');
 return {version,label};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const release=prepareRelease(fileURLToPath(new URL('../',import.meta.url)));console.log(`Prepared Music Phrasebook ${release.label}`);
}
