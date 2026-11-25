import {hiddenSponsorshipResponse} from '@/lib/server/site-availability';
import {database} from '@/lib/server/runtime';
import {handle,json} from '@/lib/server/http';
import {sponsoredPlacements} from '@/lib/server/rmt-advertising';
export const dynamic='force-dynamic';
export function GET(request:Request){return hiddenSponsorshipResponse(request)??handle(async()=>json({placements:await sponsoredPlacements(database())}));}
