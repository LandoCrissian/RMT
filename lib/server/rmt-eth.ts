import {InputError} from '../submission-validation';
import {GENESIS_CONTRACT,ROBINHOOD_CHAIN_ID} from '../lammb-vault';
import {isAddress,parseBlock,quantity,tag,txPattern,vaultChain,type VaultRpc} from './lammb-rpc';
import {verifyRoyaltySafe} from './lammb-safe';
import {limitedBody,object} from './bounded-data';

export type AdEthConfig={RMT_AD_MODE?:string;RMT_AD_ETH_TREASURY?:string;RMT_AD_METRICS_SECRET?:string};
export type EthInvoice={recipient:string;wei:string;rate:string;issued:number;expires:number};
export const ETH_QUOTE_MS=20*60_000;
export const ETH_RECEIPT_GRACE=24*60*60_000;
export const reject=(message:string,status=409)=>new InputError(message,status);
export const storageOrigins=new Set(['https://rmtlaunch.fun','https://www.rmtlaunch.fun','https://rmt-hub.wise-elf-8473.chatgpt.site']);
export const checkoutMode=(config:AdEthConfig)=>config.RMT_AD_MODE==='live'&&isAddress(config.RMT_AD_ETH_TREASURY)&&(config.RMT_AD_METRICS_SECRET??'').length>=32?'live' as const:null;
const quoteUnavailable=()=>reject('A fresh ETH price could not be verified. Try again in a moment.',503);
export const parsePrice=(value:unknown,now:number)=>{
  const p=object(value);
  const stamp=typeof p.time==='string'?Date.parse(p.time):NaN;
  if(typeof p.price!=='string'||!/^\d{2,6}(?:\.\d{1,8})?$/.test(p.price)||!Number.isFinite(stamp)||stamp>now+10_000||now-stamp>90_000)throw quoteUnavailable();
  const [whole,decimal='']=p.price.split('.'),fraction=decimal.padEnd(3,'0');
  const cents=BigInt(whole)*BigInt(100)+BigInt(fraction.slice(0,2))+(fraction[2]>='5'?BigInt(1):BigInt(0));
  if(cents<BigInt(5_000)||cents>BigInt(10_000_000))throw quoteUnavailable();
  return {rate:(cents/BigInt(100)).toString()+'.'+(cents%BigInt(100)).toString().padStart(2,'0'),cents};
};
const ceil=(a:bigint,b:bigint)=>(a+b-BigInt(1))/b;
export function invoiceWei(cents:number,rateCents:bigint,nonce:number){
  if(!Number.isSafeInteger(cents)||cents<=0||rateCents<=BigInt(0)||!Number.isInteger(nonce)||nonce<1||nonce>999999)throw quoteUnavailable();
  // Round up to 8 decimal places, then add an invoice discriminator under 0.00000001 ETH.
  return (ceil(BigInt(cents)*BigInt(100_000_000),rateCents)*BigInt(10_000_000_000)+BigInt(nonce)*BigInt(10_000)).toString();
}
const coinbase='https://api.exchange.coinbase.com/products/ETH-USD/ticker';
const kraken='https://api.kraken.com/0/public/Trades?pair=ETHUSD&count=1';
async function quoteData(url:string){
  const response=await fetch(url,{headers:{accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(9000)});
  if(!response.ok)throw quoteUnavailable();
  return object(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await limitedBody(response.body,8192))));
}
export async function readEthPrice(){
  const primary=quoteData(coinbase).then(data=>parsePrice(data,Date.now()));
  const alternate=quoteData(kraken).then(data=>{
    const trades=object(data.result).XETHZUSD;
    if(!Array.isArray(data.error)||data.error.length||!Array.isArray(trades)||trades.length!==1||!Array.isArray(trades[0])||
      typeof trades[0][2]!=='number'||!Number.isFinite(trades[0][2]))throw quoteUnavailable();
    return parsePrice({price:trades[0][0],time:new Date(trades[0][2]*1000).toISOString()},Date.now());
  });
  try{return await Promise.any([primary,alternate]);}catch{throw quoteUnavailable();}
}
let lastProof:{recipient:string;until:number}|null=null;
const probeSender='0x0000000000000000000000000000000020ad0101';
export async function verifyAdTreasury(recipient:string){
  if(lastProof?.recipient===recipient&&lastProof.until>Date.now())return;
  if(!isAddress(recipient)||recipient===GENESIS_CONTRACT||BigInt(recipient)<BigInt(65536))
    throw reject('Choose a normal Robinhood Chain wallet.',503);
  const kind=await vaultChain(async(rpc,head)=>{
    const at=tag(head.number),code=await rpc('eth_getCode',[recipient,at]);
    if(typeof code!=='string'||!/^0x(?:[0-9a-f]{2})*$/i.test(code))throw reject('The receiving wallet could not be checked.',503);
    if(code==='0x')return 'wallet';
    const delegated=/^0xef0100[0-9a-f]{40}$/i.test(code);
    // This is only an eth_call with ephemeral sender balance, never a broadcast or a transfer.
    const receive=await rpc('eth_call',[{from:probeSender,to:recipient,value:'0x1',data:'0x'},at,{[probeSender]:{balance:'0xde0b6b3a7640000'}}],true);
    if(receive!=='0x')throw reject('The receiving wallet did not accept a direct native ETH simulation.',503);
    return delegated?'wallet':'contract';
  });
  if(kind==='contract')await verifyRoyaltySafe(recipient);
  lastProof={recipient,until:Date.now()+60_000};
}

