import {bytesToHex,hexToBytes,utf8ToBytes} from '@noble/hashes/utils';
import {keccak_256} from '@noble/hashes/sha3';
import {ASSETS} from '../lammb-vault';
import {addressWord,hexWord,isAddress,parseBlock,quantity,tag,vaultChain,wordValue,type VaultRpc} from './lammb-rpc';
import {SEAPORT} from './lammb-royalties';
import {boundedBody} from './bounded-market-body';
import {readOpenSeaCredential} from './opensea-rotation';
import {readDirectoryUsdSnapshot,refreshDirectoryUsd} from './directory-usd';
import {currentPhase,radarObject,type Radar} from '../lammb-mint-radar';
import {walletDrops,isWalletDrop,type WalletDrop} from '../lammb-mint-wallet';
import {verifyMintCollection,walletMintRead} from './lammb-mint-wallet';
import {auditLegacy,paperChain,paperMoney,replayNftPaper,seedPaper,strategy,type Frame,type Lot,type Paper,type Quote} from '../lammb-nft-paper';
import {baseline,firstPositiveFrame,legacyKey,paperKey,readPaperProfitReceipt,saveEvidence,type PaperHead} from './lammb-nft-journal';
import {holdOpenSea,openSeaCooldown,openSeaRetryAfter} from './opensea-cooldown';
const zero='0x'+'0'.repeat(40),zeroKey='0x'+'0'.repeat(64);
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
   start===null||end===null||counter===null||salt===null||start>BigInt(Math.floor(now/1000))||end<=BigInt(Math.floor(now/1000))||end>BigInt(253402300799)||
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
async function funding(q:Bid,rpc:VaultRpc,block:number,timestamp:number){
 if(BigInt(timestamp)<q.start||BigInt(timestamp)>=q.end)return null;
 const at=tag(block),read=(to:string,data:string)=>rpc('eth_call',[{to,data},at]);
 const [status,balance,allowance,counter]=await Promise.all([
  read(SEAPORT,'0x'+sig('getOrderStatus(bytes32)').slice(0,8)+q.order.slice(2)),
  read(ASSETS.WETH.address,'0x70a08231'+addressWord(q.maker)),
  read(ASSETS.WETH.address,'0xdd62ed3e'+addressWord(q.maker)+addressWord(SEAPORT)),
  read(SEAPORT,'0x'+sig('getCounter(address)').slice(0,8)+addressWord(q.maker))
 ]);
 const b=wordValue(balance),a=wordValue(allowance),c=wordValue(counter);
 return bidFunded(status,b,a,c,q)?{balance:b.toString(),allowance:a.toString(),counter:c.toString(),orderCounter:q.counter.toString(),start:Number(q.start),end:Number(q.end),validated:true as const,cancelled:false as const,filled:false as const}:null;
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
type Call={from:string;to:string;data:string;value:string;gas:string};
const call=(to:string,data:string,value='0x0',from=simulated):Call=>({from,to,data,value,gas:'0xb71b0'});
const blockMatches=async(rpc:VaultRpc,block:number,hash:string)=>
 parseBlock(await rpc('eth_getBlockByNumber',[tag(block),false])).hash===hash;
async function sequence(rpc:VaultRpc,at:string,calls:Call[],holder?:string){
 const funded={balance:'0xde0b6b3a7640000'};
 // Overrides are confined to this ephemeral RPC. No send/sign methods, real transfers or persistent approvals.
 const raw=await rpc('eth_simulateV1',[{blockStateCalls:[{stateOverrides:{[simulated]:funded,...(holder?{[holder]:funded}:{})},calls}],validation:false},at]);
 const ops=Array.isArray(raw)&&raw.length===1?radarObject(raw[0]).calls:null;
 return Array.isArray(ops)&&ops.length===calls.length&&ops.every(x=>radarObject(x).status==='0x1')?ops.map(radarObject):null;
}
const balanceCall='0x70a08231'+addressWord(simulated);
export function exactTransfer(raw:unknown,contract:string,token:string,from:string,to:string){
 return Array.isArray(raw)&&raw.length<=80&&raw.map(radarObject).filter(x=>addr(x.address)===contract&&Array.isArray(x.topics)&&
  x.topics.length===4&&x.topics[0]===transfer&&x.topics[1]==='0x'+addressWord(from)&&x.topics[2]==='0x'+addressWord(to)&&x.topics[3]===token).length===1;
}
// Same offer fetch and one full simulation per lane. Permit one read-only funding fallback.
export async function firstFundedBid<T,F>(ranked:readonly T[],verify:(bid:T)=>Promise<F|null>){
 for(const bid of ranked.slice(0,2)){
  const funded=await verify(bid);
  if(funded!==null)return {bid,funded};
 }
 return null;
}
async function proof(slug:WalletDrop,bids:Bid[],rate:number,lot?:Lot):Promise<Quote|null>{
 if(!bids.length)return null;
 const state=lot?null:await walletMintRead(slug,simulated);
 if(!lot&&state?.publicStatus!=='room')return null;
 const asset=lot?.asset,contract=walletDrops[slug].address;
 if(lot&&(!asset||asset.contract!==contract||asset.chain!==paperChain||!id(asset.token)||!lot.entryBlock||!lot.entryHash))return null;
 return vaultChain(async(rpc,head)=>{
  const block=state?.block??head.number,blockHash=state?.blockHash??head.hash,timestamp=state?.timestamp??head.timestamp,at=tag(block);
  if(head.number<block||head.number-block>1200||head.timestamp-timestamp>120||
   (lot&&(!lot.entryBlock||!lot.entryHash||block<=lot.entryBlock||!await blockMatches(rpc,lot.entryBlock,lot.entryHash))))return null;
  if(!await blockMatches(rpc,block,blockHash))return null;
  const read=(to:string,data:string)=>rpc('eth_call',[{to,data},at]);
  const selected=await firstFundedBid(bids,q=>funding(q,rpc,block,timestamp));
  if(!selected)return null;
  const {bid:q,funded}=selected;
  const [gas,before]=await Promise.all([
   rpc('eth_gasPrice',[]),read(ASSETS.WETH.address,balanceCall),...(lot?[verifyMintCollection(slug,rpc,at)]:[])
  ]);
  const rateWei=quantity(gas);
  if(rateWei<BigInt(1))return null;
  let token=asset?.token,firstCall:Call,holder:string|undefined,mintCost=BigInt(0);
  if(lot&&token){
   // Stage only the original asset in ephemeral simulator state. Never substitute a newly minted ID.
   // When the original ID is absent or transfer is disallowed, there is no exit proof.
   const owner=await read(contract,selector('ownerOf(uint256)')+token.slice(2));
   if(typeof owner!=='string'||!/^0x0{24}[a-f0-9]{40}$/i.test(owner))return null;
   holder='0x'+owner.slice(26).toLowerCase();
   if(!isAddress(holder)||holder===simulated||holder===q.maker)return null;
   firstCall=call(contract,selector('transferFrom(address,address,uint256)')+addressWord(holder)+addressWord(simulated)+token.slice(2),'0x0',holder);
  }else if(state){
   const raw=await read(seaDrop,selector('getAllowedFeeRecipients(address)')+addressWord(contract));
   const feeRecipient=receivers(raw);
   mintCost=BigInt(state.nativePriceWei);
   if(!feeRecipient||mintCost>BigInt('20000000000000000'))return null;
   firstCall=call(seaDrop,selector('mintPublic(address,address,address,uint256)')+addressWord(contract)+addressWord(feeRecipient)+addressWord(zero)+w(1),'0x'+mintCost.toString(16));
   const first=await sequence(rpc,at,[firstCall]);
   token=first?mintedToken(first[0].logs,contract)??undefined:undefined;
  }else return null;
  if(!token)return null;
  const royalty=await read(contract,selector('royaltyInfo(uint256,uint256)')+token.slice(2)+w(q.gross));
  if(typeof royalty!=='string'||!/^0x0{24}[a-f0-9]{104}$/i.test(royalty))return null;
  const receiver='0x'+royalty.slice(26,66).toLowerCase(),owed=BigInt('0x'+royalty.slice(66));
  if(owed>q.payment.filter(x=>x.recipient===receiver).reduce((a,b)=>a+b.amount,BigInt(0)))return null;
  const approve=call(contract,selector('approve(address,uint256)')+addressWord(SEAPORT)+token.slice(2));
  const result=await sequence(rpc,at,[firstCall,approve,call(SEAPORT,exitCalldata(q,BigInt(token))),call(ASSETS.WETH.address,balanceCall)],holder);
  if(!result||(holder?!exactTransfer(result[0].logs,contract,token,holder,simulated):mintedToken(result[0].logs,contract)!==token)||
   !exactTransfer(result[2].logs,contract,token,simulated,q.maker)||wordValue(result[2].returnData)!==BigInt(1)||
   wordValue(result[3].returnData)-wordValue(before)!==q.gross-q.deduction||
   !await blockMatches(rpc,block,blockHash))return null;
  // The staging transfer models already-booked inventory, not a second acquisition or execution fee.
  const amounts={gross:q.gross.toString(),deduction:q.deduction.toString(),royalty:owed.toString(),mint:mintCost.toString(),
   gasPrice:rateWei.toString(),entryGasUnits:(lot?BigInt(0):quantity(result[0].gasUsed)).toString(),
   exitGasUnits:(quantity(result[1].gasUsed)+quantity(result[2].gasUsed)).toString()};
  return {id:q.order,slug,at:timestamp*1000,block,blockHash,chain:paperChain,contract,token,
   ...(lot?{mode:'exit',lotId:lot.id,proof:'counterfactual-title'} as const:{mode:'mint',proof:'public-mint'} as const),amounts,funding:funded,...paperMoney(amounts,rate)};
 });
}
type LegacyStored={state:Paper;lease:number;retryAt?:number};
export async function readNftPaper(bucket:R2Bucket|undefined){
 const object=await bucket?.get(paperKey);
 if(object){const head=await object.json<PaperHead>();return {object,...head,legacyObject:null};}
 const legacyObject=await bucket?.get(legacyKey),old=await legacyObject?.json<LegacyStored>(),state=old?.state??seedPaper();
 return {object:null,firstProfit:undefined,legacyObject:legacyObject??null,state,audit:auditLegacy(state),tip:null,lease:old?.lease??0,retryAt:old?.retryAt??0};
}
// The public desk reads stored state only. Viewing it does not place orders or request market data.
export async function readPaperDesk(bucket:R2Bucket|undefined,now:number){
 const [paper,shared]=await Promise.all([readNftPaper(bucket),bucket?openSeaCooldown(bucket,now).catch(()=>null):null]);
 const pausedUntil=Math.max(shared??0,paper.retryAt);
 const receipt=bucket&&paper.firstProfit?await readPaperProfitReceipt(bucket,paper).catch(()=>null):null;
 return {...paper,pausedUntil:pausedUntil>now?pausedUntil:null,receipt};
}
export async function advanceNftPaper(bucket:R2Bucket,radar:Radar,bootstrap:string|undefined,rotation:string|undefined,now=Date.now(),read:typeof fetch=fetch,clock=Date.now){
 const source=radar.frames[0];if(!source||now<source.at||now-source.at>7_200_000||!['observed','no-verified-records'].includes(radar.status))return;
 const {object,state,lease,retryAt,audit,tip,legacyObject,firstProfit}=await readNftPaper(bucket);
 if(state.sourceAt>=source.at||now-lease<120_000||now<retryAt)return;
 // When discovery is empty only manage existing inventory. No new market lane opens.
 if(radar.status==='no-verified-records'&&!state.inventory.length)return;
 // Defer without claiming the observation, so it can still be used while fresh after cooldown.
 if(now<radar.retryAt||await openSeaCooldown(bucket,now))return;
 const previous=tip??await saveEvidence(bucket,baseline(state));
 const lock=await bucket.put(paperKey,JSON.stringify({state,lease:now,audit,tip:previous,retryAt,firstProfit} satisfies PaperHead),
  {onlyIf:object?{etagMatches:object.etag}:{etagDoesNotMatch:'*'}});
 if(!lock)return;
 if(!object&&(await bucket.head(legacyKey))?.etag!==legacyObject?.etag){
  // Old writer still active at handoff. Preserve both snapshots and quarantine instead of trading.
  const historical=await bucket.get(legacyKey),updated=await historical?.json<LegacyStored>();
  const original=updated?.state??state,base=await saveEvidence(bucket,baseline(original));
  await bucket.put(paperKey,JSON.stringify({state:original,lease:now,audit:auditLegacy(original),tip:base,retryAt} satisfies PaperHead),{onlyIf:{etagMatches:lock.etag}});
  return;
 }
 let rate=audit==='unverifiable'?null:(await readDirectoryUsdSnapshot(bucket,now)).rate;
 if(!rate&&audit!=='unverifiable')rate=await refreshDirectoryUsd(bucket,now).catch(()=>null);
 const cashRate=rate?{cents:rate.centsPerEth,at:rate.observedAt}:null;
 const quotes:Quote[]=[],reasons:Paper['log']=[],budgets=radar.quota!==null&&radar.quota>12;
 const token=budgets&&audit!=='unverifiable'&&cashRate?await readOpenSeaCredential(bucket,bootstrap,rotation,now):null;
 let status=token?'observed':audit==='unverifiable'?'legacy-unverified':!cashRate?'no-fx':!budgets?'quota-reserve':'not-checked',count=0,retry=0;
 const candidates=new Map<WalletDrop,Lot|null>();
 if(audit!=='unverifiable'){
  for(const l of state.inventory)if(l.asset&&isWalletDrop(l.slug))candidates.set(l.slug,l);
  for(const d of source.drops)if(radar.status==='observed'&&!state.stopped&&isWalletDrop(d.slug)&&d.contract===walletDrops[d.slug].address&&!candidates.has(d.slug)){
   const phase=currentPhase(d,now);if(phase.kind==='observed'&&phase.phase?.kind==='public')candidates.set(d.slug,null);
  }
 }
 if(!candidates.size)reasons.push({at:now,reason:'no-market'});
 for(const [slug,lot] of [...candidates].slice(0,2)){
  let reason:Paper['log'][number]['reason']='not-checked';
  if(token&&cashRate&&status==='observed')try{
   const hold=await openSeaCooldown(bucket,clock());
   if(hold){status='cooldown';retry=Math.max(retry,hold);break;}
   const response=await read('https://api.opensea.io/api/v2/offers/collection/'+slug+'?limit=4',{headers:{'x-api-key':token,accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(3500)});
   if(!response.ok){
    status='http-'+response.status;
    if(response.status===429){
     retry=Math.max(now+3_600_000,openSeaRetryAfter(response.headers,now));
     await holdOpenSea(bucket,retry);
    }
    void response.body?.cancel().catch(()=>undefined);
   }else{
    const results=radarObject(JSON.parse(await boundedBody(response,190_000))).offers;
    if(!Array.isArray(results)||results.length>4)status='unsupported';
    else{
     const ranked=results.map(x=>parseFundedCandidate(x,walletDrops[slug].address,now)).filter((x):x is Bid=>x!==null&&!state.used.includes(x.order))
      .sort((a,b)=>a.gross-a.deduction===b.gross-b.deduction?a.order<b.order?-1:a.order>b.order?1:0:a.gross-a.deduction>b.gross-b.deduction?-1:1);
     reason=ranked.length?(lot?'no-lot-proof':'no-mint-proof'):'no-funded-bid';
     const verified=ranked.length?await proof(slug,ranked,cashRate.cents,lot??undefined).catch(()=>null):null;
     if(verified){quotes.push(verified);count++;}
    }
   }
  }catch{status='unavailable';}
  if(!quotes.some(q=>q.slug===slug))reasons.push({at:now,slug,reason});
 }
 const frame:Frame={strategy,at:clock(),sourceAt:source.at,rate:cashRate,quotes,checks:{status,count},reasons};
 const next=replayNftPaper(state,frame,audit);
 if(next.state===state)return;
 const committedTip=await saveEvidence(bucket,{version:1,kind:'decision',previous,frame,state:next.state,decisions:next.decisions});
 await bucket.put(paperKey,JSON.stringify({state:next.state,lease:now,audit,tip:committedTip,retryAt:retry,firstProfit:firstProfit??(firstPositiveFrame(state,next)?committedTip:undefined)} satisfies PaperHead),{onlyIf:{etagMatches:lock.etag}});
}
