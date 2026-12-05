export const robinhoodEth='0x0000000000000000000000000000000000000000';
export const robinhoodWeth='0x0bd7d308f8e1639fab988df18a8011f41eacad73';
export const marketSource='OpenSea sales · Robinhood Chain';
export const windowSeconds=86_400;
const eth=BigInt(10)**BigInt(18);
const address=/^0x[0-9a-f]{40}$/i,hash=/^0x[0-9a-f]{64}$/i;
const chain=new Set(['robinhood','robinhood_chain','robinhood-chain']);
export const approvedMarkets=[
  {projectId:'suited-apes',slug:'suited-ape-society',contract:'0xe638f58c87258ece6c0eddc46f70327663635c69'},
  {projectId:'cubist-hoods',slug:'cubist-hoods-genesis-bmt-collection',contract:'0x09669f728d95e64d8cf8abd15d14e94f5f2bf5a8'},
  {projectId:'exit-liquidity-society-packs',slug:'exit-liquidity-society-packs',contract:'0x7ebad3133324496950d5454a46be481f41be2d1d'},
  {projectId:'lammbs',slug:'lammbs-59693791',contract:'0x7a543c61c021e9a5c7949fabdc2f4e0a58088daf'},
  {projectId:'ccff00',slug:'ccff00-161927574',contract:'0x505a22ffed8d37ebe580ffd98d2cdb0021189146'},
  {projectId:'pixel-hood-arcade',slug:'pixelhoodarcade',contract:'0x989b107b6a031f3eaf74e7f102719d81db71d21d'},
  {projectId:'cannacats-v2',slug:'cannacats-v2',contract:'0x53716c211179a342e37734f4fb46b276c975359a'},
  {projectId:'cash-grab-rh',slug:'cash-grab-rh',contract:'0x66de4a428a3b890abee81968bcfdb385fe80d22d'},
  {projectId:'animal-pharm-71884901',slug:'animal-pharm-71884901',contract:'0xb48bfd1d680f1574ce08b1c7733e44b93481578f'},
  {projectId:'pricedout',slug:'pricedout',contract:'0xd45444fdd9798e78f81fbb61501712bafc82a12f'},
  {projectId:'companions-by-wfit',slug:'companions-by-wfit',contract:'0x9224ab1dac093a8062119457c94a6c439e595a4c'},
  {projectId:'tmo-initiates',slug:'tmo-initiates',contract:'0x0d58589536f442da1c192c89232448c23d8b41bb'},
  {projectId:'rillaz-n-da-hood-apex-collection',slug:'rillaz-n-da-hood-apex-collection-328695398',contract:'0xde77332683d9db23b908f94948d5bc605e9c2599'},
  {projectId:'claystonkz',slug:'claystonkz',contract:'0xde0acefc89d4cf5f4ce45a4fb8a51aa355091b44'},
  {projectId:'stray-cucks',slug:'stray-cucks',contract:'0xc6132bd1b7ee344ba6a53fa203116d168cdc5307'},
  {projectId:'moneymomos',slug:'moneymomosreal',contract:'0x2cfc8d1a8cdd573cf80b613275efe4b19c091ef4'},
  {projectId:'wif-outlaws',slug:'wif-outlaws',contract:'0x12a4c7659a4b7c4a2870b5167c4f8b014c7fa690'},
  {projectId:'bored-traders',slug:'boredtraders',contract:'0x0c036d11be6b5839cfe2bfe5c4c6e3854193d959'},
  {projectId:'hood-vandalz',slug:'hoodvandalz',contract:'0x05780625aec3b8dd36f1260c05d6d43d8040feab'},
  {projectId:'robin-rabbits',slug:'robin-rabbits-834193084',contract:'0xb87522e093858d992b7555077ff3541597deb34e'},
  {projectId:'1kiss',slug:'1kiss',contract:'0x5302e76d96274433f6df5ec44302120c9f862452'},
  {projectId:'synchronized-mindz',slug:'synchronized-mindz-genesis-the-original-88',contract:'0x642f926e39805ae0ff18de513afc6a3df1ca3e43'},
  {projectId:'abstract-workers2',slug:'abstract-workers2',contract:'0x8ce30305e7f41792637119e6b120a27902d15296'},
  {projectId:'hoodfi',slug:'hoodfi',contract:'0xf2baba012244bdd7445129597350054e1b3aee5c'},
] as const;
export type MarketPin=(typeof approvedMarkets)[number];
type Sale={time:number;tx:string;token:string;buyer:string;seller:string;amount:bigint};
export type MarketTrend={projectId:string;sales:number;priorSales:number;volumeEth:number;priorVolumeEth:number;previousMedianEth:number;medianEth:number;sourceUrl:string};
export type MarketSnapshot={asOf:number;source:string;covered:number;tracked:number;trends:MarketTrend[];failures?:Record<string,number>;requests?:number;retryAt?:number};
export function safeObject(x:unknown):Record<string,unknown>{return x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};}
const lower=(value:unknown)=>typeof value==='string'?value.toLowerCase():'';
function sale(value:unknown,pin:MarketPin,cut:number):Sale|null{
  const e=safeObject(value),n=safeObject(e.nft??e.asset),pay=safeObject(e.payment);
  const order=lower(e.order_type);
  const listing=order==='listing',offer=['offer','item_offer','collection_offer','trait_offer'].includes(order);
  const buyer=lower(e.buyer??(listing?e.taker:offer?e.maker:undefined));
  const seller=lower(e.seller??(listing?e.maker:offer?e.taker:undefined));
  const tx=lower(e.transaction),time=Number(e.event_timestamp),currency=lower(pay.token_address);
  const token=String(n.identifier??'');
  if(e.event_type!=='sale'||(n.token_standard!==undefined&&n.token_standard!=='erc721')||!chain.has(lower(e.chain??n.chain))|| (n.chain&&!chain.has(lower(n.chain)))||lower(n.contract)!==pin.contract||
    !/^\d{1,78}$/.test(token)||!hash.test(tx)||!address.test(buyer)||!address.test(seller)||buyer===seller||buyer===robinhoodEth||seller===robinhoodEth||
    (e.is_private_listing!==undefined&&e.is_private_listing!==false)||!Number.isSafeInteger(time)||time<cut-2*windowSeconds||time>=cut||
    ![robinhoodEth,robinhoodWeth].includes(currency)||pay.decimals!==18||![1,'1'].includes(e.quantity as number) ||
    typeof pay.quantity!=='string'||!/^\d{1,24}$/.test(pay.quantity))return null;
  const amount=BigInt(pay.quantity);
  return amount>=eth/BigInt(1000)&&amount<=BigInt(100)*eth?{time,tx,token,buyer,seller,amount}:null;
}
const volume=(rows:Sale[])=>rows.reduce((sum,s)=>sum+s.amount,BigInt(0));
function median(rows:Sale[]){
  const list=rows.map(s=>s.amount).sort((a,b)=>a<b?-1:a>b?1:0),center=Math.floor(list.length/2);
  return list.length?(list.length%2?list[center]:(list[center-1]+list[center])/BigInt(2)):BigInt(0);
}
const amountEth=(value:bigint)=>Number(value/BigInt(1000000000000))/1000000;
export function evaluateMarket(pin:MarketPin,input:unknown[],cut:number):MarketTrend|null{
  if(!Number.isSafeInteger(cut)||input.length>400)return null;
  const byTx=new Map<string,Sale|null>();
  for(const row of input){
    const s=sale(row,pin,cut);
    if(!s)continue;
    if(byTx.has(s.tx)){
      const old=byTx.get(s.tx);
      if(!old||old.time!==s.time||old.token!==s.token||old.buyer!==s.buyer||old.seller!==s.seller||old.amount!==s.amount)byTx.set(s.tx,null);
    }else byTx.set(s.tx,s);
  }
  const clean=[...byTx.values()].filter((r):r is Sale=>r!==null);
  const suspicious=new Set<string>();
  const pairs=new Map<string,{direction:string;token:string}>();
  for(const s of clean){
    const k=[s.buyer,s.seller].sort().join(':'),old=pairs.get(k);
    if(old&&(old.direction!==s.buyer||old.token===s.token))suspicious.add(k);
    pairs.set(k,{direction:s.buyer,token:s.token});
  }
  const credible=clean.filter(s=>!suspicious.has([s.buyer,s.seller].sort().join(':')));
  if(credible.length*5<clean.length*4)return null;
  const current=credible.filter(s=>s.time>=cut-windowSeconds),prior=credible.filter(s=>s.time<cut-windowSeconds);
  if(current.length<8||prior.length<4||current.length<prior.length+3||current.length*100<prior.length*140)return null;
  if(new Set(current.map(s=>s.buyer)).size<5||new Set(current.map(s=>s.seller)).size<4||new Set(current.map(s=>s.token)).size<6)return null;
  const nowVolume=volume(current),oldVolume=volume(prior),m=median(current),oldMedian=median(prior);
  if(nowVolume<eth/BigInt(2)||oldVolume<eth/BigInt(10)||nowVolume*BigInt(10)<oldVolume*BigInt(14)||m*BigInt(10)<oldMedian*BigInt(8))return null;
  const wallets=new Map<string,bigint>();
  for(const s of current)for(const who of [s.buyer,s.seller])wallets.set(who,(wallets.get(who)??BigInt(0))+s.amount);
  if([...wallets.values()].some(value=>value*BigInt(100)>nowVolume*BigInt(35)))return null;
  return {projectId:pin.projectId,sales:current.length,priorSales:prior.length,volumeEth:amountEth(nowVolume),priorVolumeEth:amountEth(oldVolume),
    medianEth:amountEth(m),previousMedianEth:amountEth(oldMedian),sourceUrl:'https://opensea.io/collection/'+pin.slug+'/activity'};
}
