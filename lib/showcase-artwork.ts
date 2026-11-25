import type {Project} from './catalog';

export function projectAccent(project:Pick<Project,'accent'|'presentation'>){
  const safe=(color?:string)=>color&&/^#[\da-f]{6}$/i.test(color)?color:undefined;
  return safe(project.presentation?.accent) ?? safe(project.accent) ?? '#c5d0a9';
}

function localAsset(url?:string):url is string{
  return !!url && /^\/(?:projects|experiences|media)\/[a-z0-9_./-]+$/i.test(url) && !url.split('/').includes('..');
}

export function showcaseArtwork(project:Project){
  const banner=project.artwork?.banner;
  const image=[project.presentation?.hero,banner?.url,project.cover].find(localAsset);
  if(!image)return {image:undefined,mode:'none' as const};
  const ratio=image===banner?.url ? banner.width/banner.height : image===project.cover ? project.coverAspectRatio : undefined;
  const fit=image===project.cover && image!==banner?.url ? project.coverFit : undefined;
  const cropped=fit!=='contain' && (ratio===undefined || (ratio>=1.38 && ratio<=2.15));
  return {image,mode:cropped?'cinematic' as const:'preserve' as const};
}
