'use client';

import {CalendarDays,ChevronRight,Image as ImageIcon,Radio} from 'lucide-react';
import {highlights,tileArt} from '@/lib/discovery-highlights';
import {projectCopy} from '@/lib/spanish-project-copy';
import type {Project} from '@/lib/catalog';

type Props=Omit<Parameters<typeof highlights>[0],'personal'> & {
  personal:boolean;choose:(value:boolean)=>void;es:boolean;open:(p:Project)=>void;pulse:()=>void;count:number;
};
export default function Highlights({es,open,pulse,count,personal,choose,...input}:Props){
  const t=(en:string,sp:string)=>es?sp:en;

  const mine=input.projects.some(p=>input.saved.includes(p.id)||input.recent.includes(p.id));
  const focus=personal&&mine;
  const cards=highlights({...input,personal:focus});
  const date=(at:number)=>new Intl.DateTimeFormat(es?'es-US':'en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(at);
  const labels={
    event:t('Coming up','Próximo evento'),resume:t('Recently viewed','Visto hace poco'),saved:t('Saved','Guardado'),
    edit:t('Profile updated','Perfil actualizado'),game:t('Game added','Juego añadido'),post:t('Creator update','Del creador'),
    listing:t('New listing','Nueva ficha'),active:t('Onchain activity','Actividad en la red'),
    new:t('New on RMT','Nuevo en RMT'),pick:t('Daily pick','Selección del día'),suggestion:t('You may like','Te puede gustar')
  };
  if(!cards.length)return null;
  return <section className="rmt-today" aria-label={t('RMT highlights','Destacados de RMT')}>
    <div className="today-head">
      {mine?<button onClick={()=>choose(false)} aria-pressed={!focus}>{t('Today','Hoy')}</button>:<h2>{t('Today','Hoy')}</h2>}
      {mine&&<button onClick={()=>choose(true)} aria-pressed={focus}>{t('For you','Para ti')}</button>}
      {count?<button onClick={pulse} className="today-new"><Radio size={16}/>{count} {t('unread','sin leer')}</button>
        :<a href={(es?'/es':'')+'/calendar'}><CalendarDays size={16}/>{t('Calendar','Calendario')}</a>}
    </div>
    <div className="today-items" key={String(focus)}>
      {cards.map(({type,title,project:p,detail,at,count,event})=>{
        const sub=event?date(event.startsAt):type==='active'?count+' tx · '+date(at!):
          type==='suggestion'?t('Similar to ','Similar a ')+detail:detail||(p?projectCopy(p,'tagline',es?'es':'en'):'');
        const inside=<><span className="today-art">{p&&tileArt(p)?<img src={tileArt(p)} alt="" decoding="async" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.hidden=true}}/>:event?<CalendarDays/>:<ImageIcon/>}</span>
          <span className="today-copy"><small>{labels[type]}</small><strong>{title}</strong><span>{sub}</span></span>
          <ChevronRight size={17} aria-hidden/></>;
        return event?<a key={event.id} href={(es?'/es':'')+'/events/'+encodeURIComponent(event.id)}>{inside}</a>
          :p?<button key={p.id} onClick={()=>open(p)}>{inside}</button>:null;
      })}
    </div>
  </section>;
}
