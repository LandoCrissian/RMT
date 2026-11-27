import {AppCenter,appCenterMetadata} from '@/components/AppCenter';
export const metadata=appCenterMetadata('es');
export default async function Apps({searchParams}:{searchParams:Promise<{category?:string|string[]}>}){
 return <AppCenter lang="es" query={(await searchParams).category}/>;
}
