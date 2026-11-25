import {renderHome} from '@/lib/server/public-home';
import {database} from '@/lib/server/runtime';
import {siteSettings} from '@/lib/server/control-settings';

export const dynamic='force-dynamic';
import {flagship,homepageMetadata} from '@/lib/homepage-art';
export async function generateMetadata(){
  try{return homepageMetadata((await siteSettings(database())).homepageArtwork);}
  catch{return homepageMetadata(flagship);}
}
export default function Home() {return renderHome('en');}
