import Hub from '@/components/Hub';
import {catalog} from '@/lib/server/repository';
import {discoveryEvents} from '@/lib/server/calendar';
import {database,runtime} from '@/lib/server/runtime';
import {siteSettings} from '@/lib/server/control-settings';
import {publicSiteSettings} from '@/lib/control-settings';

import type {PublicLanguage} from '@/lib/public-locales';
export async function renderHome(language: PublicLanguage,initialStudioEntry=false) {
  try{
    const db=database(),settings=await siteSettings(db);
    const directory=settings.maintenance.enabled?{projects:[],categories:[]}:await catalog(db);
    const now=Date.now(),publishedEvents=await discoveryEvents(db,directory.projects,null,now,false).catch(()=>[]);
    return <Hub catalogSeeded={!settings.maintenance.enabled} initialStudioEntry={initialStudioEntry} publishedEvents={publishedEvents} marketEnabled={Boolean(runtime().RMT_OPENSEA_READ_TOKEN)} initialNow={now} language={language} initialProjects={directory.projects} initialCategories={directory.categories} initialSiteSettings={publicSiteSettings(settings)} />;
  }catch{return <Hub initialStudioEntry={initialStudioEntry} initialNow={Date.now()} language={language} initialProjects={[]} initialCatalogError />;}
}
