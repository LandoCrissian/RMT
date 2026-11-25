import {database} from '@/lib/server/runtime';
import {handle,json} from '@/lib/server/http';
import {sponsoredPlacements} from '@/lib/server/rmt-advertising';
export const dynamic='force-dynamic';
export function GET(){return handle(async()=>json({placements:await sponsoredPlacements(database())}));}
