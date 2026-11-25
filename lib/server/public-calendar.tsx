import {Calendar} from '@/components/EcosystemCalendar';
import {PublicCalendarLocale} from '@/components/PublicCalendarLocale';
import {agenda} from '@/lib/server/calendar';
import {database} from '@/lib/server/runtime';
import {publicPageAlternates,type PublicLanguage} from '@/lib/public-locales';

export function calendarMetadata(language:PublicLanguage){
  return {title:language==='es'?'Calendario del ecosistema | RMT':'Ecosystem calendar | RMT',alternates:publicPageAlternates('calendar',language)};
}
export async function renderCalendar(language:PublicLanguage){
  return <PublicCalendarLocale language={language}><Calendar initialNow={Date.now()} {...await agenda(database())}/></PublicCalendarLocale>;
}
