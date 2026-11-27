import {renderHome} from '@/lib/server/public-home';
import {flagship,homepageMetadata} from '@/lib/homepage-art';
import {siteSettings} from '@/lib/server/control-settings';
import {database} from '@/lib/server/runtime';
export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  try{return homepageMetadata((await siteSettings(database())).homepageArtwork,'es');}
  catch{return homepageMetadata(flagship,'es');}
}
export default async function Home({searchParams}:{searchParams:Promise<{studio?:string|string[]}>}) {
  const {studio}=await searchParams;
  return renderHome('es',studio==='add'||studio==='projects'||studio==='claims');
}
