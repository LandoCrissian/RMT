import OutskirtsPlaytest from '@/components/OutskirtsPlaytest';
import {outskirtsMetadata} from '@/lib/outskirts-playtest';
export const metadata=outskirtsMetadata('en');
export default function Page(){return <OutskirtsPlaytest lang="en"/>;}
