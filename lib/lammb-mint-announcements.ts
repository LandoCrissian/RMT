import {editorialEvents} from './editorial-events';

type AnnouncedMint={announcedFree?:boolean;accessKind:"public"|"holders"|"unverified";id:string;title:string;access:string;description:string;sourceUrl:string;destination?:string;startsAt:number;windowEnd?:number;es:{title:string;access:string;description:string}};
// Public creator statements, not confirmed contract activity or allowlist checks.
const additional:AnnouncedMint[]=[
 {announcedFree:true,id:'founders-lantern',accessKind:'public',title:"Founder's Lantern",access:'Announced free public mint · gas extra',
  description:"Lanternhold says the public mint is free. Combat level 10 is part of its separate guaranteed-access rules. The creator had not published the official mint link in this announcement.",
  startsAt:Date.parse('2026-11-26T15:00:00Z'),sourceUrl:'https://x.com/Lanternhold/status/2125591512075350138',
  es:{title:"Founder's Lantern",access:'Acuñación pública anunciada gratis · gas aparte',description:'Lanternhold anunció una acuñación pública gratuita. El nivel de combate 10 forma parte de sus reglas de acceso garantizado. Este anuncio aún no incluye un enlace oficial de acuñación.'}},
 {announcedFree:true,id:'vicehood-rh',accessKind:'unverified',title:'Vicehood RH',access:'Announced free · access not verified',
  description:'The creator announced the NFT launch. The phase conditions and official mint link were not verified.',
  startsAt:Date.parse('2026-11-26T17:00:00Z'),sourceUrl:'https://x.com/Vicehood_RH/status/2124790148327960937',
  es:{title:'Vicehood RH',access:'Anunciada gratis · acceso sin verificar',description:'El creador anunció el lanzamiento de los NFT. No se verificaron las condiciones de acceso ni el enlace oficial de acuñación.'}},
 {announcedFree:true,id:'outlawsxnft',accessKind:'unverified',title:'OUTLAWS',access:'Announced free · access not verified',
  description:'The same creator post gives 13:30 and 14:00 UTC. Verify the correct phase and time on the official mint page.',
  startsAt:Date.parse('2026-11-27T13:30:00Z'),windowEnd:Date.parse('2026-11-27T14:00:00Z'),
  sourceUrl:'https://x.com/OUTLAWSxNFT/status/2125298837950718232',destination:'https://opensea.io/collection/outlawsxnft/overview',
  es:{title:'OUTLAWS',access:'Anunciada gratis · acceso sin verificar',description:'El mismo anuncio indica 13:30 y 14:00 UTC. Verifica la fase y la hora correctas en la página oficial.'}},
];
export function mintAnnouncements(now:number):AnnouncedMint[]{
 return [...additional,...editorialEvents.filter(e=>e.id==='suited-apes-mutant-mint').map(e=>({...e,accessKind:'holders' as const,announcedFree:true}))]
  .filter(e=>(('windowEnd' in e?e.windowEnd:undefined)??e.startsAt)+24*3_600_000>now)
  .sort((a,b)=>a.startsAt-b.startsAt);
}
