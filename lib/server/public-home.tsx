import Hub from '@/components/Hub';
import {catalog} from '@/lib/server/repository';
import {database} from '@/lib/server/runtime';
import {siteSettings} from '@/lib/server/control-settings';
import {publicSiteSettings} from '@/lib/control-settings';

import type {PublicLanguage} from '@/lib/public-locales';
export async function renderHome(language: PublicLanguage) {
  try{
    const db=database(),settings=await siteSettings(db);
    const directory=settings.maintenance.enabled?{projects:[],categories:[]}:await catalog(db);
    return <Hub initialNow={Date.now()} language={language} initialProjects={directory.projects} initialCategories={directory.categories} initialSiteSettings={publicSiteSettings(settings)} />;
  }catch{return <Hub initialNow={Date.now()} language={language} initialProjects={[]} initialCatalogError />;}
}