export type NativeProof={hash:string;payer:string;block:number;blockHash:string;timestamp:number};
const mismatch=()=>reject('That transaction is not the quoted native ETH payment on Robinhood Chain.',422);
export async function inspectNativeEth(rpc:VaultRpc,hash:string,invoice:EthInvoice):Promise<NativeProof|null>{
  const [txData,receiptData]=await Promise.all([rpc('eth_getTransactionByHash',[hash]),rpc('eth_getTransactionReceipt',[hash])]);
  if(!txData||!receiptData)return null;
  const tx=object(txData),receipt=object(receiptData);
  const sameAddress=(a:unknown,b:string)=>isAddress(a)&&a.toLowerCase()===b;
  if(tx.hash!==hash||receipt.transactionHash!==hash||!sameAddress(tx.to,invoice.recipient)||!sameAddress(receipt.to,invoice.recipient)||
    !isAddress(tx.from)||!sameAddress(receipt.from,tx.from.toLowerCase())||tx.input!=='0x'||receipt.status!=='0x1'||
    typeof tx.value!=='string'||!/^0x[0-9a-f]+$/i.test(tx.value)||BigInt(tx.value)!==BigInt(invoice.wei)||
    (tx.chainId!==undefined&&tx.chainId!==null&&quantity(tx.chainId)!==BigInt(ROBINHOOD_CHAIN_ID))||
    typeof tx.blockHash!=='string'||!txPattern.test(tx.blockHash)||tx.blockHash!==receipt.blockHash||tx.blockNumber!==receipt.blockNumber)throw mismatch();
  const blockNumber=quantity(tx.blockNumber);
  if(blockNumber>BigInt(Number.MAX_SAFE_INTEGER))throw mismatch();
  const block=Number(blockNumber);
  const [canonical,finalized]=await Promise.all([
    rpc('eth_getBlockByNumber',[tag(block),false]).then(parseBlock),
    rpc('eth_getBlockByNumber',['finalized',false]).then(parseBlock),
  ]);
  if(canonical.number!==block||canonical.hash!==tx.blockHash.toLowerCase())throw mismatch();
  if(finalized.number<block)return null;
  if(finalized.number===block&&finalized.hash!==canonical.hash)throw mismatch();
  const timestamp=canonical.timestamp*1000;
  if(timestamp<Math.floor(invoice.issued/1000)*1000||timestamp>Date.now()+120_000)throw mismatch();
  return {hash,payer:tx.from.toLowerCase(),block,blockHash:canonical.hash,timestamp};
}
export function verifyNativeEth(hash:string,invoice:EthInvoice){
  return vaultChain(rpc=>inspectNativeEth(rpc,hash,invoice),true);
}
