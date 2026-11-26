import {MintRadarChainPreview} from './MintRadarChainPreview';
import {MintRadarFeed} from './MintRadarFeed';
import {feedRows} from '../lib/mint-radar-feed';
import type {Radar} from '../lib/lammb-mint-radar';
import type {RadarProfiles} from '../lib/radar-directory';

export function LammbLiveRadar({r,now,es,profiles={},chainPreview=false}:{r:Radar|null;now:number;es:boolean;profiles?:RadarProfiles;chainPreview?:boolean}){
 return <>{chainPreview&&<MintRadarChainPreview es={es}/>}<MintRadarFeed es={es} initial={now} rows={feedRows(r,now,es,profiles)} incomplete={r?.status!=='observed'}/></>;
}
