'use client';

import {useState} from 'react';
import {ArrowUpRight,Radio} from 'lucide-react';
import type {FeedCard} from '../lib/mint-radar-feed';
import {radarGraduationReady,type RadarEvidence,type RadarMetrics} from '../lib/radar-intelligence';

export function RadarArtwork({src}:{src?:string|null}){
 const [broken,setBroken]=useState(false);
 return <span className="md-art" aria-hidden="true">
  {src&&!broken?<img src={src} alt="" width="42" height="42" loading="lazy" referrerPolicy="no-referrer" onError={()=>setBroken(true)}/>:<Radio size={18}/>}
 </span>;
}

export function RadarCollectionEvidence({row,evidence,metrics,es}:{row:FeedCard;evidence?:RadarEvidence;metrics?:RadarMetrics;es:boolean}){
 if(!row.chainIdentityBlock&&!evidence&&!metrics)return null;
 const t=(en:string,sp:string)=>es?sp:en;
 const website=evidence?.website;
 const x=evidence?.x??row.profile?.officialXProfile;
 const link=(url:string,label:string)=><a href={url} rel="noreferrer">{label} <ArrowUpRight size={13} aria-hidden="true"/></a>;
 const sourced=t('Listed by OpenSea','Publicado en OpenSea');
 const n=new Intl.NumberFormat(es?'es-US':'en-US');
 const labels={minted:t('Minted','Acuñados'),maximum:t('Maximum supply','Oferta máxima'),indexedSupply:t('Indexed supply','Oferta indexada'),onChainSupply:t('On-chain total supply','Oferta total en cadena'),holders:t('Holders','Titulares'),floor:t('Floor price','Precio mínimo'),volume:t('Total volume','Volumen total'),sales:t('Total sales','Ventas totales')};
 const checked=evidence&&new Date(evidence.checkedAt);
 const date=new Intl.DateTimeFormat(es?'es-US':'en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'});
 return <section className="radar-evidence" aria-label={t('Collection evidence','Fuentes de la colección')}>
  <div className="radar-evidence-heading"><strong>{t('Collection evidence','Fuentes de la colección')}</strong>
   {checked&&<small>{t('OpenSea check','Consulta de OpenSea')} · <time dateTime={checked.toISOString()}>{date.format(checked)} UTC</time></small>}
  </div>
  <dl>
   <div><dt>{t('OpenSea','OpenSea')}</dt><dd>{evidence?link(evidence.marketplace,t('Exact contract match','Coincidencia exacta de contrato')):row.market?link(row.market,t('Collection link','Enlace de la colección')):t('Not confirmed','Sin confirmar')}</dd></div>
   <div><dt>{t('Artwork','Arte')}</dt><dd>{row.artwork?t('From RMT project','Del proyecto en RMT'):evidence?.image?t('From the matched collection','De la colección identificada'):t('Not available yet','Aún no disponible')}</dd></div>
   <div><dt>{t('Website','Sitio web')}</dt><dd>{website?link(website,t('Reviewed and matched','Revisado y corroborado')):evidence?.fields?.website?link(evidence.fields.website.value,sourced):t('Not confirmed here','Sin confirmar aquí')}</dd></div>
   <div><dt>{t('X profile','Perfil de X')}</dt><dd>{x?link(x,evidence?.x?t('Reviewed and matched','Revisado y corroborado'):t('Reviewed by RMT','Revisado por RMT')):evidence?.fields?.x?link(evidence.fields.x.value,sourced):t('Not confirmed here','Sin confirmar aquí')}</dd></div>
  </dl>
  {evidence&&radarGraduationReady(evidence)&&!row.artwork&&<p className="radar-source-copy">{t('Collection details available for storefront review.','Datos de la colección disponibles para revisión del escaparate.')}</p>}
  {evidence?.fields?.description&&<p className="radar-source-copy">{evidence.fields.description.value}</p>}
  {evidence?.fields?.banner&&<img className="radar-source-banner" src={evidence.fields.banner.value} alt={t('OpenSea collection banner','Portada de la colección en OpenSea')} loading="lazy" referrerPolicy="no-referrer"/>}
  {metrics&&<dl className="radar-field-metrics">{(Object.keys(labels) as (keyof RadarMetrics)[]).flatMap(key=>{
   const field=metrics[key];
   if(!field)return [];
   return [<div key={key}><dt>{labels[key]}</dt><dd>{typeof field.value==='number'?n.format(field.value):field.value}</dd>
    <dd><a href={field.source} rel="noreferrer">{field.provider==='chain'?t('Robinhood Chain','Robinhood Chain'):field.provider==='blockscout'?'Blockscout':'OpenSea'}</a> · <time dateTime={new Date(field.at).toISOString()}>{date.format(field.at)} UTC</time>{Date.now()-field.at>24*60*60_000?' · '+t('Old observation','Observación antigua'):''}</dd></div>];
  })}</dl>}
 </section>;
}
