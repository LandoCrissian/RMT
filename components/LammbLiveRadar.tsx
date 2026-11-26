import {MintRadarFeed} from './MintRadarFeed';
import {feedRows} from '../lib/mint-radar-feed';
import type {Radar} from '../lib/lammb-mint-radar';
import type {RadarProfiles} from '../lib/radar-directory';
import type {MintFinderRow} from '../lib/public-mint-finder';

export function LammbLiveRadar({r,now,es,profiles={},finder=false,terms=null}:{r:Radar|null;now:number;es:boolean;profiles?:RadarProfiles;finder?:boolean;terms?:MintFinderRow[]|null}){
 return <MintRadarFeed es={es} initial={now} rows={feedRows(r,now,es,profiles)} profiles={profiles} finder={finder} terms={terms} incomplete={r?.status!=='observed'}/>;
}
