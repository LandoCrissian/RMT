// Policy is immutable for recorded frames. Future policies must add a reducer, not edit this one.
export const strategy='lammb-nft-4.1.0' as const;
export const bankroll=2000;
export const limits=Object.freeze({position:400,open:600,day:200,gasDay:50,positions:2,drawdown:200,hurdle:1500});
export const paperChain=4663;
export type Reason='no-market'|'no-fx'|'not-checked'|'no-funded-bid'|'no-royalty-proof'|'no-mint-proof'|'no-lot-proof'|'legacy-unverified'|'risk'|'acquired'|'exited'|'listed'|'drawdown';
export type Decision={at:number;reason:Reason;slug?:string;net?:number;lotId?:string;offer?:string};
export type Asset={chain:number;contract:string;token:string};
export type Lot={id:string;slug:string;cost:number;at:number;listed:boolean;asset?:Asset;entryBlock?:number;entryHash?:string};
export type Quote=Asset&{id:string;slug:string;at:number;block:number;blockHash:string;mode:'mint'|'exit';lotId?:string;gross:number;mint:number;entryGas:number;exitGas:number;deductions:number;amounts:{gross:string;deduction:string;royalty:string;gasPrice:string;entryGasUnits:string;exitGasUnits:string;mint:string};funding:{balance:string;allowance:string;counter:string;orderCounter:string;start:number;end:number;validated:true;cancelled:false;filled:false};proof:'public-mint'|'counterfactual-title'};
export type Paper={cash:number;realized:number;totalGas?:number;totalDeductions?:number;inventory:Lot[];initialEth:number|null;lastEth:number|null;fxAt:number|null;peak:number;drawdown:number;stopped:boolean;run:number;sourceAt:number;spentDay:number;gasDay:number;day:number;used:string[];log:Decision[];checks:{status:string;count:number}};
export type Frame={strategy:typeof strategy;at:number;sourceAt:number;rate:{cents:number;at:number}|null;quotes:Quote[];checks:Paper['checks'];reasons:Decision[]};
export type LegacyAudit='empty'|'no-booked-activity'|'unverifiable';
export const seedPaper=():Paper=>({cash:bankroll,realized:0,totalGas:0,totalDeductions:0,inventory:[],initialEth:null,lastEth:null,fxAt:null,peak:bankroll,drawdown:0,stopped:false,run:0,sourceAt:0,spentDay:0,gasDay:0,day:0,used:[],log:[],checks:{status:'waiting',count:0}});
export function auditLegacy(p:Paper):LegacyAudit{
 if(p.cash!==bankroll||p.realized!==0||(p.totalGas??0)!==0||(p.totalDeductions??0)!==0||p.inventory.length||p.used.length||p.log.some(x=>x.reason==='acquired'||x.reason==='exited'||x.reason==='listed'))return 'unverifiable';
 return p.run?'no-booked-activity':'empty';
}
const hash=/^0x[0-9a-f]{64}$/;
const address=/^0x[0-9a-f]{40}$/;
const decimal=/^(0|[1-9][0-9]{0,77})$/;
const sum=(x:Lot[])=>x.reduce((n,l)=>n+l.cost,0);
const allMoney=(...v:number[])=>v.every(x=>Number.isSafeInteger(x)&&x>=0&&x<=1e8);
export const sameAsset=(a:Asset|undefined,b:Asset)=>!!a&&a.chain===b.chain&&a.contract===b.contract&&a.token===b.token;
const units=BigInt(10)**BigInt(18);
export function paperMoney(m:Quote['amounts'],rate:number){
 const cents=(v:bigint,roundUp:boolean)=>Number((v*BigInt(rate)+(roundUp?units-BigInt(1):BigInt(0)))/units);
 return {gross:cents(BigInt(m.gross),false),deductions:cents(BigInt(m.deduction),true),mint:cents(BigInt(m.mint),true),
  entryGas:cents(BigInt(m.entryGasUnits)*BigInt(m.gasPrice)*BigInt(2),true),exitGas:cents(BigInt(m.exitGasUnits)*BigInt(m.gasPrice)*BigInt(2),true)};
}
function valid(q:Quote,at:number,rate:number){
 if(!q.amounts||!q.funding||q.chain!==paperChain||!address.test(q.contract)||!hash.test(q.token)||!hash.test(q.id)||!hash.test(q.blockHash)||
  !Number.isSafeInteger(q.block)||q.block<1||!Number.isSafeInteger(q.at)||q.at>at||at-q.at>120_000||
  !allMoney(q.gross,q.deductions,q.entryGas,q.exitGas,q.mint)||q.gross<=q.deductions+q.exitGas||
  !['mint','exit'].includes(q.mode)||q.funding.validated!==true||q.funding.cancelled!==false||q.funding.filled!==false||!Number.isSafeInteger(q.funding.start)||!Number.isSafeInteger(q.funding.end)||
  q.funding.start*1000>q.at||q.funding.end*1000<=at||
  ![q.amounts.gross,q.amounts.deduction,q.amounts.royalty,q.amounts.gasPrice,q.amounts.entryGasUnits,q.amounts.exitGasUnits,q.amounts.mint,
    q.funding.balance,q.funding.allowance,q.funding.counter,q.funding.orderCounter].every(v=>typeof v==='string'&&decimal.test(v)))return false;
 if(q.funding.counter!==q.funding.orderCounter||BigInt(q.funding.balance)<BigInt(q.amounts.gross)||BigInt(q.funding.allowance)<BigInt(q.amounts.gross)||
  BigInt(q.amounts.royalty)>BigInt(q.amounts.deduction)||BigInt(q.amounts.gasPrice)<BigInt(1)||BigInt(q.amounts.exitGasUnits)<BigInt(1))return false;
 const m=paperMoney(q.amounts,rate);
 if(m.gross!==q.gross||m.deductions!==q.deductions||m.entryGas!==q.entryGas||m.exitGas!==q.exitGas||m.mint!==q.mint)return false;
 return q.mode==='mint'?q.proof==='public-mint'&&!q.lotId&&BigInt(q.amounts.entryGasUnits)>BigInt(0):
  q.proof==='counterfactual-title'&&typeof q.lotId==='string'&&q.mint===0&&q.entryGas===0;
}
export const stablePaperJson=(v:unknown):string=>v===null||typeof v!=='object'?JSON.stringify(v):
 Array.isArray(v)?'['+v.map(stablePaperJson).join(',')+']':'{'+Object.entries(v).filter(([,x])=>x!==undefined)
 .sort(([a],[b])=>compare(a,b)).map(([k,x])=>JSON.stringify(k)+':'+stablePaperJson(x)).join(',')+'}';
