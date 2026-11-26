export type RadarEvidence={projectId:string; slug:string; marketplace:string; image:string|null; website:string|null; x:string|null; checkedAt:number};
export type RadarIntelEvent={id:string;projectId:string;name:string;kind:'marketplace'|'artwork'|'website'|'x'|'announcement'|'calendar'|'discovered'|'schedule'|'mint-observed'|'mint-open'|'mint-exhausted';at:number;href:string;title?:string};

const id=/^chain-4663-([0-9a-f]{40})$/;
const slug=/^[a-z0-9][a-z0-9-]{0,79}$/;
export function radarAddress(projectId:string){const m=id.exec(projectId);return m?'0x'+m[1]:null;}
const asRecord=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
function https(value:unknown){
 if(typeof value!=='string'||value.length>700)return null;
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}
}
export function contractCollection(body:unknown,address:string){
 const r=asRecord(body);
 return typeof r.address==='string'&&r.address.toLowerCase()===address&&typeof r.collection==='string'&&slug.test(r.collection)
  &&typeof r.contract_standard==='string'&&['erc721','erc1155'].includes(r.contract_standard.toLowerCase())?r.collection:null;
}
export function collectionEvidence(body:unknown,projectId:string,collection:string,reviewed:{website?:string;x?:string},now:number):RadarEvidence|null{
 const r=asRecord(body), address=radarAddress(projectId);
 if(!address||!slug.test(collection)||r.collection!==collection||r.is_disabled===true||r.is_nsfw===true||
  !Array.isArray(r.contracts)||!r.contracts.some(v=>{const c=asRecord(v);return c.chain==='robinhood'&&typeof c.address==='string'&&c.address.toLowerCase()===address;}))return null;
 const image=[r.image_url,r.banner_image_url].map(https).find(art=>art&&art.hostname==='i.seadn.io'&&/^\/[^\s]+$/.test(art.pathname)&&!/[<>]|\.svg(?:$|\/)/i.test(art.pathname))?.href??null;
 const site=https(r.project_url), approvedSite=https(reviewed.website);
 const website=site&&approvedSite&&site.origin===approvedSite.origin?approvedSite.href:null;
 const handle=typeof r.twitter_username==='string'&&/^[A-Za-z0-9_]{1,15}$/.test(r.twitter_username)?r.twitter_username:null;
 const reviewedX=https(reviewed.x);
 const x=handle&&reviewedX&&reviewedX.hostname==='x.com'&&reviewedX.pathname.replace(/\/$/,'').toLowerCase()==='/'+handle.toLowerCase()?'https://x.com/'+handle:null;
 return {projectId,slug:collection,marketplace:'https://opensea.io/collection/'+collection,image,website,x,checkedAt:now};
}
export function radarEvidenceEvents(previous:RadarEvidence|undefined,next:RadarEvidence,name:string):RadarIntelEvent[]{
 return (['marketplace','artwork','website','x'] as const).flatMap(kind=>{
  const field=kind==='artwork'?'image':kind, value=next[field];
  if(!value||previous?.[field]===value)return [];
  return [{id:next.projectId+':'+kind+':'+next.checkedAt,projectId:next.projectId,name,kind,at:next.checkedAt,href:kind==='artwork'?next.marketplace:value}];
 });
}
