import {database} from '@/lib/server/runtime';
import {handle,json} from '@/lib/server/http';
import {marketPublicOverview} from '@/lib/server/lammb-market';
export const dynamic='force-dynamic';
export const GET=()=>handle(async()=>json(await marketPublicOverview(database())));
