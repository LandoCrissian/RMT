import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles:[bundle]}=await build({entryPoints:['lib/mobile-back.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {mobileBackRoute,mobileBackTarget,preferNativeBack,isBackSwipe}=await import('data:text/javascript;base64,'+Buffer.from(bundle.text).toString('base64'));
const origin='https://rmtlaunch.fun';
const entry=(index,path,key=String(index))=>({index,key,url:path.startsWith('/')?origin+path:path});

test('swipe targets the immediately preceding verified RMT browse entry',()=>{
 const home=entry(0,'/es/#library'),detail=entry(1,'/es/projects/rektobear#updates');
 assert.equal(mobileBackTarget(detail,[home,detail],origin),home);
 assert.equal(mobileBackTarget(entry(5,'/es/operations'),[entry(4,'/es/mint-radar')],origin)?.key,'4');
 assert.equal(mobileBackTarget(home,[home,detail],origin),null);
 assert.equal(mobileBackTarget(detail,[entry(2,'/es/')],origin),null);
 assert.equal(mobileBackTarget(detail,[entry(0,'/es/','1')],origin),null);
});

test('never cross an origin, an unknown gap, a utility control route, or an account/draft workflow',()=>{
 const page=entry(2,'/projects/rektobear');
 for(const path of ['https://other.test/','https://rmtlaunch.fun.other.test/','/api/catalog','/__/auth/handler','/lammb-vault/manage','/lammb-vault/market/owner','/#studio','/?studio=add#studio','/#claim/rektobear','/es?continue=%2F%23account','/es#control','/?code=callback']){
  assert.equal(mobileBackRoute(entry(1,path).url,origin),false,path);
  assert.equal(mobileBackTarget(page,[entry(1,path),page],origin),null,path);
  assert.equal(mobileBackTarget(entry(1,path),[entry(0,'/')],origin),null,path);
 }
});

test('pass Apple browser gestures through while allowing a guarded installed-app fallback',()=>{
 assert.equal(preferNativeBack('iPhone','iPhone',5,false),true);
 assert.equal(preferNativeBack('desktop UA','MacIntel',5,false),true);
 assert.equal(preferNativeBack('desktop UA','MacIntel',0,false),false);
 assert.equal(preferNativeBack('iPhone','iPhone',5,true),false);
 assert.equal(preferNativeBack('Android','Linux arm',5,false),false);
});

test('accept deliberate rightward movements only within the time and vertical limits',()=>{
 assert.equal(isBackSwipe(110,8,240),true);
 assert.equal(isBackSwipe(84,-42,850),true);
 for(const [dx,dy,t] of [[83,0,50],[-110,0,25],[120,44,20],[145,12,851],[150,3,-1]])assert.equal(isBackSwipe(dx,dy,t),false);
});
