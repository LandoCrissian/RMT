import {BTC_MAX_SATS} from '../lammb-phase3';
import {InputError} from '../submission-validation';
import {limitedBody,object} from './bounded-data';

const alphabet='qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const generators=[0x3b6a57b2,0x26508e6d,0x1ea119fa,0x3d4233dd,0x2a1462b3];
const txPattern=/^[0-9a-f]{64}$/;
const checked=(x:unknown,max=BTC_MAX_SATS):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=max;
const reject=(message:string,status=422)=>new InputError(message,status);

export function bitcoinTreasuryScript(value:unknown){
 if(typeof value!=='string'||!/^bc1[0-9a-z]{11,87}$/.test(value))return null;
 const values=[...value.slice(3)].map(v=>alphabet.indexOf(v));if(values.some(v=>v<0))return null;
 const version=values[0];if(version!==0&&version!==1)return null;
 let sum=1;
 for(const v of [3,3,0,2,3,...values]){
  const top=sum>>>25;sum=((sum&0x1ffffff)<<5)^v;
  generators.forEach((g,i)=>{if(top>>>i&1)sum^=g;});
 }
 if(sum!==(version===0?1:0x2bc830a3))return null;
 let acc=0,bits=0;const bytes:number[]=[];
 for(const v of values.slice(1,-6)){
  acc=((acc<<5)|v)&0xffff;bits+=5;
  if(bits>=8){bits-=8;bytes.push(acc>>bits&255);}
 }
 if(bits>=5||(acc&((1<<bits)-1))!==0)return null;
 if(version===0?bytes.length!==20&&bytes.length!==32:bytes.length!==32)return null;
 return (version===0?'00':'51')+bytes.length.toString(16).padStart(2,'0')+bytes.map(n=>n.toString(16).padStart(2,'0')).join('');
}
function sumOut(list:unknown[],script:string){
 let ours=0,total=0,matches=0;
 for(const item of list){const o=object(item);
  if(!checked(o.value)||typeof o.scriptpubkey!=='string'||!/^([0-9a-f]{2})*$/.test(o.scriptpubkey)||o.scriptpubkey.length>20000)
   throw reject('Incomplete transaction evidence.');
  total+=o.value;if(total>BTC_MAX_SATS)throw reject('Transaction exceeds Bitcoin supply bounds.');
  if(o.scriptpubkey===script){ours+=o.value;matches++;}
 }
 return {ours,total,matches};
}
export function parseTreasuryTx(raw:unknown,txid:string,script:string){
 const x=object(raw),s=object(x.status);
 if(x.txid!==txid||!Array.isArray(x.vin)||!Array.isArray(x.vout)||x.vin.length<1||x.vout.length<1||
    x.vin.length>5000||x.vout.length>5000||!checked(x.fee)||s.confirmed!==true||
    !checked(s.block_height,1e8)||s.block_height<1||typeof s.block_hash!=='string'||!txPattern.test(s.block_hash)||
    !checked(s.block_time,4e9)||s.block_time<1231006505||s.block_time>Date.now()/1000+7200)
     throw reject('The transaction is not confirmed or has incomplete Bitcoin mainnet evidence.');
 const outs=sumOut(x.vout,script);
 const coinbase=x.vin.length===1&&object(x.vin[0]).is_coinbase===true;
 const inputs=coinbase?{ours:0,total:0,matches:0}:sumOut(x.vin.map(v=>object(v).prevout),script);
 if(!coinbase&&inputs.total-outs.total!==x.fee)throw reject('The transaction fee does not reconcile.');
 if(inputs.matches>0&&inputs.matches!==x.vin.length)throw reject('Mixed-input spends cannot be attributed safely to this treasury.');
 if(inputs.matches===0&&outs.ours===0)throw reject('This transaction does not pay the configured Bitcoin treasury.');
 const delta=outs.ours-inputs.ours;
 if(!delta)throw reject('This transaction has no net treasury movement.');
 return {delta,fee:inputs.matches?x.fee:0,height:s.block_height,blockHash:s.block_hash,occurred:s.block_time,coinbase};
}
const explorers=['https://mempool.space/api','https://blockstream.info/api'];
async function get(base:string,path:string){
 const r=await fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(6500),headers:{accept:'application/json, text/plain'}});
 if(!r.ok)throw reject('Bitcoin indexers could not both confirm this transaction.',503);
 return new TextDecoder('utf-8',{fatal:true}).decode(await limitedBody(r.body,640_000)).trim();
}
export async function verifyTreasuryTx(txid:string,script:string){
 const parsed=await Promise.all(explorers.map(async base=>{
   const raw=JSON.parse(await get(base,'/tx/'+txid)),proof=parseTreasuryTx(raw,txid,script);
   const [height,block]=await Promise.all([get(base,'/blocks/tip/height'),get(base,'/block-height/'+proof.height)]);
   if(!/^[1-9][0-9]{0,7}$/.test(height)||block!==proof.blockHash||Number(height)-proof.height+1<(proof.coinbase?100:6))
      throw reject('Wait for the required Bitcoin confirmations. No entry was recorded.');
   return proof;
 }));
 if(JSON.stringify(parsed[0])!==JSON.stringify(parsed[1]))throw reject('The independent Bitcoin indexers disagree. No entry was recorded.',503);
 return parsed[0];
}
type Entry={txid:string;category:string;delta:number;fee:number;height:number;occurred:number};
export async function btcAccounting(db:D1Database,address:string|undefined){
 if(!bitcoinTreasuryScript(address))return {status:address?'invalid-address':'not-configured',address:null,activity:null};
 const [sum,rows]=await Promise.all([
  db.prepare(`SELECT COUNT(*) AS count,COALESCE(SUM(CASE WHEN delta>0 THEN delta ELSE 0 END),0) AS inSats,
    COALESCE(SUM(CASE WHEN delta<0 THEN -delta ELSE 0 END),0) AS outSats,
    COALESCE(SUM(delta),0) AS retained,COALESCE(SUM(fee),0) AS includedFees,
    COALESCE(SUM(CASE WHEN category='pool-labeled' AND delta>0 THEN delta ELSE 0 END),0) AS poolLabeled
    FROM lammb_btc_entries WHERE address=?`).bind(address).first<{count:number;inSats:number;outSats:number;retained:number;includedFees:number;poolLabeled:number}>(),
  db.prepare('SELECT txid,category,delta,fee,height,occurred FROM lammb_btc_entries WHERE address=? ORDER BY height DESC,txid DESC LIMIT 25')
    .bind(address).all<Entry>(),
 ]);
 if(!sum||Object.values(sum).some(n=>!Number.isSafeInteger(n)))throw reject('Ledger totals could not be represented safely.',503);
 return {status:'watch-only',address,activity:{...sum,entries:rows.results}};
}
export async function importBtcEntry(db:D1Database,config:string|undefined,actor:string,raw:unknown){
 const proofScript=bitcoinTreasuryScript(config),body=object(raw);
 if(!proofScript||!config)throw reject('Configure a dedicated native Bitcoin mainnet receiving address first.',409);
 const txid=typeof body.txid==='string'?body.txid.trim().toLowerCase():'',category=body.category;
 if(!txPattern.test(txid)||!['unattributed','direct-btc','pool-labeled','treasury-spend'].includes(String(category))||
    Object.keys(body).some(k=>!['txid','category'].includes(k)))throw reject('Enter a Bitcoin mainnet transaction ID and classification.',400);
 if(await db.prepare('SELECT 1 FROM lammb_btc_entries WHERE txid=?').bind(txid).first())return {added:false};
 const proof=await verifyTreasuryTx(txid,proofScript);
 if((category==='treasury-spend')!==(proof.delta<0))throw reject('Classification does not match the direction of the treasury movement.');
 const result=await db.prepare(`INSERT INTO lammb_btc_entries(txid,address,category,delta,fee,height,block_hash,occurred,recorded,actor)
  VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(txid) DO NOTHING`).bind(txid,config,category,proof.delta,proof.fee,proof.height,proof.blockHash,
    proof.occurred,Date.now(),actor).run();
 return {added:result.meta.changes===1};
}

export function confirmedAddressStats(input:unknown,address:string){
 const raw=object(input),row=object(raw.chain_stats);
 if(raw.address!==address||!checked(row.funded_txo_sum)||!checked(row.spent_txo_sum)||
    row.spent_txo_sum>row.funded_txo_sum||!checked(row.tx_count,100_000_000))throw Error('Invalid address evidence');
 return {confirmedSats:row.funded_txo_sum-row.spent_txo_sum,confirmedTransactions:row.tx_count};
}
/** Owner-only read. A pair of matching observations is a balance check, not attribution. */
export async function reconcileTreasuryAddress(address:string|undefined){
 if(!address||!bitcoinTreasuryScript(address))return {status:'not-configured'} as const;
 try{
  const both=await Promise.all(explorers.map(async base=>confirmedAddressStats(JSON.parse(await get(base,'/address/'+address)),address)));
  if(both[0].confirmedSats!==both[1].confirmedSats||both[0].confirmedTransactions!==both[1].confirmedTransactions)return {status:'disagreement'} as const;
  return {status:'agreed',...both[0],checkedAt:Date.now()} as const;
 }catch{return {status:'unavailable'} as const;}
}
