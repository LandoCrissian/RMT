import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

const {outputFiles:[{text}]}=await build({
  stdin:{contents:`export * from './lib/public-locales'; export * from './lib/hub-title'; export * from './lib/spanish-project-copy'; export {seedProjects} from './lib/catalog'; export {accountContinuation,signInHref} from './lib/account-navigation';
  export {maintenanceProtectedPath} from './lib/server/site-availability';`,resolveDir:process.cwd()},
  plugins:[{name:'workers-test',setup(b){
    b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'workers',namespace:'stub'}));
    b.onLoad({filter:/.*/,namespace:'stub'},()=>({contents:'export const env = {};'}));
  }}],
  bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent',
});
const api=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));

test('locale is derived from known URLs, not an incoming header or browser preference',()=>{
  const requests = {'/es':'es','/es/guia':'es','/es/guia/':'es','/%65s':'es','/es/no-existe':'en','/':'en','/guide':'en','/api/session':'en'};
  for(const [path,lang] of Object.entries(requests)){
    const request = new Request('https://rmtlaunch.fun'+path, {headers:{[api.routeLanguageHeader]:'spoofed','accept-language':'pt-BR,es; q=0.9'}});
    assert.equal(api.withPublicRouteLanguage(request).headers.get(api.routeLanguageHeader),lang);
    assert.equal(api.publicRouteLanguage(path),lang);
  }
});

test('Spanish links and maintenance follow the paired public pages',()=>{
  assert.equal(api.publicPageAlternates('guide','en').canonical,'https://rmtlaunch.fun/guide');
  assert.equal(api.publicPageAlternates('guide','es').canonical,'https://rmtlaunch.fun/es/guia');
  assert.deepEqual(api.publicPageAlternates('guide','en').languages,api.publicPageAlternates('guide','es').languages);
  assert.ok(api.maintenanceProtectedPath('/es','GET'));
  assert.ok(api.maintenanceProtectedPath('/es/guia/','GET'));
  assert.equal(api.maintenanceProtectedPath('/','GET'),false);
});

test('Spanish suggestions respect the top browser language and an explicit choice',()=>{
  assert.ok(api.suggestsSpanish(['es-MX','en-US'],null));
  assert.ok(api.suggestsSpanish(['es'],null));
  assert.equal(api.suggestsSpanish(['pt-BR','es'],null),false);
  assert.equal(api.suggestsSpanish(['es-MX'],'en'),false);
  assert.equal(api.suggestsSpanish(['es-MX'],'es'),false);
});

test('published Spanish project copy preserves original English and rejects stale translations',()=>{
  for(const project of api.seedProjects){
    assert.ok(api.translatedProjectCopy(project,'tagline'), project.slug);
    assert.ok(api.translatedProjectCopy(project,'description'), project.slug);
    assert.equal(api.projectCopy(project,'description','en'),project.description);
  }
  const altered={...api.seedProjects[0],description:'New owner text'};
  assert.equal(api.projectCopy(altered,'description','es'),'New owner text');
});

test('public project locale, hash and query travel with navigation and sign-in',()=>{
  assert.equal(api.localizedPath('/projects/vamps?ref=test#updates','es'),'/es/projects/vamps?ref=test#updates');
  assert.equal(api.localizedPath('/es#library','en'),'/#library');
  assert.equal(api.localizedPath('https://vamps.wtf/','es'),'https://vamps.wtf/');
  assert.equal(api.localizedPath('/api/session','es'),'/api/session');
  assert.equal(api.publicRouteLanguage('/es/projects/vamps'),'es');
  assert.equal(api.accountContinuation('/es/projects/vamps#updates').href,'/es/projects/vamps#updates');
  assert.equal(api.accountContinuation('/es//evil.example'),null);
  assert.match(api.signInHref('/es#library'),/^\/es\?continue=/);
});

test('explicit home preference survives returning visits without affecting SEO or APIs',()=>{
  const check=(path, cookie, accept='text/html')=>api.preferredPublicHome(new Request('https://rmtlaunch.fun'+path,{headers:{cookie,accept}}));
  const es='rmt_public_language=es';
  const preferred=check('/',es);
  assert.equal(preferred.status,307);
  assert.equal(preferred.headers.get('location'),'/es');
  assert.match(preferred.headers.get('cache-control'),/no-store/);
  assert.equal(check('/',''),null);
  assert.equal(check('/','rmt_public_language=en'),null);
  assert.equal(check('/projects/vamps',es),null);
  assert.equal(check('/?continue=anything',es),null);
  assert.equal(check('/',es,'text/x-component'),null);
});

test('hydrated Hub tab titles follow the active locale across account navigation and search',()=>{
  for(const [section,title] of Object.entries({library:'Mi biblioteca',activity:'Actividad',studio:'Estudio de creadores',account:'Mi cuenta',member:'Perfil de miembro'})){
    assert.equal(api.hubPageTitle('es',section),title+' | RMT');
  }
  assert.equal(api.hubPageTitle('en','library'),'My library | RMT');
  assert.equal(api.hubPageTitle('es','discover'),api.directoryTitle('es'));
  assert.equal(api.hubPageTitle('es','discover',undefined,undefined,true),'Resultados de búsqueda | RMT');
  assert.equal(api.hubPageTitle('es','claim',undefined,'FOMO4NFT'),'Reclamar FOMO4NFT | RMT');
  assert.equal(api.hubPageTitle('es','discover','FOMO4NFT'),'FOMO4NFT | RMT');
});
