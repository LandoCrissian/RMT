import type {FeedCard} from './mint-radar-feed';

const maxAge=2*60*60_000;
export function nextRadarOpening(row:FeedCard, now:number){
 if(row.conflict || (row.checked!==null&&now-row.checked>maxAge))return null;
 if(row.status!=='announced'&&row.status!=='upcoming')return null;
 return row.at!==null&&Number.isFinite(row.at)&&row.at>now?row.at:null;
}
const header=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//RMT//Mint Radar//EN'];
function radarEventLines(row:FeedCard, now:number, es:boolean){
 const start=nextRadarOpening(row,now);
 if(start===null)return null;
 const stamp=(n:number)=>new Date(n).toISOString().replace(/[-:]|\.\d{3}/g,'');
 const clean=(s:string)=>s.replace(/[\\;,]/g,'\\$&').replace(/[\r\n]+/g,' ');
 const title=(row.calendarEvent?(es?'Evento NFT: ':'NFT event: '):(es?'Acuñación: ':'Mint: '))+row.name;
 const description=es?'Horario observado. Comprueba cambios y requisitos en RMT.':'Observed schedule. Check RMT for updates and eligibility.';
 const end=row.ends&&row.ends>start&&Number.isFinite(row.ends)?['DTEND:'+stamp(row.ends)]:[];
 return ['BEGIN:VEVENT',
  'UID:'+encodeURIComponent(row.contract??row.id)+'-'+start+'@rmtlaunch.fun','DTSTAMP:'+stamp(now),'DTSTART:'+stamp(start),
  ...end,'SUMMARY:'+clean(title),'DESCRIPTION:'+clean(description),'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-PT15M',
  'DESCRIPTION:'+clean(title),'END:VALARM','END:VEVENT'];
}

export function radarCalendarIcs(rows:readonly FeedCard[],now:number,es:boolean){
 const events=rows.slice(0,50).flatMap(row=>radarEventLines(row,now,es)??[]);
 return events.length?[...header,...events,'END:VCALENDAR',''].join('\r\n'):null;
}
export function radarEventIcs(row:FeedCard,now:number,es:boolean){return radarCalendarIcs([row],now,es);}
