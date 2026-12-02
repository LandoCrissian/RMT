import type {Project} from './catalog';
import type {OfferObservation} from './directory-offer';
import {validOffer} from './directory-offer';
import {validFloorQuote,type ProjectFloor} from './directory-floor-label';

export type DirectoryMode='gallery'|'compact'|'market';
export const directoryModeKey='rmt-directory-mode-v1';
export function directoryMode(value:unknown,legacy:unknown):DirectoryMode{
 return value==='gallery'||value==='compact'||value==='market'?value:legacy==='list'?'compact':'gallery';
}

/** Compare only simultaneous eligible observations from the same market pin.
 * The native ETH/WETH amounts share the same scale regardless of USD rates. */
export function offerFloorRatio(floor:ProjectFloor|undefined,offer:OfferObservation|undefined,now:number){
 if(!floor||floor.stale||!validFloorQuote(floor,now)||!validOffer(offer,now)||offer.kind!=='offer'||Math.abs(floor.observedAt-offer.observedAt)>30*60_000)return undefined;
 return Number(offer.wei)/Number(floor.wei);
}
export function formatOfferRatio(ratio:number,language:string){
 const format=new Intl.NumberFormat(language,{style:'percent',maximumFractionDigits:1});
 if(ratio>10)return '> '+format.format(10);
 if(ratio>0&&ratio<0.001)return '< '+format.format(0.001);
 return format.format(ratio);
}

export type ProfileKind='collection'|'game'|'app'|'builder'|'project';
export function profileKind(project:Project,experiences:number):ProfileKind{
 const primary=project.classification?.primary;
 if((project.id==='fomo4nft'&&project.collections?.length)|| (project.collections?.length&&experiences>1))return 'builder';
 if(primary==='nft')return 'collection';
 if(primary==='gaming'||project.category==='Games')return 'game';
 if(primary==='apps'||primary==='devtools'||project.category==='Tools')return 'app';
 return 'project';
}
export function roleLabel(type=''){
 return /game|mission/i.test(type)?'Game':/app|tool|software|wallet/i.test(type)?'Application':'Experience';
}
export function approvedMediaUrl(value?:string):value is string{
 return !!value&&/^\/(?:projects|experiences|media\/(?:control-)?project-artwork)\/[a-z\d_./-]+$/i.test(value)&&!value.split('/').includes('..');
}
