import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

const {outputFiles:[{text}]}=await build({
  stdin:{contents:`export * from './lib/public-locales'; export * from './lib/spanish-directory';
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

test('Spanish listing projection keeps official names and routes and filters in Spanish',()=>{
  const {projects,categories}=api.spanishDirectory([{name:'Águila',slug:'aguila',category:'Games',cover:'/projects/logo.webp',launchUrl:'https://project.test'},{
    name:'Example',slug:'example',category:'Tools',cover:'//other.example/logo.webp',
  }],[
    {id:'gaming',name:'Gaming',archived:false},
    {id:'apps',name:'Apps',archived:false},
    {id:'infra',name:'Infrastructure',archived:true},
  ]);
  assert.deepEqual(projects[0],{name:'Águila',slug:'aguila',categories:['gaming'],cover:'/projects/logo.webp',contain:false});
  assert.equal(projects[1].cover,null);
  assert.deepEqual(categories.map(x=>x.name),['Videojuegos','Aplicaciones y utilidades']);
  assert.ok(api.spanishMatches(projects[0],categories,'aguila Videojuegos','gaming'));
  assert.equal(api.spanishMatches(projects[0],categories,'aguila','apps'),false);
});
