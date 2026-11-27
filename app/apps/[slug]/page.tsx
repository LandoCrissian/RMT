import {AppCenter,appCenterMetadata} from '@/components/AppCenter';
type Props={params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props){return appCenterMetadata('en',(await params).slug);}
export default async function AppProfile({params}:Props){return <AppCenter lang="en" slug={(await params).slug}/>;}
