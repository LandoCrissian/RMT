import type {Project} from './catalog';
import {collectionSlug} from './radar-directory';

const radarId = /^chain-4663-[0-9a-f]{40}$/;
export const radarPlaceholderDescription = 'Discovered on Robinhood Chain. The collection contract was checked on-chain. Unclaimed listing.';

export function isRadarProjectId(id: string) { return radarId.test(id); }

function officialWebsite(value:string) {
  try {
    const url=new URL(value);
    // The automatically assigned explorer link and an X profile alone don't
    // establish an official website. Marketplace links are checked separately.
    return url.protocol==='https:' && !url.username && !url.password && !url.port
      && !/(?:^|\.)(?:blockscout\.com|opensea\.io|x\.com|twitter\.com)$/.test(url.hostname);
  } catch { return false; }
}

export function storefrontReady(project:Project) {
  // Stable reserved IDs identify automatically screened records, even in old
  // rows whose source field says curated. Leave every other listing unchanged.
  if(!isRadarProjectId(project.id))return true;
  const artwork=[project.artwork?.banner,project.artwork?.logo].some(asset=>
    asset && asset.width>0 && asset.height>0 &&
    ['/media/project-artwork/'+asset.id,'/media/control-project-artwork/'+asset.id].includes(asset.url));
  const copy=project.description.trim();
  return artwork && (project.contentOrigin==='admin'||project.contentOrigin==='owner')
    && copy.length>=30 && !copy.toLowerCase().includes(radarPlaceholderDescription.toLowerCase())
    && (officialWebsite(project.website)||[project.launchUrl,...project.links.map(link=>link.url),
        ...(project.collections??[]).map(collection=>collection.url)].some(url=>!!collectionSlug(url)));
}

export function radarReferenceFromLocation(pathname:string,hash:string,search:string) {
  // Only a direct profile or an ownership-claim deep link may request one
  // otherwise unstaged Radar record, never the entire Radar inventory.
  const candidate=pathname.match(/^\/(?:es\/)?projects\/([^/]+)\/?$/)?.[1] ??
    hash.match(/^#(?:claim|project)\/(.+)$/)?.[1] ??
    (hash==='#claim'?new URLSearchParams(search).get('claim'):null);
  return candidate&&isRadarProjectId(candidate)?candidate:undefined;
}
