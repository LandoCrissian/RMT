import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {build} from 'esbuild';
import sharp from 'sharp';

const root=fileURLToPath(new URL('../',import.meta.url));
const width=1200,height=630;
const layout=[
 // Top edge, sides, then bottom edge. Coordinates and angles are art-directed
 // so every sticker remains readable in the narrow X preview.
 [69,85,-10],[189,100,10],[307,78,-8],[424,93,11],[539,79,-12],
 [655,93,9],[771,83,-10],[887,96,11],[1005,79,-8],[1126,96,10],
 [78,211,9],[193,210,-13],[1005,210,11],[1122,216,-9],
 [74,322,-11],[198,324,10],[1000,324,-10],[1126,325,11],
 [82,405,10],[200,408,-9],[999,406,9],[1119,407,-10],
 [68,489,-12],[175,495,8],[279,488,-10],[385,492,11],[493,485,-8],
 [600,491,12],[709,486,-9],[815,492,8],[924,485,-11],[1030,493,9],[1135,490,-8],
];
const artOverrides={vamps:'/projects/vamps-avatar.webp','animal-pharm-71884901':'/projects/animal-pharm-71884901.webp'};
const palette=['#eaffb5','#edf1e9','#dedafa','#f7ddc5','#c7e6ef'];
const svg=(w,h,body)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);
const plate=(w,h,r,color)=>svg(w,h,`<rect width="${w}" height="${h}" rx="${r}" fill="${color}"/>`);
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;');

export async function stickerRoster(){
 const compiled=await build({
  stdin:{contents:"export {seedProjects} from './lib/catalog'; export {default as reviewed} from './lib/reviewed-community-artwork.json';",resolveDir:root},
  absWorkingDir:root,bundle:true,write:false,platform:'node',format:'esm',
 });
 const {seedProjects,reviewed}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
 return [...seedProjects,...reviewed].map(p=>({
  id:p.id,name:p.name,source:artOverrides[p.id]??p.logo??p.cover,
 }));
}

async function sticker(project,index,angle){
 if(!/^\/projects\/[\w.-]+\.(?:png|jpe?g|webp|svg)$/i.test(project.source))throw Error('Missing reviewed local sticker artwork for '+project.id);
 const input=await readFile(join(root,'public',project.source));
 const meta=await sharp(input).metadata();
 const ratio=meta.width/meta.height;
 const w=ratio>1.65?100:ratio<.82?77:84+index%3*4;
 const h=ratio>1.65?64:ratio<.82?92:83+index%2*4;
 const outer=ratio>1.65?16:index%4===0?28:19;
 const edge=5,iw=w-2*edge,ih=h-2*edge;
 const wide=ratio>1.65;
 const base=await sharp(input).resize(iw,ih,{fit:'cover'}).flatten({background:'#171a1c'}).toBuffer();
 const inner=wide?await sharp(base).blur(9).modulate({brightness:.62}).toBuffer():base;
 const artLayers=[];
 if(wide){
  const art=await sharp(input).resize(iw-4,ih-4,{fit:'inside'}).png().toBuffer();
  const m=await sharp(art).metadata();
  artLayers.push({input:art,left:Math.floor((iw-m.width)/2),top:Math.floor((ih-m.height)/2)});
 }
 const art=await sharp(inner).composite(artLayers).png().toBuffer();
 const clipped=await sharp(art).ensureAlpha().composite([{input:plate(iw,ih,outer-edge,'white'),blend:'dest-in'}]).png().toBuffer();
 const bordered=await sharp(plate(w,h,outer,palette[index%palette.length])).composite([{input:clipped,left:edge,top:edge}]).png().toBuffer();
 return sharp(bordered).rotate(angle,{background:'#00000000'}).png().toBuffer();
}

