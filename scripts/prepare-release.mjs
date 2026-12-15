import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync,copyFileSync} from 'node:fs';
import {join,relative} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

// Every deployment gets a content fingerprint, even without a package version bump.
export function prepareRelease(root){
 const directory=join(root,'dist'),indexPath=join(directory,'index.html');
 copyFileSync(join(root,'LICENSE.txt'),join(directory,'licence.txt'));
 const {version:label}=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
 const index=readFileSync(indexPath,'utf8').replace(/<meta name="app-release" content="[^"]*">/g,'');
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
