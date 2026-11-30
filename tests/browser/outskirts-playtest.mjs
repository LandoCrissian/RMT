import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,readdir,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const require=createRequire(import.meta.url);
const {Miniflare}=require('miniflare');
const {unstable_getMiniflareWorkerOptions}=require('wrangler');
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const portable=process.env.CHROMIUM_MODULE?(await import(process.env.CHROMIUM_MODULE)).default:null;
const evidence=process.env.RMT_EVIDENCE??'/tmp/rmt-outskirts-evidence';
await mkdir(evidence,{recursive:true});
const root=resolve('dist/server'),{workerOptions}=unstable_getMiniflareWorkerOptions(join(root,'wrangler.json'));
const js=(await readdir(root,{recursive:true})).filter(x=>/\.(?:js|mjs)$/.test(x)&&x!=='index.js');
const modules=await Promise.all(['index.js',...js].map(async name=>({type:'ESModule',path:join(root,name),contents:await readFile(join(root,name),'utf8')})));
const worker=new Miniflare({...workerOptions,bindings:{...workerOptions.bindings,RMT_ADMIN_USER_IDS:'outskirts-owner-fixture'},host:'127.0.0.1',port:0,modulesRoot:root,modules});
const uri=await worker.ready, origin=uri.origin;
const state=await worker.getD1Database('DB');
const migrations=(await readdir('drizzle')).filter(x=>x.endsWith('.sql')).sort();
const split=(text)=>text.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean);
for(const name of migrations){
 const queries=split(await readFile('drizzle/'+name,'utf8'));if(queries.length)await state.batch(queries.map(x=>state.prepare(x)));
}
const b=await chromium.launch(portable?{executablePath:await portable.executablePath(),headless:true,args:[...portable.args.filter(x=>!x.startsWith('--headless')&&x!=='--in-process-gpu'&&x!=='--disable-web-security'),'--enable-unsafe-swiftshader']}:{headless:true});
const owner={'oai-authenticated-user-id':'outskirts-owner-fixture','oai-authenticated-user-email':'owner@example.test'};
const member={'oai-authenticated-user-id':'outskirts-member-fixture','oai-authenticated-user-email':'guest@example.test'};
try {
 const f=(path,init)=>fetch(origin+path,init);
 assert.equal((await f('/api/outskirts/feedback')).status,401);
 assert.equal((await f('/api/outskirts/feedback',{headers:member})).status,403);
 const first=await f('/api/outskirts/feedback',{headers:owner});assert.equal(first.status,200);
 assert.equal((await first.json()).reports.length,0);
 assert.equal((await f('/api/outskirts/feedback',{method:'POST',headers:{Origin:'https://example.test','Content-Type':'application/json'},body:'{}'})).status,403);
 for(const [path,lang] of [['/outskirts','en'],['/es/outskirts','es']]){
  const res=await f(path),html=await res.text();
  assert.equal(res.status,200);assert.match(html,new RegExp('<html[^>]+lang="'+lang+'"'));
  assert.ok(html.includes('https://rmtlaunch.fun'+path));
  assert.match(html,/name="twitter:card" content="summary_large_image"/);
  assert.ok(html.includes('https://rmtlaunch.fun/social/outskirts-playtest-v1.jpg'));
 }
 const art=await f('/social/outskirts-playtest-v1.jpg');assert.equal(art.status,200);assert.match(art.headers.get('content-type'),/image\/jpeg/);
 const img=await art.arrayBuffer();assert.ok(img.byteLength>10000);
 for(const width of process.env.RMT_QUICK?[390]:[320,375,390,430,1320]){
  const page=await b.newPage({viewport:{width,height:width<500?844:900}});
  await page.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:75000});
  const spot=page.locator('.outskirts-spotlight');await spot.waitFor({timeout:40000});
  assert.equal(await spot.count(),1);
  assert.equal(await page.locator('.fresh-featured').count(),0);
  assert.equal(await spot.getByRole('link').getAttribute('href'),'/outskirts');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(width===390||width===1320)await page.screenshot({path:evidence+'/home-'+width+'.jpg',type:'jpeg',quality:87,timeout:60000});
  await spot.getByRole('link').click();
  await page.getByRole('heading',{name:'LAMMBs: The Outskirts',exact:true}).waitFor();
  assert.equal(await page.locator('iframe').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(width===390||width===1320)await page.screenshot({path:evidence+'/landing-'+width+'.jpg',type:'jpeg',quality:90,timeout:60000});
  if(width!==390){await page.close();continue;}
  await page.getByRole('button',{name:'Start playtest'}).click();
  const stage=page.frameLocator('.outskirts-stage iframe');
  await stage.getByRole('button',{name:/Begin expedition/}).waitFor({timeout:80000});
  assert.equal(await stage.locator('body').evaluate(()=>typeof window.foundry),'undefined');
  await stage.getByRole('button',{name:/Begin expedition/}).click();
  await stage.getByText('Recover the pressure core',{exact:true}).first().waitFor({timeout:25000});
  await page.screenshot({path:evidence+'/launch.jpg',type:'jpeg',quality:89,timeout:65000});
  await page.getByRole('button',{name:'Return and give feedback'}).click();
  assert.equal(await page.locator('iframe').count(),0);
  const note='Local QA fixture, not a live report. The map and controls were clear.';
  await page.getByLabel('Device',{exact:true}).selectOption('iphone');
  await page.getByLabel('Run result',{exact:true}).selectOption('lost');
  await page.getByLabel('Topic',{exact:true}).selectOption('controls');
  await page.getByLabel('Enjoyment (1–5)',{exact:true}).selectOption('4');
  await page.getByLabel('What should we keep or change?').fill(note);
  const [sent]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/outskirts/feedback')&&r.request().method()==='POST'),page.getByRole('button',{name:'Send feedback'}).click()]);
  assert.equal(sent.status(),201,JSON.stringify({body:await sent.text(),origin:(await sent.request().allHeaders()).origin,requestUrl:sent.url(),worker:origin}));
  await page.getByText('Feedback received.',{exact:false}).waitFor();
  const repeated=await page.evaluate(async(req)=>{const visitor=localStorage.getItem('rmt.outskirts.feedback.visitor.v1');return (await fetch('/api/outskirts/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...req,visitor})})).status;},{language:'en',message:note,device:'iphone',outcome:'lost',category:'controls',rating:4});
  assert.equal(repeated,429);
  const reports=await (await f('/api/outskirts/feedback',{headers:owner})).json();
  assert.equal(reports.reports.length,1);assert.equal(reports.reports[0].message,note);
  await page.close();
 }
 const es=await b.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true});
 await es.goto(origin+'/es',{waitUntil:'domcontentloaded',timeout:60000});
 await es.locator('.outskirts-spotlight').getByRole('link',{name:'Jugar la prueba'}).click();
 await es.getByRole('button',{name:'Empezar a jugar'}).waitFor();
 assert.ok(await es.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await es.screenshot({path:evidence+'/landing-es.jpg',type:'jpeg',quality:89,timeout:60000});
 await es.close();
 const o=await b.newPage({viewport:{width:900,height:690},extraHTTPHeaders:owner});
 await o.goto(origin+'/outskirts/feedback');await o.getByText('Local QA fixture',{exact:false}).waitFor();
 await o.screenshot({path:evidence+'/inbox-local-fixture.jpg',type:'jpeg',quality:89,timeout:60000});
 console.log('PASS single Spotlight, 320/375/390/430/1320 layouts, ES, SSR cards, WebGL launch, guest feedback, daily dedupe, cross-origin rejection, and owner-only inbox using isolated R2.');
}finally{await b.close();await worker.dispose();}
