import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const runtime='/lib/server/runtime', funding='/lib/server/lammb-wallet', wallet='/lib/server/lammb-mint-wallet';
const doubles={
 [runtime]:`export const state={enabled:true,hidden:false,calls:[]}; export const runtime=()=>({RMT_PUBLIC_MINT_FINDER:state.enabled?'1':'0'});
 export const database=()=>({prepare:(sql)=>({bind:(...v)=>({run:async()=>({}),first:async()=>state.hidden?{hidden:1}:null})})});`,
 [funding]:`export const verifyLimit=async()=>{};export const tokenHash=async()=>'';`,
 [wallet]:`import {state} from '@/lib/server/runtime';
 export async function publicMintWalletRead(slug,address){state.calls.push([slug,address]);return {publicStatus:'room',publicRemaining:10,block:500};}
 export async function walletMintRead(slug,address){return {legacy:slug};}
 export async function suitedApeHolderRead(address){return {holdings:1};}
 export async function genesisHolderRead(address){return {kind:"holder-balance",holdings:3,block:500,timestamp:1795700000};}`
};
const mock={name:'route-doubles',setup(b){
 b.onResolve({filter:/^@\/lib\/server\/(runtime|lammb-wallet|lammb-mint-wallet)$/},a=>({path:a.path.slice(1),namespace:'doubles'}));
 b.onLoad({filter:/.*/,namespace:'doubles'},a=>({contents:doubles[a.path],resolveDir:process.cwd()}));
}};
const {outputFiles}=await build({stdin:{contents:"export {POST} from './app/api/lammb-mint-wallet/route'; export {state} from '@/lib/server/runtime';",resolveDir:process.cwd()},plugins:[mock],bundle:true,platform:'node',format:'esm',write:false});
const {POST,state}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const addr='0x000000000000000000000000000000000000dead';
const invoke=(slug,origin='https://rmtlaunch.fun',wallet=addr)=>POST(new Request('https://rmtlaunch.fun/api/lammb-mint-wallet',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({slug,wallet})}));
test('public finder uses only the selected, approved contract and returns an uncached wallet check',async()=>{
 const res=await invoke('guns-of-the-hood');
 assert.equal(res.status,200);
 assert.equal(res.headers.get('cache-control'),'no-store');
 assert.deepEqual(await res.json(),{publicStatus:'room',publicRemaining:10,block:500});
 assert.deepEqual(state.calls,[['guns-of-the-hood',addr]]);
});
test('off, hidden, cross-origin and arbitrary address-as-slug inputs never reach GOTH RPC',async()=>{
 state.enabled=false;
 assert.equal((await invoke('guns-of-the-hood')).status,400);
 assert.deepEqual(await (await invoke('wearers')).json(),{legacy:'wearers'});
 state.enabled=true;state.hidden=true;
 assert.equal((await invoke('guns-of-the-hood')).status,404);
 state.hidden=false;
 assert.equal((await invoke('guns-of-the-hood','https://unrelated.invalid')).status,403);
 assert.equal((await invoke(addr)).status,400);
 assert.equal((await invoke('guns-of-the-hood','https://rmtlaunch.fun','0x'+'0'.repeat(40))).status,400);
 assert.equal(state.calls.length,1);
});
test('Genesis holder lookup exposes a current balance, never mint eligibility, and respects moderation',async()=>{
 const slug='lammb-genesis-holding', out=await invoke(slug);
 assert.equal(out.status,200);
 assert.deepEqual(await out.json(),{kind:'holder-balance',holdings:3,block:500,timestamp:1795700000});
 state.hidden=true;assert.equal((await invoke(slug)).status,404);state.hidden=false;
 state.enabled=false;assert.equal((await invoke(slug)).status,400);state.enabled=true;
});
