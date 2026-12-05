import {SEADROP,type Evidence} from './nft-discovery';
import {addressWord,chainUnavailable,hexWord,isAddress,parseBlock,publicMintChain,tag,type VaultRpc} from './lammb-rpc';
import {codeMatches,seaHash} from './lammb-mint-wallet';
import type {Drop,Phase} from '../lammb-mint-radar';

type ScheduleEvent = Extract<Evidence,{kind:'schedule'}>;
const tokenInterface='80ac58cd';
const yes='0x'+hexWord(1), no='0x'+hexWord(0);
const native='0x'+'0'.repeat(40);

export function screenedContractName(value:unknown){
 if(typeof value!=='string'||value.length>322||!/^0x[0-9a-f]+$/i.test(value))return null;
 const data=value.slice(2);
 if(data.slice(0,64)!==hexWord(32))return null;
 const length=Number('0x'+data.slice(64,128));
 if(!Number.isSafeInteger(length)||length<2||length>80||data.length!==128+Math.ceil(length/32)*64||
    /[^0]/.test(data.slice(128+length*2)))return null;
 try{
  const bytes=Uint8Array.from(data.slice(128,128+length*2).match(/../g)!,part=>parseInt(part,16));
  const name=new TextDecoder('utf-8',{fatal:true}).decode(bytes).trim();
  if(name.length<2||!/[\p{L}]/u.test(name)||!/^[\p{L}\p{N}][\p{L}\p{N} .,!?'’_&#+()-]*$/u.test(name)||
     /www\.|\.(?:com|xyz|net|io)\b|\b(?:claim now|airdrop|connect wallet)\b/i.test(name)||
     /^(?:test(?:ing)?|example|untitled|sample)(?:[ _-]*(?:nft|collection|\d+))*$/i.test(name)||
     /\b[a-z]{2,}\d+[a-z]+\d*[a-z]*\b/i.test(name))return null;
  return name;
 }catch{return null;}
}

export function corroboratedChainPhase(evidence:ScheduleEvent,raw:unknown):Phase|null {
 const schedule=evidence.schedule;
 if(!schedule||schedule.starts<1||schedule.ends>253402300799||schedule.ends<=schedule.starts)return null;
 const exact='0x'+[BigInt(schedule.priceWei),schedule.starts,schedule.ends,schedule.walletCap,
  schedule.feeBps,Number(schedule.restrictedFeeRecipient)].map(hexWord).join('');
 if(raw!==exact)return null;
 return {id:'seadrop-public',label:'',kind:'public',start:schedule.starts*1000,end:schedule.ends*1000,
  wei:schedule.priceWei,currency:native,limit:schedule.walletCap,cap:null};
}

async function readContract(rpc:VaultRpc,evidence:Evidence,at:string,checked:number,block:number,verifySchedule:boolean):Promise<Drop|null>{
 const address=evidence.contract;
 if(!isAddress(address))return null;
 const call=(data:string)=>rpc('eth_call',[{to:address,data,gas:'0x493e0'},at],true);
 const supports=(id:string)=>call('0x01ffc9a7'+id.padEnd(64,'0'));
 const [code,erc165,invalid,standard,rawName,terms]=await Promise.all([
  rpc('eth_getCode',[address,at]),supports('01ffc9a7'),supports('ffffffff'),supports(tokenInterface),
  call('0x06fdde03'),
  verifySchedule&&evidence.kind==='schedule'&&evidence.schedule?rpc('eth_call',[{to:SEADROP,data:'0xbc6a629c'+addressWord(address),gas:'0x493e0'},at],true):null,
 ]);
 const name=screenedContractName(rawName);
 if(!name||typeof code!=='string'||code.length>49154||!/^0x(?:[0-9a-f]{2})+$/i.test(code)||
    erc165!==yes||invalid!==no)return null;
 if(standard!==yes&&await supports('d9b67a26')!==yes)return null;
 const phase=evidence.kind==='schedule'?corroboratedChainPhase(evidence,terms):null;
 return {slug:'chain-4663-'+address.slice(2),name,contract:address,at:checked,active:null,remaining:null,minted:null,
  scheduleFeeBps:phase&&evidence.kind==='schedule'?evidence.schedule?.feeBps:undefined,discoveryBlock:phase?evidence.block:undefined,chainIdentityBlock:block,phases:phase?[phase]:[]};
}

export function screenChainProjectBatch(evidence:Evidence[],finalized:number,chain=publicMintChain){
 if(evidence.length>3||!Number.isSafeInteger(finalized)||finalized<1)throw Error('Invalid chain screening batch');
 return chain(async(rpc,head)=>{
  if(head.number<finalized||evidence.some(row=>row.block>finalized))throw chainUnavailable();
  // The discovery event is finalized. Read identity and current terms at
  // a pinned recent block, which public nodes can serve without archive state.
  const block=head, at=tag(block.number);
  const verifySchedule=codeMatches(await rpc('eth_getCode',[SEADROP,at]).catch(()=>null),seaHash);
  const screened=await Promise.allSettled(evidence.map(row=>readContract(rpc,row,at,block.timestamp*1000,block.number,verifySchedule)));
  const after=parseBlock(await rpc('eth_getBlockByNumber',[at,false]));
  if(after.hash!==block.hash||after.number!==block.number)throw chainUnavailable();
  return screened.map(row=>row.status==='fulfilled'?row.value:undefined);
 });
}