function backdrop(){
 return svg(width,height,`
 <defs>
  <radialGradient id="a"><stop stop-color="#454f28" stop-opacity=".7"/><stop offset="1" stop-color="#101419" stop-opacity="0"/></radialGradient>
  <radialGradient id="b"><stop stop-color="#3d285c" stop-opacity=".72"/><stop offset="1" stop-color="#101419" stop-opacity="0"/></radialGradient>
  <pattern id="dots" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#effee1" opacity=".115"/></pattern>
  <linearGradient id="vertical" x2="0" y2="1"><stop stop-color="#101316" stop-opacity="0"/><stop offset="1" stop-color="#080b0d" stop-opacity=".86"/></linearGradient>
 </defs>
 <rect width="1200" height="630" fill="#101316"/>
 <ellipse cx="140" cy="110" rx="760" ry="470" fill="url(#a)"/>
 <ellipse cx="1120" cy="449" rx="810" ry="580" fill="url(#b)"/>
 <rect width="1200" height="630" fill="url(#dots)"/>
 <path d="M-100 487Q540 22 1320 270 M-90 521Q545 59 1320 297 M-90 555Q545 95 1320 333" fill="none" stroke="#d2ff70" stroke-width="1.2" opacity=".14"/>
 <rect y="551" width="1200" height="79" fill="url(#vertical)"/>
 <g fill="#d6ff73" opacity=".7">
  <path d="M247 153l2.4 7.6 7.6 2.4-7.6 2.4-2.4 7.6-2.4-7.6-7.6-2.4 7.6-2.4z"/>
  <path d="M952 437l2.4 7.6 7.6 2.4-7.6 2.4-2.4 7.6-2.4-7.6-7.6-2.4 7.6-2.4z"/>
  <circle cx="331" cy="452" r="2.8"/><circle cx="864" cy="154" r="2.8"/>
 </g>`);
}

function label(language){
 const copy=language==='es'?
  ['Una sola cadena.','Posibilidades infinitas.','EL ECOSISTEMA DE ROBINHOOD CHAIN']:
  ['One chain.','Endless possibilities.','THE ROBINHOOD CHAIN ECOSYSTEM'];
 return svg(width,height,`
 <g text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold">
  <rect x="282" y="155" width="636" height="288" rx="34" fill="#101417" fill-opacity=".95" stroke="#68764f" stroke-opacity=".54" stroke-width="1.5"/>
  <rect x="538" y="178" width="124" height="48" rx="13" fill="#d1ff48"/>
  <text x="600" y="211" font-size="30" letter-spacing="-1.8" fill="#12170c">RMT.</text>
  <text x="600" y="293" font-size="${language==='es'?55:72}" letter-spacing="-3.2" fill="#f8f9f3">${escape(copy[0])}</text>
  <text x="600" y="356" font-size="${language==='es'?45:51}" letter-spacing="-2.3" fill="#d1ff48">${escape(copy[1])}</text>
  <path d="M566 388h68" stroke="#737a66" stroke-width="1.5"/>
  <text x="600" y="420" font-size="${language==='es'?16:17}" letter-spacing="3" fill="#e0e6d5">${copy[2]}</text>
 </g>`);
}

async function main(){
 const roster=await stickerRoster();
 if(roster.length!==layout.length||new Set(roster.map(p=>p.id)).size!==roster.length)throw Error('Sticker layout must place each distinct approved project exactly once.');
 const entries=await Promise.all(roster.map(async(p,i)=>{
  const [x,y,angle]=layout[i],input=await sticker(p,i,angle);
  const m=await sharp(input).metadata(),left=Math.round(x-m.width/2),top=Math.round(y-m.height/2);
  if(left<0||top<0||left+m.width>width||top+m.height>height)throw Error('Sticker extends outside the canvas: '+p.id);
  return {input,left,top};
 }));
 const base=await sharp(backdrop()).composite(entries).png().toBuffer();
 for(const language of ['en','es']){
  const jpeg=await sharp(base).composite([{input:label(language),top:0,left:0}]).jpeg({quality:93,mozjpeg:true}).toBuffer();
  if(jpeg.length>450000)throw Error('Homepage card exceeds image budget.');
  await writeFile(join(root,'public/social/home-ecosystem-v2'+(language==='es'?'-es':'')+'.jpg'),jpeg);
 }
 console.log(`Rendered ${roster.length} project stickers in English and Spanish.`);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
