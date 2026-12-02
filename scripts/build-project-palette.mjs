import sharp from 'sharp';
import {readdir,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dir=resolve(root,'public/projects');
const paths=(await readdir(dir)).filter(name=>/\.(?:webp|jpe?g|png|avif)$/i.test(name)).sort();
const palette={};
for(const name of paths){
 const {data}=await sharp(resolve(dir,name)).ensureAlpha().resize(32,32,{fit:'inside'}).raw().toBuffer({resolveWithObject:true});
 const bins=new Map();
 for(let i=0;i<data.length;i+=4){
  const r=data[i],g=data[i+1],b=data[i+2];
  const max=Math.max(r,g,b),min=Math.min(r,g,b),chroma=max-min;
  if(max<80||min>230||chroma<27||data[i+3]<128)continue;
  const key=[r,g,b].map(value=>value>>5).join();
  const bin=bins.get(key)??{weight:0,red:0,green:0,blue:0};
  const weight=chroma/255;
  bin.weight+=weight;bin.red+=r*weight;bin.green+=g*weight;bin.blue+=b*weight;
  bins.set(key,bin);
 }
 const win=[...bins.values()].sort((a,b)=>b.weight-a.weight)[0];
 if(win&&win.weight>1.5)palette['/projects/'+name]='#'+[win.red,win.green,win.blue].map(x=>Math.round(0.72*x/win.weight+0.28*240).toString(16).padStart(2,'0')).join('');
}
await writeFile(resolve(root,'lib/project-art-palette.json'),JSON.stringify(palette,null,2)+'\n');
