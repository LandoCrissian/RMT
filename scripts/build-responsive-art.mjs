import sharp from 'sharp';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const dir=new URL('../public/projects/',import.meta.url);
const targets={'vamps-scene.webp':[640,960],'lammb-skyline.webp':[640,960],'lammb-character.webp':[256,384],'animal-pharm-71884901.webp':[360,640],'cubist-hoods-banner.webp':[360,640],'apex-rising-44ac45fd.webp':[360,640]};
await mkdir(new URL('responsive/',dir),{recursive:true});
const manifest={};
for(const [file,widths] of Object.entries(targets)){
 const data=await readFile(new URL(file,dir));
 const meta=await sharp(data).metadata();
 const variants=[];
 for(const width of widths.filter(w=>w<meta.width)){
  const out='responsive/'+file.replace(/\.webp$/,'')+'-'+width+'.webp';
  const bytes=await sharp(data).resize({width,withoutEnlargement:true}).webp({quality:88,alphaQuality:100,effort:6}).toBuffer();
  if(bytes.length>=data.length)continue;
  await writeFile(new URL(out,dir),bytes);
  variants.push(['/projects/'+out,width]);
 }
 if(variants.length)manifest['/projects/'+file]={width:meta.width,height:meta.height,variants};
}
await writeFile(new URL('../lib/responsive-project-art.json',import.meta.url),JSON.stringify(manifest,null,2)+'\n');
