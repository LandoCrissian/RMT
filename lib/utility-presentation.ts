export type UtilityLocale='en'|'es';
export const utilityUnknown='—';
export type UtilityTone='neutral'|'evidence'|'limited'|'unavailable';
const locale=(language:UtilityLocale)=>language==='es'?'es-US':'en-US';
/** Format integer USD cents from the source without treating missing values as zero. */
export function utilityUsd(cents:number|null|undefined,language:UtilityLocale){
 return typeof cents==='number'&&Number.isSafeInteger(cents)?new Intl.NumberFormat(locale(language),{style:'currency',currency:'USD',currencyDisplay:'narrowSymbol'}).format(cents/100):utilityUnknown;
}
export function utilityCount(value:number|null|undefined,language:UtilityLocale){
 return typeof value==='number'&&Number.isSafeInteger(value)?new Intl.NumberFormat(locale(language)).format(value):utilityUnknown;
}
export function utilityInstant(at:number|null|undefined){
 return typeof at==='number'&&Number.isSafeInteger(at)&&at>0&&at<=8_640_000_000_000_000?new Date(at).toISOString():null;
}
export function utilityTime(at:number|null|undefined,language:UtilityLocale){
 return utilityInstant(at)?new Intl.DateTimeFormat(locale(language),{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(at!)+' UTC':utilityUnknown;
}
