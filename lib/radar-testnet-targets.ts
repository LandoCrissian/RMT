export function ownerMintLinks(response:unknown,es:boolean,now=Date.now()){
 const body=response as {radarHandoffVersion?:number;targets?:unknown[]}|null;
 if(body?.radarHandoffVersion!==1||!Array.isArray(body.targets)||body.targets.length>64)return [];
 const result:{href:string;label:string;phase:string}[]=[];
 for(const raw of body.targets){
  const t=raw as Record<string,unknown>|null;
  if(!t||t.chainId!==46630||(t.authority!=='metamask-framework'&&t.authority!=='controlled-payer')||t.mintPrice!=='0'||
   typeof t.id!=='string'||!t.id||t.id.length>160||typeof t.collection!=='string'||!/^0x[\da-f]{40}$/i.test(t.collection)||
   typeof t.phase!=='string'||!/^0x[\da-f]{64}$/i.test(t.phase)||typeof t.label!=='string'||!t.label.trim()||
   typeof t.phaseLabel!=='string'||!t.phaseLabel.trim()||typeof t.opens!=='number'||typeof t.expires!=='number'||
   !Number.isSafeInteger(t.opens)||!Number.isSafeInteger(t.expires)||t.opens<=0||t.expires<=t.opens||
   t.expires-t.opens>86400||t.expires<=now/1000)continue;
  const q=new URLSearchParams({lang:es?'es':'en',chain:'46630',authority:t.authority,target:t.id,collection:t.collection.toLowerCase(),
   phase:t.phase.toLowerCase(),opens:String(t.opens),expires:String(t.expires)});
  result.push({href:'/mint-assist/?'+q+'#scheduled',label:t.label,phase:es&&typeof t.phaseLabelEs==='string'?t.phaseLabelEs:
   es&&t.phaseLabel==='Public'?'Fase pública':es&&t.phaseLabel==='Private allowlist'?'Lista de acceso privada':t.phaseLabel});
 }
 return result;
}
