import {requireControl} from '@/lib/server/control-access';
import {handle,json} from '@/lib/server/http';
export const dynamic='force-dynamic';
const LINKS=[
  "https://games.vamps.wtf/",
  "https://play.vamps.wtf/studio",
  "https://fightclub.suitedapes.com/",
  "https://tenvek.com/",
  "https://abstractworkers.com/",
  "https://opensea.io/collection/pixelhoodarcade",
  "https://hoodstreet.capital/my-neon",
  "https://streethood.media/cashgrab/",
  "https://animalpharm.xyz/mixer/",
  "https://rillazndahood.xyz/chess",
  "https://portal.mallardorder.io/",
  "https://dominos.rillazndahood.xyz",
  "https://spades.rillazndahood.xyz",
  "https://craps.rillazndahood.xyz",
  "https://straycucks.com/arcade/",
  "https://allowlist.straycucks.com/",
  "https://www.hoodfi.name/search/",
  "https://build.hoodfi.name/",
  "https://momowallet.moneymomos.com/",
  "https://github.com/RWA-ID/hoodfi-eth",
  "https://www.robinwifhat.com/agents",
  "https://cubisthoods.io/#gallery",
  "https://launch.fomo4nft.com/launch",
  "https://fomo4nft.com/"
];
export async function GET(req:Request){
 return handle(async()=>{
  await requireControl(req,'projects');
  const href=new URL(req.url).searchParams.get('url');
  if(!href||!LINKS.includes(href)||!href.startsWith('https://'))return json({status:'unsupported'},400);
  const result=await fetch(href,{method:'GET',redirect:'manual',credentials:'omit',signal:AbortSignal.timeout(6500)});
  await result.body?.cancel();
  return json({at:Date.now(),code:result.status});
 });
}
