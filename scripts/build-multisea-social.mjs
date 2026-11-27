import sharp from 'sharp';

const file = (path) => new URL('../public/' + path, import.meta.url);
const banner = await sharp(await import('node:fs/promises').then(fs=>fs.readFile(file('app-center/multisea/banner-124c1128.webp'))))
  .resize({width:1200}).toBuffer();
const {height}=await sharp(banner).metadata();
const copy={
 en:['RMT APP CENTER','Explore collections on Robinhood Chain'],
 es:['CENTRO DE APPS DE RMT','Explora colecciones en Robinhood Chain'],
};
for(const [language,[chapter,tagline]] of Object.entries(copy)){
 const shell=Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
 <rect width="1200" height="630" fill="#0d1119"/>
 <circle cx="66" cy="57" r="4" fill="#ccff00"/>
 <text x="84" y="64" fill="#dde4ed" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="700" letter-spacing="3">${chapter}</text>
 <path d="M60 527h1080" stroke="#293746"/>
 <text x="60" y="573" fill="#f4f7fb" font-family="DejaVu Sans, sans-serif" font-size="31" font-weight="700">${tagline}</text>
 </svg>`);
 await sharp(shell).composite([{input:banner,top:98,left:0}])
  .jpeg({quality:89,mozjpeg:true}).toFile(file('social/multisea-app-center-v1-'+language+'.jpg').pathname);
}
console.log('Rendered MultiSea’s original banner at 1200 × '+height+' inside two 1200 × 630 cards.');
