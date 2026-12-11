import {build} from 'esbuild';
import sharp from 'sharp';
import {mkdir} from 'node:fs/promises';
const bundle=await build({entryPoints:['lib/app-center.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {appCategories,listApps}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const folder='public/app-art';
await mkdir(folder,{recursive:true});
const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;');
for(const [index,a] of listApps().entries()){
 if(a.brand)continue;
 const color=a.color;
 // Parametric wire sculptures. Sample one closed curve per contour.
 const curves=Array.from({length:58},(_,k)=>{
  const u=k/57,phase=u*Math.PI*2;
  const points=Array.from({length:145},(_,i)=>{
   const t=i*Math.PI/72,angle=t+u*.47;
   const r=144+49*Math.sin((index%5+2)*t+phase)+30*Math.cos(3*t-phase)+24*u;
   const x=r*Math.cos(angle)+64*Math.sin(phase);
   const y=r*Math.sin(angle)*.84+42*Math.cos(phase);
   return x.toFixed(1)+','+y.toFixed(1);
  });
  return '<polyline points="'+points.join(' ')+'" stroke="'+(k%13===0?'white':color)+'" opacity="'+(.25+.73*u)+'"/>';
 }).join('');
 const art=(x,y,scale)=>`<g transform="translate(${x} ${y}) scale(${scale})"><circle r="340" fill="url(#glow)"/><g fill="none" stroke-width="1.25">${curves}</g></g>`;
 const svg=(height,inner)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${height}"><defs><radialGradient id="glow"><stop stop-color="${color}" stop-opacity=".33"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1.25" fill="${color}" opacity=".27"/></pattern></defs><rect width="100%" height="100%" fill="#0c1015"/><rect width="100%" height="100%" fill="url(#grid)"/>${inner}</svg>`);
 await sharp(svg(270,art(640,128,1.94))).webp({quality:88}).toFile(folder+'/'+a.slug+'.webp');
 for(const lang of ['en','es']){
  const category=appCategories[a.category][lang];
  const label=lang==='es'?'Centro de apps':'App Center';
  const copy=`<g font-family="DejaVu Sans, sans-serif" font-weight="bold"><text x="60" y="87" fill="#c6ff42" font-size="38">RMT.</text><text x="196" y="85" fill="#e5edf6" font-size="28">${label}</text><text x="60" y="260" font-size="26" fill="${color}" letter-spacing="3">${xml(category.toUpperCase())}</text><text x="55" y="366" fill="white" font-size="${a.name.length>11?66:78}" letter-spacing="-3">${xml(a.name)}</text><text x="60" y="436" font-size="30" fill="#c1c9d1" font-weight="normal">Robinhood Chain</text><text x="60" y="566" fill="#aab5bf" font-size="23">rmtlaunch.fun</text></g>`;
  await sharp(svg(630,art(918,314,1.05)+copy)).jpeg({quality:91}).toFile(folder+'/'+a.slug+'-v1-'+lang+'.jpg');
 }
}
