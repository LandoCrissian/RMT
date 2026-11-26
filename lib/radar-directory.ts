import type {Project} from './catalog';

export function collectionSlug(url:string){
 try{
  const u=new URL(url);
  if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&['opensea.io','www.opensea.io'].includes(u.hostname))return /^\/collection\/([a-z0-9][a-z0-9-]{0,79})(?:\/(?:overview|activity|items))?\/?$/.exec(u.pathname)?.[1];
 }catch{/* Not a canonical marketplace collection. */}
}

export type RadarProfiles=Record<string,{slug:string;name:string;id?:string;artwork?:string}>;
export function radarDirectoryProfiles(projects:Project[],tracked:Iterable<string>):RadarProfiles{
 const slugs=new Set(tracked), matches=new Map<string,{id:string;slug:string;name:string;artwork?:string}|null>();
 for(const p of projects){
  if(!/^[a-z0-9][a-z0-9-]{0,119}$/.test(p.slug))continue;
  if(slugs.has(p.id)&&/^chain-4663-[0-9a-f]{40}$/.test(p.id))
   matches.set(p.id,{id:p.id,slug:p.slug,name:p.name,...(/^\/(?:projects|media)\/[A-Za-z0-9/_\-.]+$/.test(p.logo??p.cover)?{artwork:p.logo??p.cover}:{})});
  for(const url of [p.launchUrl,...(p.collections??[]).map(c=>c.url)]){
   const slug=collectionSlug(url);
   if(!slug||!slugs.has(slug))continue;
   const existing=matches.get(slug);
   if(existing===null)continue;
   matches.set(slug,existing&&existing.id!==p.id?null:{id:p.id,slug:p.slug,name:p.name,...(/^\/(?:projects|media)\/[A-Za-z0-9/_\-.]+$/.test(p.logo??p.cover)?{artwork:p.logo??p.cover}:{})});
  }
 }
 return Object.fromEntries([...matches].flatMap(([key,value])=>value?[[key,{slug:value.slug,name:value.name,id:value.id,...(value.artwork?{artwork:value.artwork}:{})}]]:[]));
}