const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
export function replayNftPaper(prior:Paper,frame:Frame,legacy:LegacyAudit='empty'){
 if(frame.strategy!==strategy)throw new Error('unknown paper strategy');
 const {at,sourceAt,reasons,checks}=frame;
 if(!Number.isSafeInteger(at)||!Number.isSafeInteger(sourceAt)||at<=prior.run||sourceAt<=prior.sourceAt||sourceAt>at)return {state:prior,decisions:[] as Decision[]};
 const s=structuredClone(prior);s.run=at;s.sourceAt=sourceAt;s.checks=checks;
 const day=Math.floor(at/86_400_000);if(day!==s.day){s.day=day;s.spentDay=0;s.gasDay=0;}
 const decisions:Decision[]=[];
 const push=(reason:Reason,slug?:string,net?:number,lotId?:string,offer?:string)=>decisions.push({at,reason,...(slug?{slug}:{}),...(net===undefined?{}:{net}),...(lotId?{lotId}:{}),...(offer?{offer}:{})});
 const finish=()=>{s.log=[...decisions].reverse().concat(s.log).slice(0,30);return {state:s,decisions};};
 if(legacy==='unverifiable'){push('legacy-unverified');return finish();}
 const rate=frame.rate&&allMoney(frame.rate.cents)&&frame.rate.cents>=5000&&Number.isSafeInteger(frame.rate.at)&&frame.rate.at<=at&&at-frame.rate.at<=600_000?frame.rate:null;
 if(rate){s.initialEth??=rate.cents;s.lastEth=rate.cents;s.fxAt=rate.at;}else push('no-fx');
 for(const r of reasons)push(r.reason,r.slug);
 const available=rate&&checks.status==='observed'?frame.quotes.filter(q=>valid(q,at,rate.cents)).sort((a,b)=>compare(a.slug,b.slug)||compare(a.id,b.id)||compare(a.token,b.token)||compare(stablePaperJson(a),stablePaperJson(b))):[];
 const touched=new Set<string>(),marks=new Map<string,number>();
 const match=(l:Lot,q:Quote)=>q.mode==='exit'&&q.lotId===l.id&&q.slug===l.slug&&sameAsset(l.asset,q)&&!!l.entryBlock&&q.block>l.entryBlock&&q.at>l.at&&!s.used.includes(q.id);
 for(const lot of [...s.inventory]){
  const q=available.find(q=>match(lot,q));
  if(q)marks.set(lot.id,Math.min(lot.cost,q.gross-q.deductions-q.exitGas));
  if(!lot.listed){lot.listed=true;touched.add(lot.slug);push('listed',lot.slug,undefined,lot.id);continue;}
  if(!q){push('no-lot-proof',lot.slug,undefined,lot.id);continue;}
  if(s.gasDay+q.exitGas>limits.gasDay){push('risk',lot.slug,undefined,lot.id,q.id);continue;}
  const net=q.gross-q.deductions-q.exitGas,gain=net-lot.cost;
  s.cash+=net;s.realized+=gain;s.gasDay+=q.exitGas;s.totalGas=(s.totalGas??0)+q.exitGas;s.totalDeductions=(s.totalDeductions??0)+q.deductions;s.used.push(q.id);touched.add(lot.slug);
  s.inventory=s.inventory.filter(x=>x.id!==lot.id);push('exited',lot.slug,gain,lot.id,q.id);
 }
 const update=()=>{const value=s.cash+s.inventory.reduce((n,l)=>n+(marks.get(l.id)??0),0);
  s.peak=Math.max(s.peak,value);s.drawdown=Math.max(s.drawdown,s.peak-value);if(s.drawdown>=limits.drawdown)s.stopped=true;};
 update();
 for(const q of available){
  if(q.mode!=='mint'||s.stopped||s.used.includes(q.id)||touched.has(q.slug)||s.inventory.some(l=>l.slug===q.slug||sameAsset(l.asset,q)))continue;
  const cost=q.mint+q.entryGas,expected=q.gross-q.deductions-q.exitGas;
  if(cost<1||cost>s.cash||cost>limits.position||s.spentDay+cost>limits.day||s.gasDay+q.entryGas>limits.gasDay||sum(s.inventory)+cost>limits.open||s.inventory.length>=limits.positions||expected-cost<Math.max(1,Math.ceil(cost*limits.hurdle/10000))){push('risk',q.slug,undefined,undefined,q.id);continue;}
  const id=[paperChain,q.contract,q.token,sourceAt].join(':');
  s.cash-=cost;s.spentDay+=cost;s.gasDay+=q.entryGas;s.totalGas=(s.totalGas??0)+q.entryGas;s.used.push(q.id);
  s.inventory.push({id,slug:q.slug,cost,at,listed:false,asset:{chain:q.chain,contract:q.contract,token:q.token},entryBlock:q.block,entryHash:q.blockHash});
  marks.set(id,cost);push('acquired',q.slug,undefined,id,q.id);update();
 }
 if(s.stopped&&!prior.stopped)push('drawdown');
 return finish();
}
