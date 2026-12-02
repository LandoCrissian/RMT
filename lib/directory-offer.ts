import {validFloorQuote,type FloorQuote} from './directory-floor-label';
export type OfferObservation = (FloorQuote&{kind:'offer'}) | {kind:'none';observedAt:number;expiresAt:number};
export const noOffersMaxAge=25*60_000;
export function validOffer(raw:unknown,now:number):raw is OfferObservation{
 if(!raw||typeof raw!=='object')return false;
 const value=raw as OfferObservation;
 if(value.kind==='offer')return validFloorQuote(value,now);
 return value.kind==='none'&&Number.isSafeInteger(value.observedAt)&&Number.isSafeInteger(value.expiresAt)&&
  value.observedAt<=now&&value.expiresAt>now&&value.expiresAt<=value.observedAt+noOffersMaxAge;
}
