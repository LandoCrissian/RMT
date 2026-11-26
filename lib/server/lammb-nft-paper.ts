import {bytesToHex,hexToBytes,utf8ToBytes} from '@noble/hashes/utils';
import {keccak_256} from '@noble/hashes/sha3';
import {ASSETS} from '../lammb-vault';
import {addressWord,hexWord,isAddress,quantity,tag,vaultChain,wordValue} from './lammb-rpc';
import {SEAPORT} from './lammb-royalties';
import {boundedBody} from './bounded-market-body';
import {readOpenSeaCredential} from './opensea-rotation';
import {readDirectoryUsdSnapshot,refreshDirectoryUsd} from './directory-usd';
import {currentPhase,radarObject,type Radar} from '../lammb-mint-radar';
import {walletDrops,isWalletDrop,type WalletDrop} from '../lammb-mint-wallet';
import {walletMintRead} from './lammb-mint-wallet';
import {replayNftPaper,seedPaper,type Paper,type Quote} from '../lammb-nft-paper';
const stateKey='intelligence/lammb-nft-paper-v1.json',zero='0x'+'0'.repeat(40),zeroKey='0x'+'0'.repeat(64);
const hash=(input:string)=>bytesToHex(keccak_256(hexToBytes(input)));
const sig=(input:string)=>bytesToHex(keccak_256(utf8ToBytes(input)));
const offerSig='OfferItem(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount)';
const takeSig='ConsiderationItem(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount,address recipient)';
const orderSig='OrderComponents(address offerer,address zone,OfferItem[] offer,ConsiderationItem[] consideration,uint8 orderType,uint256 startTime,uint256 endTime,bytes32 zoneHash,uint256 salt,bytes32 conduitKey,uint256 counter)'+takeSig+offerSig;
const u=(x:unknown)=>typeof x==='string'&&/^\d{1,77}$/.test(x)&&BigInt(x)<BigInt(2)**BigInt(256)?BigInt(x):null;
const addr=(x:unknown)=>typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x)?x.toLowerCase():null;
const id=(x:unknown)=>typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x)?x.toLowerCase():null;
const numeric=(x:unknown)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0?BigInt(x):u(x);
export function parseFundedCandidate(raw:unknown,contract:string,now:number){
 const x=radarObject(raw),data=radarObject(x.protocol_data),p=radarObject(data.parameters),order=id(x.order_hash);
 const maker=addr(p.offerer),zone=addr(p.zone),start=u(p.startTime),end=u(p.endTime),counter=u(p.counter),salt=u(p.salt),zoneHash=id(p.zoneHash);
 if(!['robinhood','robinhood_chain','robinhood-chain'].includes(String(x.chain))||addr(x.protocol_address)!==SEAPORT||
   !order||!maker||!isAddress(maker)||!zone||!zoneHash||numeric(p.orderType)!==BigInt(0)||id(p.conduitKey)!==zeroKey||
   start===null||end===null||counter===null||salt===null||start>BigInt(Math.floor(now/1000))||end<=BigInt(Math.floor(now/1000))||
   !Array.isArray(p.offer)||p.offer.length!==1||!Array.isArray(p.consideration)||p.consideration.length<1||p.consideration.length>5||
   numeric(p.totalOriginalConsiderationItems)!==BigInt(p.consideration.length))return null;
 const o=radarObject(p.offer[0]),gross=u(o.startAmount);
 if(numeric(o.itemType)!==BigInt(1)||addr(o.token)!==ASSETS.WETH.address||u(o.identifierOrCriteria)!==BigInt(0)||gross===null||gross===BigInt(0)||gross!==u(o.endAmount))return null;
 const oHash=hash(sig(offerSig)+hexWord(1)+addressWord(ASSETS.WETH.address)+hexWord(0)+hexWord(gross)+hexWord(gross));
 const take:string[]=[],payment:{recipient:string;amount:bigint}[]=[],encoded:string[]=[];let deduction=BigInt(0),nft=0,nftIndex=-1;
 for(const item of p.consideration){
  const c=radarObject(item),t=numeric(c.itemType),token=addr(c.token),ref=u(c.identifierOrCriteria),amt=u(c.startAmount),recipient=addr(c.recipient);
  if(t===null||!token||!recipient||recipient===zero||ref!==BigInt(0)||amt===null||amt<BigInt(1)||amt!==u(c.endAmount))return null;
  if(t===BigInt(4)&&token===contract&&amt===BigInt(1)&&recipient===maker){nft++;nftIndex=encoded.length;}
  else if(t===BigInt(1)&&token===ASSETS.WETH.address&&recipient!==maker){deduction+=amt;payment.push({recipient,amount:amt});}
  else return null;
  const itemData=hexWord(t)+addressWord(token)+hexWord(ref)+hexWord(amt)+hexWord(amt)+addressWord(recipient);
  encoded.push(itemData);take.push(hash(sig(takeSig)+itemData));
 }
 if(nft!==1||deduction>=gross)return null;
 const actual='0x'+hash(sig(orderSig)+addressWord(maker)+addressWord(zone)+hash(oHash)+hash(take.join(''))+hexWord(0)+hexWord(start)+hexWord(end)+zoneHash.slice(2)+hexWord(salt)+zeroKey.slice(2)+hexWord(counter));
 return actual===order?{order,maker,gross,deduction,counter,start,end,zone,zoneHash,salt,payment,encoded,nftIndex}:null;
}
export function bidFunded(status:unknown,balance:bigint,allowance:bigint,counter:bigint,q:NonNullable<ReturnType<typeof parseFundedCandidate>>){
 if(typeof status!=='string'||!/^0x(?:[0-9a-f]{64}){4}$/i.test(status))return false;
 const [validated,cancelled,filled,size]=status.slice(2).match(/.{64}/g)!.map(v=>BigInt('0x'+v));
 return validated===BigInt(1)&&cancelled===BigInt(0)&&filled===BigInt(0)&&size===BigInt(0)&&balance>=q.gross&&allowance>=q.gross&&counter===q.counter;
}
async function funding(q:NonNullable<ReturnType<typeof parseFundedCandidate>>){
 return vaultChain(async(rpc,head)=>{
  const at=tag(head.number),read=(to:string,data:string)=>rpc('eth_call',[{to,data},at]);
  const [status,balance,allowance,counter]=await Promise.all([
    read(SEAPORT,'0x'+sig('getOrderStatus(bytes32)').slice(0,8)+q.order.slice(2)),
    read(ASSETS.WETH.address,'0x70a08231'+addressWord(q.maker)),
    read(ASSETS.WETH.address,'0xdd62ed3e'+addressWord(q.maker)+addressWord(SEAPORT)),
    read(SEAPORT,'0x'+sig('getCounter(address)').slice(0,8)+addressWord(q.maker)),
  ]);
  return BigInt(head.timestamp)>=q.start&&BigInt(head.timestamp)<q.end&&bidFunded(status,wordValue(balance),wordValue(allowance),wordValue(counter),q);
 });
}
// ABI tuples are encoded from the same completely validated order components.
const dynamic=(data:string)=>({data});
function abi(parts:(string|ReturnType<typeof dynamic>)[]){
 let head='',tail='';for(const x of parts){if(typeof x==='string')head+=x;else{head+=hexWord(32*parts.length+tail.length/2);tail+=x.data;}}
 return head+tail;
}
type Bid=NonNullable<ReturnType<typeof parseFundedCandidate>>;
const seaDrop='0x00005ea00ac477b1030ce78506496e8c2de24bf5';
const simulated='0x0000000000000000000000000000000020ad0101';
const w=(n:number|bigint)=>hexWord(n);
const selector=(name:string)=>'0x'+sig(name).slice(0,8);
const transfer='0x'+sig('Transfer(address,address,uint256)');
export function exitCalldata(q:Bid,tokenId:bigint){
 const oneOffer=w(1)+w(1)+addressWord(ASSETS.WETH.address)+w(0)+w(q.gross)+w(q.gross);
 const consideration=w(q.encoded.length)+q.encoded.join('');
 const params=abi([addressWord(q.maker),addressWord(q.zone),dynamic(oneOffer),dynamic(consideration),w(0),w(q.start),w(q.end),q.zoneHash.slice(2),w(q.salt),zeroKey.slice(2),w(q.encoded.length)]);
 const advanced=abi([dynamic(params),w(1),w(1),dynamic(w(0)),dynamic(w(0))]);
 const resolver=abi([w(0),w(1),w(q.nftIndex),w(tokenId),dynamic(w(0))]);
 const resolvers=w(1)+abi([dynamic(resolver)]);
 return selector('fulfillAdvancedOrder(((address,address,(uint8,address,uint256,uint256,uint256)[],(uint8,address,uint256,uint256,uint256,address)[],uint8,uint256,uint256,bytes32,uint256,bytes32,uint256),uint120,uint120,bytes,bytes),(uint256,uint8,uint256,uint256,bytes32[])[],bytes32,address)')+
   abi([dynamic(advanced),dynamic(resolvers),zeroKey.slice(2),addressWord(simulated)]);
}
export function mintedToken(raw:unknown,contract:string){
 if(!Array.isArray(raw)||raw.length>80)return null;
 const found=raw.map(radarObject).filter(x=>addr(x.address)===contract&&Array.isArray(x.topics)&&x.topics.length===4&&x.topics[0]===transfer&&x.topics[1]===zeroKey&&x.topics[2]==='0x'+addressWord(simulated));
 return found.length===1?id((found[0].topics as unknown[])[3]):null;
}
function receivers(raw:unknown){
 if(typeof raw!=='string'||!/^0x(?:[0-9a-f]{64}){3,18}$/i.test(raw))return null;
 const x=raw.slice(2).match(/.{64}/g)!;
 return BigInt('0x'+x[0])===BigInt(32)&&BigInt('0x'+x[1])===BigInt(x.length-2)?x.slice(2).map(v=>'0x'+v.slice(24)).find(isAddress)??null:null;
}
async function proveRoundTrip(slug:WalletDrop,q:Bid,rate:number):Promise<Quote|null>{
 const state=await walletMintRead(slug,simulated);if(state.publicStatus!=='room')return null;
 return vaultChain(async(rpc,head)=>{
  // Require both proofs to read the same verified block; otherwise retry next cycle.
  const at=tag(state.block);
  if(head.number<state.block||head.number-state.block>1200||head.timestamp-state.timestamp>120)return null;
  if(state.timestamp<Number(q.start)||state.timestamp>=Number(q.end))return null;
  const contract=walletDrops[slug].address,toHex=(n:bigint)=>'0x'+n.toString(16);
  const read=(to:string,data:string)=>rpc('eth_call',[{to,data},at]);
  const [raw,gas,before]=await Promise.all([
   read(seaDrop,selector('getAllowedFeeRecipients(address)')+addressWord(contract)),rpc('eth_gasPrice',[]),
   read(ASSETS.WETH.address,'0x70a08231'+addressWord(simulated))
  ]);
  const feeRecipient=receivers(raw),rateWei=quantity(gas),price=BigInt(state.nativePriceWei);
  if(!feeRecipient||rateWei<=BigInt(0)||price>BigInt('20000000000000000'))return null;
  const call=(to:string,data:string,value='0x0')=>({from:simulated,to,data,value,gas:'0xb71b0'});
  const mint=call(seaDrop,selector('mintPublic(address,address,address,uint256)')+addressWord(contract)+addressWord(feeRecipient)+addressWord(zero)+w(1),toHex(price));
  const sim=async(calls:ReturnType<typeof call>[])=>{
   const raw=await rpc('eth_simulateV1',[{blockStateCalls:[{stateOverrides:{[simulated]:{balance:'0xde0b6b3a7640000'}},calls}],validation:false},at]);
   const ops=Array.isArray(raw)&&raw.length===1?radarObject(raw[0]).calls:null;
   return Array.isArray(ops)&&ops.length===calls.length&&ops.every(x=>radarObject(x).status==='0x1')?ops.map(radarObject):null;
  };
  const first=await sim([mint]),token=first&&mintedToken(first[0].logs,contract);if(!token)return null;
  const royalty=await read(contract,selector('royaltyInfo(uint256,uint256)')+token.slice(2)+w(q.gross));
  if(typeof royalty!=='string'||!/^0x0{24}[a-f0-9]{104}$/i.test(royalty))return null;
  const receiver='0x'+royalty.slice(26,66).toLowerCase(),owed=BigInt('0x'+royalty.slice(66));
  const covered=q.payment.filter(x=>x.recipient===receiver).reduce((a,b)=>a+b.amount,BigInt(0));
  if(owed>covered)return null;
  const approve=call(contract,selector('approve(address,uint256)')+addressWord(SEAPORT)+token.slice(2));
  const result=await sim([mint,approve,call(SEAPORT,exitCalldata(q,BigInt(token))),call(ASSETS.WETH.address,'0x70a08231'+addressWord(simulated))]);
  if(!result||mintedToken(result[0].logs,contract)!==token||wordValue(result[2].returnData)!==BigInt(1)||
   wordValue(result[3].returnData)-wordValue(before)!==q.gross-q.deduction)return null;
  const cents=(wei:bigint,upper:boolean)=>Number((wei*BigInt(rate)+(upper?BigInt('999999999999999999'):BigInt(0)))/BigInt('1000000000000000000'));
  const fee=(steps:number[])=>cents(steps.reduce((sum,x)=>sum+quantity(result[x].gasUsed),BigInt(0))*rateWei*BigInt(2),true);
  return {id:q.order,slug,at:state.timestamp*1000,block:state.block,liquidity:true,eligible:true,safe:true,royaltiesKnown:true,gross:cents(q.gross,false),deductions:cents(q.deduction,true),mint:cents(price,true),entryGas:fee([0]),exitGas:fee([1,2])};
 });
}
type Stored={state:Paper;lease:number;retryAt?:number};
export async function readNftPaper(bucket:R2Bucket|undefined){
 const object=await bucket?.get(stateKey),r=await object?.json<Stored>();return {object,state:r?.state??seedPaper(),lease:r?.lease??0,retryAt:r?.retryAt??0};
}
export async function advanceNftPaper(bucket:R2Bucket,radar:Radar,bootstrap:string|undefined,rotation:string|undefined,now=Date.now(),read:typeof fetch=fetch){
 const frame=radar.frames[0];if(!frame||now<frame.at||now-frame.at>7_200_000||radar.status!=='observed')return;
 const {object,state,lease,retryAt}= await readNftPaper(bucket);
 if(state.sourceAt>=frame.at||now-lease<120_000||now<retryAt)return;
 const lock=await bucket.put(stateKey,JSON.stringify({state,lease:now}),{onlyIf:object?{etagMatches:object.etag}:{etagDoesNotMatch:'*'}});if(!lock)return;
 let rate=(await readDirectoryUsdSnapshot(bucket,now)).rate;
 if(!rate)rate=await refreshDirectoryUsd(bucket,now).catch(()=>null);
 const cashRate=rate?{cents:rate.centsPerEth,at:rate.observedAt}:null;
 const quotes:Quote[]=[],reasons:Paper['log']=[], budgets=radar.quota!==null&&radar.quota>12;
 const token=budgets?await readOpenSeaCredential(bucket,bootstrap,rotation,now):null;
 let status=token?'observed':'not-checked',count=0,retry=0;
 const candidates=frame.drops.filter(d=>isWalletDrop(d.slug)&&d.contract===walletDrops[d.slug].address&&currentPhase(d,now).kind==='observed'&&currentPhase(d,now).phase?.kind==='public').slice(0,2);
 if(!candidates.length)reasons.push({at:now,reason:'no-market'});
 for(const d of candidates){
  let reason:Paper['log'][number]['reason']='not-checked';
  if(token&&status==='observed')try{
   const response=await read('https://api.opensea.io/api/v2/offers/collection/'+d.slug+'?limit=4',{headers:{'x-api-key':token,accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(3500)});
   if(!response.ok){status='http-'+response.status;
     if(response.status===429){const after=response.headers.get('retry-after')??'',reset=response.headers.get('x-ratelimit-reset')??'';
       const wait=/^\d{1,8}$/.test(after)?now+1000*Number(after):Date.parse(after);
       retry=Math.max(now+3_600_000,Number.isFinite(wait)?wait:0,/^\d{1,12}$/.test(reset)?1000*Number(reset):0);}
void response.body?.cancel().catch(()=>undefined);}
   else{
    const results=radarObject(JSON.parse(await boundedBody(response,190_000))).offers;
    if(!Array.isArray(results)||results.length>4)status='unsupported';
    else{
     const q=results.map(x=>parseFundedCandidate(x,d.contract,now)).find(x=>x!==null);
     const proven=q&&await funding(q).catch(()=>false);
     reason=proven?'no-royalty-proof':'no-funded-bid';
     if(proven&&q){count++;
       const quote=cashRate&&isWalletDrop(d.slug)?await proveRoundTrip(d.slug,q,cashRate.cents).catch(()=>null):null;
       if(quote)quotes.push(quote);}

    }
   }
  }catch{status='unavailable';}
  if(!quotes.some(q=>q.slug===d.slug))reasons.push({at:now,slug:d.slug,reason});
 }
 // No quote is emitted without a successful synthetic on-chain round trip.
 const next=replayNftPaper(state,Date.now(),cashRate,quotes,reasons,{status,count});
 next.sourceAt=frame.at;
 await bucket.put(stateKey,JSON.stringify({state:next,lease:now,retryAt:retry}),{onlyIf:{etagMatches:lock.etag}});
}
