import {directoryFloorMarkets} from './directory-floor-markets';
import {publicMintDrops} from './public-mint-finder';
import {spanishText} from './spanish-ui';
import { projectMatchesCategory, type Project } from './catalog';

import {legacyPrimary} from './taxonomy';

const legacyCategoryForId: Record<string, string> = Object.fromEntries(Object.entries(legacyPrimary).map(([name,id]) => [id,name]));

export function projectCategoryLabels(project: Project): string[] {
  const assignment = project.classification;
  if (!assignment) return [project.category];
  return [assignment.primary, ...assignment.secondary].map(id => assignment.labels[id]).filter(Boolean);
}

export function matchesDirectoryCategory(project: Project, id: string): boolean {
  const assignment = project.classification;
  if (assignment) return assignment.primary === id || assignment.secondary.includes(id);
  return projectMatchesCategory(project, legacyCategoryForId[id] ?? id);
}

export function normalizeProjectQuery(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const contractPins=[...directoryFloorMarkets,...Object.values(publicMintDrops).map(p=>({projectId:p.projectId,contract:p.address}))];
const xHandle=/^[a-z0-9_]{1,15}$/i;
function profileHandle(value:string) {
  try {
    const url=new URL(value);
    const name=url.pathname.replace(/^\//,'').replace(/\/$/,'');
    return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&['x.com','www.x.com','twitter.com','www.twitter.com'].includes(url.hostname)&&xHandle.test(name)?name.toLowerCase():null;
  }catch{return null;}
}

export function projectSearchMode(query:string) {
  const q=query.trim();
  return /^0x[0-9a-f]*$/i.test(q)?'contract':q.startsWith('@')||profileHandle(q)?'handle':'text';
}

export function projectSearchScore(project: Project, query:string,language='en'):number {
  const raw=query.trim(), mode=projectSearchMode(raw);
  if(!raw)return 1;
  if(mode==='contract'){
    const contract=raw.toLowerCase();
    if(!/^0x[0-9a-f]{40}$/.test(contract))return 0;
    return project.id==='chain-4663-'+contract.slice(2)||contractPins.some(p=>p.projectId===project.id&&p.contract===contract)?100:0;
  }
  const handle=profileHandle(project.officialXProfile??'');
  const expected=profileHandle(raw)??raw.slice(1).toLowerCase();
  if(mode==='handle')return handle&&handle!=='rmtlaunch'&&xHandle.test(expected)&&handle.startsWith(expected)?handle===expected?100:raw.startsWith('@')?80:0:0;
  const phrase=normalizeProjectQuery(raw);
  if(!phrase)return 0;
  const terms=phrase.split(' ');
  const name=normalizeProjectQuery(project.name);
  const ids=[project.id,project.slug,project.initials].map(normalizeProjectQuery);
  const aliases=[name.replace(/ /g,''),name.split(' ').map(word=>word[0]).join('')];
  const categories=projectCategoryLabels(project);
  const strong=[handle, ...categories,...(language==='es'? [project.category,...categories].map(spanishText):[]),...(project.collections??[]).map(p=>p.name)]
    .filter((value):value is string=>!!value).map(normalizeProjectQuery);
  const weak=[project.tagline,project.description,project.website,project.launchUrl,project.launchLabel,
    ...project.links.flatMap(l=>[l.label,l.type,l.url]),
    ...(project.collections??[]).flatMap(c=>[c.url,c.chain,c.relationship])]
    .filter((value):value is string=>typeof value==='string').map(normalizeProjectQuery);
  const all=[name,...ids,...aliases,...strong,...weak].join(' ');
  if(!terms.every(term=>all.includes(term)))return 0;
  if(name===phrase)return 98;
  if(ids.includes(phrase)||aliases.includes(phrase)||handle===phrase)return 94;
  if(name.startsWith(phrase))return 89;
  if(terms.every(term=>name.split(' ').some(word=>word.startsWith(term))))return 84;
  if(strong.includes(phrase))return 76;
  if(name.includes(phrase)||terms.every(term=>strong.some(f=>f.includes(term))))return 66;
  return 40+terms.filter(term=>name.includes(term)).length;
}

export function projectMatchesSearch(project: Project, query:string,language='en'):boolean {
  return projectSearchScore(project,query,language)>0;
}

export type SearchOptions = {
  query?: string;
  category?: string;
  categories?: readonly string[];
  savedIds?: readonly string[];
  language?: string;
};
export function scoreSearchProjects(projects: readonly Project[], {query='',category='All projects',categories=[],savedIds,language}: SearchOptions = {}) {
  const saved=savedIds===undefined?null:new Set(savedIds);
  const result:{project:Project;score:number}[]=[];
  for(const project of projects){
    if((saved&&!saved.has(project.id))||!projectMatchesCategory(project,category)||
      (categories.length&&!categories.some(id=>matchesDirectoryCategory(project,id))))continue;
    const score=projectSearchScore(project,query,language);
    if(score>0)result.push({project,score});
  }
  return result;
}
export function searchProjects(projects: readonly Project[], options: SearchOptions = {}): Project[] {
  return scoreSearchProjects(projects,options).map(item=>item.project);
}
