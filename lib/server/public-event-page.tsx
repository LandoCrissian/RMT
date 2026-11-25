import {cache} from 'react';
import {notFound} from 'next/navigation';
import {EventDetail} from '@/components/EcosystemCalendar';
import {PublicCalendarLocale} from '@/components/PublicCalendarLocale';
import {publicEvent} from './calendar';
import {database} from './runtime';
import {InputError} from '@/lib/submission-validation';
import type {PublicLanguage} from '@/lib/public-locales';
const load=cache(async(id:string)=>{try{return await publicEvent(database(),id);}catch(error){if(error instanceof InputError&&error.status===404)notFound();throw error;}});
export type EventPageProps={params:Promise<{id:string}>};
export async function eventMetadata({params}:EventPageProps,language:PublicLanguage){
  const e=await load((await params).id),base='https://rmtlaunch.fun',path='/events/'+encodeURIComponent(e.id),en=base+path,es=base+'/es'+path,url=language==='es'?es:en;
  const image=en+'/card?v='+e.updatedAt,copy=language==='es'&&e.es?e.es:e;
  const alternates={canonical:url,languages:{en,es,'x-default':en}};
  return {title:copy.title+' | '+e.projectName+' · RMT',description:copy.description,alternates,openGraph:{title:copy.title,description:copy.description,url,images:[{url:image,width:1200,height:630}]},twitter:{card:'summary_large_image' as const,title:copy.title,description:copy.description,images:[image]}};
}
export async function renderEvent({params}:EventPageProps,language:PublicLanguage){
  return <PublicCalendarLocale language={language}><EventDetail event={await load((await params).id)}/></PublicCalendarLocale>;
}
