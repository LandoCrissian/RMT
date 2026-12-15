import {lineup,poster} from '@/lib/discovery-paths';
import {projectCopy} from '@/lib/spanish-project-copy';
import type {Project} from '@/lib/catalog';
import {tileArt} from '@/lib/discovery-highlights';
import {visible} from '@/lib/nft-discovery';
import './discovery-opening.css';

// Keep real project links and the first spotlight in the server response.
export default function DiscoveryOpening({projects,es}:{projects:Project[];es:boolean}){
 const pool=visible(projects);
 const p=lineup(pool,[])[0]??pool[0];
 const base=es?'/es':'';
 const hero=p&&poster(p);
 return <section className="discovery-opening">
   <h1>Robinhood Chain</h1>
   <nav><a href={base+'/apps'}>{es?'Centro de apps':'App Center'}</a><a href={base+'/mint-radar'}>Mint Radar</a>
     <a href={base+'/calendar'}>{es?'Calendario':'Calendar'}</a></nav>
   {hero&&<a className="opening-art" href={base+'/projects/'+p.slug}>
     {hero.image&&<img src={hero.image} fetchPriority="high" alt=""/>}
     <strong>{hero.title}</strong>
     <span>{projectCopy(p,'tagline',es?'es':'en')}</span>
   </a>}
   <div>{pool.slice(0,6).map(v=><a key={v.id} href={base+'/projects/'+v.slug}>{tileArt(v)&&<img loading="lazy" src={tileArt(v)} alt=""/>}{v.name}</a>)}</div>
 </section>
}
