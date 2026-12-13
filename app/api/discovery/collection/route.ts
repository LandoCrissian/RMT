import {GET as readDetails} from '@/app/api/discovery/project-intelligence/route';
import {directoryFloorMarkets} from '@/lib/directory-floor-markets';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 const project=new URL(req.url).searchParams.get('id');
 const pin=directoryFloorMarkets.find(v=>v.projectId===project);
 if(!pin)return Response.json({error:'not-found'},{status:404});
 const details=await readDetails(req);
 if(!details.ok)return details;
 const get=async(url:string)=>{
   const r=await fetch(url,{headers:{accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(8000)});
   if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error();
   return r.json();
  };

 const holders=await ownership(pin.contract,get).catch(()=>null);
 return Response.json({history:await details.json(),holders},{headers:{'Cache-Control':'no-store'}});
}
async function ownership(address:string,get:(u:string)=>Promise<unknown>){
 const url='https://robinhoodchain.blockscout.com/api/v2/tokens/'+address;
 const [a,b]=await Promise.all([get(url),get(url+'/holders')]) as [{address_hash:string;type:string;total_supply:string;holders_count:string},{items:{address:{hash:string};value:string}[]}];
 if(a.address_hash.toLowerCase()!==address||a.type!=='ERC-721'||!/^\d+$/.test(a.total_supply)||!/^\d+$/.test(a.holders_count))return null;
 const count=Number(a.holders_count),supply=Number(a.total_supply);
 if(!Number.isSafeInteger(supply)||!Number.isSafeInteger(count)||count<1||supply<count||!Array.isArray(b.items)||b.items.length<Math.min(10,count))return null;
 const top=b.items.slice(0,Math.min(10,count));
 if(new Set(top.map(i=>i.address.hash.toLowerCase())).size!==top.length||top.some((i,j)=>!/^0x[a-f0-9]{40}$/i.test(i.address.hash)||!Number.isSafeInteger(Number(i.value))||Number(i.value)<1||(j>0&&Number(i.value)>Number(top[j-1].value))))return null;
 const units=top.reduce((n,item)=>n+Number(item.value),0);
 return units<=supply?{address,count,supply,units,n:top.length,at:Date.now()}:null;
}
