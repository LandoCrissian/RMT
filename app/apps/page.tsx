import {AppCenter,appCenterMetadata} from '@/components/AppCenter';
export const metadata=appCenterMetadata('en');
export default async function Apps({searchParams}:{searchParams:Promise<{category?:string|string[]}>}){
 return <AppCenter lang="en" query={(await searchParams).category}/>;
}
