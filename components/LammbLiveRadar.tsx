import {MintRadarFeed} from './MintRadarFeed';
import type {CalendarEvent} from '../lib/calendar';
import {feedRows,joinRadarCalendar} from '../lib/mint-radar-feed';
import type {Radar} from '../lib/lammb-mint-radar';
import type {RadarProfiles} from '../lib/radar-directory';
import type {MintFinderRow} from '../lib/public-mint-finder';

export function LammbLiveRadar({r,now,es,profiles={},finder=false,terms=null,events=[]}:{r:Radar|null;now:number;es:boolean;profiles?:RadarProfiles;finder?:boolean;terms?:MintFinderRow[]|null;events?:CalendarEvent[]}){
 return <MintRadarFeed es={es} initial={now} rows={joinRadarCalendar(feedRows(r,now,es,profiles),events,es)} profiles={profiles} finder={finder} terms={terms} incomplete={r?.status!=='observed'}/>;
}
