import {init,parse} from 'es-module-lexer';
import {gzipSync} from 'node:zlib';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve,basename} from 'node:path';
await init;
for(const directory of process.argv.slice(2).length?process.argv.slice(2):['dist/client/_next/static/chunks']){
 const seen=new Set();let rawBytes=0,gzipBytes=0;
 function visit(file){
  if(seen.has(file))return;
  seen.add(file);
  const bytes=readFileSync(resolve(directory,file));rawBytes+=bytes.length;gzipBytes+=gzipSync(bytes).length;
  for(const item of parse(bytes.toString())[0])if(item.d===-1&&item.n?.startsWith('./')&&item.n.endsWith('.js'))visit(basename(item.n));
 }
 const entry=readdirSync(directory).filter(file=>/^Hub-.*\.js$/.test(file));
 if(entry.length!==1)throw Error('Expected one Hub chunk in '+directory);
 visit(entry[0]);
 console.log(JSON.stringify({directory,entry:entry[0],staticFiles:seen.size,rawBytes,gzipBytes}));
}
