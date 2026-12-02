import assert from 'node:assert/strict';
import test from 'node:test';
import {buildSync} from 'esbuild';
import fs from 'node:fs';

const {outputFiles:[{text}]}=buildSync({stdin:{contents:`
 export {bestCollectionOffer} from './lib/server/directory-offers';
 export {validOffer} from './lib/directory-offer';
 export {mobileBackTarget} from './lib/mobile-back';
 export {localizedPath, publicRouteLanguage} from './lib/public-locales';
`,resolveDir:process.cwd()},write:false,bundle:true,platform:'node',format:'esm'});
const {bestCollectionOffer,validOffer,mobileBackTarget,localizedPath,publicRouteLanguage}=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));
const pin={projectId:'lammbs',slug:'lammbs-59693791',contract:'0x7a543c61c021e9a5c7949fabdc2f4e0a58088daf'};
const weth='0x0bd7d308f8e1639fab988df18a8011f41eacad73', now=Date.UTC(2026,11,2);
const fixture=()=>({offers:[{chain:'robinhood',status:'ACTIVE',protocol_address:'0x0000000000000068f116a894984e2db1123eb395',criteria:{collection:{slug:pin.slug},trait:null,traits:[]},price:{currency:'WETH',decimals:18,value:'6000000000000000'},remaining_quantity:2,protocol_data:{parameters:{
 startTime:String(now/1000-60),endTime:String(now/1000+60),
 offer:[{itemType:1,token:weth,startAmount:'6000000000000000',endAmount:'6000000000000000'}],
 consideration:[{itemType:4,token:pin.contract,identifierOrCriteria:'0',startAmount:'3',endAmount:'3'}]
}}}],next:null});

test('admit only live whole-collection offers and normalize the total by original quantity',()=>{
 const payload=fixture();
 const quote=bestCollectionOffer(payload,pin,now);
 assert.deepEqual(quote,{kind:'offer',wei:'2000000000000000',observedAt:now,expiresAt:now+60000});
 assert.ok(validOffer(quote,now));
 assert.ok(!validOffer(quote,now+60000));
 for(const alter of [
  (o,p)=>{p.consideration[0].itemType=2;},
  (o,p)=>{p.consideration[0].identifierOrCriteria='279876';},
  (o,p)=>{p.consideration[0].token='0xdead';},
  o=>{o.criteria.traits=[{type:'Rarity',value:'Gold'}];},
  o=>{o.criteria.collection.slug='another-collection';},
  o=>{o.status='CANCELLED';},
  o=>{o.chain='ethereum';},
  o=>{o.remaining_quantity=0;},
  (o,p)=>{p.offer[0].token='0xdead';},
  (o,p)=>{p.endTime=String(now/1000-1);},
  (o,p)=>{p.consideration[0].startAmount=p.consideration[0].endAmount='7';},
  o=>{o.price.value='2000000000000000';},
 ]){
  const bad=fixture(),o=bad.offers[0];alter(o,o.protocol_data.parameters);
  assert.equal(bestCollectionOffer(bad,pin,now),null);
 }
});

test('verified empty is distinct from no data and cannot outlive its observation window',()=>{
 const empty=bestCollectionOffer({offers:[],next:null},pin,now);
 assert.equal(empty.kind,'none');
 assert.ok(validOffer(empty,now));
 assert.ok(!validOffer(empty,now+25*60000));
 assert.equal(bestCollectionOffer({offers:[],next:'more'},pin,now),null);
 assert.equal(bestCollectionOffer({error:'Quota'},pin,now),null);
 assert.equal(bestCollectionOffer({offers:[fixture().offers[0],fixture().offers[0]]},pin,now),null);
});

test('vault routes share same-origin back navigation and language without crossing into protected flows',()=>{
 const origin='https://rmtlaunch.fun';const entry=(index,route)=>({index,key:String(index),url:origin+route});
 for(const fragment of ['','/lammbs','/studio','/my','/activity']){
  assert.equal(localizedPath('/vaults'+fragment+'#test','es'),'/es/vaults'+fragment+'#test');
  assert.equal(publicRouteLanguage('/es/vaults'+fragment),'es');
  assert.equal(mobileBackTarget(entry(1,'/es/vaults'+fragment),[entry(0,'/es#discover')],origin)?.key,'0');
  assert.equal(mobileBackTarget(entry(1,'/es/vaults'+fragment),[entry(0,'/es?studio=add#studio')],origin),null);
 }
});

test('public navigation retires experiments without deleting private tools or floor history',()=>{
 for(const path of ['operations','operations/nft-trading','operations/signal-room','bitcoin-mining','treasury','lammb-vault']){
  assert.match(fs.readFileSync('app/'+path+'/page.tsx','utf8'),/redirect\('/);
 }
 assert.ok(fs.existsSync('app/lammb-vault/manage/page.tsx'));
 assert.ok(fs.existsSync('app/api/discovery/floors/route.ts'));
 assert.match(fs.readFileSync('lib/server/directory-floors.ts','utf8'),/readProjectFloorHistory/);
 assert.doesNotMatch(fs.readFileSync('components/Hub.tsx','utf8'),/LAMMB Vault/);
});
