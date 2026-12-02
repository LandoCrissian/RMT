'use client';
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {marketCurrencyKey,readMarketCurrency,type MarketCurrency} from '@/lib/market-display';
import {usePublicLocale} from './PublicLocaleContext';

const Context=createContext<{currency:MarketCurrency;choose:(currency:MarketCurrency)=>void}>({currency:'USD',choose:()=>{}});
export const useMarketCurrency=()=>useContext(Context);
export function MarketCurrencyProvider({children}:{children:ReactNode}){
 const [currency,set]=useState<MarketCurrency>('USD');
 useEffect(()=>{
  try{set(readMarketCurrency(localStorage.getItem(marketCurrencyKey)));}catch{}
  const sync=(e:StorageEvent)=>{if(e.key===marketCurrencyKey||e.key===null)set(readMarketCurrency(e.newValue));};
  const restore=(e:PageTransitionEvent)=>{if(e.persisted)try{set(readMarketCurrency(localStorage.getItem(marketCurrencyKey)));}catch{}};
  window.addEventListener('storage',sync);window.addEventListener('pageshow',restore);
  return()=>{window.removeEventListener('storage',sync);window.removeEventListener('pageshow',restore);};
 },[]);
 const choose=(value:MarketCurrency)=>{set(value);try{localStorage.setItem(marketCurrencyKey,value);}catch{}};
 return <Context.Provider value={{currency,choose}}>{children}</Context.Provider>;
}
export function MarketCurrencyControl(){
 const {language}=usePublicLocale(),{currency,choose}=useMarketCurrency();
 return <div className="market-unit-switch" role="group" aria-label={language==='es'?'Moneda de mercado':'Market currency'}>
  {(['USD','ETH'] as const).map(unit=><button type="button" aria-pressed={unit===currency} key={unit} onClick={()=>choose(unit)}>{unit}</button>)}
 </div>;
}
