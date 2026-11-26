export const bankroll=2000;
export const limits={position:400,open:600,day:200,gasDay:50,positions:2,drawdown:200,hurdle:1500};
export type Reason='no-market'|'no-fx'|'not-checked'|'no-funded-bid'|'no-royalty-proof'|'no-mint-proof'|'risk'|'acquired'|'exited'|'listed'|'drawdown';
export type Quote={id:string;slug:string;at:number;block:number;liquidity:boolean;eligible:boolean;safe:boolean;gross:number;mint:number;entryGas:number;exitGas:number;deductions:number;royaltiesKnown:boolean};
type Lot={id:string;slug:string;cost:number;at:number;listed:boolean};
export type Paper={cash:number;realized:number;totalGas?:number;totalDeductions?:number;inventory:Lot[];initialEth:number|null;lastEth:number|null;fxAt:number|null;peak:number;drawdown:number;stopped:boolean;run:number;sourceAt:number;spentDay:number;gasDay:number;day:number;used:string[];log:{at:number;reason:Reason;slug?:string;net?:number}[];checks:{status:string;count:number}};
export const seedPaper=():Paper=>({cash:bankroll,realized:0,totalGas:0,totalDeductions:0,inventory:[],initialEth:null,lastEth:null,fxAt:null,peak:bankroll,drawdown:0,stopped:false,run:0,sourceAt:0,spentDay:0,gasDay:0,day:0,used:[],log:[],checks:{status:'waiting',count:0}});
const sum=(x:Lot[])=>x.reduce((n,l)=>n+l.cost,0);
const allMoney=(...v:number[])=>v.every(x=>Number.isSafeInteger(x)&&x>=0&&x<=1e8);
export function replayNftPaper(prior:Paper, at:number, rate:{cents:number;at:number}|null, quotes:Quote[], reasons:Paper['log'],checks:Paper['checks']){
 if(!Number.isSafeInteger(at)||at<=prior.sourceAt)return prior;
 const s=structuredClone(prior);s.run=at;s.sourceAt=at;s.checks=checks;
 const day=Math.floor(at/86_400_000);if(day!==s.day){s.day=day;s.spentDay=0;s.gasDay=0;}
 const push=(reason:Reason,slug?:string,net?:number)=>s.log.unshift({at,reason,...(slug?{slug}:{}),...(net===undefined?{}:{net})});
 if(rate&&allMoney(rate.cents)&&rate.cents>=5000&&rate.at<=at&&at-rate.at<=600_000){s.initialEth??=rate.cents;s.lastEth=rate.cents;s.fxAt=rate.at;}
 else rate=null;
 const available=quotes.filter(q=>Number.isSafeInteger(q.block)&&q.block>0&&q.at<=at&&at-q.at<=120_000&&q.liquidity&&q.royaltiesKnown&&q.safe&&allMoney(q.gross,q.deductions,q.entryGas,q.exitGas,q.mint)&&q.gross>q.deductions+q.exitGas);
 const touched=new Set<string>();
 for(const lot of [...s.inventory]){
  if(!lot.listed){lot.listed=true;touched.add(lot.slug);push('listed',lot.slug);continue;}
  const q=available.find(q=>q.slug===lot.slug&&!s.used.includes(q.id));
  if(!q||!rate||s.gasDay+q.exitGas>limits.gasDay)continue;
  const net=q.gross-q.deductions-q.exitGas, gain=net-lot.cost;
  s.cash+=net;s.realized+=gain;s.gasDay+=q.exitGas;s.totalGas=(s.totalGas??0)+q.exitGas;s.totalDeductions=(s.totalDeductions??0)+q.deductions;s.used.push(q.id);touched.add(lot.slug);
  s.inventory=s.inventory.filter(x=>x.id!==lot.id);push('exited',lot.slug,gain);
 }
 const equity=()=>s.cash+s.inventory.reduce((n,l)=>{const q=available.find(q=>q.slug===l.slug&&!s.used.includes(q.id));return n+(q?Math.min(l.cost,q.gross-q.deductions-q.exitGas):0);},0);
 const update=()=>{const value=equity();s.peak=Math.max(s.peak,value);s.drawdown=Math.max(s.drawdown,s.peak-value);if(s.drawdown>=limits.drawdown)s.stopped=true;};
 update();
 if(!rate)push('no-fx');
 for(const r of reasons)push(r.reason,r.slug);
 for(const q of available){
  if(!q.eligible||!rate||s.stopped||s.used.includes(q.id)||touched.has(q.slug)||s.inventory.some(l=>l.slug===q.slug))continue;
  const cost=q.mint+q.entryGas,expected=q.gross-q.deductions-q.exitGas;
  if(cost<1||cost>s.cash||cost>limits.position||s.spentDay+cost>limits.day||s.gasDay+q.entryGas>limits.gasDay||sum(s.inventory)+cost>limits.open||s.inventory.length>=limits.positions||expected-cost<Math.max(1,Math.ceil(cost*limits.hurdle/10000))){push('risk',q.slug);continue;}
  s.cash-=cost;s.spentDay+=cost;s.gasDay+=q.entryGas;s.totalGas=(s.totalGas??0)+q.entryGas;s.used.push(q.id);
  s.inventory.push({id:'paper-'+at+'-'+q.slug,slug:q.slug,cost,at,listed:false});push('acquired',q.slug);update();
 }
 if(s.stopped&&!prior.stopped)push('drawdown');
 s.log=s.log.slice(0,30);s.used=s.used.slice(-256);
 return s;
}
