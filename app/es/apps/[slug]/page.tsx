import {AppCenter,appCenterMetadata} from '@/components/AppCenter';
type Props={params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props){return appCenterMetadata('es',(await params).slug);}
export default async function AppProfile({params}:Props){return <AppCenter lang="es" slug={(await params).slug}/>;}
